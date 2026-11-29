import { useEffect } from 'react';
import { marked } from 'marked';
import { Wordmark } from './Brand';
import impressum from './legal/impressum.md?raw';
import privacy from './legal/privacy-policy.md?raw';
import { TH } from './theme';

// Impressum and privacy policy. The texts are our own static files in ./legal, so rendering them as HTML is safe.
export function Legal({ page }: { page: 'impressum' | 'privacy' }) {
  useEffect(() => { window.scrollTo(0, 0); }, [page]);
  return (
    <div style={{ minHeight: '100dvh', background: '#fafaf9', color: TH.ink, fontFamily: TH.font }}>
      <div style={{ maxWidth: 760, margin: '0 auto', padding: '36px 20px 72px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 700, fontSize: 19, letterSpacing: '-.02em' }}>
          <a href="#/" aria-label="Back to start" title="Back to start" style={{ display: 'grid', placeItems: 'center', width: 44, height: 44, color: TH.ink }}>
            <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          </a>
          <a href="#/" title="Back to start" style={{ color: TH.ink, textDecoration: 'none' }}><Wordmark /></a>
        </div>
        <main className="st-legal" dangerouslySetInnerHTML={{ __html: marked.parse(page === 'impressum' ? impressum : privacy, { async: false }) }} />
      </div>
    </div>
  );
}
