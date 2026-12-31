import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';
import { JD_LIMIT } from '@resume/shared';
import { HttpError } from './http.ts';

/** Text of an uploaded job description or developer document. The type is read from the file itself, not its name. */
export async function readJdFile(file: Buffer): Promise<string> {
  let text: string;
  try {
    if (file.subarray(0, 5).toString('latin1') === '%PDF-') {
      text = (await extractText(await getDocumentProxy(new Uint8Array(file)), { mergePages: true })).text;
    } else if (file.subarray(0, 2).toString('latin1') === 'PK') {
      text = (await mammoth.extractRawText({ buffer: file })).value;
    } else {
      throw new HttpError(400, 'Upload a PDF or DOCX file');
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'That file could not be opened. Paste the text instead.');
  }
  // Page footers would otherwise land in the middle of a sentence.
  text = text.normalize('NFKC').split('\n').filter((l) => !/^www\.\S+\s+(\S+@\S+|\d+\s*\/\s*\d+)$/.test(l.trim())).join('\n');
  text = text.replace(/\n{3,}/g, '\n\n').trim();
  if (!text) throw new HttpError(400, 'No text was found in that file. It may be a scan, so paste the text instead.');
  if (text.length > JD_LIMIT) throw new HttpError(400, 'That file is too long. Paste only the parts you need.');
  return text;
}
