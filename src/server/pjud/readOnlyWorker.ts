import { chromium, type Page, type Locator, type BrowserContext } from 'playwright';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const OJV = 'https://oficinajudicialvirtual.pjud.cl/home/index.php';
const allowed = new Set(['https://oficinajudicialvirtual.pjud.cl','https://ojv.pjud.cl']);
const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const ritKey = (s: string) => s.toUpperCase().replace(/\s+/g,'');
type CaseRequest = { rit: string; tribunal: string; competencia: string; outputDirectory: string };
type DocumentResult = { folio: string; description: string; status: 'downloaded'|'not_available'|'reserved'|'review'; filename?: string; reason?: string };

async function uniqueVisible(locator: Locator, description: string): Promise<Locator> {
  const visible = locator.filter({ visible: true });
  await visible.first().waitFor({ state: 'visible', timeout: 15000 });
  if (await visible.count() !== 1) throw new Error('DOM ambiguo: ' + description);
  return visible.first();
}
function assertOrigin(page: Page) {
  if (!allowed.has(new URL(page.url()).origin)) throw new Error('Origen no autorizado para lectura de expedientes.');
}
async function clickExact(page: Page, name: string) {
  await (await uniqueVisible(page.getByText(name,{exact:true}),name)).click();
}
async function findCase(page: Page, request: CaseRequest) {
  assertOrigin(page);
  await clickExact(page,'Mis Causas');
  await clickExact(page,request.competencia);
  // Search within the authenticated account. Do not query other users or
  // guess internal endpoints. Search the exact case and confirm the court.
  const search = page.getByRole('button',{name:'Buscar',exact:true});
  await (await uniqueVisible(search,'Buscar')).click();
  const rows = page.locator('tr').filter({visible:true});
  await page.getByText(request.rit,{exact:true}).first().waitFor({timeout:20000});
  const matches: Locator[] = [];
  for (const row of await rows.all()) {
    const cells = await row.locator('td').allTextContents();
    if (cells.some(c => ritKey(c)===ritKey(request.rit)) &&
        cells.some(c => normalize(c)===normalize(request.tribunal))) matches.push(row);
  }
  if (matches.length!==1) throw new Error('No hay una coincidencia única de RIT y tribunal; detener consulta.');
  const row = matches[0];
  // Only open an identifiable detail control. No arbitrary row clicks.
  const controls = row.locator('a,button,[role=button]').filter({visible:true});
  const candidates: Locator[] = [];
  for (const control of await controls.all()) {
    const label = [await control.getAttribute('title'),await control.getAttribute('aria-label'),await control.innerText()].filter(Boolean).join(' ');
    const magnifier = await control.locator('.fa-search,.glyphicon-search,.fa-magnifying-glass').count();
    if (magnifier || /detalle|ver causa|consultar causa/i.test(label)) candidates.push(control);
  }
  if(candidates.length!==1) throw new Error('Control de expediente no identificado inequívocamente.');
  await candidates[0].click();
  assertOrigin(page);
  const movements = await uniqueVisible(page.getByText('Movimientos',{exact:true}),'Movimientos');
  await movements.click();
  // Verify the requested case inside the visible detail before extraction.
  const dialog = await uniqueVisible(page.locator('[role=dialog],.modal').filter({hasText:/Detalle Causa/i}),'Detalle Causa');
  const detail = normalize(await dialog.innerText());
  if (!ritKey(detail).includes(ritKey(request.rit)) || !detail.includes(normalize(request.tribunal))) throw new Error('No se pudo confirmar la identidad del expediente en el detalle.');
  return dialog;
}
async function extractVisibleDocuments(page: Page, dialog: Locator, outputDirectory: string): Promise<DocumentResult[]> {
  assertOrigin(page);
  const table = await uniqueVisible(dialog.locator('table').filter({hasText:'Folio'}),'Tabla de movimientos');
  const headers = (await table.locator('thead th').allTextContents()).map(normalize);
  const folioIndex = headers.indexOf('folio');
  const docIndex = headers.findIndex(h=>h==='doc.'||h==='doc'||h==='documento');
  const reservedIndex = headers.indexOf('reservado');
  const descriptionIndex = headers.findIndex(h=>h.includes('desc')&&h.includes('tramite'));
  if(folioIndex<0||docIndex<0||reservedIndex<0) throw new Error('Encabezados de movimientos no reconocidos.');
  const out: DocumentResult[] = [];
  const rows = table.locator('tbody tr').filter({visible:true});
  const count = await rows.count();
  for(let i=0;i<count;i++){
    const row=rows.nth(i);
    const cells=row.locator('td');
    if(await cells.count()<=Math.max(folioIndex,docIndex,reservedIndex)) continue;
    const folio=(await cells.nth(folioIndex).innerText()).trim();
    const description=descriptionIndex>=0?(await cells.nth(descriptionIndex).innerText()).trim():'';
    const reserved=normalize(await cells.nth(reservedIndex).innerText());
    const item={folio,description};
    if(!/^(no|no reservado)$/.test(reserved)) { out.push({...item,status:'reserved'});continue; }
    const action=cells.nth(docIndex).locator('a,button,[role=button]').filter({visible:true});
    if(await action.count()!==1){out.push({...item,status:'not_available'});continue;}
    // Capture only a browser download triggered by the document's official UI.
    // Never bypass access controls, request hidden URLs, or extract session cookies.
    const download = page.waitForEvent('download',{timeout:12000}).catch(()=>null);
    try {
      await action.click();
      const file=await download;
      if(!file){out.push({...item,status:'review',reason:'El documento se abrió en visor u otro flujo no verificado.'});continue;}
      const safeFolio=folio.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,40)||String(i);
      const filename='folio-'+safeFolio+'-'+i+'.pdf';
      const dest=join(outputDirectory,filename);
      const temp=await file.path();
      if(!temp)throw new Error('Descarga no disponible.');
      const data=await readFile(temp);
      if(data.subarray(0,5).toString()!=='%PDF-'){out.push({...item,status:'review',reason:'El archivo no es PDF.'});continue;}
      await writeFile(dest,data,{flag:'wx',mode:0o600});
      out.push({...item,status:'downloaded',filename});
    } catch {
      out.push({...item,status:'review',reason:'Descarga no confirmada.'});
    }
  }
  return out;
}

