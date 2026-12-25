import { copyFileSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { renderHomeContent } from "../src/lib/homeSsr.ts";

const indexPath = join(process.cwd(), "dist", "index.html");
let html = readFileSync(indexPath, "utf-8");
const baseUrl = process.env.APP_URL?.replace(/\/$/, "") || "https://legalhelp.cl";
const content = renderHomeContent(baseUrl);
const injected = html.replace('<div id="root"></div>', `<div id="root">${content}</div>`);
if (injected === html) {
  console.error("WARN: no se encontro <div id=\"root\"></div> en dist/index.html; no se inyecto el contenido SSR");
} else {
  writeFileSync(indexPath, injected);
  const links = (injected.match(/href="https:\/\/legalhelp\.cl\/[^"]+"/g) || []).length;
  console.log(`SSR inyectado en dist/index.html: ${links} links internos`);
}

// /datos se sirve como archivo ESTATICO (vercel.json rewrite /datos -> /datos.html),
// sin pasar por la lambda: evita depender de includeFiles y hereda el mismo patron
// que /prescripcion-multas-tag.html. El shell React hidrata la vista DatosPage.
copyFileSync(indexPath, join(process.cwd(), "dist", "datos.html"));
console.log("dist/datos.html copiado (shell SPA para /datos)");

// Serve React entry points as static assets. Do not depend on the lambda's
// filesystem containing dist/index.html, or leak the home page's SEO metadata.
for (const [route, title, desc, indexable] of [
  ["personas", "LegalHelp Personas | Orientación jurídica en Chile", "Analiza tu situación jurídica y consulta los antecedentes de tu caso.", true],
  ["abogados", "LegalHelp Pro | Espacio de trabajo para abogados", "Herramientas de investigación y gestión jurídica para profesionales.", false],
]) {
  const shell = html
    .replace(/<title>[^<]*<\/title>/, "<title>" + title + "</title>")
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, '<meta name="description" content="' + desc + '" />')
    .replace(/<meta name="robots" content="[^"]*"\s*\/?>/, '<meta name="robots" content="' + (indexable ? "index, follow" : "noindex, follow") + '" />')
    .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, '<link rel="canonical" href="https://legalhelp.cl/' + route + '" />')
    .replace(/(<meta property="og:title" content=")[^"]*"/, "$1" + title + '"')
    .replace(/(<meta property="og:description" content=")[^"]*"/, "$1" + desc + '"')
    .replace(/(<meta property="og:url" content=")[^"]*"/, "$1https://legalhelp.cl/" + route + '"')
    .replace(/(<meta name="twitter:title" content=")[^"]*"/, "$1" + title + '"')
    .replace(/(<meta name="twitter:description" content=")[^"]*"/, "$1" + desc + '"')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "");
  if (!shell.includes('id="root"') || !shell.includes('href="https://legalhelp.cl/' + route + '"')) {
    throw new Error("Missing SPA shell metadata for " + route);
  }
  writeFileSync(join(process.cwd(), "dist", route + ".html"), shell);
  console.log("Static SPA shell generated: " + route + ".html");
}
