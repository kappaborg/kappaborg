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
    scene: { panel: '#0d1117', road: '#1c2128', marking: '#6e7681', vehicle: '#3d444d', glass: '#0d1117', housing: '#262c36', red: '#f85149', amber: '#d29922', green: '#3fb950' },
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
    scene: { panel: '#ffffff', road: '#eaeef2', marking: '#afb8c1', vehicle: '#8c959f', glass: '#ffffff', housing: '#424a53', red: '#cf222e', amber: '#bf8700', green: '#1a7f37' },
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

  // Right side: a stylised traffic-camera feed (the ATMS / computer-vision work),
  // with vehicles and a pedestrian moving through and being "detected".
  const X0 = 588, Y0 = 22, PW = 384, PH = 236;
  const ROAD_TOP = 112, ROAD_BOT = 200, HUD = Y0 + PH - 32;
  const s = t.scene;

  const corners = (x, y, w, h, k = 7) =>
    [
      `M${x},${y + k}V${y}H${x + k}`,
      `M${x + w - k},${y}H${x + w}V${y + k}`,
      `M${x + w},${y + h - k}V${y + h}H${x + w - k}`,
      `M${x + k},${y + h}H${x}V${y + h - k}`,
    ].join(' ');

  const tag = (label, x, y) => {
    const w = Math.round(label.length * 6.3 + 8);
    return `<rect x="${x}" y="${y}" width="${w}" height="14" rx="2" fill="${t.accent}"/>` +
      `<text x="${x + 4}" y="${y + 10.5}" font-family="${MONO}" font-size="9.5" fill="${s.panel}">${label}</text>`;
  };

  const shapes = {
    car: (w = 46, h = 22) => ({ w, h, svg:
      `<rect width="${w}" height="${h}" rx="6" fill="${s.vehicle}"/>` +
      `<rect x="${w * 0.28}" y="4" width="${w * 0.44}" height="${h - 8}" rx="3" fill="${s.glass}"/>` }),
    bus: (w = 84, h = 24) => ({ w, h, svg:
      `<rect width="${w}" height="${h}" rx="4" fill="${s.vehicle}"/>` +
      [0, 1, 2, 3, 4].map((i) => `<rect x="${8 + i * 15}" y="5" width="10" height="${h - 10}" rx="2" fill="${s.glass}"/>`).join('') }),
    truck: (w = 66, h = 24) => ({ w, h, svg:
      `<rect width="${w - 18}" height="${h}" rx="3" fill="${s.vehicle}"/>` +
      `<rect x="${w - 16}" y="2" width="16" height="${h - 4}" rx="4" fill="${s.vehicle}"/>` +
      `<rect x="${w - 10}" y="6" width="6" height="${h - 12}" rx="1" fill="${s.glass}"/>` }),
    person: () => ({ w: 12, h: 24, svg:
      `<circle cx="6" cy="4" r="4" fill="${s.vehicle}"/>` +
      `<rect x="2" y="9" width="8" height="15" rx="3" fill="${s.vehicle}"/>` }),
  };

  // Each mover sits at a sensible resting x (used when motion is reduced) and
  // animates from just off the left/right edge to just off the other edge.
  const movers = [
    { kind: 'car', label: 'car 0.94', y: 122, x: 640, dir: 1, dur: 8, delay: 0 },
    { kind: 'truck', label: 'truck 0.89', y: 120, x: 820, dir: 1, dur: 8, delay: -4 },
    { kind: 'bus', label: 'bus 0.91', y: 166, x: 700, dir: -1, dur: 11, delay: -2 },
    { kind: 'car', label: 'car 0.97', y: 168, x: 880, dir: -1, dur: 11, delay: -7.5 },
    { kind: 'person', label: 'person 0.92', y: 72, x: 760, dir: 1, dur: 16, delay: -6 },
  ];
  const css = [];
  const groups = movers.map((m, i) => {
    const sh = shapes[m.kind]();
    const left = X0 - sh.w - 30 - m.x;  // offset that puts it off the left edge
    const right = X0 + PW + 30 - m.x;   // offset that puts it off the right edge
    const [from, to] = m.dir > 0 ? [left, right] : [right, left];
    css.push(`.m${i}{animation:m${i} ${m.dur}s linear ${m.delay}s infinite}` +
      `@keyframes m${i}{from{transform:translateX(${from}px)}to{transform:translateX(${to}px)}}`);
    return `<g transform="translate(${m.x},${m.y})"><g class="m${i} mv">${sh.svg}` +
      `<rect x="-5" y="-5" width="${sh.w + 10}" height="${sh.h + 10}" fill="${t.accentSoft}"/>` +
      `<path d="${corners(-5, -5, sh.w + 10, sh.h + 10)}" fill="none" stroke="${t.accent}" stroke-width="1.6"/>` +
      tag(m.label, -5, -21) + `</g></g>`;
  });

  const crosswalk = [];
  for (let y = ROAD_TOP + 6; y < ROAD_BOT - 4; y += 12)
    crosswalk.push(`<rect x="${X0 + PW - 70}" y="${y}" width="24" height="6" rx="1" fill="${s.marking}" opacity="0.55"/>`);

  const LX = X0 + PW - 34; // traffic light x
  const scene = `
<clipPath id="feed"><rect x="${X0}" y="${Y0}" width="${PW}" height="${PH}" rx="10"/></clipPath>
<g clip-path="url(#feed)">
  <rect x="${X0}" y="${Y0}" width="${PW}" height="${PH}" fill="${s.panel}"/>
  <rect x="${X0}" y="${ROAD_TOP}" width="${PW}" height="${ROAD_BOT - ROAD_TOP}" fill="${s.road}"/>
  <line x1="${X0}" y1="${ROAD_TOP}" x2="${X0 + PW}" y2="${ROAD_TOP}" stroke="${s.marking}" stroke-width="1.5" opacity="0.6"/>
  <line x1="${X0}" y1="${ROAD_BOT}" x2="${X0 + PW}" y2="${ROAD_BOT}" stroke="${s.marking}" stroke-width="1.5" opacity="0.6"/>
  <line class="dash" x1="${X0 - 40}" y1="${(ROAD_TOP + ROAD_BOT) / 2}" x2="${X0 + PW + 40}" y2="${(ROAD_TOP + ROAD_BOT) / 2}" stroke="${s.marking}" stroke-width="2" stroke-dasharray="14 12" opacity="0.7"/>
  ${crosswalk.join('')}
  ${groups.join('\n  ')}
  <rect x="${LX - 1}" y="70" width="2" height="${ROAD_TOP - 70}" fill="${s.vehicle}"/>
  <rect x="${LX - 9}" y="${Y0 + 34}" width="18" height="42" rx="5" fill="${s.housing}"/>
  <circle class="lr" cx="${LX}" cy="${Y0 + 45}" r="4.5" fill="${s.red}"/>
  <circle class="la" cx="${LX}" cy="${Y0 + 55}" r="4.5" fill="${s.amber}"/>
  <circle class="lg" cx="${LX}" cy="${Y0 + 65}" r="4.5" fill="${s.green}"/>
  <rect x="${X0}" y="${Y0}" width="${PW}" height="26" fill="${s.panel}" opacity="0.92"/>
  <line x1="${X0}" y1="${Y0 + 26}" x2="${X0 + PW}" y2="${Y0 + 26}" stroke="${t.line}"/>
  <circle class="blink" cx="${X0 + 14}" cy="${Y0 + 13}" r="3.5" fill="${s.red}"/>
  <text x="${X0 + 23}" y="${Y0 + 17}" font-family="${MONO}" font-size="10.5" fill="${t.ink2}">LIVE · CAM 03 · junction 7</text>
  <text x="${X0 + PW - 12}" y="${Y0 + 17}" text-anchor="end" font-family="${MONO}" font-size="10.5" fill="${t.muted}">atms-vision · 24 fps</text>
  <rect x="${X0}" y="${HUD}" width="${PW}" height="32" fill="${s.panel}"/>
  <line x1="${X0}" y1="${HUD}" x2="${X0 + PW}" y2="${HUD}" stroke="${t.line}"/>
  <text x="${X0 + 12}" y="${HUD + 20}" font-family="${MONO}" font-size="10.5" fill="${t.ink2}">tracks <tspan fill="${t.ink}">5</tspan>  ·  queue <tspan fill="${t.ink}">3</tspan>  ·  <tspan fill="${t.accent}">→ extend green +4s</tspan>  ·  11 ms</text>
</g>
<rect x="${X0 + 0.5}" y="${Y0 + 0.5}" width="${PW - 1}" height="${PH - 1}" rx="10" fill="none" stroke="${t.line}"/>
`;

  const body = `
<style>
  .blink { animation: blink 1.1s steps(1) infinite; }
  .dash { animation: dash 1.2s linear infinite; }
  .lr { animation: lr 12s steps(1) infinite; }
  .la { animation: la 12s steps(1) infinite; }
  .lg { animation: lg 12s steps(1) infinite; }
  @keyframes blink { 50% { opacity: 0; } }
  @keyframes dash { to { stroke-dashoffset: -26; } }
  @keyframes lr { 0% { opacity: 1; } 45% { opacity: .18; } }
  @keyframes la { 0% { opacity: .18; } 90% { opacity: 1; } }
  @keyframes lg { 0% { opacity: .18; } 45% { opacity: 1; } 90% { opacity: .18; } }
  ${css.join('\n  ')}
  @media (prefers-reduced-motion: reduce) { .blink, .dash, .lr, .la, .lg, .mv { animation: none; } .la, .lr { opacity: .18; } }
</style>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.surface}" stroke="${t.line}"/>
${scene}
<text x="40" y="58" font-family="${MONO}" font-size="13" fill="${t.muted}">~/kappaborg <tspan fill="${t.accent}">$</tspan> whoami<tspan class="blink" fill="${t.accent}">_</tspan></text>
<text x="38" y="132" font-family="${SERIF}" font-size="54" font-weight="600" fill="${t.ink}" letter-spacing="-0.5">İsmet Ozan</text>
<text x="38" y="190" font-family="${SERIF}" font-size="54" font-weight="600" fill="${t.ink}" letter-spacing="-0.5">Karabinar<tspan fill="${t.accent}">.</tspan></text>
<text x="40" y="232" font-family="${SANS}" font-size="16" fill="${t.ink2}">Software engineer · computer vision, ML systems, full-stack products</text>
<text x="40" y="256" font-family="${MONO}" font-size="12" fill="${t.muted}">Sarajevo, BiH · Software Engineering @ IUS</text>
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
