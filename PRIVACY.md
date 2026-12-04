# Night Reader privacy policy

Night Reader collects no personal data. It has no accounts, no analytics, no ads and no
servers of its own.

**What it stores, on your device only**
- Whether dark mode is on.
- The sites you switched it off for.
- Which sites it found are already dark, so they don't flash when they load.

In Chrome, Brave and Firefox this lives in the extension's local storage. In Safari it lives
in the Userscripts app's storage. None of it is synced or sent anywhere by Night Reader.

**The one kind of network request it makes**

To keep logos and text over pictures readable, Night Reader sometimes needs to look at an
image's pixels: is a logo black on a see-through background, is a picture solid behind
its headline? Browsers don't let a page read pixels of images from other sites, so it
downloads that image again, from the same address the page already loaded it from. That
request sends no cookies and no information about you or the page. The result
is used on the spot and never stored or sent anywhere else. It only happens for
logo-sized images and pictures with text on them.

**Permissions (Chrome, Brave and Firefox)**
- *Read and change all your data on all websites* (in Firefox: *Access your data for all
  websites*): needed to darken every page you visit and to look at the images described
  above. Night Reader reads page colours and layout only to decide what to darken. It
  doesn't read, record or send page content.
- *Storage*: the three settings above.
- *Context menus*: the "Turn off / on for this site" item on the toolbar button.

In Firefox, Night Reader also declares in its manifest that it collects no data, as Mozilla
requires, and Firefox shows that declaration when you install it.

The code is open source: https://github.com/ravikumar191191/night-reader

Questions: open an issue at https://github.com/ravikumar191191/night-reader/issues
