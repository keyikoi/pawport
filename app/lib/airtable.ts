import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const AIRLINE_TABLE = 'airline-policies';

export interface AirtableRecord {
  id: string;
  fields: Record<string, unknown>;
}

interface AirtableListResponse {
  records: AirtableRecord[];
  offset?: string;
}

export function loadDotEnv() {
  const candidates = [resolve(__dirname, '..', '.env'), resolve(__dirname, '..', '..', '.env')];
  const envPath = candidates.find((path) => existsSync(path));
  if (!envPath) return;
  const text = readFileSync(envPath, 'utf8');
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

export function readAirtableEnv(): { token: string; baseId: string } {
  const token = process.env.AIRTABLE_TOKEN;
  const baseId = process.env.AIRTABLE_BASE_ID;
  if (!token) throw new Error('AIRTABLE_TOKEN env var 未设置');
  if (!baseId) throw new Error('AIRTABLE_BASE_ID env var 未设置');
  return { token, baseId };
}

export async function fetchAllRecords(
  baseId: string,
  token: string,
  table: string = AIRLINE_TABLE,
): Promise<AirtableRecord[]> {
  const all: AirtableRecord[] = [];
  let offset: string | undefined;

  do {
    const url = new URL(`https://api.airtable.com/v0/${baseId}/${encodeURIComponent(table)}`);
    if (offset) url.searchParams.set('offset', offset);
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Airtable API ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as AirtableListResponse;
    all.push(...data.records);
    offset = data.offset;
  } while (offset);

  return all;
}
