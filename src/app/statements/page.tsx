'use client';
import { useEffect, useState } from 'react';
import AppShell from '@/components/layout/AppShell';
import { CurrencyProvider, useCurrency } from '@/components/CurrencyProvider';

type Statement = {
  id: string; file_name: string; upload_date: string; parsed_status: string;
  date_range_from: string | null; date_range_to: string | null; transaction_count: number;
  account_name: string; bank_name: string; account_color: string; has_file: boolean;
};
type Tx = { id: string; date: string; description: string; amount: number | string; type: string; category: string; is_fixed: boolean };

function fmtMoney(n: number) {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtDate(d: string | null) {
  if (!d) return '—';
  return new Date(d.substring(0, 10) + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function StatementsInner() {
  const { currency, setCurrency } = useCurrency();
  const [list, setList] = useState<Statement[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ statement: Statement; transactions: Tx[] } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [bankFilter, setBankFilter] = useState('');

  function togglePick(id: string) {
    setPicked(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  }

  async function deleteSelected() {
    if (!picked.length) return;
    if (!window.confirm(`Delete ${picked.length} statement(s) and all their transactions? This cannot be undone.`)) return;
    setDeleting(true); setError('');
    const res = await fetch('/api/statements', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ statement_ids: picked }) });
    const d = await res.json();
    setDeleting(false);
    if (!d.ok) { setError(d.error || 'Delete failed'); return; }
    setList(l => l.filter(x => !picked.includes(x.id)));
    setPicked([]);
  }

  useEffect(() => {
    fetch('/api/statements')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setList(d); else setError(d.error || 'Failed to load statements'); })
      .catch(() => setError('Failed to load statements'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selected) { setDetail(null); return; }
    setDetailLoading(true);
    setError('');
    fetch(`/api/statements/${selected}`)
      .then(r => r.json())
      .then(d => { if (d.statement) setDetail(d); else setError(d.error || 'Failed to load statement'); })
      .catch(() => setError('Failed to load statement'))
      .finally(() => setDetailLoading(false));
  }, [selected]);

  const banks = Array.from(new Set(list.map(x => x.bank_name).filter(Boolean))).sort();
  const visible = bankFilter ? list.filter(x => x.bank_name === bankFilter) : list;

  const txs = detail?.transactions ?? [];
  const money_in = txs.filter(t => t.type === 'credit').reduce((s, t) => s + Number(t.amount), 0);
  const money_out = txs.filter(t => t.type !== 'credit').reduce((s, t) => s + Number(t.amount), 0);

  return (
    <AppShell currency={currency} onCurrencyChange={setCurrency}>
      <div className="p-4 md:p-6 max-w-6xl mx-auto">
        <h1 className="text-2xl font-semibold text-white mb-1">Statements</h1>
        <p className="text-sm text-white/50 mb-6">Each uploaded statement, its transactions, and the original file.</p>

        {error && <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>}

        {!selected && (
          loading ? <p className="text-white/50">Loading…</p> :
          list.length === 0 ? <p className="text-white/50">No statements yet. Upload one from the Accounts page.</p> :
          <>
            <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
              <div className="flex items-center gap-4 flex-wrap">
                <select value={bankFilter}
                  onChange={e => { setBankFilter(e.target.value); setPicked([]); }}
                  className="w-auto text-sm py-1.5 px-3"
                  style={{ background: '#1a1a28', color: 'rgba(255,255,255,0.85)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }}>
                  <option value="">All banks</option>
                  {banks.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
                <label className="flex items-center gap-2 text-sm text-white/70 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4"
                    checked={visible.length > 0 && visible.every(x => picked.includes(x.id))}
                    onChange={e => setPicked(e.target.checked ? visible.map(x => x.id) : [])} />
                  Select all ({visible.length})
                </label>
              </div>
              <button onClick={deleteSelected} disabled={!picked.length || deleting}
                className="rounded-lg px-3 py-2 text-sm font-medium bg-red-500/15 text-red-300 border border-red-500/30 disabled:opacity-40 disabled:cursor-not-allowed">
                {deleting ? 'Deleting…' : `Delete selected (${picked.length})`}
              </button>
            </div>
            <div className="space-y-2">
              {visible.map(s => (
                <div key={s.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                  <input type="checkbox" className="w-4 h-4 shrink-0" aria-label={`Select ${s.file_name}`}
                    checked={picked.includes(s.id)} onChange={() => togglePick(s.id)} />
                  <button onClick={() => setSelected(s.id)}
                    className="w-full min-w-0 text-left rounded-xl border border-white/10 bg-white/5 p-4 hover:bg-white/10 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.account_color }} />
                        <span className="font-medium text-white truncate">{s.file_name}</span>
                      </div>
                      <div className="text-xs text-white/50 mt-1">{s.account_name} · {fmtDate(s.date_range_from)} – {fmtDate(s.date_range_to)}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm text-white">{s.transaction_count} transactions</div>
                      <div className="text-xs text-white/50">{s.parsed_status}</div>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {selected && (
          detailLoading || !detail ? <p className="text-white/50">Loading…</p> :
          <div>
            <button onClick={() => setSelected(null)} className="text-sm text-white/60 hover:text-white mb-4">← All statements</button>
            <div className="rounded-xl border border-white/10 bg-white/5 p-5 mb-4 flex flex-wrap items-center justify-between gap-6">
              <div>
                <div className="text-lg font-semibold text-white">{detail.statement.file_name}</div>
                <div className="text-sm text-white/50">{detail.statement.account_name} · {fmtDate(detail.statement.date_range_from)} – {fmtDate(detail.statement.date_range_to)}</div>
              </div>
              <div className="flex gap-6 text-sm">
                <div><div className="text-white/50">Money in</div><div className="text-emerald-400 font-medium">{fmtMoney(money_in)} AED</div></div>
                <div><div className="text-white/50">Money out</div><div className="text-white font-medium">{fmtMoney(money_out)} AED</div></div>
                <div><div className="text-white/50">Transactions</div><div className="text-white font-medium">{txs.length}</div></div>
              </div>
              {detail.statement.has_file
                ? <a href={`/api/statements/${detail.statement.id}/file`} target="_blank" rel="noreferrer"
                    className="rounded-lg border border-white/20 px-3 py-2 text-sm text-white hover:bg-white/10">Open original file</a>
                : <span className="text-xs text-white/40">Original file not stored (uploaded before storage was added).</span>}
            </div>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-sm">
                <thead className="bg-white/5 text-left text-white/50">
                  <tr><th className="p-3">Date</th><th className="p-3">Description</th><th className="p-3">Category</th><th className="p-3 text-right">Amount</th></tr>
                </thead>
                <tbody>
                  {txs.map(t => (
                    <tr key={t.id} className="border-t border-white/5">
                      <td className="p-3 whitespace-nowrap text-white/70">{fmtDate(t.date)}</td>
                      <td className="p-3 text-white">{t.description}</td>
                      <td className="p-3 text-white/60">{t.category}</td>
                      <td className={`p-3 text-right whitespace-nowrap ${t.type === 'credit' ? 'text-emerald-400' : 'text-white'}`}>
                        {t.type === 'credit' ? '+' : '−'}{fmtMoney(Number(t.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function StatementsPage() {
  return (
    <CurrencyProvider>
      <StatementsInner />
    </CurrencyProvider>
  );
}
