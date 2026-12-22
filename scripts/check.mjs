// Fails if any page refers to a local file or #fragment that does not exist,
// or if the home page leaves out an app page. Run with: node scripts/check.mjs
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';

const SITE = 'site';
// Kultr's web player, built into site/KultrWeb/ by the deploy, not kept here.
const PLAYER = 'KultrWeb';
const problems = [];

function pages(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (path === join(SITE, PLAYER)) return [];
    if (statSync(path).isDirectory()) return pages(path);
    return name.endsWith('.html') ? [path] : [];
  });
}

const all = pages(SITE);
for (const file of all) {
  const page = relative(SITE, file);
  const html = readFileSync(file, 'utf8');
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  // 404.html is served at any address; its links start from the site's root.
  const from = page === '404.html' ? SITE : dirname(file);
  const refs = [
    ...[...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]),
    ...[...html.matchAll(/\ssrcset="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((s) => s.trim().split(/\s+/)[0])),
  ];
  for (const ref of refs) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(ref)) continue; // https:, obtainium:, sidestore: …
    if (ref.startsWith('/')) {
      problems.push(`${page}: "${ref}" starts with /, which breaks while the site lives under /Website/`);
      continue;
    }
    const [path, frag] = ref.split('#');
    if (!path) {
      if (frag && !ids.has(frag)) problems.push(`${page}: no element with id "${frag}"`);
      continue;
    }
    let target = join(from, path);
    if (relative(SITE, target).split(/[\\/]/)[0] === PLAYER) continue;
    if (path.endsWith('/') || path === '.' || path === '..') target = join(target, 'index.html');
    if (!existsSync(target)) problems.push(`${page}: missing file ${ref}`);
  }
}

// Addresses written out in full for evropiani.com (link previews, the
// sitemap, the iPhone source in the store badges) point at files that exist,
// and each page names its own address as the canonical one.
const DOMAIN = 'https://evropiani.com/';
const COPIED = ['apps.json', 'announcements.json']; // put in by scripts/copies.mjs at deploy time
const sitemap = readFileSync(join(SITE, 'sitemap.xml'), 'utf8');
for (const file of [...all, join(SITE, 'sitemap.xml')]) {
  const page = relative(SITE, file);
  const text = readFileSync(file, 'utf8');
  for (const [full] of text.matchAll(/https(?::|%3A)(?:\/|%2F){2}evropiani\.com(?:\/|%2F)[^"<\s&]*/gi)) {
    const path = decodeURIComponent(full).slice(DOMAIN.length);
    if (COPIED.includes(path)) continue;
    const target = !path || path.endsWith('/') ? join(SITE, path, 'index.html') : join(SITE, path);
    if (!existsSync(target)) problems.push(`${page}: ${full} is not a file on the site`);
  }
  if (!page.endsWith('.html') || page === '404.html') continue;
  const own = DOMAIN + page.replace(/index\.html$/, '');
  const canonical = text.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (canonical !== own) problems.push(`${page}: canonical address should be ${own}, is ${canonical ?? 'missing'}`);
  if (!text.includes(`<meta property="og:url" content="${own}" />`)) problems.push(`${page}: og:url should be ${own}`);
  if (!sitemap.includes(`<loc>${own}</loc>`)) problems.push(`sitemap.xml: ${own} is missing`);
}

// Every app folder has a page, and the home page links to each of them.
const home = readFileSync(join(SITE, 'index.html'), 'utf8');
for (const name of readdirSync(SITE)) {
  if (!statSync(join(SITE, name)).isDirectory() || name === 'assets' || name === PLAYER) continue;
  if (!existsSync(join(SITE, name, 'index.html'))) problems.push(`${name}/ has no index.html`);
  if (!home.includes(`href="${name}/"`)) problems.push(`index.html: no link to ${name}/`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Checked ${all.length} pages: every local link resolves.`);
