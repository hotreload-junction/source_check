import { useRef, type CSSProperties, type ReactNode } from 'react';
import { clusterLabel, EdgeCard, edgeColor, edgeLabel, sourceColor, sourceMeta, TONE, TRUST_C, trustOf, type Ctx } from './Canvas';
import { cardLabels, TRUST } from './labels';
import { Logo } from './Logo';
import { CL, CLAIM_V, GLY, MONO, TH, pal, srcName } from './theme';
import { plain } from './text';
import type { TEdge, TNode } from './tree';
import type { ClaimVerdict } from './types';

// Phone result view (Source Check design): one claim at a time in a carousel, its sources as an indented tree
// below it. Same data and helpers as the graph canvas (Canvas.tsx), laid out in normal page flow.

const IND = 22;      // indentation per level
const TX = 10;       // x of the connector trunk inside the indentation
const PILL = 16;     // room above a card for the verdict pill on its top edge
const ELBOW = PILL + 30; // y (inside a row) where the connector enters the card
const R = 10;        // elbow radius
const skg = `linear-gradient(90deg, ${TH.ink}14 0%, ${TH.ink}2b 50%, ${TH.ink}14 100%)`;
const shimmer: CSSProperties = { background: skg, backgroundSize: '400px 100%', animation: 'stShimmer 1.3s linear infinite' };

type Pick = (n: TNode) => void;
type Classify = (e: TEdge, v: ClaimVerdict) => void;

interface Props {
  ctx: Ctx;
  cur: string | null;
  setCur: (id: string) => void;
  pick: Pick;
  dd: string | null;
  setDd: (id: string | null) => void;
  classify: Classify;
}

/** Outline children: the claim's / source's own edges (shared sources included), never the document edge. */
const kidsOf = (ctx: Ctx, n: TNode) => ctx.tree.edges.filter((e) => e.from === n && e.type !== 'claim');

export function ClaimView({ ctx, cur, setCur, pick, dd, setDd, classify }: Props) {
  const claims = ctx.tree.claims.filter((c) => ctx.vis(c));
  const i = Math.max(0, claims.findIndex((c) => c.id === cur));
  const n = claims[i] ?? null;
  const go = (d: number) => { const k = claims[(i + d + claims.length) % claims.length]; if (k) { setCur(k.id); setDd(null); } };
  const touch = useRef<number | null>(null);

  return (
    <div style={{
      flex: 1, padding: '30px 18px 40px', backgroundColor: TH.bg,
      backgroundImage: `radial-gradient(circle, ${TH.dot} ${TH.dr}px, transparent ${TH.dr2}px)`, backgroundSize: `${TH.ds}px ${TH.ds}px`,
    }}>
      {n ? (
        <ClaimCard
          ctx={ctx} n={n} many={claims.length > 1}
          onOpen={() => pick(n)} prev={() => go(-1)} next={() => go(1)}
          onTouchStart={(x) => { touch.current = x; }}
          onTouchEnd={(x) => { if (touch.current == null) return; const dx = x - touch.current; touch.current = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); }}
          dots={claims.map((c, k) => (
            <button
              key={c.id} type="button" aria-label={`Claim ${c.claimIdx}`} aria-current={k === i}
              onClick={(ev) => { ev.stopPropagation(); setCur(c.id); setDd(null); }}
              style={{ cursor: 'pointer', padding: 0, border: 'none', width: k === i ? 40 : 18, height: 18, borderRadius: 99, background: ctx.cld(c) ? CLAIM_V[ctx.claimVerdict(c)].c : CL.p, opacity: k === i ? 1 : 0.5, transition: 'width .25s, opacity .25s', scale: 'none' } as CSSProperties}
            />
          ))}
        />
      ) : (
        <div style={{ height: 190, borderRadius: 22, border: `3.5px dashed ${CL.p}`, background: TH.card, padding: 28 }}>
          <div style={{ height: 14, width: '80%', borderRadius: 5, ...shimmer }} />
          <div style={{ height: 14, width: '64%', marginTop: 10, borderRadius: 5, ...shimmer }} />
          <div style={{ height: 14, width: '40%', marginTop: 10, borderRadius: 5, ...shimmer }} />
        </div>
      )}
      {n && <Kids ctx={ctx} n={n} path={new Set([n.id])} pick={pick} dd={dd} setDd={setDd} classify={classify} />}
    </div>
  );
}

