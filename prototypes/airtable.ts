// Airtable 公用工具：自动读项目根 .env + 拉表全部行
// fixture-from-airtable.ts 和 ai-change-detector.ts 都从这里 import

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// 自动读取项目根 .env，不覆盖已通过 shell export 的值
export function loadDotEnv() {
  const envPath = resolve(__dirname, '..', '.env');
  if (!existsSync(envPath)) return;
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

export const AIRLINE_TABLE = 'airline-policies';

export interface AirtableRecord {
  id: string;
  fields: Record<string, unknown>;
}

interface AirtableListResponse {
  records: AirtableRecord[];
  offset?: string;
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
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Airtable API ${res.status}: ${body}`);
    }
    const data = (await res.json()) as AirtableListResponse;
    all.push(...data.records);
    offset = data.offset;
  } while (offset);

  return all;
}

// 读取 token + base id，没配置完整时直接退出（共用前置检查）
export function readAirtableEnv(): { token: string; baseId: string } {
  const token = process.env.AIRTABLE_TOKEN;
  const baseId = process.env.AIRTABLE_BASE_ID;
  if (!token) {
    console.error('AIRTABLE_TOKEN env var is not set.');
    process.exit(1);
  }
  if (!baseId) {
    console.error('AIRTABLE_BASE_ID env var is not set.');
    process.exit(1);
  }
  return { token, baseId };
}
