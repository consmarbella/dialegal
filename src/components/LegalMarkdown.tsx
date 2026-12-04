import React from 'react';

// Small safe renderer for legal reports. React escapes all text; only HTTPS
// links are clickable. No raw HTML or dangerouslySetInnerHTML.
function inline(text: string): React.ReactNode[] {
  const pieces = text.split(/(\*\*[^*\n]+\*\*|\[[^\]\n]+\]\(https:\/\/[^\s)]+\)|\*[^*\n]+\*)/g);
  return pieces.map((part,i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2,-2)}</strong>;
    const link = part.match(/^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/);
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline break-words">{link[1]}</a>;
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{part.slice(1,-1)}</em>;
    return part;
  });
}
export function LegalMarkdown({text}: {text:string}) {
  return <div className="space-y-2 break-words">
    {text.split(/\r?\n/).map((raw,i) => {
      const line=raw.trim();
      if (!line) return null;
      if (/^---+$/.test(line)) return <hr key={i} className="border-slate-200"/>;
      if (/^#{1,6}\s/.test(line)) return <h4 key={i} className="font-bold text-slate-900">{inline(line.replace(/^#+\s+/,''))}</h4>;
      const bullet=line.match(/^([-*•]|\d+[.)])\s+(.*)$/);
      if (bullet) return <div key={i} className="flex gap-2"><span className="shrink-0">{/^\d/.test(bullet[1])?bullet[1]:'•'}</span><span>{inline(bullet[2])}</span></div>;
      return <p key={i}>{inline(line)}</p>;
    })}
  </div>;
}
