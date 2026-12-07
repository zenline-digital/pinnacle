import { sql } from '@vercel/postgres';

export type TxRow = {
  date: string;
  description: string;
  raw_description: string;
  amount: number;
  type: string;
  category: string;
  is_fixed: boolean;
  reference: string;
};

// One INSERT per chunk instead of one per row. Rows travel as one JSON
// string, which avoids passing arrays through the sql tag.
export async function insertTransactionsBatched(
  accountId: string,
  statementId: string | null,
  rows: TxRow[],
  chunkSize = 500
): Promise<number> {
  let inserted = 0;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    if (chunk.length === 0) continue;
    const payload = JSON.stringify(chunk);
    await sql`
      INSERT INTO transactions
        (account_id, statement_id, date, description, raw_description,
         amount, type, category, is_fixed, reference)
      SELECT
        ${accountId}::uuid,
        ${statementId}::uuid,
        t.date, t.description, t.raw_description,
        t.amount, t.type, t.category, t.is_fixed, t.reference
      FROM json_to_recordset(${payload}::json) AS t(
        date date, description text, raw_description text,
        amount numeric, type text, category text,
        is_fixed boolean, reference text)
    `;
    inserted += chunk.length;
  }
  return inserted;
}
