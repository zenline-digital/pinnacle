import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { getSession } from '@/lib/auth';

// Deletes every transaction and every uploaded statement (and its stored file).
// Bank accounts are kept as they are.
export async function POST() {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const tx = await sql`DELETE FROM transactions`;
  const st = await sql`DELETE FROM bank_statements`;
  return NextResponse.json({ ok: true, transactions_deleted: tx.rowCount, statements_deleted: st.rowCount });
}
