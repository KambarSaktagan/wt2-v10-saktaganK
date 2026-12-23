'use strict';

// Data access only: reads and writes the courses JSON file.
// No req/res, no validation, no business rules.

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

// Resolved on every call, so tests can point COURSES_DATA_FILE at a temporary copy.
function dataFile() {
  return process.env.COURSES_DATA_FILE || path.join(__dirname, '..', 'data', 'courses.json');
}

// One promise queue for EVERY file operation, so two requests never overlap on the file
// and a write never works on stale data (no lost updates).
let queue = Promise.resolve();

function enqueue(task) {
  const result = queue.then(task);
  // Keep the queue itself alive after a failed task.
  queue = result.catch(() => {});
  return result;
}

async function readFileNow() {
  let text;
  try {
    text = await fs.readFile(dataFile(), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
  const data = JSON.parse(text);
  if (!Array.isArray(data)) {
    throw new Error(`Courses data file is not a JSON array: ${dataFile()}`);
  }
  return data;
}

async function writeFileNow(records) {
  const file = dataFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(records, null, 2) + '\n', 'utf8');
}

function findAll() {
  return enqueue(readFileNow);
}

async function findById(id) {
  const records = await findAll();
  return records.find((record) => record.id === id) || null;
}

// `beforeWrite(records)` runs inside the queue with the freshest data.
// The service uses it for rules that must be checked atomically (unique code).
// If it throws, nothing is written.
function create(data, { beforeWrite } = {}) {
  return enqueue(async () => {
    const records = await readFileNow();
    if (beforeWrite) {
      await beforeWrite(records);
    }
    const now = new Date().toISOString();
    const record = { id: crypto.randomUUID(), ...data, createdAt: now, updatedAt: now };
    records.push(record);
    await writeFileNow(records);
    return record;
  });
}

// Returns the updated record, or null when the id does not exist.
function update(id, data, { beforeWrite } = {}) {
  return enqueue(async () => {
    const records = await readFileNow();
    const index = records.findIndex((record) => record.id === id);
    if (index === -1) {
      return null;
    }
    if (beforeWrite) {
      await beforeWrite(records);
    }
    const current = records[index];
    const record = {
      ...current,
      ...data,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
    };
    records[index] = record;
    await writeFileNow(records);
    return record;
  });
}

// Returns the removed record, or null when the id does not exist.
function remove(id) {
  return enqueue(async () => {
    const records = await readFileNow();
    const index = records.findIndex((record) => record.id === id);
    if (index === -1) {
      return null;
    }
    const [removed] = records.splice(index, 1);
    await writeFileNow(records);
    return removed;
  });
}

module.exports = { dataFile, findAll, findById, create, update, remove };
