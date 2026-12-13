// Puts the two files the apps read into site/ before a deploy:
//
//   apps.json           the iPhone source (AltStore, SideStore, FlareStore),
//                       copied from the gist that every app's release updates
//   announcements.json  the in-app announcements, copied from kultr.cc
//
// Neither is kept in git: the gist and kultr.cc stay the originals, and this
// site serves the same bytes at evropiani.com/apps.json and
// evropiani.com/announcements.json. If an original can't be read, or doesn't
// look right, the copy that is live now is kept; if there is none either,
// the deploy stops and the old site stays.
//
// Run with: node scripts/copies.mjs
//   LIVE   the address the site is live at now (from actions/configure-pages);
//          used to keep the live copy, and to tell whether anything changed
//   EVENT  the workflow's event; on "schedule" the site is only deployed when
//          a copy changed
// Writes deploy=true|false to $GITHUB_OUTPUT when it is set.
import { writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const COPIES = [
  {
    file: 'apps.json',
    from: 'https://gist.githubusercontent.com/evropiani/6e3a3c18525a228d03924674430c4d48/raw/evropiani.json',
    check: (json) =>
      json.identifier === 'app.evropiani.source' &&
      Array.isArray(json.apps) &&
      json.apps.length > 0 &&
      json.apps.every((app) => app.bundleIdentifier && app.downloadURL),
  },
  {
    file: 'announcements.json',
    from: 'https://kultr.cc/announcements.json',
    check: (json) =>
      Array.isArray(json.announcements) && json.announcements.every((item) => item.id && item.title),
  },
];

const live = (process.env.LIVE || '').replace(/\/+$/, '');
const scheduled = process.env.EVENT === 'schedule';

// Each read asks past the caches in front of GitHub, which keep a file for
// up to ten minutes.
async function read(address) {
  const url = `${address}?t=${Date.now()}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000), cache: 'no-store' });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (error) {
      if (attempt === 3) {
        console.log(`  ${address}: ${error.message}`);
        return null;
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 5_000));
    }
  }
}

function valid(text, check) {
  try {
    return text !== null && check(JSON.parse(text));
  } catch {
    return false;
  }
}

let changed = false;
let failed = false;
for (const copy of COPIES) {
  console.log(`${copy.file}:`);
  const original = await read(copy.from);
  const current = live ? await read(`${live}/${copy.file}`) : null;
  let text = original;
  if (!valid(original, copy.check)) {
    if (valid(current, copy.check)) {
      console.log(`::warning::Could not read a good ${copy.file} from ${copy.from}; keeping the live copy.`);
      text = current;
    } else {
      console.log(`::error::Could not read a good ${copy.file} from ${copy.from}, and there is no live copy to keep.`);
      failed = true;
      continue;
    }
  }
  writeFileSync(join('site', copy.file), text);
  if (text === current) {
    console.log('  the live copy is up to date');
  } else {
    console.log(current === null ? '  new on the site' : '  changed since the last deploy');
    changed = true;
  }
}

if (failed) process.exit(1);
const deploy = !scheduled || changed;
console.log(deploy ? 'Deploying.' : 'Nothing changed; no deploy.');
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `deploy=${deploy}\n`);
