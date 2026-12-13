'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const { calculateExhibitionCapacity } = require('./lib/calculator');
const { validateExhibitionInput } = require('./lib/validate');
const { readHistory, appendHistory, clearHistory } = require('./lib/storage');
const { sendHtml, sendJson, parseQuery, readBody } = require('./lib/http-utils');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const FOOTER_TEXT = 'Nursultan Maratov · Student ID: 253161 · WT2 Variant 24';

/**
 * Escapes HTML special characters to prevent XSS in rendered templates.
 * @param {unknown} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Wraps page content in the shared site layout.
 * @param {string} title
 * @param {string} bodyHtml
 * @returns {string}
 */
function renderLayout(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="/style.css" />
</head>
<body>
  <header class="site-header">
    <div class="wrap header-row">
      <h1 class="site-title">Museum &amp; Art Gallery Catalog</h1>
      <nav class="nav">
        <a href="/">Calculator</a>
        <a href="/about">About</a>
        <a href="/api/history">History JSON</a>
        <a href="/api/history.csv">Export CSV</a>
      </nav>
    </div>
  </header>
  <main class="wrap">
    ${bodyHtml}
  </main>
  <footer class="site-footer">
    <div class="wrap">${FOOTER_TEXT}</div>
  </footer>
</body>
</html>`;
}

/**
 * Renders the 400 validation error page keeping the user's entered values.
 * @param {Record<string, string>} rawValues
 * @param {Record<string, string>} errors
 * @returns {string}
 */
function renderErrorFormPage(rawValues, errors) {
  const errorItems = Object.entries(errors)
    .map(([field, msg]) => `<li><strong>${escapeHtml(field)}:</strong> ${escapeHtml(msg)}</li>`)
    .join('');

  const m2Val = rawValues.m2PerVisitor ?? '4';

  const body = `
    <section class="card">
      <h2>Exhibition Capacity Calculator</h2>
      <div class="error-box" role="alert">
        <strong>Please fix the following validation errors:</strong>
        <ul>${errorItems}</ul>
      </div>
      <form action="/calculate" method="POST">
        <div class="form-grid">
          <div class="field">
            <label for="hallArea">Hall area (m²)</label>
            <input id="hallArea" name="hallArea" type="number" min="10" max="100000" step="any" required value="${escapeHtml(rawValues.hallArea)}" />
            <span class="hint">Range: 10 – 100,000 m²</span>
          </div>
          <div class="field">
            <label for="m2PerVisitor">m² per visitor</label>
            <input id="m2PerVisitor" name="m2PerVisitor" type="number" min="1" max="100" step="any" value="${escapeHtml(m2Val)}" />
            <span class="hint">Range: 1 – 100 (default: 4)</span>
          </div>
          <div class="field">
            <label for="openingHours">Opening hours (per day)</label>
            <input id="openingHours" name="openingHours" type="number" min="1" max="24" step="0.5" required value="${escapeHtml(rawValues.openingHours)}" />
            <span class="hint">Range: 1 – 24 hours</span>
          </div>
          <div class="field">
            <label for="visitLength">Visit length (minutes)</label>
            <input id="visitLength" name="visitLength" type="number" min="10" max="480" step="1" required value="${escapeHtml(rawValues.visitLength)}" />
            <span class="hint">Range: 10 – 480 minutes</span>
          </div>
        </div>
        <button class="btn" type="submit">Calculate Capacity</button>
      </form>
    </section>
  `;

  return renderLayout('Validation Error — Exhibition Capacity', body);
}

/**
 * Renders the 200 HTML result page with slot schedule and last 10 calculations.
 * @param {object} record
 * @param {Array<object>} recentHistory
 * @returns {string}
 */
function renderResultPage(record, recentHistory) {
  const { input, result } = record;
  const badgeClass = `badge badge-${escapeHtml(result.category)}`;

  const slotRows = result.slotSchedule
    .map(
      (s) => `<tr>
        <td>Slot ${s.slot}</td>
        <td>${escapeHtml(s.start)} – ${escapeHtml(s.end)}</td>
        <td>${s.capacity} visitors</td>
      </tr>`
    )
    .join('');

  const historyRows = recentHistory
    .map(
      (item) => `<tr>
        <td>${escapeHtml(item.createdAt)}</td>
        <td>${escapeHtml(item.input.hallArea)} m² / ${escapeHtml(item.input.m2PerVisitor)} m²</td>
        <td>${escapeHtml(item.input.openingHours)}h / ${escapeHtml(item.input.visitLength)}m</td>
        <td>${escapeHtml(item.result.maxVisitorsAtOnce)} at once · ${escapeHtml(item.result.visitorsPerDay)}/day</td>
        <td>${escapeHtml(item.result.categoryLabel)}</td>
      </tr>`
    )
    .join('');

  const body = `
    <section class="card">
      <h2>Exhibition Capacity Result</h2>
      <p>
        Category:
        <span class="${badgeClass}">${escapeHtml(result.categoryLabel)}</span>
      </p>

      <div class="metrics">
        <div class="metric">
          <div class="metric-label">Max visitors at once</div>
          <div class="metric-value">${result.maxVisitorsAtOnce}</div>
        </div>
        <div class="metric">
          <div class="metric-label">Time slots per day</div>
          <div class="metric-value">${result.slotsPerDay}</div>
        </div>
        <div class="metric">
          <div class="metric-label">Visitors per day</div>
          <div class="metric-value">${result.visitorsPerDay}</div>
        </div>
      </div>

      <p class="subtitle">
        Inputs: Hall area <strong>${input.hallArea} m²</strong>,
        Space per visitor <strong>${input.m2PerVisitor} m²</strong>,
        Opening hours <strong>${input.openingHours} h</strong>,
        Visit length <strong>${input.visitLength} min</strong>.
      </p>

      <div class="actions">
        <a class="btn" href="/">Calculate again</a>
        <a class="btn btn-secondary" href="#recent-calculations">Last 10 calculations</a>
      </div>
    </section>

    <section class="card">
      <h3>Daily Slot Schedule</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Slot</th><th>Time Window</th><th>Max Capacity</th></tr>
          </thead>
          <tbody>
            ${slotRows || '<tr><td colspan="3">No full slots fit in the opening hours.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card" id="recent-calculations">
      <h3>Last 10 Calculations</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Time</th><th>Area / Density</th><th>Hours / Visit</th><th>Capacity</th><th>Category</th></tr>
          </thead>
          <tbody>
            ${historyRows || '<tr><td colspan="5">No calculations recorded yet.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>
  `;

  return renderLayout('Result — Exhibition Capacity', body);
}

/**
 * Builds a calculation record and saves it to storage.
 * @param {{ hallArea: number, m2PerVisitor: number, openingHours: number, visitLength: number }} values
 * @returns {Promise<object>}
 */
async function createAndSaveRecord(values) {
  const result = calculateExhibitionCapacity(values);
  const record = {
    id: crypto.randomUUID(),
    input: values,
    result,
    createdAt: new Date().toISOString(),
  };
  await appendHistory(record);
  return record;
}

// Route table: Map<"METHOD /path", handler>
const routes = new Map([
  [
    'GET /',
    async (_req, res) => {
      const html = await fs.readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
      sendHtml(res, 200, html);
    },
  ],
  [
    'GET /style.css',
    async (_req, res) => {
      const css = await fs.readFile(path.join(PUBLIC_DIR, 'style.css'), 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
      res.end(css);
    },
  ],
  [
    'GET /about',
    async (_req, res) => {
      const body = `
        <section class="card">
          <h2>About This Application</h2>
          <ul>
            <li><strong>Student:</strong> Nursultan Maratov</li>
            <li><strong>Student ID:</strong> 253161</li>
            <li><strong>Variant:</strong> 24</li>
            <li><strong>Domain:</strong> Museum and Art Gallery Catalog (Exhibition Capacity Calculator)</li>
          </ul>
          <a class="btn" href="/">Back to Calculator</a>
        </section>
      `;
      sendHtml(res, 200, renderLayout('About — Variant 24', body));
    },
  ],
  [
    'POST /calculate',
    async (req, res) => {
      let rawBody;
      try {
        rawBody = await readBody(req);
      } catch (err) {
        if (err.statusCode === 413) {
          sendHtml(
            res,
            413,
            renderLayout(
              '413 Payload Too Large',
              '<section class="card"><h2>413 Payload Too Large</h2><p>Request body exceeds the 10 KB limit.</p><a class="btn" href="/">Back</a></section>'
            )
          );
          return;
        }
        throw err;
      }

      const params = new URLSearchParams(rawBody);
      const rawValues = {
        hallArea: params.get('hallArea') ?? '',
        m2PerVisitor: params.get('m2PerVisitor') ?? '',
        openingHours: params.get('openingHours') ?? '',
        visitLength: params.get('visitLength') ?? '',
      };

      const validation = validateExhibitionInput(rawValues);
      if (!validation.ok) {
        sendHtml(res, 400, renderErrorFormPage(rawValues, validation.errors));
        return;
      }

      const record = await createAndSaveRecord(validation.values);
      const history = await readHistory();
      const recent10 = [...history].reverse().slice(0, 10);
      sendHtml(res, 200, renderResultPage(record, recent10));
    },
  ],
  [
    'GET /api/calculate',
    async (_req, res, query) => {
      const rawValues = {
        hallArea: query.get('hallArea') ?? undefined,
        m2PerVisitor: query.get('m2PerVisitor') ?? undefined,
        openingHours: query.get('openingHours') ?? undefined,
        visitLength: query.get('visitLength') ?? undefined,
      };

      const validation = validateExhibitionInput(rawValues);
      if (!validation.ok) {
        sendJson(res, 400, {
          error: 'ValidationError',
          details: validation.errors,
        });
        return;
      }

      const record = await createAndSaveRecord(validation.values);
      sendJson(res, 200, {
        input: record.input,
        result: record.result,
        calculatedAt: record.createdAt,
      });
    },
  ],
  [
    'GET /api/history',
    async (_req, res, query) => {
      const rawLimit = query.get('limit');
      let limit = 20;

      if (rawLimit !== null && rawLimit !== '') {
        const parsed = Number(rawLimit);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
          sendJson(res, 400, {
            error: 'ValidationError',
            details: { limit: 'limit must be an integer between 1 and 100' },
          });
          return;
        }
        limit = parsed;
      }

      const history = await readHistory();
      const newestFirst = [...history].reverse().slice(0, limit);
      sendJson(res, 200, newestFirst);
    },
  ],
  [
    'GET /api/history.csv',
    async (_req, res) => {
      const history = await readHistory();
      const header = 'id,createdAt,hallArea,m2PerVisitor,openingHours,visitLength,maxVisitorsAtOnce,slotsPerDay,visitorsPerDay,category';
      const rows = [...history].reverse().map((item) =>
        [
          item.id,
          item.createdAt,
          item.input?.hallArea ?? '',
          item.input?.m2PerVisitor ?? '',
          item.input?.openingHours ?? '',
          item.input?.visitLength ?? '',
          item.result?.maxVisitorsAtOnce ?? '',
          item.result?.slotsPerDay ?? '',
          item.result?.visitorsPerDay ?? '',
          item.result?.category ?? '',
        ].join(',')
      );

      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="history.csv"',
      });
      res.end([header, ...rows].join('\n') + '\n');
    },
  ],
  [
    'DELETE /api/history',
    async (_req, res) => {
      await clearHistory();
      res.writeHead(204);
      res.end();
    },
  ],
]);

/**
 * Finds all HTTP methods allowed for a given pathname from the route table.
 * @param {string} pathname
 * @returns {string[]}
 */
function getAllowedMethods(pathname) {
  const allowed = [];
  for (const key of routes.keys()) {
    const [method, routePath] = key.split(' ');
    if (routePath === pathname) {
      allowed.push(method);
    }
  }
  return allowed;
}

const server = http.createServer(async (req, res) => {
  const startNs = process.hrtime.bigint();
  const method = req.method || 'GET';
  const { pathname, query } = parseQuery(req.url);

  res.on('finish', () => {
    const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    console.log(`${new Date().toISOString()} ${method} ${pathname} ${res.statusCode} ${elapsedMs.toFixed(1)}ms`);
  });

  try {
    const handler = routes.get(`${method} ${pathname}`);
    if (handler) {
      await handler(req, res, query);
      return;
    }

    const allowed = getAllowedMethods(pathname);
    if (allowed.length > 0) {
      const allowHeader = allowed.join(', ');
      if (pathname.startsWith('/api/')) {
        sendJson(res, 405, { error: 'Method Not Allowed', allow: allowed }, { Allow: allowHeader });
      } else {
        sendHtml(
          res,
          405,
          renderLayout(
            '405 Method Not Allowed',
            `<section class="card"><h2>405 Method Not Allowed</h2><p>Allowed methods: ${escapeHtml(allowHeader)}</p><a class="btn" href="/">Back</a></section>`
          ),
          { Allow: allowHeader }
        );
      }
      return;
    }

    if (pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: 'Not Found' });
    } else {
      sendHtml(
        res,
        404,
        renderLayout(
          '404 Not Found',
          '<section class="card"><h2>404 Not Found</h2><p>The requested page does not exist.</p><a class="btn" href="/">Back to Calculator</a></section>'
        )
      );
    }
  } catch (err) {
    console.error('Unhandled server error:', err);
    if (!res.headersSent) {
      if (pathname.startsWith('/api/')) {
        sendJson(res, 500, { error: 'Internal Server Error' });
      } else {
        sendHtml(
          res,
          500,
          renderLayout(
            '500 Internal Server Error',
            '<section class="card"><h2>500 Internal Server Error</h2><p>Something went wrong on the server.</p><a class="btn" href="/">Back</a></section>'
          )
        );
      }
    }
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

module.exports = { server };
