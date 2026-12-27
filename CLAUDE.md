# Working rules

Rules from the owner (evropiani). They apply to every evropiani repository
and to every session.

- **Say first when something isn't possible.** If a request can't be done as
  asked (a limit of iOS, Android, the browser or a store, a missing API, a
  sideloading restriction), say so plainly before writing any code, with what
  is possible instead, and wait for an answer. Don't build a partial version
  first.
- **Deploy without asking.** Once a change passes its checks, push it to
  `main` and release it.
- **Settings exports leave out servers and passwords by default.** A server
  export never includes the username or password.
- **No model names** in commits, pull requests or code.

## Secrets, signing and privacy

These apply to every evropiani repository, public or private.

- **Never commit a secret, not even a "public" or test one.** That covers
  signing keys and keystores (`.p12`, `.jks`, `.keystore`, `.p8`, `.pem`,
  `.mobileprovision`), API keys, tokens, passwords, `.env` files and
  backups or databases with personal data. Anyone holding a signing key can
  publish an update that installs over the real app, so a key in a public
  repository is a security hole even when the README calls it public.
- **Keys and credentials live only in GitHub Actions secrets** (and the
  owner's offline backup). Workflows read them from `secrets.*`; a release
  without its secret must stop with an error, never fall back to a key in
  the repository. CI checks that need a key make a throwaway one on the
  runner.
- **Check before every commit:** `git diff --cached` contains no key, token
  or password, and `.gitignore` covers the key and credential file types
  above. If a secret was ever pushed, treat it as leaked: rotate it first,
  then remove it, and tell the owner. Deleting it in a new commit is not
  enough, because it stays in the history.
- **No personal data in public repositories:** no real names other than
  "evropiani", no private email addresses, no home addresses or phone
  numbers, no screenshots showing personal accounts. Commits use the
  GitHub noreply address.
- **Keep the repository tidy:** a one-line GitHub description and topics,
  a README, a LICENSE and a `.gitignore`. Build output, downloaded binaries
  and generated files stay out of git; large binary assets that change
  often belong in release assets or Git LFS, not in the history.

## This repository

- The evropiani website: `site/` is published as it is by
  `.github/workflows/pages.yml` on every push to `main`. Plain HTML and CSS,
  no build step, no web fonts, no third-party requests; the only scripts
  are the address fix in `404.html`, and the opening and the "Download" line
  in `index.html`.
- The home page is only the word "evropiani" and the app icons with their
  names (the owner's wish), and at the very bottom a line with "Download" in
  it, and under it only the Discord logo with @evropiani (no explanation
  text, the owner's wish). A click on the line moves it up (the word
  and the icons stay where they are) and shows the
  update buttons: the iPhone source for FlareStore, AltStore and SideStore,
  and one Obtainium button per Android app (an Obtainium link adds one app).
  They are smaller there than on the app pages. Each app has its
  own folder (`site/Kultr/`,
  `site/Kinema/`, …), so its address is `/Kultr/` and so on. Kultr and Kinema
  get detailed pages (a hero with a big screenshot, then spotlights that
  alternate words and pictures, then a grid of the rest), the others short
  ones (a hero, a ticked list, the download card).
- The word on the home page is an inline SVG in the logo's look (the owner's
  wish, 2026-12-22): an orange outline, every corner rounded, and its "e" is
  the logo's own.
- The app icons on the home page are plain drawings without a tile, black
  (cream in dark mode) and orange only under the mouse, because an orange
  word and orange icons were too much orange (the owner's wish, 2026-12-22).
  They are masks: the icon's lines on transparent, 256px, in
  `site/assets/img/apps/lines/`. The app pages keep the real icons.
- The home page opens with a two-second animation (the owner's wish,
  2026-12-22): that "e" draws itself big in the middle, rests a moment, the
  other letters slide out of it, and the word goes to its place as the icons
  come in from left to right. Once per visit (`sessionStorage`), not when
  coming from another page here, not with reduced motion; a click, a key or
  scrolling skips it. It only draws on top: when it ends, the page is the
  plain HTML again. Its style and script are inside `index.html`.
- Every link is relative, because the site lives under `/Website/` until the
  custom domain is set, and at `/` afterwards. `scripts/check.mjs` fails on
  a link that starts with `/` or points at a missing file. Only the
  canonical and og: tags, `sitemap.xml` and the iPhone source badges write
  `https://evropiani.com/` in full; the check keeps them pointing at real
  files.
- `site/announcements.json` is the original of the in-app announcements every
  K app reads; edit it here. `scripts/check.mjs` stops the deploy on a
  mistake. Never reuse or change an `id`: a new one shows the announcement to
  everyone again. The owner approves each text first, because it can't be
  taken back.
- `apps.json` (the iPhone source) is not in git: `scripts/copies.mjs` copies it
  in at deploy time from the source gist, and the workflow's timer redeploys
  when it changed.
- `KultrWeb/` is Kultr's web player (owner's wish, 2026-12-14), not in git
  either: every deploy builds the Kultr repository's `main` with
  `KULTR_BASE=<base>/KultrWeb/`, and the timer redeploys when that branch
  moves. `404.html` serves the player for any address under `KultrWeb/`. It
  is not on the home page; the Kultr page's browser buttons open it.
- `flatpak/` is Kultr's Flatpak repository (owner's wish, 2026-12-23), not in
  git either: every deploy unpacks `flatpak-repository.tar` from Kultr's
  newest release, already signed there, and the timer redeploys when a newer
  release is out. Linux computers ask it for updates, so its address must not
  change. The Flatpak badge on the Kultr page opens `Kultr.flatpakref`.
- A new app: a folder with an `index.html` like the short pages, its icon
  in `site/assets/img/apps/` and its lines in `lines/` there, a link with the
  drawing on the home page, a link in every
  page's footer, and an Obtainium button on the home page if it has an
  Android app.
- On a computer, resting the mouse on a home page icon shows that app's
  phone screenshots in one small card above it (the owner's wish,
  2026-12-18): it glides between icons, and slides along when an app has
  more than three. CSS only (`:has()` in `site.css`, "Screenshot peek"),
  not on phones or windows under 960px. Every app has a strip (Klean and
  KTube since 2026-12-22). KTube's, like the pictures on its page, leave out
  the shots with a Download button, the "No ads" line in Settings or the
  YouTube sign-in, so the page stays careful. The thumbnails
  (192px wide) are in `site/assets/img/peek/`, made from each app's
  `docs/screenshots/`. To give an app one: a strip in `.peek` (the first
  three pictures again at the end) and its `href` in the two `:has()`
  rules.
- Getting an app on an iPhone is two cards, "Cheap" and "Free", on every app
  page (the owner's wish, 2026-12-27): FlareStore first, as by far the easiest
  method, its button with the owner's link https://flarestore.vip/r/evropiani;
  then your own Apple ID. No line about the link and no exact price next to it
  (the owner's wish, the same day). The app repositories' READMEs and install
  guides have the same order. The "Add to FlareStore" badges are something
  else: they add the source.
- The code is under the GPL 3.0, Kultr's web player under the AGPL 3.0.
  `NOTICE` says what the license leaves out (names, logos, store badges).
- The store buttons are the black badges with each store's logo
  (`site/assets/img/stores/`), the same on every page, and always in the
  order FlareStore, AltStore, SideStore, then Obtainium.
- KTube's page stays careful: unofficial, not affiliated with YouTube or
  Google, no YouTube logo, no claims about ads or downloading.
