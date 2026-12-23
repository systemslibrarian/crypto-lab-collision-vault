import { mountSha256Pair } from './research/sha256-pair-ui';
import { mountNeulaser } from './research/neulaser-ui';
import './styles.css';

import { HashClient } from './hashing/client';
import type { HashAlgorithm } from './hashing/index';
import { PAIRS, loadPair, prefetchPairAssets, type LoadedPair } from './pairs/loader';
import type { PairManifestEntry } from './pairs/manifest';
import { buildProof, type PairProof } from './pairs/proof';
import { el } from './ui/common';
import { renderPairSelector } from './ui/pairSelector';
import { createByteDiff } from './ui/byteDiff';
import { renderDigestPanel, ALL_DEMO_ALGOS } from './ui/digestPanel';
import { renderResistancePanel } from './ui/resistancePanel';
import { renderExplainer } from './ui/explainer';
import { renderStateTrace } from './ui/stateTrace';
import { renderLedger } from './ui/ledger';
import { renderTamper } from './ui/tamper';
import { renderExtend } from './ui/extend';
import { renderProofActions } from './ui/proofActions';
import { renderMinimap } from './ui/byteMap';
import { renderPdfPreview } from './ui/pdfPreview';
import { mountPresenter } from './ui/presenter';

const app = document.getElementById('app');
if (!app) throw new Error('#app mount point missing');

const client = new HashClient();
let selectedId = PAIRS[0].id;
let renderToken = 0; // guards against out-of-order async renders
let vectorsPassed = false; // set once the hash self-test succeeds

// The exhibit strip: one link per exhibit, numbered as the panels are. Panels
// 2 to 9 belong to the selected pair and appear once its proof has rendered.
const EXHIBITS: Array<[string, string]> = [
  ['exhibit-1', 'Choose a collision pair'],
  ['exhibit-2', 'Two genuinely different files'],
  ['exhibit-3', 'Broken hash'],
  ['exhibit-4', 'Identical-prefix vs chosen-prefix'],
  ['exhibit-5', 'Inside the hash'],
  ['exhibit-6', 'Modern hashes resist'],
  ['exhibit-7', 'Verification ledger'],
  ['exhibit-8', 'Flip one bit'],
  ['exhibit-9', 'Mint your own colliding pair'],
  ['neulaser-2026', 'Neulaser'],
  ['reduced-sha2', 'Reduced-round SHA-2 research']
];

// ── static scaffold ────────────────────────────────────────────────────────
app.append(buildIntro());
app.append(buildExhibitStrip());

const selectorHost = el('div', { class: 'selector-host', id: 'exhibit-1' });
app.append(selectorHost);
app.append(
  el('p', { class: 'note also-here' }, [
    'Also on this page: ',
    el('a', { href: '#neulaser-2026', text: 'a 2026 collision where two internal states merge (Neulaser)' }),
    ', a different mechanism from the MD5 and SHA-1 pairs.'
  ])
);

const statusBanner = el('div', { class: 'status-banner', role: 'status', 'aria-live': 'polite' });
app.append(statusBanner);

const results = el('div', { id: 'results', class: 'results' });
app.append(results);

// A 2026 collision by a different mechanism sits beside the MD5 / SHA-1 pairs.
// It is a separate panel, like the reduced SHA-2 verifier below: the pair
// selector, proof export and presenter stay MD5 / SHA-1 only.
const neulaser = el('section', {
  class: 'research-context neulaser',
  id: 'neulaser-2026',
  'aria-labelledby': 'neulaser-heading'
});
mountNeulaser(neulaser);
app.append(neulaser);

