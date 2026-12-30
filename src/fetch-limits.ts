const AUDIT_FETCH_TIMEOUT_MS = 10_000;
export const DEFAULT_MAX_AUDIT_RESPONSE_BYTES = 5 * 1024 * 1024;
export const DEFAULT_MAX_METADATA_RESPONSE_BYTES = 256 * 1024;

type FetchInput = Parameters<typeof fetch>[0];
type FetchInit = Parameters<typeof fetch>[1];

interface FetchTextWithLimitsOptions {
  maxBytes: number;
  tooLargeErrorCode: string;
  /** Rejects a successful response that is not an HTML page. */
  notHtmlErrorCode?: string;
}

interface FetchTextWithLimitsResult {
  response: Response;
  text: string;
}

const HTML_TYPES = ["", "text/html", "application/xhtml+xml"];

function isHtml(response: Response): boolean {
  const type = response.headers.get("content-type") ?? "";
  return HTML_TYPES.includes(type.split(";")[0]!.trim().toLowerCase());
}

/** An unread body keeps its connection, and so the process, alive. */
function discardBody(response: Response): void {
  response.body?.cancel().catch(() => {});
}

async function readBoundedText(
  response: Response,
  { maxBytes, tooLargeErrorCode }: FetchTextWithLimitsOptions,
): Promise<string> {
  const body = response.body;
  if (!body) {
    return "";
  }

  const reader = body.getReader();
  const decoder = new TextDecoder();
  let received = 0;
  let text = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    received += value.byteLength;
    if (received > maxBytes) {
      await reader.cancel();
      throw new Error(`${tooLargeErrorCode}: exceeds ${maxBytes} bytes`);
    }

    text += decoder.decode(value, { stream: true });
  }

  text += decoder.decode();
  return text;
}

/** For callers that only need the status and headers; the body is discarded. */
export async function fetchWithTimeout(
  fetchFn: typeof fetch,
  input: FetchInput,
  init?: FetchInit,
): Promise<Response> {
  return runWithTimeout(async (signal) => {
    const response = await fetchFn(input, { ...init, signal });
    discardBody(response);
    return response;
  });
}

export async function fetchTextWithLimits(
  fetchFn: typeof fetch,
  input: FetchInput,
  init: FetchInit,
  options: FetchTextWithLimitsOptions,
): Promise<FetchTextWithLimitsResult> {
  return runWithTimeout(async (signal) => {
    const response = await fetchFn(input, { ...init, signal });
    if (!response.ok) {
      discardBody(response);
      return { response, text: "" };
    }

    if (options.notHtmlErrorCode && !isHtml(response)) {
      discardBody(response);
      throw new Error(options.notHtmlErrorCode);
    }

    return { response, text: await readBoundedText(response, options) };
  });
}

async function runWithTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort(
      new Error(`fetch_timeout: exceeded ${AUDIT_FETCH_TIMEOUT_MS}ms`),
    );
  }, AUDIT_FETCH_TIMEOUT_MS);

  try {
    return await operation(controller.signal);
  } finally {
    clearTimeout(timeout);
  }
}
