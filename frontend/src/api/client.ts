export type AuthorizedFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
const REQUEST_TIMEOUT_MS = 15000;

export class ApiError extends Error {
  status: number;
  payload?: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let payload: unknown;
  let message = `${response.status} ${response.statusText}`;

  try {
    payload = await response.json();
    if (payload && typeof payload === 'object') {
      const detail = (payload as { detail?: unknown }).detail;
      if (typeof detail === 'string' && detail.trim()) {
        message = detail;
      } else if (Array.isArray(detail) && detail.length > 0) {
        message = String(detail[0]);
      }
    }
  } catch {
    // Keep default message.
  }

  return new ApiError(message, response.status, payload);
}

async function requestWithTimeout(
  authorizedFetch: AuthorizedFetch,
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const upstreamSignal = init?.signal;
  const abortFromUpstream = () => controller.abort();
  if (upstreamSignal) {
    if (upstreamSignal.aborted) {
      controller.abort();
    } else {
      upstreamSignal.addEventListener('abort', abortFromUpstream, { once: true });
    }
  }

  try {
    return await authorizedFetch(input, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError("So'rov vaqti tugadi. Internet/tunnelni tekshiring.", 408);
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
    if (upstreamSignal) {
      upstreamSignal.removeEventListener('abort', abortFromUpstream);
    }
  }
}

export async function apiJson<T>(
  authorizedFetch: AuthorizedFetch,
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<T> {
  const response = await requestWithTimeout(authorizedFetch, input, init);
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return response.json() as Promise<T>;
}

function getFilenameFromDisposition(contentDisposition: string | null): string | null {
  if (!contentDisposition) return null;
  const filenameStar = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
  if (filenameStar?.[1]) {
    try {
      return decodeURIComponent(filenameStar[1]);
    } catch {
      return filenameStar[1];
    }
  }

  const filename = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return filename?.[1] ?? null;
}

export async function apiDownload(
  authorizedFetch: AuthorizedFetch,
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<{ filename: string | null; blob: Blob }> {
  const response = await requestWithTimeout(authorizedFetch, input, init);
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const blob = await response.blob();
  const filename = getFilenameFromDisposition(response.headers.get('content-disposition'));
  return { filename, blob };
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