const research = document.createElement('div');
research.innerHTML = `<section class="research-context" id="reduced-sha2" aria-labelledby="sha2-research-heading" style="padding:1.25rem;margin-top:1.5rem;line-height:1.7">
<h2 id="sha2-research-heading">Reduced-round SHA-2 research</h2>
<p><a style="color:inherit;text-decoration:underline" href="https://eprint.iacr.org/2026/232" target="_blank" rel="noopener noreferrer">EUROCRYPT 2026 work, received 12 February 2026</a> reaches 37-step SHA-256 collision attacks.</p>
<p><a style="color:inherit;text-decoration:underline" href="https://eprint.iacr.org/2026/1120" target="_blank" rel="noopener noreferrer">A preprint revised 9 September 2026</a> reports 38-step SHA-256/SHA-512 attacks, a 39-step result for SHA-512 only, and an actual colliding pair for 36-step SHA-256. Work-factor results and a supplied pair are different evidence.</p>
<p><strong>Full SHA-256 has 64 steps; SHA-512 has 80.</strong> These reduced-round results do not establish a full-round collision. The main selector retains its full-round hash comparisons. The separate verifier below checks the paper’s supplied Table 2 pair under its exact 36-step convention. It does not run the search attack or reproduce its work-factor estimates. Reviewed 12 October 2026.</p>
<div id="sha2-pair-verifier"></div>
</section>`;
app.append(research.firstElementChild!);
mountSha256Pair(document.getElementById('sha2-pair-verifier')!);
// The scope note closes the exhibits, at the end of <main>.
app.append(buildNonGoals());
markCurrentExhibitOnScroll();

function mountSelector(): void {
  selectorHost.replaceChildren(
    renderPairSelector(PAIRS, selectedId, (id) => {
      selectedId = id;
      mountSelector();
      void showPair(id);
    })
  );
}

// ── self-test gate: never display digests from an unvalidated implementation ──
async function start(): Promise<void> {
  mountSelector();
  setStatus('neutral', '…', `Validating hash implementations${client.offMainThread ? ' (worker)' : ''}…`);
  let ok = false;
  let failures: string[];
  try {
    const r = await client.selfTest();
    ok = r.ok;
    failures = r.failures;
  } catch (err) {
    failures = [(err as Error).message];
  }
  if (!ok) {
    setStatus('alarm', '⚠', 'Hash self-test FAILED — digests are not trustworthy and are not shown.');
    results.replaceChildren(
      errorPanel(
        'Hashing library failed its known-answer self-test',
        'A bundled hash produced a wrong digest for a standard test vector, so nothing is displayed (invariant 4). This usually means a corrupted dependency.',
        failures
      )
    );
    return;
  }
  vectorsPassed = true;
  setStatus('calm', '✓', `Hash implementations validated against known test vectors${client.offMainThread ? ' · hashing off the main thread' : ''}.`);
  await showPair(selectedId);
  // Warm the other pairs' assets (the SHAttered PDFs are ~400 KB each) during
  // idle time so switching pairs feels instant.
  prefetchPairAssets(selectedId);
}

// ── per-pair render ─────────────────────────────────────────────────────────
async function showPair(id: string): Promise<void> {
  const token = ++renderToken;
  const entry = PAIRS.find((p) => p.id === id);
  if (!entry) return;

  results.replaceChildren(loadingPanel(entry));
  const progress = results.querySelector<HTMLElement>('.hash-progress-text');

  let loaded: LoadedPair;
  try {
    loaded = await loadPair(entry);
  } catch (err) {
    if (token !== renderToken) return;
    results.replaceChildren(
      errorPanel(
        `Could not verify pair “${entry.label}”`,
        'The bundled bytes did not pass the live integrity check, so this pair is not shown as a collision (invariants 1–2 & 5).',
        [(err as Error).message]
      )
    );
    return;
  }
  if (token !== renderToken) return;

  // Hash both files under every algorithm, off the main thread, with progress.
  const totalSteps = ALL_DEMO_ALGOS.length * 2;
  let step = 0;
  const tick = (which: 'A' | 'B') => (algo: HashAlgorithm) => {
    step++;
    if (progress && token === renderToken) {
      progress.textContent = `Hashing file ${which}: ${algo.toUpperCase()} … (${step}/${totalSteps})`;
    }
  };

  let resA: Partial<Record<HashAlgorithm, string>>;
  let resB: Partial<Record<HashAlgorithm, string>>;
  try {
    resA = await client.hashFile(loaded.a, ALL_DEMO_ALGOS, (a) => tick('A')(a));
    resB = await client.hashFile(loaded.b, ALL_DEMO_ALGOS, (a) => tick('B')(a));
  } catch (err) {
    if (token !== renderToken) return;
    results.replaceChildren(
      errorPanel('Hashing failed', 'The hashing worker reported an error; no digests are shown.', [
        (err as Error).message
      ])
    );
    return;
  }
  if (token !== renderToken) return;

  const broken = entry.brokenHash;
  const digestA = resA[broken];
  const digestB = resB[broken];
  if (!digestA || !digestB) {
    results.replaceChildren(errorPanel('Hashing incomplete', 'A required digest was missing.', []));
    return;
  }

  const proof = buildProof(entry, loaded.a, loaded.b, digestA, resA, resB);
  renderNormal(proof);
}

