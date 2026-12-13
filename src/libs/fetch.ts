/* global Buffer, RequestInit */

import protobuf from 'protobufjs';

const { parse: parseProto } = protobuf;

export type WebviewFetchOptions = {
  waitForSelector?: string;
  timeoutMs?: number;
  settleMs?: number;
  userAgent?: string;
};

export type WebviewFetchResult = {
  ok: boolean;
  html: string;
};

export async function fetchViaWebview(
  url: string,
  options?: WebviewFetchOptions,
): Promise<WebviewFetchResult> {
  if (typeof window === 'undefined') {
    return { ok: false, html: '' };
  }
  try {
    const res = await fetch(`${window.location.origin}/webview-fetch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, ...options }),
    });
    if (!res.ok) {
      return { ok: false, html: '' };
    }
    const data = (await res.json()) as Partial<WebviewFetchResult>;
    return {
      ok: Boolean(data.ok && data.html),
      html: data.html || '',
    };
  } catch {
    return { ok: false, html: '' };
  }
}

export type FetchInit = {
  headers?: Record<string, string | undefined> | Headers;
  method?: string;
  body?: FormData | string;
  signal?: AbortSignal;
  [x: string]:
    | string
    | Record<string, string | undefined>
    | undefined
    | FormData
    | Headers
    | AbortSignal;
};

const makeInit = async (init?: FetchInit) => {
  const defaultHeaders: Record<string, string> = {
    'Connection': 'keep-alive',
    'Accept': '*/*',
    'Accept-Language': '*',
    'Sec-Fetch-Mode': 'cors',
    'Accept-Encoding': 'gzip, deflate',
    ...(typeof window === 'undefined'
      ? {
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
        }
      : {}),
  };
  if (init?.headers) {
    if (init.headers instanceof Headers) {
      for (const [name, value] of Object.entries(defaultHeaders)) {
        if (!init.headers.get(name)) init.headers.set(name, value);
      }
    } else {
      init.headers = {
        ...defaultHeaders,
        ...init.headers,
      };
    }
  } else {
    init = {
      ...init,
      headers: defaultHeaders,
    };
  }
  return init;
};

// Retry once on a transport-level failure (DNS/connect/reset). HTTP error
// statuses are returned untouched so callers keep their own handling.
const fetchRetry = async (url: string, init?: FetchInit) => {
  try {
    return await fetch(url, init as RequestInit);
  } catch (error) {
    if ((init?.signal as AbortSignal | undefined)?.aborted) throw error;
    return await fetch(url, init as RequestInit);
  }
};

export async function fetchApi(url: string, init?: FetchInit) {
  init = await makeInit(init);
  return await fetchRetry(url, init);
}

export const fetchFile = async function (url: string, init?: FetchInit) {
  init = await makeInit(init);
  try {
    const res = await fetch(url, init as RequestInit);
    if (!res.ok) return '';
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer).toString('base64');
  } catch {
    return '';
  }
};

export const fetchText = async function (
  url: string,
  init?: FetchInit,
  encoding?: string,
): Promise<string> {
  init = await makeInit(init);
  try {
    const res = await fetch(url, init as RequestInit);
    if (!res.ok) return '';
    const arrayBuffer = await res.arrayBuffer();
    const decoder = new TextDecoder(encoding);
    return decoder.decode(arrayBuffer);
  } catch {
    return '';
  }
};

type ProtoRequestInit = {
  proto: string;
  requestType: string;
  requestData?: Record<string, unknown>;
  responseType: string;
};

const BYTE_MARK = BigInt((1 << 8) - 1);

export const fetchProto = async function <ReturnType>(
  protoInit: ProtoRequestInit,
  url: string,
  init?: FetchInit,
) {
  const protoRoot = parseProto(protoInit.proto).root;
  const RequestMessage = protoRoot.lookupType(protoInit.requestType);
  if (RequestMessage.verify(protoInit.requestData || {})) {
    throw new Error('Invalid Proto');
  }
  const encodedRequest = RequestMessage.encode(
    protoInit.requestData || {},
  ).finish();
  const requestLength = BigInt(encodedRequest.length);
  const headers = new Uint8Array(
    Array(5)
      .fill(0)
      .map((v, idx) => {
        if (idx === 0) return 0;
        return Number((requestLength >> BigInt(8 * (5 - idx - 1))) & BYTE_MARK);
      }),
  );
  init = await makeInit(init);
  const bodyArray = new Uint8Array(headers.length + encodedRequest.length);
  bodyArray.set(headers, 0);
  bodyArray.set(encodedRequest, headers.length);
  return fetch(url, {
    method: 'POST',
    ...init,
    body: bodyArray,
  } as RequestInit)
    .then(r => r.arrayBuffer())
    .then(arr => {
      const payload = new Uint8Array(arr);
      const length = Number(
        BigInt(payload[1] << 24) |
          BigInt(payload[2] << 16) |
          BigInt(payload[3] << 8) |
          BigInt(payload[4]),
      );
      const ResponseMessage = protoRoot.lookupType(protoInit.responseType);
      return ResponseMessage.decode(payload.slice(5, 5 + length));
    }) as ReturnType;
};
