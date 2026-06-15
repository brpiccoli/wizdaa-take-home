const { TextDecoder, TextEncoder } = require('node:util');
const { Blob } = require('node:buffer');
const { ReadableStream, TransformStream, WritableStream } = require('node:stream/web');

Object.assign(globalThis, {
  TextDecoder,
  TextEncoder,
  Blob,
  ReadableStream,
  TransformStream,
  WritableStream,
});

class BroadcastChannel {
  constructor() {}
  postMessage() {}
  close() {}
  addEventListener() {}
  removeEventListener() {}
}

Object.assign(globalThis, { BroadcastChannel });

const { fetch, Headers, FormData, Request, Response } = require('undici');

Object.assign(globalThis, {
  fetch,
  Headers,
  FormData,
  Request,
  Response,
});
