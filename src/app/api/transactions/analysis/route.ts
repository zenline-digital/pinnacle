import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { getSession } from '@/lib/auth';
import { merchantKey } from '@/lib/rules';

// Everything for one selected month (default: the latest month with data).
// `months` only controls how many months the monthly chart shows.
export async function GET(req: NextRequest) {
  if (!await getSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const months = parseInt(searchParams.get('months') || '6');

  const available = await sql`SELECT DISTINCT to_char(date,'YYYY-MM') AS month FROM transactions ORDER BY month DESC`;
  const monthsAvailable: string[] = available.rows.map((r: any) => r.month);
  const selected = searchParams.get('month') || monthsAvailable[0] || '';

  const monthly = await sql`SELECT to_char(date,'YYYY-MM') as month, SUM(CASE WHEN type='credit' THEN amount ELSE 0 END) as total_income, SUM(CASE WHEN type='debit' THEN amount ELSE 0 END) as total_expense, SUM(CASE WHEN type='debit' AND is_fixed=true THEN amount ELSE 0 END) as fixed_expenses, SUM(CASE WHEN type='debit' AND is_fixed=false THEN amount ELSE 0 END) as variable_expenses FROM transactions WHERE date>=CURRENT_DATE-INTERVAL '1 month'*${months} GROUP BY to_char(date,'YYYY-MM') ORDER BY month DESC`;

  let selectedTotals: any = {};
  let categories: any[] = [];
  let topExpenses: any[] = [];
  if (selected) {
    const t = await sql`SELECT SUM(CASE WHEN type='credit' THEN amount ELSE 0 END) AS total_income, SUM(CASE WHEN type='debit' THEN amount ELSE 0 END) AS total_expense, SUM(CASE WHEN type='debit' AND is_fixed=true THEN amount ELSE 0 END) AS fixed_expenses, SUM(CASE WHEN type='debit' AND is_fixed=false THEN amount ELSE 0 END) AS variable_expenses FROM transactions WHERE to_char(date,'YYYY-MM')=${selected}`;
    selectedTotals = t.rows[0] || {};

    const c = await sql`SELECT category, SUM(amount) AS total, COUNT(*) AS count FROM transactions WHERE type='debit' AND to_char(date,'YYYY-MM')=${selected} GROUP BY category ORDER BY total DESC`;
    categories = c.rows;

    // Top expenses for the selected month, grouped by merchant (so one shop is one line).
    const d = await sql`SELECT description, category, amount FROM transactions WHERE type='debit' AND to_char(date,'YYYY-MM')=${selected}`;
    const groups = new Map<string, { key: string; total: number; count: number; cats: Map<string, number> }>();
    for (const r of d.rows as any[]) {
      const key = merchantKey(r.description) || String(r.description).toUpperCase();
      let g = groups.get(key);
      if (!g) { g = { key, total: 0, count: 0, cats: new Map() }; groups.set(key, g); }
      g.total += parseFloat(r.amount);
      g.count += 1;
      g.cats.set(r.category, (g.cats.get(r.category) || 0) + 1);
    }
    topExpenses = [...groups.values()]
      .sort((a, b) => b.total - a.total)
      .slice(0, 10)
      .map(g => ({
        description: g.key,
        category: [...g.cats.entries()].sort((a, b) => b[1] - a[1])[0][0],
        total: g.total,
        count: g.count,
      }));
  }

  const balances = await sql`SELECT a.id,a.name,a.bank_name,a.color,a.account_type,COALESCE(SUM(CASE WHEN t.type='credit' THEN t.amount ELSE -t.amount END),0) as balance FROM bank_accounts a LEFT JOIN transactions t ON t.account_id=a.id WHERE a.is_active=true GROUP BY a.id,a.name,a.bank_name,a.color,a.account_type`;

  return NextResponse.json({
    monthly: monthly.rows,
    months_available: monthsAvailable,
    selected_month: selected,
    selected: selectedTotals,
    categories,
    topExpenses,
    balances: balances.rows,
  });
}
