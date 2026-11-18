import { useState, type CSSProperties } from 'react';
import { Wordmark } from './Brand';
import type { Ctx } from './Canvas';
import { Logo } from './Logo';
import { useCompact } from './responsive';
import { MONO } from './theme';
import { TrustBar } from './TrustPanel';

// Dark result header (Source Check design): back, wordmark, menu; the document checked; the Propaganda <-> Objective bar.
const D = { bg: '#0b0b0f', btn: '#1b1b21', btnLine: '#2c2c34', mut: '#9a9aa3' };
const GLOBE = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z';
const iconBtn: CSSProperties = {
  flex: 'none', display: 'grid', placeItems: 'center', background: D.btn, border: `1.5px solid ${D.btnLine}`, color: '#fff', cursor: 'pointer', textDecoration: 'none', padding: 0,
};
const MENU = [
  { href: '#/', label: 'New check' },
  { href: '#/methodology', label: 'How it works' },
  { href: '#/about', label: 'About' },
];

export function ResultHeader({ ctx, ready, status, error, onToggle }: { ctx: Ctx; ready: boolean; status: string; error: boolean; onToggle?: () => void }) {
  const compact = useCompact();
  const [menu, setMenu] = useState(false);
  const a = ctx.view.article;
  const sz = compact ? 44 : 46;
  const doc = (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, minWidth: 0 }}>
      <div style={{ flex: 'none', width: compact ? 40 : 48, height: compact ? 40 : 48, marginTop: compact ? 22 : 24, borderRadius: 12, background: '#2f6fd0', display: 'grid', placeItems: 'center' }}>
        <Logo domain={null} glyph={GLOBE} color="#fff" size={compact ? 26 : 30} />
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontFamily: MONO, fontSize: compact ? 12 : 13, color: D.mut, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Document · {a.domain || '…'}</div>
        <div style={{ marginTop: 4, fontSize: compact ? 18 : 22, fontWeight: 700, lineHeight: 1.25, letterSpacing: '-.01em', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' }}>
          {a.title || 'Loading document …'}
        </div>
        {ctx.question && (
          <div title={ctx.questionNote ?? undefined} style={{ marginTop: 8, fontSize: 13, lineHeight: 1.35, color: '#d6d6dc', overflowWrap: 'anywhere' }}>
            {ctx.view.focus?.kind === 'selection' ? 'Selected' : 'Your question'}: “{ctx.question}”
          </div>
        )}
        <div role="status" style={{ marginTop: status ? 6 : 0, fontFamily: MONO, fontSize: 11.5, lineHeight: 1.4, color: error ? '#ec5a66' : D.mut }}>{status}</div>
      </div>
    </div>
  );
  return (
    <header style={{
      background: D.bg, color: '#fff', borderRadius: compact ? '0 0 28px 28px' : '0 0 32px 32px', position: 'relative', zIndex: 20,
      padding: compact ? 'max(12px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-right)) 24px max(18px, env(safe-area-inset-left))' : '14px 28px 26px',
    }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center' }}>
        <a href="#/" aria-label="Back to start" title="Back to start" style={{ ...iconBtn, width: sz, height: sz, borderRadius: '50%' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
        </a>
        <a href="#/" title="Back to start" style={{ color: '#fff', textDecoration: 'none', fontWeight: 700, fontSize: compact ? 21 : 22, letterSpacing: '-.02em' }}>
          <Wordmark color="#fff" />
        </a>
        <div style={{ justifySelf: 'end', position: 'relative' }}>
          <button type="button" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)} style={{ ...iconBtn, width: sz, height: sz, borderRadius: 14 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          {menu && (
            <>
              <div onClick={() => setMenu(false)} style={{ position: 'fixed', inset: 0, zIndex: 40 }} />
              <nav style={{ position: 'absolute', right: 0, top: sz + 8, zIndex: 41, minWidth: 190, padding: 6, borderRadius: 14, background: '#fff', boxShadow: '0 14px 36px #0004' }}>
                {MENU.map((m) => (
                  <a key={m.href} href={m.href} onClick={() => setMenu(false)} style={{ display: 'block', padding: '12px 14px', borderRadius: 10, color: '#0b0b0f', textDecoration: 'none', fontWeight: 600, fontSize: 14, scale: 'none' } as CSSProperties}>{m.label}</a>
                ))}
              </nav>
            </>
          )}
        </div>
      </div>
      <div style={{ marginTop: 18 }}>{doc}</div>
      <div style={{ marginTop: compact ? 22 : 20 }}><TrustBar ctx={ctx} ready={ready} onToggle={onToggle} dark /></div>
    </header>
  );
}
