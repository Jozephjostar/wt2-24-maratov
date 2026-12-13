# WT2 Assignment 1 — Exhibition Capacity Calculator (Variant 24)

**Student:** Nursultan Maratov (`253161`)  
**Variant:** 24 — Museum and Art Gallery Catalog  
**Topic:** Server-Side Programming Fundamentals with Node.js (built-in `http`, `fs/promises`, `node:test`)

---

## How to Install and Run

Requirements: Node.js 24+ (no external runtime dependencies).

```bash
npm install
npm test
npm start
```

For development with auto-restart:

```bash
npm run dev
```

The server listens on `http://localhost:3000` by default.

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port the server listens on (`process.env.PORT`) |

See `.env.example` for reference.

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | Exhibition capacity calculator HTML form |
| `GET` | `/style.css` | Stylesheet |
| `POST` | `/calculate` | Validates form input (`application/x-www-form-urlencoded`), calculates capacity, saves history, returns 200 HTML result or 400 HTML error page (413 if > 10 KB) |
| `GET` | `/api/calculate` | Calculates capacity from query parameters (`hallArea`, `m2PerVisitor`, `openingHours`, `visitLength`) and returns JSON (200 or 400) |
| `GET` | `/api/history` | Returns saved calculations as JSON, newest first (`?limit=1..100`, default `20`) |
| `GET` | `/api/history.csv` | Exports calculation history as downloadable CSV (`history.csv`) |
| `DELETE` | `/api/history` | Clears `data/history.json` and returns `204 No Content` |
| `GET` | `/about` | Displays student name, student ID, variant number, and domain |

## Decisions

The calculator logic in `lib/calculator.js` is kept as a pure function with zero I/O or HTTP dependencies so it can be unit-tested directly with `node:test` and reused in Assignment 2. Server-side validation in `lib/validate.js` checks for blank strings before calling `Number()` so missing fields are never coerced to `0`, and returns all field errors together. Routing uses a `Map` of `"METHOD /path"` keys in `server.js`, allowing `404 Not Found` and `405 Method Not Allowed` (with the `Allow` header) to be handled in one place. Concurrent writes to `data/history.json` are serialized through a promise queue in `lib/storage.js` using `fs/promises` so no records are lost when requests arrive simultaneously.

## Screenshots

1. **Form page (`GET /`)**: *(insert screenshot)*
2. **Result page (`POST /calculate`)**: *(insert screenshot)*
3. **Validation error page (`400 Bad Request`)**: *(insert screenshot)*
4. **Postman / curl (`GET /api/calculate`)**: *(insert screenshot)*
