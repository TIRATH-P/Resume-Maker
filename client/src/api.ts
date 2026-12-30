export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const OFFLINE = 'Could not reach the server. Check that it is running.';

async function send(path: string, init: RequestInit): Promise<Response> {
  const res = await fetch(`/api${path}`, init).catch(() => {
    throw new ApiError(0, OFFLINE);
  });
  if (!res.ok) throw new ApiError(res.status, (await res.json().catch(() => null))?.error ?? OFFLINE);
  return res;
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await send(path, body === undefined ? { method } : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return res.status === 204 ? (undefined as T) : res.json();
}

export const sendFile = async <T>(path: string, file: File): Promise<T> =>
  (await send(path, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file })).json();

export async function download(path: string, fileName: string): Promise<void> {
  const url = URL.createObjectURL(await (await send(path, {})).blob());
  const link = Object.assign(document.createElement('a'), { href: url, download: fileName });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
