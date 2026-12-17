#!/usr/bin/env node
// Builds every image in assets/ and the auto-updated blocks in README.md.
// No dependencies; needs Node 18+ (global fetch).
//
//   node scripts/build.mjs            # use live GitHub data (GITHUB_TOKEN optional)
//   node scripts/build.mjs --offline  # reuse data/github.json, no network

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { groups, fallbackDescriptions } from './projects.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const USER = 'kappaborg';
const OFFLINE = process.argv.includes('--offline');

// ---------------------------------------------------------------- theme

const THEMES = {
  dark: {
    ink: '#e6edf3',
    ink2: '#9198a1',
    muted: '#656c76',
    line: '#30363d',
    surface: '#151b23',
    accent: '#ff7b54',
    accentSoft: 'rgba(255,123,84,0.14)',
    dot: '#3d444d',
  },
  light: {
    ink: '#1f2328',
    ink2: '#59636e',
    muted: '#818b98',
    line: '#d1d9e0',
    surface: '#f6f8fa',
    accent: '#c4441f',
    accentSoft: 'rgba(196,68,31,0.10)',
    dot: '#d1d9e0',
  },
};

const SANS = `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif`;
const MONO = `ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace`;
const SERIF = `Charter, 'Bitstream Charter', 'Sitka Text', Cambria, Georgia, serif`;

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const svg = (w, h, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
${body}
</svg>
`;

// ---------------------------------------------------------------- header

function header(t) {
  const W = 1000;
  const H = 280;

  // Dot field on the right, with a "detection box" sweeping across it.
  const dots = [];
  const gx0 = 640, gy0 = 44, step = 16, cols = 21, rows = 12;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Fade the field toward its left edge so it never collides with the name.
      const o = Math.min(1, 0.15 + c / (cols * 0.55));
      dots.push(`<circle cx="${gx0 + c * step}" cy="${gy0 + r * step}" r="1.6" fill="${t.dot}" opacity="${o.toFixed(2)}"/>`);
    }
  }

  const box = (x, y, w, h) => {
    const k = 12; // corner length
    return [
      `M${x},${y + k}V${y}H${x + k}`,
      `M${x + w - k},${y}H${x + w}V${y + k}`,
      `M${x + w},${y + h - k}V${y + h}H${x + w - k}`,
      `M${x + k},${y + h}H${x}V${y + h - k}`,
    ].join(' ');
  };

  const body = `
<style>
  .scan { animation: scan 9s cubic-bezier(.65,0,.35,1) infinite; }
  .blink { animation: blink 1.1s steps(1) infinite; }
  @keyframes scan {
    0%, 8%   { transform: translate(0px, 0px); }
    30%, 40% { transform: translate(112px, 48px); }
    62%, 72% { transform: translate(48px, 96px); }
    92%,100% { transform: translate(0px, 0px); }
  }
  @keyframes blink { 50% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .scan, .blink { animation: none; } }
</style>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.surface}" stroke="${t.line}"/>
${dots.join('\n')}
<g class="scan">
  <rect x="704" y="60" width="112" height="80" fill="${t.accentSoft}"/>
  <path d="${box(704, 60, 112, 80)}" fill="none" stroke="${t.accent}" stroke-width="2"/>
  <rect x="704" y="42" width="98" height="16" fill="${t.accent}"/>
  <text x="709" y="54" font-family="${MONO}" font-size="11" fill="${t.surface}">signal 0.962</text>
</g>

