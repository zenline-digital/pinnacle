'use client';
import { useState, useEffect } from 'react';
import AppShell from '@/components/layout/AppShell';
import { CurrencyProvider, useCurrency } from '@/components/CurrencyProvider';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LabelList } from 'recharts';
import { monthLabel, monthShort } from '@/lib/months';

const COLORS = ['#c9a84c','#ef4444','#22c55e','#3b82f6','#8b5cf6','#f59e0b','#06b6d4','#ec4899','#84cc16'];

function UncategorizedReview({ month, onChanged }: { month: string; onChanged: () => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [similar, setSimilar] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  function load(silent = false) {
    if (!silent) setLoading(true);
    fetch(`/api/transactions/review?category=Uncategorized${month ? `&month=${month}` : ''}`)
      .then(r => r.json())
      .then(d => { setRows(d.transactions || []); setCats((d.categories || []).filter((c: string) => c !== 'Uncategorized')); })
      .finally(() => setLoading(false));
  }
  useEffect(() => { load(); }, [month]);

  // Automatic: when the page opens, uncategorized rows get the keyword rules in the background.
  useEffect(() => {
    fetch('/api/transactions/recategorize', { method: 'POST' })
      .then(r => r.json())
      .then(d => { if (d.ok && d.updated > 0) { load(true); onChanged(); } })
      .catch(() => {});
  }, []);

  async function assign(tx: any, category: string) {
    setBusy(tx.id); setMsg('');
    const res = await fetch('/api/transactions/review', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transaction_id: tx.id, category, apply_to_similar: similar }),
    });
    const d = await res.json();
    setBusy(null);
    if (!d.ok) { setMsg(d.error || 'Could not save'); return; }
    setMsg(`Saved "${category}"${d.updated > 1 ? ` for ${d.updated} transactions` : ''}`);
    setRows(r => r.filter(x => x.id !== tx.id));
    load(true);
    onChanged();
  }

  async function reapply() {
    setBusy('all'); setMsg('');
    const res = await fetch('/api/transactions/recategorize?scope=all', { method: 'POST' });
    const d = await res.json();
    setBusy(null);
    setMsg(d.ok ? `Re-applied categories: ${d.updated} transactions changed` : 'Could not re-apply categories');
    load(true);
    onChanged();
  }

  const selectStyle = { background: '#1a1a28', color: 'rgba(255,255,255,0.85)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '4px 8px', fontSize: 12 };

  return (
    <div className="card p-5 mb-4">
      <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
        <div>
          <h2 className="font-display font-semibold">Uncategorized transactions</h2>
          <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.4)' }}>
            Choose the real category. With "apply to similar" on, the same merchant is updated now and in future uploads.
          </p>
        </div>
        <label className="text-xs flex items-center gap-2" style={{ color: 'rgba(255,255,255,0.6)' }}>
          <input type="checkbox" checked={similar} onChange={e => setSimilar(e.target.checked)} />
          Apply to similar transactions
        </label>
        <button onClick={reapply} disabled={busy === 'all'} className="text-xs px-3 py-1.5 rounded-lg" style={{ background: 'rgba(201,168,76,0.15)', color: '#c9a84c' }}>
          Re-apply to all
        </button>
      </div>
      {msg && <p className="text-xs mb-3" style={{ color: '#22c55e' }}>{msg}</p>}
      {loading ? (
        <p className="text-sm" style={{ color: 'rgba(255,255,255,0.4)' }}>Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm" style={{ color: 'rgba(255,255,255,0.4)' }}>Nothing uncategorized{month ? ` in ${monthLabel(month)}` : ''}.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <tbody>
              {rows.map(tx => (
                <tr key={tx.id} className="border-t" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
                  <td className="py-2 pr-3 whitespace-nowrap text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>{tx.date}</td>
                  <td className="py-2 pr-3" style={{ color: 'rgba(255,255,255,0.85)' }}>{tx.description}</td>
                  <td className="py-2 pr-3 text-right whitespace-nowrap" style={{ color: tx.type === 'credit' ? '#22c55e' : '#fff' }}>
                    {tx.type === 'credit' ? '+' : '−'}{Number(tx.amount).toFixed(2)}
                  </td>
                  <td className="py-2 text-right">
                    <select disabled={busy === tx.id} defaultValue="" style={selectStyle}
                      onChange={e => { if (e.target.value) assign(tx, e.target.value); }}>
                      <option value="">Choose category…</option>
                      {cats.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AnalysisContent() {
  const { format, currency, setCurrency } = useCurrency();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [months, setMonths] = useState(6);
  const [month, setMonth] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/transactions/analysis?months=${months}${month ? `&month=${month}` : ''}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [months, month]);

  // Background refresh after a category save: no loading screen.
  useEffect(() => {
    if (reloadKey === 0) return;
    fetch(`/api/transactions/analysis?months=${months}${month ? `&month=${month}` : ''}`)
      .then(r => r.json())
      .then(d => setData(d))
      .catch(() => {});
  }, [reloadKey]);

  const selectedMonth: string = month || data?.selected_month || '';
  const sel = data?.selected || {};
  const totalIncome = parseFloat(sel.total_income || 0);
  const totalExpense = parseFloat(sel.total_expense || 0);
  const fixedExpenses = parseFloat(sel.fixed_expenses || 0);
  const variableExpenses = parseFloat(sel.variable_expenses || 0);
  const savings = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? ((savings / totalIncome) * 100).toFixed(1) : '0';

  const monthlyRows = (data?.monthly || []).slice().reverse().map((m: any) => ({
    month: m.month,
    label: monthShort(m.month),
    expense: parseFloat(m.total_expense),
    fixed: parseFloat(m.fixed_expenses),
    variable: parseFloat(m.variable_expenses),
  }));

  const categoryTotal = (data?.categories || []).reduce((s: number, c: any) => s + parseFloat(c.total), 0);
  const categoryData = (data?.categories || []).map((c: any, i: number) => ({
    name: c.category,
    value: parseFloat(c.total),
    count: Number(c.count),
    fill: COLORS[i % COLORS.length],
  }));

  const selectStyle = { background: '#1a1a28', color: 'rgba(255,255,255,0.85)', border: '1px solid rgba(255,255,255,0.1)' };
  const tooltipStyle = { background: '#1a1a28', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, fontSize: 12 };

  return (
    <AppShell currency={currency} onCurrencyChange={setCurrency}>
      <div className="p-4 md:p-6 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">Expense Analysis</h1>
            <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.4)' }}>
              {selectedMonth ? `Showing ${monthLabel(selectedMonth)}` : 'Upload statements to see your analysis'}
            </p>
          </div>
          <div className="flex gap-2 items-center flex-wrap">
            <select value={selectedMonth} onChange={e => setMonth(e.target.value)} className="text-sm px-3 py-2 rounded-xl" style={selectStyle}>
              {(data?.months_available || []).map((m: string) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </select>
            {[3, 6, 12].map(m => (
              <button key={m} onClick={() => setMonths(m)}
                className="text-sm px-4 py-2 rounded-xl transition-all"
                style={{ background: months === m ? 'rgba(201,168,76,0.15)' : 'rgba(255,255,255,0.05)', color: months === m ? '#c9a84c' : 'rgba(255,255,255,0.5)' }}>
                {m}M
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20" style={{ color: 'rgba(255,255,255,0.3)' }}>Loading analysis...</div>
        ) : !data?.monthly?.length ? (
          <div className="card p-16 text-center">
            <div className="text-4xl mb-4">📊</div>
            <h2 className="font-display text-lg font-semibold mb-2">No data yet</h2>
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.4)' }}>Upload bank statements to see your expense analysis</p>
          </div>
        ) : (
          <>
            {/* Summary for the selected month */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
              {[
                { label: 'Income', value: format(totalIncome), color: '#22c55e' },
                { label: 'Expenses', value: format(totalExpense), color: '#ef4444' },
                { label: 'Fixed Expenses', value: format(fixedExpenses), color: '#c9a84c' },
                { label: 'Variable Expenses', value: format(variableExpenses), color: '#3b82f6' },
                { label: 'Savings', value: format(savings), sub: `${savingsRate}% of income`, color: savings >= 0 ? '#22c55e' : '#ef4444' },
              ].map(item => (
                <div key={item.label} className="card p-4">
                  <p className="text-xs mb-1" style={{ color: 'rgba(255,255,255,0.4)' }}>{item.label}</p>
                  <p className="font-display font-bold text-xl" style={{ color: item.color }}>{item.value}</p>
                  {'sub' in item && item.sub && <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.4)' }}>{item.sub}</p>}
                </div>
              ))}
            </div>

            {/* Fixed vs variable for the selected month */}
            <div className="card p-5 mb-4">
              <h2 className="font-display font-semibold mb-4">Fixed vs Variable Expenses · {monthLabel(selectedMonth)}</h2>
              <div className="flex gap-4 mb-3">
                <div className="flex-1">
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: 'rgba(255,255,255,0.6)' }}>Fixed (Rent, Loans, Subs)</span>
                    <span className="font-medium">{format(fixedExpenses)}</span>
                  </div>
                  <div className="h-2.5 rounded-full" style={{ background: 'rgba(255,255,255,0.07)' }}>
                    <div className="h-2.5 rounded-full bg-amber-500" style={{ width: `${totalExpense > 0 ? (fixedExpenses / totalExpense) * 100 : 0}%` }} />
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: 'rgba(255,255,255,0.6)' }}>Variable (Daily spend)</span>
                    <span className="font-medium">{format(variableExpenses)}</span>
                  </div>
                  <div className="h-2.5 rounded-full" style={{ background: 'rgba(255,255,255,0.07)' }}>
                    <div className="h-2.5 rounded-full bg-blue-500" style={{ width: `${totalExpense > 0 ? (variableExpenses / totalExpense) * 100 : 0}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
              {/* Monthly expenses, month by month, with values */}
              <div className="card p-5">
                <h2 className="font-display font-semibold mb-1">Monthly Expenses</h2>
                <p className="text-xs mb-4" style={{ color: 'rgba(255,255,255,0.4)' }}>Last {months} months · amounts in AED</p>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={monthlyRows} margin={{ top: 22, right: 8, left: -10, bottom: 0 }}>
                    <XAxis dataKey="label" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} axisLine={false} tickLine={false}
                      tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
                    <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: 'rgba(255,255,255,0.6)' }}
                      formatter={(v: any) => [format(v), 'Expenses']} />
                    <Bar dataKey="expense" name="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={44}>
                      <LabelList dataKey="expense" position="top" formatter={(v: any) => Math.round(v).toLocaleString('en-US')}
                        style={{ fill: 'rgba(255,255,255,0.8)', fontSize: 11 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div className="overflow-x-auto mt-4">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ color: 'rgba(255,255,255,0.4)' }}>
                        <th className="text-left pb-2 font-medium">Month</th>
                        <th className="text-right pb-2 font-medium">Total</th>
                        <th className="text-right pb-2 font-medium">Fixed</th>
                        <th className="text-right pb-2 font-medium">Variable</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthlyRows.slice().reverse().map((r: any) => (
                        <tr key={r.month} className="border-t" style={{ borderColor: 'rgba(255,255,255,0.05)', color: r.month === selectedMonth ? '#c9a84c' : 'rgba(255,255,255,0.75)' }}>
                          <td className="py-1.5">{monthLabel(r.month)}</td>
                          <td className="py-1.5 text-right font-medium">{Math.round(r.expense).toLocaleString('en-US')}</td>
                          <td className="py-1.5 text-right">{Math.round(r.fixed).toLocaleString('en-US')}</td>
                          <td className="py-1.5 text-right">{Math.round(r.variable).toLocaleString('en-US')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Category breakdown for the selected month, with values */}
              <div className="card p-5">
                <h2 className="font-display font-semibold mb-1">Spending by Category</h2>
                <p className="text-xs mb-4" style={{ color: 'rgba(255,255,255,0.4)' }}>{monthLabel(selectedMonth)} · total {format(categoryTotal)}</p>
                {categoryData.length > 0 ? (
                  <div className="flex flex-col md:flex-row gap-4 items-center">
                    <div className="w-full md:w-1/2">
                      <ResponsiveContainer width="100%" height={220}>
                        <PieChart>
                          <Pie data={categoryData} cx="50%" cy="50%" innerRadius={55} outerRadius={90} dataKey="value" nameKey="name" paddingAngle={2}>
                            {categoryData.map((entry: any, i: number) => <Cell key={i} fill={entry.fill} />)}
                          </Pie>
                          <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [format(v), '']} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="w-full md:w-1/2 space-y-2 max-h-[260px] overflow-y-auto pr-1">
                      {categoryData.map((c: any) => (
                        <div key={c.name} className="flex items-center justify-between gap-3 text-sm">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c.fill }} />
                            <span className="truncate" style={{ color: 'rgba(255,255,255,0.75)' }}>{c.name}</span>
                          </div>
                          <div className="text-right whitespace-nowrap">
                            <div className="font-medium">{format(c.value)}</div>
                            <div className="text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>
                              {categoryTotal > 0 ? ((c.value / categoryTotal) * 100).toFixed(1) : '0'}% · {c.count} transactions
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-center py-8 text-sm" style={{ color: 'rgba(255,255,255,0.3)' }}>No expenses in this month</p>
                )}
              </div>
            </div>

            <UncategorizedReview month={selectedMonth} onChanged={() => setReloadKey(k => k + 1)} />

            {/* Top expenses for the selected month */}
            <div className="card p-5">
              <h2 className="font-display font-semibold mb-4">Top Expense Items · {monthLabel(selectedMonth)}</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ color: 'rgba(255,255,255,0.4)' }}>
                      <th className="text-left pb-3 font-medium">Merchant</th>
                      <th className="text-left pb-3 font-medium">Category</th>
                      <th className="text-right pb-3 font-medium">Times</th>
                      <th className="text-right pb-3 font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.topExpenses || []).map((tx: any, i: number) => (
                      <tr key={i} className="border-t" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
                        <td className="py-2.5 pr-4" style={{ color: 'rgba(255,255,255,0.85)' }}>{tx.description}</td>
                        <td className="py-2.5 pr-4">
                          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.5)' }}>{tx.category}</span>
                        </td>
                        <td className="py-2.5 text-right" style={{ color: 'rgba(255,255,255,0.5)' }}>{tx.count}x</td>
                        <td className="py-2.5 text-right font-medium" style={{ color: '#c9a84c' }}>{format(parseFloat(tx.total))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

export default function AnalysisPage() {
  return (
    <CurrencyProvider>
      <AnalysisContent />
    </CurrencyProvider>
  );
}
