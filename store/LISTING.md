# Chrome Web Store submission (Night Reader)

Everything the Chrome Web Store developer dashboard asks for, ready to paste. One listing
covers both Chrome and Brave: Brave installs from the Chrome Web Store.

## Before you start (you do these)
1. Register a developer account at https://chrome.google.com/webstore/devconsole. It costs
   US$5 once and asks you to verify an email address.
   - **That contact email appears publicly on the listing.** Use one you don't mind being public.
   - When it asks whether you are a trader (EU rules), answer **non-trader**: Night Reader is free, with no ads or sales.
2. Build the upload file: `node tools/build.mjs` → `dist/night-reader-webstore.zip`.
   The GitHub release also has it attached.

## Package
Upload `dist/night-reader-webstore.zip` (manifest.json sits at the zip's root, as the store requires).

## Store listing tab
**Description** (paste as is):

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
> • Or press Option+Shift+D (Alt+Shift+D on Windows).
> • Right-click the moon → "Turn off / on for this site" to skip a site you'd rather see as designed.
>
> Private by design
> No accounts, no tracking, no analytics, no data collected. Settings stay on your device. Open source: https://github.com/ravikumar191191/night-reader
>
> Also available for Firefox, and for Safari on iPhone, iPad and Mac. Instructions are on the GitHub page.

- **Category:** Accessibility. If the dashboard doesn't list it, choose the closest match (e.g. Tools).
- **Language:** English
- **Store icon:** `icons/on-128.png`
- **Screenshots (1280×800):** `store/slide-before-after.png`, `store/slide-photo.png`, `store/slide-controls.png`
- **Small promo tile (440×280):** `store/tile-small.png`
- **Marquee promo tile (1400×560, optional):** `store/tile-marquee.png`
- **Homepage URL:** https://github.com/ravikumar191191/night-reader
- **Support URL:** https://github.com/ravikumar191191/night-reader/issues

## Privacy practices tab
**Single purpose:**
> Night Reader makes webpages dark so they're comfortable to read: it recolours pages to a charcoal background with off-white text while keeping photos and video in their real colours.

**Permission justifications:**
- **storage:** Remembers on the device whether dark mode is on, which sites the user turned it off for, and which sites are already dark (so they don't flash). Nothing is synced or sent anywhere.
- **contextMenus:** Adds "Turn off / on for this site" to the toolbar button's right-click menu.
- **Host permission (all sites):** The extension has to run on every page the user visits to make it dark. To keep logos and text over pictures readable, it also re-downloads some images the page already shows (logo-sized images and pictures with text on them), without cookies, to check their pixels. No page content or personal data is read for any other purpose, stored or sent anywhere.

**Are you using remote code?** No, I am not using remote code. All JavaScript is in the package.

**Data usage:** tick none of the data types (it collects nothing), then tick all three certifications:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://github.com/ravikumar191191/night-reader/blob/main/PRIVACY.md

## Distribution tab
Free, Public, all regions.

## After you submit
Extensions that run on all sites usually get an in-depth review, which can take from a few
days to a few weeks. Once it's approved, add the store link to the top of README.md.

## Updating later
Bump `version` in manifest.json, run `node tools/build.mjs`, then upload the new
`dist/night-reader-webstore.zip` under Package → Upload new package.
