import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { getSession } from '@/lib/auth';

// Statement details: the statement plus all its transactions.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const st = await sql`SELECT s.*, a.name AS account_name, a.bank_name, a.color AS account_color, EXISTS(SELECT 1 FROM bank_statement_files f WHERE f.statement_id = s.id) AS has_file FROM bank_statements s JOIN bank_accounts a ON a.id = s.account_id WHERE s.id = ${id}`;
  if (st.rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const tx = await sql`SELECT id, date::text AS date, description, amount, type, category, is_fixed FROM transactions WHERE statement_id = ${id} ORDER BY date, created_at`;
  return NextResponse.json({ statement: st.rows[0], transactions: tx.rows });
}
