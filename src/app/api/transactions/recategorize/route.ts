import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { getSession } from '@/lib/auth';
import { categorizeTransaction } from '@/lib/categorize';
import { loadRules, ruleFor } from '@/lib/rules';
export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  // Default: only rows still marked Uncategorized (keeps manual choices). ?scope=all re-checks everything.
  const scope = new URL(req.url).searchParams.get('scope');
  const txs = scope === 'all'
    ? await sql`SELECT id,description,type FROM transactions`
    : await sql`SELECT id,description,type FROM transactions WHERE category='Uncategorized'`;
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
