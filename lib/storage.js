'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const DEFAULT_HISTORY_PATH = path.join(__dirname, '..', 'data', 'history.json');

let writeQueue = Promise.resolve();

/**
 * Reads all calculation records from history.json.
 * Returns [] if the file does not exist; throws if JSON is corrupted.
 *
 * @param {string} [filePath]
 * @returns {Promise<Array<object>>}
 */
async function readHistory(filePath = DEFAULT_HISTORY_PATH) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    if (raw.trim() === '') {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error('History data must be a JSON array');
    }
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    console.error('Failed to read history file:', err.message);
    throw err;
  }
}

/**
 * Appends a calculation record safely using a promise queue to prevent lost concurrent writes.
 *
 * @param {object} record
 * @param {string} [filePath]
 * @returns {Promise<object>}
 */
function appendHistory(record, filePath = DEFAULT_HISTORY_PATH) {
  const next = writeQueue.then(async () => {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const history = await readHistory(filePath);
    history.push(record);
    await fs.writeFile(filePath, JSON.stringify(history, null, 2) + '\n', 'utf8');
    return record;
  });

  // Keep queue alive even if a previous operation failed.
  writeQueue = next.catch(() => {});
  return next;
}

/**
 * Clears all calculation records in history.json.
 *
 * @param {string} [filePath]
 * @returns {Promise<void>}
 */
function clearHistory(filePath = DEFAULT_HISTORY_PATH) {
  const next = writeQueue.then(async () => {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, '[]\n', 'utf8');
  });

  writeQueue = next.catch(() => {});
  return next;
}

module.exports = {
  DEFAULT_HISTORY_PATH,
  readHistory,
  appendHistory,
  clearHistory,
};
