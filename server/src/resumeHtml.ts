import type { ResumeContent } from '@resume/shared';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const list = (items: string[]) => (items.length ? `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '');
const section = (title: string, body: string) => (body ? `<h2>${title}</h2>${body}` : '');
export const projectName = (p: { name: string; kind: string }) => (p.kind === 'demo' ? `${p.name} (Demo project)` : p.name);
/** Fixed text, so neither AI nor a BDE can remove it. */
export const PROPOSAL_TITLE = 'Proposed approach for your project';
export const PROPOSAL_NOTE = 'This section describes how we would approach these requirements. It is not past project experience.';
export const SAMPLE_TITLE = 'Sample projects for your requirements';
export const SAMPLE_NOTE = 'These are ideas for what we could build for you. They are not past projects or work experience.';
export const SITE = 'www.manektech.com';
export const EMAIL = 'info@manektech.com';

const FONT = `Calibri, Carlito, 'Segoe UI', sans-serif`;
const brand = `<span style="background:#d9232e;color:#fff;font-weight:700;padding:3px 7px;margin-right:9px">mt</span>Manektech`;

/** Repeated on every PDF page. Chromium prints these outside the page body, so all styles are inline. */
export const pdfHeader = `<style>#header{padding:0!important}</style><div style="-webkit-print-color-adjust:exact;width:100%;height:64px;background:#283746;color:#fff;font:20px ${FONT};display:flex;align-items:center;padding-left:42px">${brand}</div>`;
export const pdfFooter = `<div style="width:100%;margin:0 54px;padding-top:6px;border-top:1px solid #111;font:12px ${FONT};color:#1155cc;display:flex;justify-content:space-between"><span>${SITE}</span><span>${EMAIL}</span></div>`;

export function resumeHtml(r: ResumeContent, forScreen: boolean): string {
  const table = (rows: string[][]) => rows.map((cells) => `<tr>${cells.map((c, i) => `<td>${i === 0 ? `<b>${esc(c)}</b>` : esc(c)}</td>`).join('')}</tr>`).join('');
  const certs = r.certifications.map((c) => `<li>${c.url ? `<a href="${esc(c.url)}">${esc(c.name)}</a>` : esc(c.name)}</li>`).join('');
  const projects = r.projects
    .map((p) => `<li><b>Project Name:</b> ${esc(projectName(p))}<br><b>Role:</b> ${esc(p.role)}${p.description && `<br><b>Description:</b> ${esc(p.description)}`}
      ${p.responsibilities.length ? `<div class="label"><b>Responsibilities:</b></div>${list(p.responsibilities)}` : '<br>'}<b>Technologies:</b> ${esc(p.technologies.join(', '))}</li>`)
    .join('');
  const proposals = r.proposals.map((p) => `<p class="proposal"><b>${esc(p.requirement)}:</b> ${esc(p.text)}</p>`).join('');
  const samples = r.samples
    .map((s) => `<li><b>Sample project:</b> ${esc(s.name)}<br><b>What it would do:</b> ${esc(s.description)}
      ${s.features.length ? `<div class="label"><b>What we would build:</b></div>${list(s.features)}` : '<br>'}${s.technologies.length ? `<b>Suggested technologies:</b> ${esc(s.technologies.join(', '))}` : ''}</li>`)
    .join('');
  const facts = [['Experience', r.experience], ['Education', r.education]].filter(([, v]) => v).map(([k, v]) => `<p><b>${k}</b>: ${esc(v!)}</p>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(r.name)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff;color:#000;font:15px/1.5 ${FONT};overflow-wrap:break-word}
main{padding:${forScreen ? '24px 54px 32px' : '0'}}
h1,h2{font-size:16px;margin:0;break-after:avoid}h1{padding-bottom:7px;border-bottom:1px solid #111}
h2{margin:16px 0 12px;padding:6px 0;border:solid #111;border-width:1px 0}
.facts{padding-left:32px}.facts p{margin:8px 0}ul{margin:0;padding-left:42px}li{break-inside:avoid}
table{width:100%;border-collapse:collapse}td,th{border:1px solid #111;padding:5px 7px;text-align:left}tr{break-inside:avoid}.skills td:first-child{width:29%}.tools th:first-child{width:19%}.tools th:last-child{width:19%}.label{break-after:avoid}
.projects{padding-left:28px;margin:0}.projects>li{margin-bottom:14px;break-inside:auto}.projects>li::marker{font-weight:700}
p{margin:0 0 10px}.proposal{break-inside:avoid}a{color:#1155cc}.top{background:#283746;color:#fff;font-size:22px;padding:20px 54px}.end{margin:24px 54px;padding-top:8px;border-top:1px solid #111;color:#1155cc;display:flex;justify-content:space-between}
</style></head><body>${forScreen ? `<div class="top">${brand}</div>` : ''}<main>
<h1>${esc(r.name)} - ${esc(r.title)}</h1><div class="facts">${facts}</div>
${section('Synopsis', list(r.synopsis))}
${section('Certifications', certs && `<ul>${certs}</ul>`)}
${section('Technical Skills', r.skills.length ? `<table class="skills">${table(r.skills.map((s) => [s.group, s.items.join(', ')]))}</table>` : '')}
${section('AI Tools Experience', r.aiTools.length ? `<table class="tools"><thead><tr><th>AI Tool</th><th>How It's Used</th><th>Proficiency</th></tr></thead>${table(r.aiTools.map((t) => [t.name, t.usage, t.level]))}</table>` : '')}
${section('Projects', projects && `<ol class="projects">${projects}</ol>`)}
${section(PROPOSAL_TITLE, proposals && `<p class="label"><i>${PROPOSAL_NOTE}</i></p>${proposals}`)}
${section(SAMPLE_TITLE, samples && `<p class="label"><i>${SAMPLE_NOTE}</i></p><ol class="projects">${samples}</ol>`)}
</main>${forScreen ? `<div class="end"><span>${SITE}</span><span>${EMAIL}</span></div>` : ''}</body></html>`;
}
