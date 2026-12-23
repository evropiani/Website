// Fails if any page refers to a local file or #fragment that does not exist,
// if the home page leaves out an app page, or if announcements.json has a
// mistake. Run with: node scripts/check.mjs
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';

const SITE = 'site';
// Kultr's web player, built into site/KultrWeb/ by the deploy, not kept here.
const PLAYER = 'KultrWeb';
// Kultr's Flatpak repository, put into site/flatpak/ by the deploy.
const FLATPAK = 'flatpak';
const FLATPAK_FILES = ['flatpak/Kultr.flatpakref'];
const problems = [];

function pages(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (path === join(SITE, PLAYER) || path === join(SITE, FLATPAK)) return [];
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
    if (FLATPAK_FILES.includes(relative(SITE, target).replaceAll('\\', '/'))) continue;
    if (path.endsWith('/') || path === '.' || path === '..') target = join(target, 'index.html');
    if (!existsSync(target)) problems.push(`${page}: missing file ${ref}`);
  }
}

// Addresses written out in full for evropiani.com (link previews, the
// sitemap, the iPhone source in the store badges) point at files that exist,
// and each page names its own address as the canonical one.
const DOMAIN = 'https://evropiani.com/';
const COPIED = ['apps.json']; // put in by scripts/copies.mjs at deploy time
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
  if (!statSync(join(SITE, name)).isDirectory() || name === 'assets' || name === PLAYER || name === FLATPAK) continue;
  if (!existsSync(join(SITE, name, 'index.html'))) problems.push(`${name}/ has no index.html`);
  if (!home.includes(`href="${name}/"`)) problems.push(`index.html: no link to ${name}/`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Checked ${all.length} pages: every local link resolves.`);

// announcements.json is edited by hand on GitHub, and every K app reads it.
// A mistake stops the deploy here, so the last good file stays online.
const APPS = ['Kultr', 'KTube', 'Kinema', 'KultrDL', 'KSocial', 'Klean'];
const PLATFORMS = ['ios', 'android', 'web', 'desktop'];
const KEYS = ['id', 'title', 'body', 'link', 'button', 'apps', 'platforms', 'versionFrom', 'versionBelow'];
const announcementProblems = [];
let feed;
try {
  feed = JSON.parse(readFileSync(join(SITE, 'announcements.json'), 'utf8'));
} catch (error) {
  announcementProblems.push(`announcements.json is not valid JSON: ${error.message}`);
}
if (feed) {
  const list = feed.announcements;
  if (!Array.isArray(list)) announcementProblems.push('announcements.json needs a list called "announcements"');
  const seen = new Set();
  for (const [i, item] of (Array.isArray(list) ? list : []).entries()) {
    const at = `announcement ${i + 1}${item && item.id ? ` ("${item.id}")` : ''}`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      announcementProblems.push(`${at}: should be { … }`);
      continue;
    }
    for (const key of Object.keys(item)) {
      if (!KEYS.includes(key)) announcementProblems.push(`${at}: unknown field "${key}" (known: ${KEYS.join(', ')})`);
    }
    if (typeof item.id !== 'string' || !item.id.trim()) announcementProblems.push(`${at}: needs an "id"`);
    else if (seen.has(item.id)) announcementProblems.push(`${at}: the id "${item.id}" is used twice`);
    else seen.add(item.id);
    if (typeof item.title !== 'string' || !item.title.trim()) announcementProblems.push(`${at}: needs a "title"`);
    for (const key of ['body', 'button', 'link', 'versionFrom', 'versionBelow']) {
      if (key in item && typeof item[key] !== 'string') announcementProblems.push(`${at}: "${key}" should be text in quotes`);
    }
    if (typeof item.link === 'string' && !/^[a-z][a-z0-9+.-]*:/i.test(item.link)) {
      announcementProblems.push(`${at}: "link" should start with https:// (or another scheme)`);
    }
    for (const key of ['versionFrom', 'versionBelow']) {
      if (typeof item[key] === 'string' && !/^\d+(\.\d+)*$/.test(item[key])) {
        announcementProblems.push(`${at}: "${key}" should look like 1.6.0`);
      }
    }
    for (const [key, known] of [['apps', APPS], ['platforms', PLATFORMS]]) {
      if (!(key in item)) continue;
      if (!Array.isArray(item[key])) {
        announcementProblems.push(`${at}: "${key}" should be a list, like ["${known[0]}"]`);
        continue;
      }
      for (const name of item[key]) {
        if (typeof name !== 'string' || !known.some((k) => k.toLowerCase() === name.toLowerCase())) {
          announcementProblems.push(`${at}: "${name}" in "${key}" is not one of ${known.join(', ')}`);
        }
      }
    }
  }
}
if (announcementProblems.length) {
  console.error(announcementProblems.join('\n'));
  process.exit(1);
}
console.log(`announcements.json: ${feed.announcements.length} announcement(s), all fine.`);
