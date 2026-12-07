import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { getSession } from '@/lib/auth';

// Serves the original uploaded file (PDF or CSV) for a statement.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSession()) return new NextResponse('Unauthorized', { status: 401 });
  const { id } = await params;
  const r = await sql`SELECT file_name, mime_type, data FROM bank_statement_files WHERE statement_id = ${id}`;
  if (r.rows.length === 0) return new NextResponse('No stored file for this statement', { status: 404 });
  const row = r.rows[0];
  const safeName = String(row.file_name || 'statement').replace(/"/g, '');
  return new NextResponse(new Uint8Array(row.data), {
    headers: { 'Content-Type': row.mime_type || 'application/octet-stream', 'Content-Disposition': `inline; filename="${safeName}"` },
  });
}
