import { formatTrial } from '../public/trial-csv.js';

const conditions = new Map([
  ['Baseline 2667 ms', 2667],
  ['Odd/even 2667 ms', 2667],
  ['Odd/even 5333 ms', 5333]
]);
export const maxBody = 128 * 1024;
// Must match encodingMs and recallLimitMs in public/index.html.
const encodingMs = 2000;
const recallLimitMs = 10000;

function integer(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function singleLine(value, max) {
  return typeof value === 'string' && value.length > 0 && value.length <= max && !/[\r\n\x00]/.test(value);
}

function validDistractorLog(value, count, correct) {
  try {
    const prompts = JSON.parse(value);
    return Array.isArray(prompts) && prompts.length === count &&
      prompts.every(prompt => prompt &&
        (prompt.response === '' ? prompt.rt_ms === '' :
          ['odd', 'even'].includes(prompt.response) && integer(prompt.rt_ms, 0, Number.MAX_SAFE_INTEGER)) &&
        integer(prompt.correct, 0, 1)) &&
      prompts.reduce((sum, prompt) => sum + prompt.correct, 0) === correct;
  } catch {
    return false;
  }
}

function validTrial(row, id, index) {
  if (!Array.isArray(row) || row.length !== 24) return false;
  const set = Math.floor(index / 10) + 1;
  const size = set + 3;
  const maxPrompts = row[2] === 'Baseline 2667 ms' ? 0 : row[6] === 2667 ? 4 : 7;
  return row[0] === id && row[1] === index + 1 && conditions.has(row[2]) &&
    row[3] === 533 && row[4] === encodingMs && row[6] === conditions.get(row[2]) &&
    [row[5], row[7]].every(value => integer(value, 0, Number.MAX_SAFE_INTEGER)) &&
    integer(row[15], 0, recallLimitMs) &&
    [8, 9].every(column => singleLine(row[column], 256)) &&
    // Recalled pairs can be empty when time ran out before any word was placed.
    (row[10] === '' || singleLine(row[10], 256)) &&
    [11, 12, 13].every(column => integer(row[column], 0, size)) &&
    row[13] <= Math.min(row[11], row[12]) && row[14] === row[13] / size &&
    integer(row[16], 0, maxPrompts) && integer(row[17], 0, row[16]) &&
    singleLine(row[18], 4096) && validDistractorLog(row[18], row[16], row[17]) && integer(row[19], 0, 1) &&
    row[20] === 'STUDY' && row[21] === set && row[22] === size && row[23] === size;
}

function validSession(session) {
  const { id, rows, mode } = session ?? {};
  if (mode !== 'STUDY' || typeof id !== 'string' || !/^P-[0-9A-F]{32}$/.test(id) ||
      !Array.isArray(rows) || rows.length !== 30 ||
      !rows.every((row, index) => validTrial(row, id, index))) return false;
  return [...conditions.keys()].every(name => rows.filter(row => row[2] === name).length === 10);
}

const genders = ['Female', 'Male', 'Non-binary', 'Prefer not to say'];

// Registration details from the intake form, in the CSV's Age, Gender, Course, Sleep_Hours, Alertness order.
function participantDetails(session) {
  const { age, gender, course, sleep, alertness } = session;
  const courseText = typeof course === 'string' ? course.trim() : '';
  if (!integer(age, 18, 120) || !genders.includes(gender) ||
      !singleLine(courseText, 100) ||
      typeof sleep !== 'number' || !Number.isFinite(sleep) || sleep < 0 || sleep > 24 ||
      !integer(alertness, 1, 10)) return null;
  return [age, gender, courseText, Math.round(sleep * 10) / 10, alertness];
}

function normalizeEmail(value) {
  if (typeof value !== 'string') return '';
  const email = value.trim().toLowerCase();
  const addressPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:[.][a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/;
  return email.length <= 254 && addressPattern.test(email) ? email : '';
}

export async function handleSubmission(request, saveTrials) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return Response.json({ error: 'Cross-site submission' }, { status: 403 });
  }
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    return Response.json({ error: 'Expected JSON' }, { status: 415 });
  }
  if (Number(request.headers.get('content-length')) > maxBody) {
    return Response.json({ error: 'Submission too large' }, { status: 413 });
  }
  let session;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body) > maxBody) {
      return Response.json({ error: 'Submission too large' }, { status: 413 });
    }
    session = JSON.parse(body);
  } catch {
    return Response.json({ error: 'Invalid submission' }, { status: 400 });
  }
  if (!validSession(session)) {
    return Response.json({ error: 'Expected a complete, current study session' }, { status: 422 });
  }
  const { id, rows } = session;
  const email = normalizeEmail(session.email);
  if (!email) return Response.json({ error: 'Enter a valid email address' }, { status: 422 });
  const participant = participantDetails(session);
  if (!participant) return Response.json({ error: 'Registration details are missing or invalid' }, { status: 422 });
  try {
    // Each stored row: the 15 trial fields, then the trial's Tab_Interrupted flag (row[19]).
    const result = await saveTrials(id, email, rows.map(row => [...formatTrial(row), row[19]]), participant);
    if (result === 'duplicate_email') {
      return Response.json({ code: 'duplicate_email', error: 'A submission already exists for this email' }, { status: 409 });
    }
  } catch (error) {
    // Retries reuse the participant ID so a lost receipt does not create extra rows.
    console.error('Orbit Courier submission write failed:', error.name);
    return Response.json({ error: 'Study storage is temporarily unavailable' }, { status: 503 });
  }
  return Response.json({ ok: true, participantId: id });
}

// Registration-time check so a repeat participant is stopped before doing 30 trials.
export async function handleEmailCheck(request, store) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return Response.json({ error: 'Cross-site request' }, { status: 403 });
  }
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    return Response.json({ error: 'Expected JSON' }, { status: 415 });
  }
  let email;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body) > 1024) return Response.json({ error: 'Request too large' }, { status: 413 });
    email = normalizeEmail(JSON.parse(body)?.email);
  } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  if (!email) return Response.json({ error: 'Enter a valid email address' }, { status: 422 });
  try {
    return Response.json({ exists: await store.hasEmail(email) });
  } catch (error) {
    console.error('Orbit Courier email check failed:', error.name);
    return Response.json({ error: 'Study storage is temporarily unavailable' }, { status: 503 });
  }
}
