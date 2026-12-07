import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { getSession } from '@/lib/auth';
import { categorizeTransaction } from '@/lib/categorize';
import { loadRules, ruleFor } from '@/lib/rules';
export async function POST() {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const txs = await sql`SELECT id,description,type FROM transactions`;
  const rules = await loadRules();
  let updated = 0;
  for (const tx of txs.rows) {
    const rule = ruleFor(rules, tx.description);
    const built = categorizeTransaction(tx.description, tx.type);
    const category = rule?.category ?? built.category;
    const isFixed = rule ? rule.is_fixed : built.isFixed;
    const r = await sql`UPDATE transactions SET category=${category},is_fixed=${isFixed} WHERE id=${tx.id} AND (category!=${category} OR is_fixed!=${isFixed})`;
    if ((r.rowCount||0) > 0) updated++;
  }
  return NextResponse.json({ ok: true, processed: txs.rows.length, updated });
}
