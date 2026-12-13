'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

function historyFile() {
  return process.env.HISTORY_FILE || path.join(__dirname, '..', 'data', 'history.json');
}

// One queue for EVERY storage operation, so two requests never overlap on the file.
let queue = Promise.resolve();

function enqueue(task) {
  const result = queue.then(task);
  // The queue itself never stays rejected, so a failed task does not block later ones.
  queue = result.catch(() => {});
  return result;
}

function corruptedError(cause) {
  console.error('History file is corrupted:', cause);
  const err = new Error('History file is corrupted');
  err.code = 'HISTORY_CORRUPTED';
  return err;
}

// Read the file. Missing file -> []. Bad JSON or not an array -> HISTORY_CORRUPTED.
async function readFileNow() {
  let text;
  try {
    text = await fs.readFile(historyFile(), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw corruptedError(err);
  }
  if (!Array.isArray(data)) {
    throw corruptedError(new Error('JSON is not an array'));
  }
  return data;
}

async function writeFileNow(records) {
  const file = historyFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(records, null, 2), 'utf8');
}

// Oldest first, exactly as stored.
function readAll() {
  return enqueue(readFileNow);
}

function append(record) {
  return enqueue(async () => {
    const records = await readFileNow();
    records.push(record);
    await writeFileNow(records);
  });
}

// Does not read the file, so it also repairs a corrupted one.
function clear() {
  return enqueue(() => writeFileNow([]));
}

module.exports = { readAll, append, clear };
