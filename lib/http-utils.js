'use strict';

const MAX_BODY_BYTES = 10 * 1024; // 10 KB

/**
 * Sends an HTML response with proper Content-Type.
 * @param {import('node:http').ServerResponse} res
 * @param {number} statusCode
 * @param {string} html
 * @param {Record<string, string>} [extraHeaders]
 */
function sendHtml(res, statusCode, html, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    ...extraHeaders,
  });
  res.end(html);
}

/**
 * Sends a JSON response with proper Content-Type.
 * @param {import('node:http').ServerResponse} res
 * @param {number} statusCode
 * @param {unknown} data
 * @param {Record<string, string>} [extraHeaders]
 */
function sendJson(res, statusCode, data, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data, null, 2));
}

/**
 * Parses URL pathname and query parameters using the WHATWG URL API.
 * @param {string} reqUrl
 * @returns {{ pathname: string, query: URLSearchParams }}
 */
function parseQuery(reqUrl) {
  const url = new URL(reqUrl || '/', 'http://localhost');
  return {
    pathname: url.pathname,
    query: url.searchParams,
  };
}

/**
 * Reads a streamed request body up to maxBytes (default 10 KB).
 * Rejects with statusCode 413 if the payload exceeds the limit.
 *
 * @param {import('node:http').IncomingMessage} req
 * @param {number} [maxBytes]
 * @returns {Promise<string>}
 */
async function readBody(req, maxBytes = MAX_BODY_BYTES) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > maxBytes) {
      const err = new Error('Payload Too Large');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }

  return Buffer.concat(chunks).toString('utf8');
}

module.exports = {
  MAX_BODY_BYTES,
  sendHtml,
  sendJson,
  parseQuery,
  readBody,
};