<text x="40" y="58" font-family="${MONO}" font-size="13" fill="${t.muted}">~/kappaborg <tspan fill="${t.accent}">$</tspan> whoami<tspan class="blink" fill="${t.accent}">_</tspan></text>
<text x="38" y="132" font-family="${SERIF}" font-size="54" font-weight="600" fill="${t.ink}" letter-spacing="-0.5">İsmet Ozan</text>
<text x="38" y="190" font-family="${SERIF}" font-size="54" font-weight="600" fill="${t.ink}" letter-spacing="-0.5">Karabinar<tspan fill="${t.accent}">.</tspan></text>
<text x="40" y="232" font-family="${SANS}" font-size="16" fill="${t.ink2}">Software engineer · computer vision, ML systems, full-stack products</text>
<text x="40" y="256" font-family="${MONO}" font-size="12" fill="${t.muted}">Sarajevo, BiH · Software Engineering @ International University of Sarajevo</text>
`;
  return svg(W, H, body, 'İsmet Ozan Karabinar — software engineer');
}

// ---------------------------------------------------------------- project card

function card(p, t) {
  const W = 480;
  const H = 150;
  const tagSpans = [];
  let x = 20;
  for (const tag of p.tags) {
    const w = Math.round(tag.length * 6.9 + 16);
    tagSpans.push(
      `<rect x="${x}" y="110" width="${w}" height="22" rx="11" fill="none" stroke="${t.line}"/>` +
        `<text x="${x + w / 2}" y="125" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${t.ink2}">${esc(tag)}</text>`,
    );
    x += w + 6;
  }

  const badge = p.badge
    ? (() => {
        const label = p.badge === 'live' ? '● live' : '◆ ' + p.badge;
        const w = label.length * 7 + 14;
        return `<rect x="${W - 20 - w}" y="18" width="${w}" height="20" rx="10" fill="${t.accentSoft}"/>
<text x="${W - 20 - w / 2}" y="32" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${t.accent}">${esc(label)}</text>`;
      })()
    : `<text x="${W - 20}" y="33" text-anchor="end" font-family="${MONO}" font-size="13" fill="${t.muted}">↗</text>`;

  const body = `
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${t.surface}" stroke="${t.line}"/>
<rect x="0.5" y="18" width="3" height="22" fill="${t.accent}"/>
<text x="20" y="35" font-family="${SANS}" font-size="17" font-weight="600" fill="${t.ink}">${esc(p.name)}</text>
${badge}
${p.lines
  .map((l, i) => `<text x="20" y="${66 + i * 20}" font-family="${SANS}" font-size="13.5" fill="${t.ink2}">${esc(l)}</text>`)
  .join('\n')}
${tagSpans.join('\n')}
`;
  return svg(W, H, body, `${p.name}: ${p.lines.join(' ')}`);
}

// ---------------------------------------------------------------- languages

const LANG_COLORS = {
  Python: '#3572A5',
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Swift: '#ffac45',
  Dart: '#00B4AB',
  C: '#8a8a8a',
  Svelte: '#ff3e00',
  Assembly: '#6E4C13',
  Shell: '#89e051',
  'C#': '#178600',
  Java: '#b07219',
  Rust: '#dea584',
  Kotlin: '#A97BFF',
  Go: '#00ADD8',
  PLpgSQL: '#336790',
};
// Markup, notebooks and build files say little about what I write, so leave them out.
const IGNORE = new Set(['HTML', 'CSS', 'SCSS', 'TeX', 'Jupyter Notebook', 'Makefile', 'Dockerfile', 'Procfile', 'Batchfile', 'Go Template', 'Smarty', 'Mustache', 'PowerShell']);

function languages(stats, t) {
  const W = 1000;
  const H = 124;
  const total = stats.reduce((a, s) => a + s.bytes, 0);
  let x = 40;
  const barW = W - 80;
  const segs = [];
  const legend = [];
  stats.forEach((s, i) => {
    const w = (s.bytes / total) * barW;
    const color = LANG_COLORS[s.name] || t.muted;
    segs.push(`<rect x="${x.toFixed(1)}" y="20" width="${Math.max(w - 2, 1).toFixed(1)}" height="10" fill="${color}"/>`);
    x += w;
    const col = i % 5;
    const row = Math.floor(i / 5);
    const lx = 40 + col * 190;
    const ly = 62 + row * 26;
    legend.push(
      `<circle cx="${lx + 5}" cy="${ly - 4}" r="5" fill="${color}"/>` +
        `<text x="${lx + 16}" y="${ly}" font-family="${SANS}" font-size="13" fill="${t.ink}">${esc(s.name)} ` +
        `<tspan font-family="${MONO}" font-size="12" fill="${t.muted}">${((s.bytes / total) * 100).toFixed(1)}%</tspan></text>`,
    );
  });
  const body = `
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${t.surface}" stroke="${t.line}"/>
<clipPath id="bar"><rect x="40" y="20" width="${barW}" height="10" rx="5"/></clipPath>
<g clip-path="url(#bar)">${segs.join('')}</g>
${legend.join('\n')}
`;
  return svg(W, H, body, 'Languages across my public repositories');
}

// ---------------------------------------------------------------- data

async function gh(path) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'profile-readme-builder' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

