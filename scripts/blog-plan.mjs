import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(path.join(root, 'site.config.json'), 'utf8'));
const statePath = path.join(root, 'blog/editorial-state.json');
const state = JSON.parse(await readFile(statePath, 'utf8'));
const override = process.argv.find(argument => argument.startsWith('--today='))?.slice(8);

function todayInTimezone(timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseDate(value, label) {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
    throw new Error(`${label} must use YYYY-MM-DD.`);
  }
  return new Date(`${value}T00:00:00Z`);
}

function addDays(date, days) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

const today = override ?? todayInTimezone(config.editorial.timezone);
const todayDate = parseDate(today, '--today');
const lastDate = state.lastGeneratedAt ? parseDate(state.lastGeneratedAt, 'lastGeneratedAt') : null;
const daysSinceGeneration = lastDate
  ? Math.max(0, Math.floor((todayDate.getTime() - lastDate.getTime()) / 86_400_000))
  : null;
const dueCount =
  daysSinceGeneration === null
    ? config.editorial.minimumPerBatch
    : daysSinceGeneration === 0
      ? 0
      : Math.max(
          config.editorial.minimumPerBatch,
          Math.ceil((daysSinceGeneration / 7) * config.editorial.postsPerWeek),
        );

const suggestedDates = [];
if (dueCount > 0) {
  const start = lastDate ? addDays(lastDate, 1) : todayDate;
  const span = Math.max(daysSinceGeneration ?? 7, 7);
  for (let index = 1; index <= dueCount; index += 1) {
    const offset = Math.round((index * span) / (dueCount + 1));
    suggestedDates.push(formatDate(addDays(start, offset)));
  }
}

const plan = {
  today,
  timezone: config.editorial.timezone,
  daysSinceGeneration,
  dueCount,
  suggestedDates,
  publishing: 'manual review and deployment; this command does not publish or create article text',
};

if (process.argv.includes('--record') && dueCount > 0) {
  state.lastGeneratedAt = today;
  state.lastBatchSlugs = [];
  await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`);
  plan.recorded = true;
}

console.log(JSON.stringify(plan, null, 2));