export async function importAuthorizedCase(request: CaseRequest, options: { context?: BrowserContext; interactive?: boolean } = {}) {
  if(!/^[A-Z]{1,3}-\d{1,9}-\d{4}$/i.test(request.rit)||!request.tribunal.trim()) throw new Error('RIT o tribunal inválido.');
  if(!['Familia','Civil','Laboral','Cobranza','Penal','Corte Suprema','Corte Apelaciones'].includes(request.competencia)) throw new Error('Competencia inválida.');
  await mkdir(request.outputDirectory,{recursive:true,mode:0o700});
  const browser=options.context ? null : await chromium.launch({headless:false});
  const context=options.context ?? await browser!.newContext({acceptDownloads:true});
  const page=await context.newPage();
  try {
    await page.goto(OJV,{waitUntil:'domcontentloaded'});
    // The account holder authenticates exclusively on the official website,
    // including any required human verification. We do not read credentials.
    console.log('Autentícate en el navegador oficial; el robot continuará al detectar Mis Causas.');
    await page.getByText('Mis Causas',{exact:true}).first().waitFor({state:'visible',timeout:options.interactive === false ? 15000 : 300000});
    const detail=await findCase(page,request);
    const documents=await extractVisibleDocuments(page,detail,request.outputDirectory);
    const manifest={rit:request.rit,tribunal:request.tribunal,competencia:request.competencia,createdAt:new Date().toISOString(),scope:'movimientos visibles en la página actual; no incluye paginación, anexos ni documentos en visor',documents};
    await writeFile(join(request.outputDirectory,'manifest.json'),JSON.stringify(manifest,null,2),{flag:'wx',mode:0o600});
    return manifest;
  } finally {
    await page.close().catch(()=>{});
    if (browser) { await context.close(); await browser.close(); }
  }
}
