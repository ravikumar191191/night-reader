# Night Reader

Dark mode for any webpage: a warm charcoal background with soft off-white text.
Photos and video keep their real colours, and sites that are already dark are left alone.

![Before and after](store/slide-before-after.png)

Works in **Chrome, Brave and Firefox** (Mac, Windows, Linux) and in **Safari on iPhone, iPad and Mac**.
Free and open source, with no accounts and no tracking.

## Install

### Chrome or Brave on a computer

**Chrome Web Store:** coming soon. Once it's listed, that will be the one-click way to install,
with automatic updates.

**From GitHub, in about a minute:**

1. Download **[night-reader.zip](https://github.com/ravikumar191191/night-reader/releases/latest/download/night-reader.zip)** and double-click it to unzip.
2. Move the `night-reader` folder somewhere it can stay, such as Documents. The browser
   loads the extension from that folder.
3. Open `chrome://extensions` (in Brave: `brave://extensions`) and turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the `night-reader` folder.
5. Click the puzzle-piece icon in the toolbar and **pin** Night Reader so the moon shows.
6. Reload any tabs that were already open. New tabs work straight away.

**Updating:** download the new zip, replace the folder's contents, then click the ↻ reload
arrow on Night Reader's card in `chrome://extensions` (or `brave://extensions`).

### Firefox on a computer

**Firefox Add-ons:** coming soon. Once it's listed, that will be the way to install it, with
automatic updates. (Firefox only installs add-ons that Mozilla has signed, so there's no
download-and-install route before then.)

**To try it now:** download **[night-reader-firefox.zip](https://github.com/ravikumar191191/night-reader/releases/latest/download/night-reader-firefox.zip)**,
open `about:debugging`, click **This Firefox**, then **Load Temporary Add-on…** and choose the
zip. It stays until you restart Firefox. Needs Firefox 140 or later.

### Safari on iPhone or iPad

Safari runs Night Reader through **Userscripts**, a free, open-source app.

1. Install **[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)** from the App Store and open it once.
2. Turn it on for Safari: **Settings → Apps → Safari → Extensions → Userscripts**. Switch it on and set
   **All Websites** to **Allow**. (Before iOS 18 this is under **Settings → Safari → Extensions**.)
3. In Safari, open this link:
   **https://raw.githubusercontent.com/ravikumar191191/night-reader/main/userscript/night-reader.user.js**
4. Tap the **aA** button in the address bar (iPad: the puzzle-piece button), then **Userscripts**.
   Tap the install prompt, then **Install**.
5. Reload the page. Night Reader now runs on every site.

**Turn it off for one site:** two-finger double-tap the page. Do it again to turn it back on.
**Turn it off everywhere:** aA → Userscripts → switch Night Reader off.
**Update:** open the link in step 3 again and install.

### Safari on a Mac

1. Install **[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)** from the Mac App Store and open it once.
2. In Safari, open **Settings → Extensions**, tick **Userscripts**, and allow it on all websites.
3. Open the link from step 3 above, click the Userscripts button in Safari's toolbar, and click **Install**.

**Option+Shift+D** turns it off or on for the site you're on.

### Brave, Chrome or Firefox on iPhone

Not possible: Apple doesn't allow extensions in any iPhone browser except Safari. Two built-in
options come close:
- **Smart Invert** works in every app. Go to Settings → Accessibility → Accessibility Shortcut and
  choose Smart Invert, then triple-click the side button to toggle it.
- **Brave's Night Mode** (Brave menu → Settings) darkens websites in Brave.

## Use (Chrome, Brave and Firefox)

| Action | What it does |
| --- | --- |
| Click the moon | Dark mode on or off everywhere (orange moon = on, grey = off) |
| ⌥ Option + ⇧ Shift + D (Alt+Shift+D on Windows and Linux) | Same, from the keyboard. Change it at `chrome://extensions/shortcuts`, or in Firefox at `about:addons` → ⚙ → Manage Extension Shortcuts |
| Right-click the moon → **Turn off / on for this site** | Skip a site you'd rather see as designed |

Hover over the moon to see what it's doing on the current tab, for example
"this page is already dark, so it is left as is".

## How it works

- `night.css` inverts the page, then turns the hues back around. White becomes `#1d1d1c`
  charcoal and black becomes `#e9e6e2` off-white. Photos, video and embeds get the opposite
  filter, so they look normal.
- `content.js` handles what a stylesheet can't see, so nothing ends up dark-on-dark:
  - Parts of a page that were already dark (headers, footers, banners, buttons, code blocks)
    stay dark. Light cards inside them are darkened too.
  - Headlines over a photo or video keep the colour they were designed with. So do menus over
    a dark banner, text on a coloured promo strip, and the dark shading behind a photo caption.
  - Bright brand-coloured bars keep their original colours whenever inverting them would make
    their text hard to read.
  - Black logos and icons on a transparent background stay inverted, so they show up light.
  - It also handles photos set as CSS backgrounds, popup backdrops and web components.
  - Photos and video stay the right way round wherever they sit: deep inside light and dark
    boxes, inside web components, behind a lazy-loading placeholder, or under a frosted-glass
    caption.
    It spots sites that are dark by design or follow your system's dark mode, including ones
    whose dark look comes from a full-page photo.
- `background.js` runs the toolbar button, shortcut, right-click menu and icon. It also checks
  some images: is this logo black on a transparent background, and is this photo solid behind
  its headline? See [PRIVACY.md](PRIVACY.md) for exactly what that involves.
- `userscript/night-reader.user.js` is the Safari version. It's generated from the same files
  by `tools/build.mjs`, so both versions always behave the same.

## Privacy

Night Reader collects nothing and has no servers. Settings stay on your device.
Details: [PRIVACY.md](PRIVACY.md).

## Known limits

- Very vivid colours in photos (pure yellow, fire-engine red) look a little muted. Ordinary
  photos and skin tones come through accurately. This trade-off comes with the invert-based
  approach, which is also what keeps it fast and reliable.
- Some sites' own text is faint by design (light-grey bylines, muted labels), and it stays
  faint in dark mode too.
- Pictures a page draws on a canvas, rather than showing as an image or video, invert with
  the page. That suits maps and charts, but a photo drawn that way looks like a negative.
- Browser pages (`chrome://`, `brave://` and `about:` pages, the Chrome Web Store, Firefox
  Add-ons, the new-tab page) can't be changed by any extension.
- Firefox for Android isn't supported yet.
- The Safari version has no toolbar icon. A short note appears when you turn a site off or on.
- Found a page that looks wrong? Please [open an issue](https://github.com/ravikumar191191/night-reader/issues)
  with its address.

## Building

```bash
node tools/build.mjs
```

This regenerates `userscript/` and creates `dist/night-reader.zip` (for Load unpacked),
`dist/night-reader-webstore.zip` (for the Chrome Web Store) and
`dist/night-reader-firefox.zip` (for Firefox Add-ons). Edit `content.js`, `night.css` or
`background.js`, never the generated userscript. The steps for submitting are in
[store/LISTING.md](store/LISTING.md) (Chrome Web Store) and
[store/FIREFOX.md](store/FIREFOX.md) (Firefox Add-ons).

## License

[MIT](LICENSE)
