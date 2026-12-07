'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { Currency } from '@/types';

const NAV = [
  { href: '/dashboard', icon: '⬡', label: 'Dashboard' },
  { href: '/accounts', icon: '🏦', label: 'Accounts' },
  { href: '/statements', icon: '🧾', label: 'Statements' },
  { href: '/transactions', icon: '↕', label: 'Transactions' },
  { href: '/analysis', icon: '📊', label: 'Analysis' },
  { href: '/categories', icon: '🏷️', label: 'Categories' },
  { href: '/goals', icon: '🎯', label: 'Life Goals' },
  { href: '/calendar', icon: '📅', label: 'Payments' },
  { href: '/investments', icon: '🇮🇳', label: 'Investments' },
  { href: '/gold', icon: '⚡', label: 'Gold Signal' },
];

interface AppShellProps {
  children: React.ReactNode;
  currency?: Currency;
  onCurrencyChange?: (c: Currency) => void;
}

export default function AppShell({ children, currency = 'AED', onCurrencyChange }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  // Phone/tablet: the menu is a drawer opened from the top bar.
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the drawer whenever a page is opened from it.
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  // On phones the labels are always shown inside the drawer.
  const showLabels = !collapsed || mobileOpen;

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  }

  return (
    <div className="flex flex-col md:flex-row h-screen overflow-hidden">
      {/* Mobile top bar */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 border-b shrink-0"
              style={{ background: '#0e0e16', borderColor: 'rgba(255,255,255,0.06)' }}>
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg"
               style={{ background: 'linear-gradient(135deg, #c9a84c, #e8c96a)' }}>
            <span style={{ color: '#0a0a0f', fontSize: 14, fontWeight: 900 }}>P</span>
          </div>
          <span className="font-display font-bold tracking-widest text-sm gold-gradient">PINNACLE</span>
        </div>
        <button onClick={() => setMobileOpen(true)} aria-label="Open menu"
                className="p-2 rounded-lg" style={{ color: 'rgba(255,255,255,0.8)', background: 'rgba(255,255,255,0.05)' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 6h18M3 12h18M3 18h18"/>
          </svg>
        </button>
      </header>

      {/* Backdrop for the phone drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden bg-black/60" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar: drawer on phones, fixed column on desktop */}
      <aside
        className={`flex flex-col shrink-0 border-r transition-all duration-300
          fixed inset-y-0 left-0 z-50 w-60
          md:static md:z-auto md:translate-x-0
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
          ${collapsed ? 'md:w-[72px]' : 'md:w-60'}`}
        style={{ background: '#0e0e16', borderColor: 'rgba(255,255,255,0.06)' }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5 border-b" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
          <div className="flex items-center justify-center w-9 h-9 rounded-xl shrink-0"
               style={{ background: 'linear-gradient(135deg, #c9a84c, #e8c96a)' }}>
            <span style={{ color: '#0a0a0f', fontSize: 16, fontWeight: 900 }}>P</span>
          </div>
          {showLabels && (
            <span className="font-display font-bold tracking-widest text-sm gold-gradient">PINNACLE</span>
          )}
          <button
            onClick={() => mobileOpen ? setMobileOpen(false) : setCollapsed(!collapsed)}
            className="ml-auto text-gray-600 hover:text-gray-300 transition-colors"
            title={collapsed ? 'Expand' : 'Collapse'}
            aria-label={mobileOpen ? 'Close menu' : 'Collapse menu'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {mobileOpen
                ? <path d="M18 6L6 18M6 6l12 12"/>
                : collapsed
                  ? <path d="M9 18l6-6-6-6"/>
                  : <path d="M15 18l-6-6 6-6"/>}
            </svg>
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {NAV.map(item => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm font-medium group"
                style={{
                  background: active ? 'rgba(201,168,76,0.12)' : 'transparent',
                  color: active ? '#c9a84c' : 'rgba(255,255,255,0.5)',
                }}
              >
                <span className="text-base shrink-0 w-5 text-center">{item.icon}</span>
                {showLabels && <span>{item.label}</span>}
                {active && showLabels && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-current"/>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Currency selector */}
        {showLabels && (
          <div className="px-4 pb-3">
            <label className="text-xs mb-1" style={{ color: 'rgba(255,255,255,0.3)' }}>Currency</label>
            <select
              value={currency}
              onChange={e => onCurrencyChange?.(e.target.value as Currency)}
              className="text-sm py-1.5"
              style={{ background: '#1a1a28' }}
            >
              <option value="AED">AED — Dirham</option>
              <option value="INR">INR — ₹ Rupee</option>
              <option value="USD">USD — $ Dollar</option>
            </select>
          </div>
        )}

        {/* Logout */}
        <div className="px-3 pb-5 border-t pt-3" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
          <button
            onClick={logout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl w-full text-sm transition-all hover:bg-white/5"
            style={{ color: 'rgba(255,255,255,0.35)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>
            </svg>
            {showLabels && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-h-0 overflow-y-auto scrollbar-thin">
        {children}
      </main>
    </div>
  );
}
