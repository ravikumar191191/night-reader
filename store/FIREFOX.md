# Firefox Add-ons submission (Night Reader)

Everything addons.mozilla.org (AMO) asks for, ready to paste. Listing on AMO is free.

## Before you start (you do these)
1. Sign in or create a free Mozilla account at https://addons.mozilla.org/developers/.
   The first time you submit, AMO asks you to accept its developer agreement and to choose
   a developer display name. **The display name is public** on the listing; your email isn't.
2. Build the upload file: `node tools/build.mjs` → `dist/night-reader-firefox.zip`.
   The GitHub release also has it attached.
3. Optional: try it in your own Firefox first. Open `about:debugging`, click **This Firefox**,
   then **Load Temporary Add-on…** and choose `night-reader-firefox.zip`. It stays loaded
   until Firefox restarts.

## Submit
Start at https://addons.mozilla.org/developers/addon/submit/distribution

1. **How to distribute:** *On this site* (a public listing on addons.mozilla.org, with
   automatic updates for users).
2. **Upload:** `dist/night-reader-firefox.zip`. For compatibility, tick **Firefox** only and
   leave **Firefox for Android** unticked (Night Reader hasn't been tested there, and Android
   has no toolbar right-click menu or keyboard shortcuts).
3. **Validation:** it should pass without errors. Warnings are fine to continue past.
4. **Source code:** answer **No**. The package holds the hand-written source files as they
   are, with nothing minified, bundled or transpiled. The build only writes the Firefox
   manifest and drops one CSS rule (see *Notes to reviewer*).

## Describe the add-on
- **Name:** Night Reader
- **Add-on URL:** `night-reader` (if it's taken, `night-reader-dark-mode`)
- **Summary** (250 characters max):

  > One-click dark mode for any webpage: a warm charcoal background with soft off-white text. Photos and video keep their real colours, and sites that are already dark are left alone.

- **Description** (paste as is):

  > Night Reader turns any webpage dark: a warm charcoal background with soft off-white text. White pages stop glaring at you at night, and you don't need each site to offer its own dark theme.
  >
  > What makes it different
  > • Photos, video and maps keep their real colours. Only the page around them goes dark.
  > • Sites that already have a dark design (YouTube, Netflix, GitHub in dark mode and so on) are spotted and left alone.
  > • Dark headers and footers stay dark, and white headlines over photos stay white, so nothing ends up dark-on-dark.
  > • Black logos on transparent backgrounds are kept visible.
  > • Works inside popups, dialogs and web components too.
  >
  > How to use it
  > • Click the moon in the toolbar to turn dark mode on or off everywhere (orange moon = on).
  > • Or press Option+Shift+D (Alt+Shift+D on Windows and Linux).
  > • Right-click the moon → "Turn off / on for this site" to skip a site you'd rather see as designed.
  >
  > Private by design
  > No accounts, no tracking, no analytics, no data collected. Settings stay on your device. Open source: https://github.com/ravikumar191191/night-reader
  >
  > Also available for Chrome and Brave, and for Safari on iPhone, iPad and Mac. Instructions are on the GitHub page.

- **Categories:** Appearance
- **Support email:** leave empty (anything entered here is public).
- **Support website:** https://github.com/ravikumar191191/night-reader/issues
- **License:** MIT License
- **Privacy policy:** tick *This add-on has a privacy policy* and paste the text of
  [PRIVACY.md](../PRIVACY.md). (Optional, since nothing is collected, but it answers the
  obvious question.)
- **Requires payment, non-free services or additional hardware:** No.
- **Experimental:** No.

### Notes to reviewer (paste as is)

> Night Reader darkens webpages with a CSS filter (night.css) plus a content script (content.js) that tags elements needing different treatment (photos, dark headers, text over pictures). There is no remote code; everything runs from the package.
>
> The only network requests: to tell whether an image is a black logo on a transparent background, or whether a picture behind a headline is opaque, background.js re-fetches some images the page is already showing (logo-sized images and pictures with text over them) with credentials: 'omit', reads their pixels on an OffscreenCanvas, and keeps the result in memory only. Nothing is sent anywhere else, and data_collection_permissions declares "none".
>
> Source: https://github.com/ravikumar191191/night-reader. The files are hand-written and unminified. tools/build.mjs builds this package from the same files the Chrome version uses; for Firefox it only writes a different manifest.json (background.scripts, gecko ID, data_collection_permissions, toolbar placement) and leaves out the night.css rule between "#region top-layer" and "#endregion", because Firefox already draws modal dialogs inside the page's filter.
>
> To test: open any light page, such as en.wikipedia.org. It turns dark. Click the moon toolbar button to switch it off and on everywhere; right-click the button and choose "Turn off / on for this site" to skip one site.

## Screenshots
After submitting, open the add-on's **Edit Product Page → Media** and upload:
`store/slide-before-after.png`, `store/slide-photo.png`, `store/slide-controls.png` (1280×800).
The icon comes from the package (`icons/on-128.png`).

## After you submit
AMO checks every upload automatically. Listed add-ons are usually published soon after,
and human reviewers may look at it later as well. Once it's live, add the listing link to
README.md in place of "coming soon".

## Updating later
Bump `version` in manifest.json, run `node tools/build.mjs`, then open the add-on in the
Developer Hub and choose **Upload New Version** with the new `dist/night-reader-firefox.zip`.