/** Render the full, scrollable proof view for a computed pair. */
function renderNormal(proof: PairProof): void {
  const { entry, resA, resB, brokenDigest } = proof;
  const broken = entry.brokenHash;
  results.replaceChildren(
    renderProofToolbar(proof),
    exhibit(2, fileEvidencePanel(proof)),
    exhibit(3, renderDigestPanel(entry, brokenDigest, resB[broken] ?? '')),
    exhibit(4, renderExplainer(proof)),
    exhibit(5, renderStateTrace(proof)),
    exhibit(6, renderResistancePanel(resA, resB)),
    exhibit(7, renderLedger(proof, vectorsPassed)),
    exhibit(8, renderTamper(proof, client, vectorsPassed)),
    exhibit(9, renderExtend(proof, client))
  );
}

/** Give a numbered panel the anchor its exhibit-strip link points at. */
function exhibit<T extends HTMLElement>(n: number, panel: T): T {
  panel.id = `exhibit-${n}`;
  return panel;
}

function renderProofToolbar(proof: PairProof): HTMLElement {
  const present = el('button', {
    type: 'button',
    class: 'btn-sm present-btn',
    text: '▶ Presenter mode'
  });
  present.addEventListener('click', () => {
    mountPresenter(results, proof, () => {
      renderNormal(proof);
      // Return focus to where the presenter was opened from (WCAG 2.4.3); the
      // old button was replaced by the re-render, so target its successor.
      results.querySelector<HTMLElement>('.present-btn')?.focus();
    });
  });
  return el('div', { class: 'proof-toolbar' }, [renderProofActions(proof), present]);
}

// ── panels built here (intro / evidence / status / errors) ──────────────────
function buildIntro(): HTMLElement {
  const header = el('header', { class: 'cl-hero' }, [
    el('div', { class: 'cl-hero-main' }, [
      el('h1', { class: 'cl-hero-title', text: 'Collision Vault' }),
      el('p', {
        class: 'cl-hero-sub',
        text: 'Hash collisions · MD5 / SHA-1 broken · SHA-256 / SHA-3 resist'
      }),
      el('p', {
        class: 'cl-hero-desc',
        text:
          'Verify published MD5 and SHA-1 collision pairs live — two genuinely different files hashing to one digest — and watch SHA-256 / SHA-3 keep them apart, with the Merkle–Damgård chaining values traced as they re-converge.'
      })
    ]),
    el('aside', { class: 'cl-hero-why', 'aria-label': 'Why it matters' }, [
      el('span', { class: 'cl-hero-why-label', text: 'WHY IT MATTERS' }),
      el('p', {
        class: 'cl-hero-why-text',
        text:
          'To check file integrity, compare a SHA-256 or SHA3-256 digest with an expected digest obtained from a trusted source, such as a signed release manifest. A collision shows that two different files share a digest. Finding a match for an independently fixed file is the separate second-preimage problem.'
      })
    ])
  ]);
  return header;
}

function buildExhibitStrip(): HTMLElement {
  const list = el('ol', { role: 'list' });
  EXHIBITS.forEach(([target, title], index) => {
    list.append(
      el('li', {}, [
        el('a', { class: 'exhibit-strip-item', href: `#${target}` }, [
          el('span', { class: 'exhibit-strip-num', 'aria-hidden': 'true', text: String(index + 1).padStart(2, '0') }),
          ` ${title}`
        ])
      ])
    );
  });
  return el('nav', { class: 'exhibit-strip', 'aria-label': 'Exhibits' }, [list]);
}

