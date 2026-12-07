import { sql } from '@vercel/postgres';

// Words that describe the place or company rather than the merchant.
const STOP = new Set(['LLC', 'AE', 'IE', 'UAE', 'DUBAI', 'SHARJAH', 'AJMAN', 'RAS', 'KHAIMA', 'FZ', 'CO', 'THE', 'AND', 'BR', 'PSC', 'LTD']);

// Stable key for a merchant: the first two meaningful words of the description.
// e.g. "TALAL HYPERMARKET LLC SHARJAH AE" -> "TALAL HYPERMARKET"
export function merchantKey(desc: string): string {
  const words = (desc || '').toUpperCase().replace(/[^A-Z\s]/g, ' ').split(/\s+/).filter(w => w.length >= 2 && !STOP.has(w));
  return words.slice(0, 2).join(' ');
}

export async function ensureRulesTable() {
  await sql`CREATE TABLE IF NOT EXISTS category_rules (merchant_key VARCHAR(200) PRIMARY KEY, category VARCHAR(100) NOT NULL, is_fixed BOOLEAN NOT NULL DEFAULT false, updated_at TIMESTAMP DEFAULT NOW())`;
}

export type Rule = { category: string; is_fixed: boolean };

export async function loadRules(): Promise<Map<string, Rule>> {
  await ensureRulesTable();
  const r = await sql`SELECT merchant_key, category, is_fixed FROM category_rules`;
  const m = new Map<string, Rule>();
  for (const row of r.rows) m.set(row.merchant_key, { category: row.category, is_fixed: row.is_fixed });
  return m;
}

export function ruleFor(rules: Map<string, Rule>, desc: string): Rule | undefined {
  const k = merchantKey(desc);
  return k ? rules.get(k) : undefined;
}
