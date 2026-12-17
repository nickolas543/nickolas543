// Draws the "Most used languages" card from the public GitHub API.
// Run from the repository root: node scripts/languages.mjs
import fs from 'node:fs';

const USER = 'nickolas543';
const SKIP = [
  'nickolas543', // this profile repository
  // Already counted inside Smart-Pool-Guardian-App
  'Smart-Pool-Guardian',
  'Smart-Pool-Guardian-FrontEnd',
];
const FORKS = []; // team projects kept as a fork; other forks are ignored
const MAX = 6;

const COLORS = {
  CSS: '#8a63d2', Java: '#d98a2b', HTML: '#e8553a', JavaScript: '#f0d43a', TypeScript: '#3b82d6',
  PowerShell: '#4fb3bf', Python: '#4b8bbe', 'C++': '#f34b7d', C: '#8b949e', 'C#': '#3fa34d',
  PHP: '#7a86c8', Kotlin: '#a97bff', Dart: '#00b4ab', Go: '#00add8', Shell: '#89e051',
  Vue: '#41b883', SCSS: '#c6538c', Other: '#8b949e',
};
const SPARE = ['#e0679b', '#5fb878', '#c59a4a', '#6c9ce0', '#b07cd8', '#4fb3bf'];

const api = async (path) => {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'profile-readme' };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
};

const repos = (await api(`/users/${USER}/repos?per_page=100`))
  .filter((r) => !SKIP.includes(r.name) && (!r.fork || FORKS.includes(r.name)));
const bytes = {};
for (const repo of repos) {
  for (const [name, size] of Object.entries(await api(`/repos/${repo.full_name}/languages`))) {
    bytes[name] = (bytes[name] || 0) + size;
  }
}
const total = Object.values(bytes).reduce((a, b) => a + b, 0);
if (!total) throw new Error('No language data, keeping the current card');

let list = Object.entries(bytes).sort((a, b) => b[1] - a[1]);
if (list.length > MAX) {
  const rest = list.slice(MAX - 1).reduce((sum, [, size]) => sum + size, 0);
  list = [...list.slice(0, MAX - 1), ['Other', rest]];
}
const langs = list.map(([name, size], i) => ({
  name,
  share: size / total,
  label: `${((100 * size) / total).toFixed(1)}%`,
  color: COLORS[name] || SPARE[i % SPARE.length],
}));
const summary = langs.map((l) => `${l.name} ${l.label}`).join(', ');

// Text is drawn as shapes, so it looks the same on every device.
const glyphs = JSON.parse(fs.readFileSync('scripts/glyphs.json', 'utf8'));
const glyph = (c) => glyphs[c] || glyphs['?'];
const widthOf = (s) => [...s].reduce((w, c) => w + glyph(c)[0], 0);
const text = (s, x, y, fill) => {
  let at = 0;
  const shapes = [...s].map((c) => {
    const [advance, d] = glyph(c);
    const shape = d ? `<path transform="translate(${at.toFixed(2)})" d="${d}"/>` : '';
    at += advance;
    return shape;
  });
  return `<g fill="${fill}" transform="translate(${x.toFixed(2)} ${y})">${shapes.join('')}</g>`;
};

const W = 472, PAD = 24, GAP = 4, MIN = 6;
const H = 80 + Math.ceil(langs.length / 2) * 34;
const room = W - 2 * PAD - GAP * (langs.length - 1) - MIN * langs.length;
const themes = {
  dark: { ink: '#f0f6fc', soft: '#9198a1', tile: '#161b22', line: '#30363d' },
  light: { ink: '#1f2328', soft: '#59636e', tile: '#f6f8fa', line: '#d1d9e0' },
};
for (const [theme, t] of Object.entries(themes)) {
  let x = PAD;
  let bar = '';
  let legend = '';
  langs.forEach((l, i) => {
    const w = MIN + room * l.share;
    bar += `<rect x="${x.toFixed(1)}" y="26" width="${w.toFixed(1)}" height="12" rx="${Math.min(4, w / 2).toFixed(1)}" fill="${l.color}"/>`;
    x += w + GAP;
    const cx = PAD + (i % 2) * 224;
    const cy = 76 + Math.floor(i / 2) * 34;
    legend += `<circle cx="${cx + 5}" cy="${cy - 5}" r="5" fill="${l.color}"/>`
      + text(l.name, cx + 20, cy, t.ink)
      + text(l.label, cx + 200 - widthOf(l.label), cy, t.soft);
  });
  fs.writeFileSync(`assets/languages-${theme}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${summary}"><style>.g{transform-origin:${PAD}px 0;animation:g .9s cubic-bezier(.2,.7,.2,1) both}@keyframes g{from{transform:scaleX(0)}}@media (prefers-reduced-motion:reduce){.g{animation:none}}</style><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="16" fill="${t.tile}" stroke="${t.line}"/><g class="g">${bar}</g>${legend}</svg>\n`);
}

const readme = fs.readFileSync('README.md', 'utf8');
fs.writeFileSync('README.md', readme.replace(/(assets\/languages-light\.svg" alt=")[^"]*/, (_, start) => start + summary));
console.log(summary);