// Underline the strip cell of the exhibit being read. Targets are looked up on
// every pass because the pair panels are re-rendered when the pair changes.
function markCurrentExhibitOnScroll(): void {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.exhibit-strip-item')];
  let frame = 0;
  const mark = (): void => {
    frame = 0;
    // An exhibit is current once its top has passed just under the sticky top bar.
    const line = (document.querySelector('.cl-topbar')?.getBoundingClientRect().bottom ?? 0) + 32;
    let current = -1;
    let currentBottom = 0;
    EXHIBITS.forEach(([target], index) => {
      const box = document.getElementById(target)?.getBoundingClientRect();
      if (box && box.height > 0 && box.top <= line) {
        current = index;
        currentBottom = box.bottom;
      }
    });
    // Past the end of the exhibits (the scope note, Further reading and below), no cell is current.
    if (current === EXHIBITS.length - 1 && currentBottom < line) current = -1;
    links.forEach((link, index) => {
      if (index === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  window.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(mark);
  }, { passive: true });
  window.addEventListener('resize', mark);
  mark();
}

function buildNonGoals(): HTMLElement {
  const items: Array<[string, string]> = [
    ['Not collision-finding', 'This verifies published pairs. Real collisions are found offline with enormous compute (e.g. GPU clusters running differential-path search like HashClash / the SHAttered attack).'],
    ['Not length-extension', 'Section 9 grows an existing collision by appending bytes to both halves; that is not the length-extension attack, which forges H(secret‖m‖pad‖ext) from H(secret‖m) without the secret — a different demo (Babel Hash / MAC Race).'],
    ['Not preimage attacks', 'Collision resistance (find any two colliding inputs) ≠ preimage (invert a digest) ≠ second-preimage (match a given input). This lab is about collisions only.'],
    ['Nothing persisted', 'No backend, no network at runtime, no telemetry, no storage.']
  ];
  const ul = el('ul', { class: 'nongoals' });
  for (const [t, d] of items) {
    ul.append(el('li', {}, [el('strong', { text: `${t}: ` }), document.createTextNode(d)]));
  }
  return el('section', { class: 'panel nongoals-panel', 'aria-label': 'What this lab is not' }, [
    el('h2', { text: 'What this lab is not' }),
    ul,
    el('p', {}, [
      el('a', { href: 'https://opencryptology.org/2026/3229', text: 'Tim Cotten, ePrint 2026/3229' }),
      document.createTextNode(' (preprint revised 9 December 2026) reports a preimage result for the 31-step MD5 compression function at a fixed chaining value. That does not invert a properly padded 31-step hash or full 64-step MD5.')
    ])
  ]);
}

function fileEvidencePanel(proof: PairProof): HTMLElement {
  const entry = proof.entry;
  const panel = el('section', { class: 'panel evidence-panel', 'aria-labelledby': 'evidence-title' });
  panel.append(
    el('div', { class: 'panel-head' }, [
      el('h2', { id: 'evidence-title', text: '2 · Two genuinely different files' })
    ]),
    el('p', { class: 'note' }, [
      document.createTextNode(`File A is ${entry.describesA}; File B is ${entry.describesB}. `),
      document.createTextNode('The hex below shows they really differ — non-printable bytes render as “.”.')
    ])
  );

  if (entry.isPdf) {
    panel.append(renderPdfPreview(entry));
  }

  panel.append(renderMinimap(proof));
  panel.append(createByteDiff(proof.a, proof.b).element);
  return panel;
}

function loadingPanel(entry: PairManifestEntry): HTMLElement {
  return el('section', { class: 'panel loading-panel', role: 'status', 'aria-live': 'polite' }, [
    el('h2', { text: `Loading “${entry.label}”…` }),
    el('div', { class: 'spinner', 'aria-hidden': 'true' }),
    el('p', { class: 'hash-progress-text', text: 'Loading bundled bytes and validating the collision…' })
  ]);
}

function errorPanel(title: string, body: string, details: string[]): HTMLElement {
  const panel = el('section', { class: 'panel error-panel is-alarm', role: 'alert' }, [
    el('div', { class: 'panel-head' }, [
      el('h2', {}, [el('span', { 'aria-hidden': 'true', text: '⚠ ' }), document.createTextNode(title)])
    ]),
    el('p', { text: body })
  ]);
  if (details.length) {
    const pre = el('pre', { class: 'error-details', tabindex: '0' });
    pre.textContent = details.join('\n');
    panel.append(pre);
  }
  return panel;
}

function setStatus(kind: 'alarm' | 'calm' | 'neutral', icon: string, text: string): void {
  statusBanner.className = `status-banner status-${kind}`;
  statusBanner.replaceChildren(
    el('span', { class: 'status-icon', 'aria-hidden': 'true', text: icon }),
    el('span', { text })
  );
}

void start();