async function loadData() {
  const cache = join(ROOT, 'data', 'github.json');
  if (OFFLINE) return JSON.parse(await readFile(cache, 'utf8'));

  const repos = (await gh(`/users/${USER}/repos?per_page=100&type=owner&sort=pushed`)).filter(
    (r) => !r.fork && !r.archived && r.size > 0 && r.name !== USER,
  );
  const langTotals = {};
  for (const r of repos) {
    const langs = await gh(`/repos/${USER}/${r.name}/languages`);
    for (const [k, v] of Object.entries(langs)) langTotals[k] = (langTotals[k] || 0) + v;
  }
  const data = {
    generatedAt: new Date().toISOString().slice(0, 10),
    languages: langTotals,
    recent: repos.slice(0, 6).map((r) => ({
      name: r.name,
      url: r.html_url,
      description: r.description || fallbackDescriptions[r.name] || null,
      language: r.language,
      pushedAt: r.pushed_at.slice(0, 10),
    })),
    publicRepos: repos.length,
  };
  await mkdir(dirname(cache), { recursive: true });
  await writeFile(cache, JSON.stringify(data, null, 2) + '\n');
  return data;
}

function topLanguages(totals, n = 10) {
  const list = Object.entries(totals)
    .filter(([k]) => !IGNORE.has(k))
    .map(([name, bytes]) => ({ name, bytes }))
    .sort((a, b) => b.bytes - a.bytes);
  const top = list.slice(0, n - 1);
  const rest = list.slice(n - 1).reduce((a, s) => a + s.bytes, 0);
  if (rest > 0) top.push({ name: 'Other', bytes: rest });
  return top;
}

// ---------------------------------------------------------------- README blocks

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDate = (d) => `${+d.slice(8, 10)} ${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

// First clause only, and never longer than ~90 characters.
function shorten(d) {
  let s = d.split(/(?<=\.)\s|\s[—–-]\s/)[0].trim().replace(/\.$/, '');
  if (s.length > 90) s = s.slice(0, s.lastIndexOf(' ', 88)) + '…';
  return s;
}

function recentBlock(data) {
  const rows = data.recent.map(
    (r) =>
      `| [\`${r.name}\`](${r.url}) | ${r.description ? esc(shorten(r.description)).replace(/\|/g, '\\|') : '—'} | ${r.language || '—'} | ${fmtDate(r.pushedAt)} |`,
  );
  return ['| Repository | What it is | Language | Last push |', '|---|---|---|---|', ...rows].join('\n');
}

function projectsBlock() {
  const pic = (p) =>
    `<a href="${p.url}"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/cards/${p.slug}-dark.svg"><img src="assets/cards/${p.slug}-light.svg" width="49%" alt="${esc(p.name)}: ${esc(p.lines.join(' '))}"></picture></a>`;
  return groups
    .map((g) => {
      const pairs = [];
      for (let i = 0; i < g.projects.length; i += 2) pairs.push(g.projects.slice(i, i + 2).map(pic).join('\n'));
      return `### ${g.title}\n\n<p>\n${pairs.join('\n</p>\n<p>\n')}\n</p>`;
    })
    .join('\n\n');
}

function replaceBlock(src, name, content) {
  const re = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!re.test(src)) throw new Error(`README is missing the ${name} markers`);
  return src.replace(re, `$1\n${content}\n$2`);
}

// ---------------------------------------------------------------- main

const data = await loadData();
const langs = topLanguages(data.languages);

await mkdir(join(ROOT, 'assets', 'cards'), { recursive: true });
for (const [mode, t] of Object.entries(THEMES)) {
  await writeFile(join(ROOT, 'assets', `header-${mode}.svg`), header(t));
  await writeFile(join(ROOT, 'assets', `languages-${mode}.svg`), languages(langs, t));
  for (const g of groups) for (const p of g.projects) await writeFile(join(ROOT, 'assets', 'cards', `${p.slug}-${mode}.svg`), card(p, t));
}

const readmePath = join(ROOT, 'README.md');
let readme = await readFile(readmePath, 'utf8');
readme = replaceBlock(readme, 'projects', projectsBlock());
readme = replaceBlock(readme, 'recent', recentBlock(data));
readme = replaceBlock(readme, 'updated', `<sub>Repository table and language chart rebuilt daily by a GitHub Action · last run ${fmtDate(data.generatedAt)}</sub>`);
await writeFile(readmePath, readme);

console.log(`built ${2 + 2 + groups.flatMap((g) => g.projects).length * 2} images; ${data.recent.length} recent repos; top language ${langs[0]?.name}`);
