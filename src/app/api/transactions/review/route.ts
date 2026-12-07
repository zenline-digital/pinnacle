import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { getSession } from '@/lib/auth';
import { CATEGORIES } from '@/lib/categorize';
import { ensureRulesTable, merchantKey } from '@/lib/rules';

// Transactions in one category (default Uncategorized, or category=all), optionally for one month.
export async function GET(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const category = sp.get('category') || 'Uncategorized';
  const month = sp.get('month');
  const all = category === 'all';
  const rows = month
    ? (all
        ? await sql`SELECT id, date::text AS date, description, amount, type, category FROM transactions WHERE to_char(date,'YYYY-MM')=${month} ORDER BY date DESC LIMIT 1000`
        : await sql`SELECT id, date::text AS date, description, amount, type, category FROM transactions WHERE category=${category} AND to_char(date,'YYYY-MM')=${month} ORDER BY date DESC LIMIT 1000`)
    : (all
        ? await sql`SELECT id, date::text AS date, description, amount, type, category FROM transactions ORDER BY date DESC LIMIT 1000`
        : await sql`SELECT id, date::text AS date, description, amount, type, category FROM transactions WHERE category=${category} ORDER BY date DESC LIMIT 500`);
  return NextResponse.json({ transactions: rows.rows, categories: Object.keys(CATEGORIES) });
}

// Sets the category for one transaction. With apply_to_similar, the same merchant
// is updated everywhere and a rule is saved so future uploads map it the same way.
export async function POST(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { transaction_id, category, apply_to_similar } = await req.json();
  if (!category || category === 'Uncategorized' || !(category in CATEGORIES)) {
    return NextResponse.json({ ok: false, error: 'Unknown category' }, { status: 400 });
  }
  const isFixed = (CATEGORIES as any)[category].isFixed as boolean;
  const t = await sql`SELECT id, description FROM transactions WHERE id=${transaction_id}`;
  if (t.rows.length === 0) return NextResponse.json({ ok: false, error: 'Transaction not found' }, { status: 404 });

  let ids: string[] = [transaction_id];
  const key = merchantKey(t.rows[0].description);
  if (apply_to_similar && key) {
    await ensureRulesTable();
    await sql`INSERT INTO category_rules (merchant_key, category, is_fixed, updated_at) VALUES (${key}, ${category}, ${isFixed}, NOW()) ON CONFLICT (merchant_key) DO UPDATE SET category=EXCLUDED.category, is_fixed=EXCLUDED.is_fixed, updated_at=NOW()`;
    const all = await sql`SELECT id, description FROM transactions`;
    ids = all.rows.filter((r: any) => merchantKey(r.description) === key).map((r: any) => r.id);
  }
  await sql`UPDATE transactions SET category=${category}, is_fixed=${isFixed} WHERE id IN (SELECT (value)::uuid FROM json_array_elements_text(${JSON.stringify(ids)}::json))`;
  return NextResponse.json({ ok: true, updated: ids.length });
}
