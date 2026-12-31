import { AlignmentType, BorderStyle, Document, ExternalHyperlink, Footer, Header, LevelFormat, Packer, Paragraph, ShadingType, TabStopType, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import type { ParagraphChild } from 'docx';
import type { ResumeContent } from '@resume/shared';
import { EMAIL, PROPOSAL_NOTE, PROPOSAL_TITLE, SAMPLE_NOTE, SAMPLE_TITLE, SITE, projectName } from './resumeHtml.ts';

// Word measures in twentieths of a point. The page is US Letter with 0.75 inch side margins.
const WIDTH = 12240 - 2 * 1080;
const line = { style: BorderStyle.SINGLE, size: 6, color: '111111', space: 4 };
const link = (text: string, url: string) => new ExternalHyperlink({ link: url, children: [new TextRun({ text, color: '1155CC', underline: {} })] });
const heading = (text: string, first = false) =>
  new Paragraph({
    spacing: { before: first ? 0 : 260, after: 160 }, keepNext: true,
    border: first ? { bottom: line } : { top: line, bottom: line }, children: [new TextRun({ text, bold: true, size: 24 })],
  });
const bullet = (children: ParagraphChild[], level = 0) => new Paragraph({ numbering: { reference: 'bullets', level }, children });
const labelled = (label: string, text: string) =>
  new Paragraph({ indent: { left: 420 }, keepNext: text === '', children: [new TextRun({ text: `${label}: `, bold: true }), new TextRun(text)] });

function table(widths: number[], rows: string[][], head?: string[]): Table {
  const sizes = widths.map((w) => Math.round(WIDTH * w));
  const row = (cells: string[], bold: (i: number) => boolean, tableHeader = false) =>
    new TableRow({
      cantSplit: true, tableHeader,
      children: cells.map((text, i) => new TableCell({
        width: { size: sizes[i]!, type: WidthType.DXA }, margins: { top: 60, bottom: 60, left: 100, right: 100 },
        children: [new Paragraph({ children: [new TextRun({ text, bold: bold(i) })] })],
      })),
    });
  return new Table({
    width: { size: WIDTH, type: WidthType.DXA }, columnWidths: sizes,
    rows: [...(head ? [row(head, () => true, true)] : []), ...rows.map((r) => row(r, (i) => i === 0))],
  });
}

export async function toDocx(r: ResumeContent): Promise<Buffer> {
  const body: (Paragraph | Table)[] = [heading(`${r.name} - ${r.title}`, true)];
  if (r.experience) body.push(labelled('Experience', r.experience));
  if (r.education) body.push(labelled('Education', r.education));
  if (r.synopsis.length) body.push(heading('Synopsis'), ...r.synopsis.map((s) => bullet([new TextRun(s)])));
  if (r.certifications.length) body.push(heading('Certifications'), ...r.certifications.map((c) => bullet([c.url ? link(c.name, c.url) : new TextRun(c.name)])));
  if (r.skills.length) body.push(heading('Technical Skills'), table([0.29, 0.71], r.skills.map((s) => [s.group, s.items.join(', ')])));
  if (r.aiTools.length) body.push(heading('AI Tools Experience'), table([0.2, 0.62, 0.18], r.aiTools.map((t) => [t.name, t.usage, t.level]), ['AI Tool', "How It's Used", 'Proficiency']));
  if (r.projects.length) body.push(heading('Projects'));
  for (const p of r.projects) {
    body.push(new Paragraph({ numbering: { reference: 'projects', level: 0 }, spacing: { before: 160 }, keepNext: true, children: [new TextRun({ text: 'Project Name: ', bold: true }), new TextRun(projectName(p))] }));
    body.push(labelled('Role', p.role), ...(p.description ? [labelled('Description', p.description)] : []));
    if (p.responsibilities.length) body.push(labelled('Responsibilities', ''), ...p.responsibilities.map((x) => bullet([new TextRun(x)], 1)));
    body.push(labelled('Technologies', p.technologies.join(', ')));
  }
  if (r.proposals.length) {
    body.push(heading(PROPOSAL_TITLE), new Paragraph({ keepNext: true, spacing: { after: 160 }, children: [new TextRun({ text: PROPOSAL_NOTE, italics: true })] }));
    for (const p of r.proposals) body.push(new Paragraph({ spacing: { after: 160 }, children: [new TextRun({ text: `${p.requirement}: `, bold: true }), new TextRun(p.text)] }));
  }
  if (r.samples.length) {
    body.push(heading(SAMPLE_TITLE), new Paragraph({ keepNext: true, spacing: { after: 160 }, children: [new TextRun({ text: SAMPLE_NOTE, italics: true })] }));
    for (const s of r.samples) {
      body.push(new Paragraph({ numbering: { reference: 'projects', level: 0, instance: 1 }, spacing: { before: 160 }, keepNext: true, children: [new TextRun({ text: 'Sample project: ', bold: true }), new TextRun(s.name)] }));
      body.push(labelled('What it would do', s.description));
      if (s.features.length) body.push(labelled('What we would build', ''), ...s.features.map((x) => bullet([new TextRun(x)], 1)));
      if (s.technologies.length) body.push(labelled('Suggested technologies', s.technologies.join(', ')));
    }
  }
  const level = (n: number, left: number) => ({ level: n, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left, hanging: 280 } } } });
  const navy = { type: ShadingType.CLEAR, color: 'auto', fill: '283746' };
  const doc = new Document({
    creator: 'Manektech', title: `${r.name} - ${r.title}`,
    styles: { default: { document: { run: { font: 'Calibri', size: 22 }, paragraph: { spacing: { line: 276 } } } } },
    numbering: { config: [
      { reference: 'bullets', levels: [level(0, 560), level(1, 980)] },
      { reference: 'projects', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { run: { bold: true }, paragraph: { indent: { left: 420, hanging: 420 } } } }] },
    ] },
    sections: [{
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1500, bottom: 1100, left: 1080, right: 1080, header: 0, footer: 400 } } },
      headers: { default: new Header({ children: [new Paragraph({
        shading: navy, indent: { left: -1080, right: -1080, firstLine: 700 }, spacing: { before: 0, after: 200, line: 900 },
        children: [new TextRun({ text: ' mt ', bold: true, color: 'FFFFFF', size: 30, shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'D9232E' } }), new TextRun({ text: '  Manektech', color: 'FFFFFF', size: 30 })],
      })] }) },
      footers: { default: new Footer({ children: [new Paragraph({
        border: { top: line }, tabStops: [{ type: TabStopType.RIGHT, position: WIDTH }],
        children: [link(SITE, `https://${SITE}`), new TextRun('\t'), link(EMAIL, `mailto:${EMAIL}`)],
      })] }) },
      children: body,
    }],
  });
  return Packer.toBuffer(doc);
}