function ClaimCard({ ctx, n, many, onOpen, prev, next, dots, onTouchStart, onTouchEnd }: {
  ctx: Ctx; n: TNode; many: boolean; onOpen: () => void; prev: () => void; next: () => void; dots: ReactNode;
  onTouchStart: (x: number) => void; onTouchEnd: (x: number) => void;
}) {
  const cl = ctx.cld(n);
  const v = ctx.claimVerdict(n);
  const c = cl ? CLAIM_V[v].c : CL.p;
  const c0 = n.claim!;
  const meta = [c0.focus ? (ctx.view.focus?.kind === 'selection' ? 'your selection' : 'your question') : '', c0.central === false ? 'not central' : '', ctx.reviewed(n) ? 'reviewed' : ''].filter(Boolean).join(' · ');
  const arrow = (d: string, f: () => void, label: string) => (
    <button type="button" aria-label={label} onClick={(ev) => { ev.stopPropagation(); f(); }} style={{ cursor: 'pointer', flex: 'none', width: 34, height: 44, padding: 0, border: 'none', background: 'none', color: TH.ink, display: 'grid', placeItems: 'center', visibility: many ? 'visible' : 'hidden' }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
    </button>
  );
  const quote = (flip: boolean) => (
    <svg aria-hidden width="28" height="28" viewBox="0 0 24 24" style={{ flex: 'none', fill: TH.ink, transform: flip ? 'rotate(180deg)' : undefined }}><path d={GLY.claim} /></svg>
  );
  return (
    <div
      role="button" tabIndex={0} aria-label={`Claim ${n.claimIdx}: ${CLAIM_V[v].label}. Open details`}
      onClick={() => cl && onOpen()}
      onKeyDown={(e) => { if (e.key === 'Enter' && cl) onOpen(); if (e.key === 'ArrowLeft') prev(); if (e.key === 'ArrowRight') next(); }}
      onTouchStart={(e) => onTouchStart(e.touches[0].clientX)}
      onTouchEnd={(e) => onTouchEnd(e.changedTouches[0].clientX)}
      style={{
        position: 'relative', zIndex: 2, cursor: 'pointer', background: TH.card, borderRadius: 22, border: `3.5px ${cl ? 'solid' : 'dashed'} ${c}`,
        padding: '22px 6px 14px', boxShadow: TH.sh, outline: c0.focus ? `2.5px dashed ${TH.ink}` : undefined, outlineOffset: 5,
        transition: 'border-color .4s', scale: 'none',
      } as CSSProperties}
    >
      {cl && (
        <div aria-hidden style={{ position: 'absolute', top: -22, right: -18, width: 54, height: 54, borderRadius: '50%', background: c, color: '#fff', display: 'grid', placeItems: 'center', boxShadow: '0 2px 8px #0002', fontFamily: MONO, fontWeight: 700, fontSize: 21 }}>
          {v === 'supported' ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg> : CLAIM_V[v].sym}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        {arrow('m15 6-6 6 6 6', prev, 'Previous claim')}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <div style={{ marginTop: -8 }}>{quote(false)}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            {meta && <div style={{ fontFamily: MONO, fontSize: 11.5, color: TH.mut, marginBottom: 3 }}>{meta}</div>}
            <div style={{ fontSize: 16.5, fontWeight: 500, lineHeight: 1.38, display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' }}>{plain(c0.text)}</div>
          </div>
        </div>
        {arrow('m9 6 6 6-6 6', next, 'Next claim')}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 18, position: 'relative', minHeight: 28 }}>
        {dots}
        <div style={{ position: 'absolute', right: 10, bottom: 0 }}>{quote(true)}</div>
      </div>
    </div>
  );
}

function Kids({ ctx, n, path, pick, dd, setDd, classify }: { ctx: Ctx; n: TNode; path: Set<string>; pick: Pick; dd: string | null; setDd: (id: string | null) => void; classify: Classify }) {
  const es = kidsOf(ctx, n).filter((e) => ctx.vis(e.to) && !path.has(e.to.id));
  if (!es.length) return null;
  const col = (e: TEdge) => (ctx.cld(e.to) ? edgeColor(ctx, e) : CL.p);
  return (
    <div style={{ position: 'relative' }}>
      {es.map((e, k) => {
        const c = col(e), w = e.evidence ? 6 : 3.5, last = k === es.length - 1;
        const top = k ? 0 : -8; // the first connector starts under the parent card's rounded corner
        return (
          <div key={e.id} style={{ position: 'relative', paddingLeft: IND, paddingTop: 10 }}>
            {/* connector: down the trunk from the top of this row, round the elbow into the card; then on to the next row in its colour */}
            <svg aria-hidden width={IND + 4} height={ELBOW - top + 4} style={{ position: 'absolute', left: 0, top, overflow: 'visible', zIndex: 1 }}>
              <path d={`M${TX} 0 V${ELBOW - top - R} Q${TX} ${ELBOW - top} ${TX + R} ${ELBOW - top} H${IND + 4}`} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" />
            </svg>
            {!last && <div aria-hidden style={{ position: 'absolute', left: TX - 1.75, top: ELBOW - R, bottom: 0, width: 3.5, borderRadius: 2, background: col(es[k + 1]), zIndex: 1 }} />}
            <Row ctx={ctx} e={e} c={c} pick={pick} dd={dd} setDd={setDd} classify={classify} />
            {e.type !== 'back' && <Kids ctx={ctx} n={e.to} path={new Set([...path, e.to.id])} pick={pick} dd={dd} setDd={setDd} classify={classify} />}
          </div>
        );
      })}
    </div>
  );
}

function Row({ ctx, e, c, pick, dd, setDd, classify }: { ctx: Ctx; e: TEdge; c: string; pick: Pick; dd: string | null; setDd: (id: string | null) => void; classify: Classify }) {
  const n = e.to;
  const cl = ctx.cld(n);
  const open = dd === e.id;
  const back = e.type === 'back';
  const stub = n.kind === 'nosrc' || back;
  const s = n.source;
  const dom = !back && s?.domain ? ctx.view.domains.find((d) => d.domain === s.domain) : undefined;
  const labels = dom ? cardLabels(dom) : [];
  const tr = cl && !stub ? trustOf(ctx, n) : null;
  const cluster = dom?.cluster_id ? clusterLabel(ctx.view, dom.cluster_id) : null;
  const border = !cl ? CL.p : stub ? CL.r : sourceColor(ctx, n);
  const title = back ? `Cites back to ${n.kind === 'root' || !s ? 'the article' : srcName(s)}` : stub ? 'No source given' : srcName(s!);
  const target = stub ? e.from : n; // a stub opens its claim / citing source
  return (
    <div style={{ position: 'relative', paddingTop: PILL }}>
      <button
        type="button" disabled={!cl}
        onClick={(ev) => { ev.stopPropagation(); setDd(open ? null : e.id); }}
        style={{
          position: 'absolute', left: 18, top: 0, zIndex: 3, cursor: cl ? 'pointer' : 'default', display: 'flex', alignItems: 'center', gap: 8,
          padding: '5px 12px 5px 14px', borderRadius: 99, border: `3px solid ${c}`, color: cl ? TH.ink : 'transparent', fontFamily: MONO, fontWeight: 700, fontSize: 13.5,
          boxShadow: open ? `0 0 0 3px ${c}55` : 'none', scale: 'none', minWidth: cl ? 0 : 70, ...(cl ? { background: TH.card } : shimmer),
        } as CSSProperties}
      >
        {cl ? edgeLabel(ctx, e) : '…'}
        <span aria-hidden style={{ fontSize: 9, display: 'inline-block', transform: `rotate(${open ? 180 : 0}deg)`, transition: 'transform .2s' }}>▼</span>
      </button>
      {open && cl && <EdgeCard ctx={ctx} e={e} c={c} up={false} compact close={() => setDd(null)} classify={classify} pick={pick} />}
      <div
        role="button" tabIndex={cl ? 0 : -1}
        onClick={() => cl && pick(target)}
        onKeyDown={(ev) => { if (ev.key === 'Enter' && cl) pick(target); }}
        style={{
          position: 'relative', zIndex: 2, cursor: cl ? 'pointer' : 'default', display: 'flex', alignItems: 'center', gap: 16, minHeight: stub ? 64 : 96,
          padding: stub ? '20px 16px 12px' : '24px 16px 16px', background: TH.card, borderRadius: 22,
          border: `3.5px ${stub || !cl ? 'dashed' : 'solid'} ${border}`, boxShadow: TH.sh, scale: 'none',
          outline: cluster ? `2px dashed ${CL.o}` : undefined, outlineOffset: 5, transition: 'border-color .4s',
        } as CSSProperties}
      >
        {!cl ? (
          <>
            <div style={{ flex: 'none', width: 56, height: 56, borderRadius: 14, ...shimmer }} />
            <div style={{ flex: 1 }}>
              <div style={{ height: 10, width: '55%', borderRadius: 5, ...shimmer }} />
              <div style={{ height: 15, width: '80%', marginTop: 9, borderRadius: 5, ...shimmer }} />
            </div>
          </>
        ) : (
          <>
            {!stub && <Logo domain={s?.domain} glyph={GLY[s!.kind] ?? GLY.link} color={pal(srcName(s!))} size={56} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              {!stub && <div style={{ fontFamily: MONO, fontSize: 12.5, color: TH.mut, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sourceMeta(s!)}</div>}
              <div style={{ marginTop: stub ? 0 : 3, fontSize: stub ? 15 : 18, fontWeight: 700, lineHeight: 1.25, overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', color: stub ? CL.r : TH.ink }}>{title}</div>
              {labels.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 7 }}>
                  {labels.map((l) => <span key={l.key} title={l.title} style={{ fontSize: 10.5, fontWeight: 700, lineHeight: '18px', padding: '0 8px', borderRadius: 99, background: TONE[l.tone], color: '#fff', whiteSpace: 'nowrap' }}>{l.text}</span>)}
                </div>
              )}
              {cluster && <div style={{ marginTop: 7, fontFamily: MONO, fontSize: 11, fontWeight: 700, color: CL.o, overflowWrap: 'anywhere' }}>{cluster}</div>}
            </div>
            {tr && (
              <div title={`${TRUST[tr.level].label} source`} aria-label={`${TRUST[tr.level].label} source`} style={{ position: 'absolute', top: -16, right: -12, width: 40, height: 40, borderRadius: '50%', background: TRUST_C[tr.level], color: '#fff', display: 'grid', placeItems: 'center', boxShadow: '0 2px 8px #0002', fontFamily: MONO, fontWeight: 700, fontSize: 20 }}>
                {tr.level === 'good' ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg> : TRUST[tr.level].sym}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
