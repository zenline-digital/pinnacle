'use client';
import { useEffect, useState } from 'react';
import AppShell from '@/components/layout/AppShell';
import { CurrencyProvider, useCurrency } from '@/components/CurrencyProvider';
import { monthLabel } from '@/lib/months';

// Every transaction, with its category. Change any of them, separately from the Analysis page.
function CategoriesContent() {
  const { currency, setCurrency } = useCurrency();
  const [months, setMonths] = useState<string[]>([]);
  const [month, setMonth] = useState('');
  const [category, setCategory] = useState('all');
  const [similar, setSimilar] = useState(true);
  const [rows, setRows] = useState<any[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/transactions/analysis?months=12')
      .then(r => r.json())
      .then(d => setMonths((d.monthly || []).map((m: any) => m.month)))
      .catch(() => {});
  }, []);

  function refetch() {
    const q = `category=${encodeURIComponent(category)}${month ? `&month=${month}` : ''}`;
    return fetch(`/api/transactions/review?${q}`)
      .then(r => r.json())
      .then(d => { setRows(d.transactions || []); setCats((d.categories || []).filter((c: string) => c !== 'Uncategorized')); })
      .catch(() => {});
  }

  useEffect(() => {
    setLoading(true);
    refetch().finally(() => setLoading(false));
  }, [category, month]);

  async function change(tx: any, newCat: string) {
    setBusy(tx.id); setMsg('');
    const res = await fetch('/api/transactions/review', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transaction_id: tx.id, category: newCat, apply_to_similar: similar }),
    });
    const d = await res.json();
    setBusy(null);
    if (!d.ok) { setMsg(d.error || 'Could not save'); return; }
    setMsg(`Moved to "${newCat}"${d.updated > 1 ? ` (${d.updated} transactions)` : ''}`);
    refetch(); // quiet background refresh
  }

  const selectStyle = { background: '#1a1a28', color: 'rgba(255,255,255,0.85)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '6px 10px', fontSize: 13 };

  return (
    <AppShell currency={currency} onCurrencyChange={setCurrency}>
      <div className="p-4 md:p-6 max-w-6xl mx-auto">
        <h1 className="font-display text-2xl font-bold">Categories</h1>
        <p className="text-sm mt-1 mb-6" style={{ color: 'rgba(255,255,255,0.4)' }}>
          Check and change the category of any transaction. Changes save straight away.
        </p>

        <div className="flex flex-wrap items-center gap-3 mb-4">
          <select value={month} onChange={e => setMonth(e.target.value)} style={selectStyle}>
            <option value="">All months</option>
            {months.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
          <select value={category} onChange={e => setCategory(e.target.value)} style={selectStyle}>
            <option value="all">All categories</option>
            {cats.map(c => <option key={c} value={c}>{c}</option>)}
            <option value="Uncategorized">Uncategorized</option>
          </select>
          <label className="text-xs flex items-center gap-2" style={{ color: 'rgba(255,255,255,0.6)' }}>
            <input type="checkbox" checked={similar} onChange={e => setSimilar(e.target.checked)} />
            Apply to similar transactions
          </label>
          <span className="text-xs ml-auto" style={{ color: 'rgba(255,255,255,0.4)' }}>{rows.length} transactions</span>
        </div>

        {msg && <p className="text-xs mb-3" style={{ color: '#22c55e' }}>{msg}</p>}

        <div className="card p-5">
          {loading ? (
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.4)' }}>Loading…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.4)' }}>No transactions here.</p>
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
                        <select value={tx.category} disabled={busy === tx.id} style={selectStyle}
                          onChange={e => change(tx, e.target.value)}>
                          {!cats.includes(tx.category) && <option value={tx.category} disabled>{tx.category}</option>}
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
      </div>
    </AppShell>
  );
}

export default function CategoriesPage() {
  return (
    <CurrencyProvider>
      <CategoriesContent />
    </CurrencyProvider>
  );
}
