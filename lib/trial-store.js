import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { trialColumns } from '../public/trial-csv.js';

// Per-trial quality flag, then per-participant registration details.
// Participant_Email must stay the last column: the duplicate check reads it from the end of each line.
export const participantColumns = ['Age', 'Gender', 'Course', 'Sleep_Hours', 'Alertness'];
export const storedColumns = [...trialColumns, 'Tab_Interrupted', ...participantColumns, 'Participant_Email'];

const legacyHeader = trialColumns.join(',');
const emailOnlyHeader = legacyHeader + ',Participant_Email';
const header = storedColumns.join(',');
const addedBlanks = ',""'.repeat(1 + participantColumns.length);
const lineBreak = '\r\n';

function csvLine(values) {
  return values.map(value => {
    const raw = String(value);
    const safe = typeof value === 'string' && /^(?:[\s﻿]*[=+@'-]|[\t\r\n])/.test(raw)
      ? "'" + raw
      : raw;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(',');
}

// Returns the header and rows in the current column layout, upgrading older files in memory.
async function readTrialLines(file) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return { lines: [header], upgraded: false };
    throw error;
  }
  // An emptied file starts over with the current header.
  if (!text.replace(/^﻿/, '').trim()) return { lines: [header], upgraded: false };
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  while (lines.length > 1 && lines.at(-1) === '') lines.pop();
  const [first, ...rows] = lines;
  if (first === header) return { lines, upgraded: false };
  if (first === emailOnlyHeader) {
    // Insert the new blank columns just before the email cell (emails never contain commas).
    const moved = rows.map(line => {
      const cut = line.lastIndexOf(',');
      return line.slice(0, cut) + addedBlanks + line.slice(cut);
    });
    return { lines: [header, ...moved], upgraded: true };
  }
  if (first === legacyHeader) {
    return { lines: [header, ...rows.map(line => line + addedBlanks + ',""')], upgraded: true };
  }
  throw new Error('Existing trial CSV has an unexpected header');
}

function storedEmail(line) {
  // Email is the last CSV field and the accepted address format excludes commas and quotes.
  const finalCell = line.slice(line.lastIndexOf(',') + 1).trim();
  const unquoted = finalCell.startsWith('"') && finalCell.endsWith('"')
    ? finalCell.slice(1, -1)
    : finalCell;
  return unquoted.replace(/^'(?=[=+@'-])/, '').trim().toLowerCase();
}

export async function createTrialStore(directory) {
  const file = join(directory, 'orbit-courier-trials.csv');
  const pendingFile = join(directory, '.orbit-courier-trials.pending');
  await mkdir(directory, { recursive: true, mode: 0o700 });
  // Remove any uncommitted write left by a prior shutdown.
  await rm(pendingFile, { force: true });
  let queue = Promise.resolve();

  async function save(id, email, trials, participant) {
    const { lines } = await readTrialLines(file);
    const count = lines.filter(line => line.startsWith('"' + id + '",') || line.startsWith(id + ',')).length;
    if (count === trials.length) return;
    if (count) throw new Error('Existing trial CSV has an incomplete session');

    const [, ...existingTrials] = lines;
    if (existingTrials.some(line => storedEmail(line) === email)) return 'duplicate_email';

    const newRows = trials.map(row => csvLine([...row, ...participant, email]));
    const next = '﻿' + [header, ...existingTrials, ...newRows].join(lineBreak) + lineBreak;
    try {
      const pending = await open(pendingFile, 'wx', 0o600);
      try {
        await pending.writeFile(next, 'utf8');
        await pending.sync();
      } finally {
        await pending.close();
      }
      // Rename on the same filesystem so readers see either the old or complete new CSV.
      await rename(pendingFile, file);
    } finally {
      await rm(pendingFile, { force: true });
    }
  }

  const store = (id, email, trials, participant) => {
    const write = queue.then(() => save(id, email, trials, participant));
    queue = write.catch(() => {});
    return write;
  };
  // Early, advisory check used at registration. The authoritative check runs inside save().
  store.hasEmail = async email => {
    const { lines } = await readTrialLines(file);
    return lines.slice(1).some(line => storedEmail(line) === email);
  };
  return store;
}
