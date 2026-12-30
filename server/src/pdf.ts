import { chromium } from 'playwright-core';
import type { Browser } from 'playwright-core';
import type { ResumeContent } from '@resume/shared';
import { HttpError } from './http.ts';
import { pdfFooter, pdfHeader, resumeHtml } from './resumeHtml.ts';

/** Uses the Edge or Chrome already on the computer, or the one named in PDF_BROWSER_PATH. */
async function launch(): Promise<Browser> {
  const executablePath = process.env.PDF_BROWSER_PATH;
  const options = executablePath ? [{ executablePath }] : [{ channel: 'msedge' }, { channel: 'chrome' }];
  for (const option of options) {
    try {
      return await chromium.launch(option);
    } catch (err) {
      console.error('Could not start a browser for PDF export:', (err as Error).message.split('\n')[0]);
    }
  }
  throw new HttpError(503, 'PDF export needs Microsoft Edge or Google Chrome on the server. DOCX still works.');
}

export async function toPdf(content: ResumeContent): Promise<Buffer> {
  const browser = await launch();
  try {
    const page = await (await browser.newContext({ javaScriptEnabled: false, offline: true })).newPage();
    await page.setContent(resumeHtml(content, false));
    return await page.pdf({
      format: 'Letter', printBackground: true, displayHeaderFooter: true, headerTemplate: pdfHeader, footerTemplate: pdfFooter,
      margin: { top: '88px', bottom: '64px', left: '54px', right: '54px' },
    });
  } finally {
    await browser.close();
  }
}
