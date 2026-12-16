// Night Reader: decides whether this page should go dark and flips the
// html[data-nightread] switch that night.css hangs everything off.
(() => {
  const root = document.documentElement;
  const ON = 'data-nightread';
  const FIX = 'data-nightread-fix';
  const BACKDROP = 'data-nightread-backdrop';
  const host = location.hostname;

  let enabled = true;
  let siteOff = false;
  let nativeDark = false;
  let judged = false;
  let active = false;

  function refresh() {
    apply(enabled && !siteOff && !nativeDark);
    try {
      chrome.runtime.sendMessage({ type: 'state', enabled, siteOff, nativeDark, host }).catch(() => {});
    } catch {
      // The extension was reloaded and this tab's copy of the script is orphaned.
    }
  }

  function apply(on) {
    if (on === active) return;
    active = on;
    shadowSheet.disabled = !on;
    if (on) {
      root.setAttribute(ON, '');
      startScanning();
    } else {
      root.removeAttribute(ON);
      stopScanning();
    }
  }

  // --- Is the page already dark? -------------------------------------------

  let judgeWhenShown = false;
  function judgePage() {
    // A page loading in a background tab may not be laid out or drawn properly yet,
    // so the call waits until the tab is actually shown.
    if (document.hidden) {
      judgeWhenShown = true;
      return;
    }
    judged = true;
    const dark = pageLooksDark();
    if (dark === nativeDark) return;
    nativeDark = dark;
    refresh();
    // Remember it, so next visit skips the brief inverted flash.
    chrome.storage.local.get({ darkSites: {} }, ({ darkSites }) => {
      if (dark) darkSites[host] = true;
      else delete darkSites[host];
      chrome.storage.local.set({ darkSites });
    });
  }

  function pageLooksDark() {
    // Chrome's PDF viewer sits on a grey page, but the PDF itself is white.
    if (document.contentType === 'application/pdf' || !document.body) return false;
    const text = lightTextShare();
    const textSaysDark = text === null || text > 0.5;
    // Dark sites paint the page itself dark; light sites with a dark banner,
    // menu or footer don't.
    if (isDark(pageBackground())) return textSaysDark;
    // Mostly light text on a page that never sets a background colour, drawn instead on
    // a full-window picture (like a night sky the content scrolls over), is dark too.
    const setsBackground = [document.body, root].some((el) => paintedColour(getComputedStyle(el))[3] > 0.9);
    if (!setsBackground && (text ?? 0) > 0.6 && drawnOnPicture()) return true;
    // Some apps leave the page background alone and cover all of it with a dark
    // wrapper instead, which (unlike a dark banner) is as tall as the page.
    return textSaysDark && darkWrapper();
  }

  // Share of on-screen text (by length) that is light, or null if there's too little to judge.
  function lightTextShare() {
    let light = 0;
    let dark = 0;
    let budget = 6000;
    const roots = [document.body];
    while (roots.length && budget > 0) {
      // Hidden menus and panels are skipped whole, so they don't use up the budget. So are
      // fixed layers that don't fill the window (cookie banners, chat buttons, sticky bars):
      // they're not the page, and on a phone a big white cookie banner can outweigh it.
      const walk = document.createTreeWalker(roots.pop(), NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.nodeType === Node.ELEMENT_NODE && (!n.checkVisibility() || pinnedLayer(n)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
      });
      for (let n; budget-- > 0 && (n = walk.nextNode()); ) {
        if (n.nodeType === Node.ELEMENT_NODE) {
          const shadow = shadowOf(n);
          if (shadow) roots.push(shadow);
          continue;
        }
        const len = Math.min(n.data.trim().length, 200);
        const el = n.parentElement;
        if (len < 3 || !el || el instanceof SVGElement || SKIP_TAGS.test(el.tagName)) continue;
        const box = el.getBoundingClientRect();
        // On screen or just below it. Carousels park their other slides (and copies of
        // them) off to the sides, and those can hold more text than the page itself.
        if (!box.width || box.bottom < 0 || box.top > innerHeight * 1.5 || box.right <= 0 || box.left >= innerWidth) continue;
        if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const lum = luminance(toRGBA(getComputedStyle(el).color));
        if (lum > 0.4) light += len;
        else if (lum < 0.15) dark += len;
      }
    }
    return light + dark < 150 ? null : light / (light + dark);
  }

  const fillsWindow = (r) => r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9;
  // A fixed element smaller than the window. (Only fixed elements lack an offsetParent
  // once hidden ones are skipped, which keeps this quick.)
  const pinnedLayer = (el) => el.offsetParent === null && el !== document.body &&
    getComputedStyle(el).position === 'fixed' && !fillsWindow(el.getBoundingClientRect());

  // Is the page drawn on a full-window picture: a photo set on <body> or <html>, or a
  // fixed layer behind the content holding one? (Fixed elements have no offsetParent,
  // which keeps this quick on big pages.)
  function drawnOnPicture() {
    if ([document.body, root].some((el) => getComputedStyle(el).backgroundImage.includes('url('))) return true;
    for (const el of document.body.getElementsByTagName('*')) {
      if (el.offsetParent !== null || !fillsWindow(el.getBoundingClientRect())) continue;
      const style = getComputedStyle(el);
      if (style.position !== 'fixed') continue;
      if (style.backgroundImage.includes('url(')) return true;
      if ([...el.querySelectorAll('img, video')].some((m) => fillsWindow(m.getBoundingClientRect()))) return true;
    }
    return false;
  }

  function darkWrapper() {
    const pageHeight = Math.max(root.scrollHeight, innerHeight);
    return [[0.5, 0.5], [0.25, 0.75], [0.75, 0.25]].every(([fx, fy]) => {
      const owner = backgroundOwnerAt(innerWidth * fx, innerHeight * fy);
      return owner && isDark(toRGBA(getComputedStyle(owner).backgroundColor)) && owner.getBoundingClientRect().height >= pageHeight * 0.9;
    });
  }

  // The element whose opaque background shows at (x, y), if any. A canvas, image or
  // video shows its own pixels, not its background colour (a map's canvas sits on black).
  function backgroundOwnerAt(x, y) {
    let el = document.elementFromPoint(x, y);
    for (let inner; el && (inner = shadowOf(el)?.elementFromPoint(x, y)) && inner !== el; ) el = inner;
    for (; el; el = composedParent(el)) {
      if (/^(CANVAS|IMG|VIDEO|IFRAME|EMBED|OBJECT)$/.test(el.tagName)) return null;
      if (toRGBA(getComputedStyle(el).backgroundColor)[3] > 0.9) return el;
    }
    return null;
  }

  // The colour an element paints behind its content: a solid gradient covering it counts
  // as its average colour (Amazon's dark-green header, Meow Wolf's purple page); a thin
  // one sized as an underline doesn't.
  function paintedColour(style) {
    const image = style.backgroundImage;
    if (!image.includes('url(') && image.includes('gradient(') && coversBox(style)) {
      const stops = (image.match(/rgba?\([^)]*\)/g) || []).map(toRGBA);
      if (stops.length && stops.every((c) => c[3] > 0.9)) return [0, 1, 2].map((i) => stops.reduce((sum, c) => sum + c[i], 0) / stops.length).concat(1);
    }
    return toRGBA(style.backgroundColor);
  }

  // What shows behind everything: body's background, html's, or the browser's own canvas.
  function pageBackground() {
    for (const el of [document.body, root]) {
      const c = paintedColour(getComputedStyle(el));
      if (c[3] > 0.9) return c;
    }
    let scheme = getComputedStyle(root).colorScheme;
    if (scheme === 'normal') scheme = document.querySelector('meta[name="color-scheme"]')?.content || '';
    const darkCanvas = /dark/.test(scheme) && (!/light/.test(scheme) || matchMedia('(prefers-color-scheme: dark)').matches);
    return darkCanvas ? [18, 18, 18, 1] : [255, 255, 255, 1];
  }

  let ctx;
  function toRGBA(color) {
    const m = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(color);
    if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
    // Anything fancier (oklch, color-mix, ...) gets normalised by a 1px canvas.
    ctx ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'transparent';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  }

  const linear = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  const isDark = (color) => luminance(color) < 0.2;
  const contrastRatio = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  // night.css's page filter as arithmetic: how an original colour looks once inverted
  // (invert, hue-rotate(180deg), contrast(0.78); the slight sepia is left out).
  const HUE_180 = [[-0.574, 1.43, 0.144], [0.426, 0.43, 0.144], [0.426, 1.43, -0.856]];
  const asInverted = ([r, g, b]) => {
    const v = [1 - r / 255, 1 - g / 255, 1 - b / 255];
    return HUE_180.map(([x, y, z]) => 255 * (0.5 + 0.78 * (Math.min(1, Math.max(0, x * v[0] + y * v[1] + z * v[2])) - 0.5)));
  };

  // Extensions can also reach closed shadow roots: through chrome.dom in Chrome, which
  // only accepts HTML elements, and through the element itself in Firefox.
  const shadowOf = (el) => (el instanceof HTMLElement &&
    (el.shadowRoot || chrome.dom?.openOrClosedShadowRoot?.(el) || el.openOrClosedShadowRoot?.())) || null;
  // The parent the browser draws an element in. Content slotted into a web component is
  // drawn inside the component's shadow DOM (a caption inside its dark caption box), so
  // filters and backgrounds stack along this chain rather than along the plain markup.
  const composedParent = (el) => el.assignedSlot || el.parentElement || el.parentNode?.host || null;

  // --- Elements a selector can't find -----------------------------------------
  // <img> and <video> are restored by a selector in night.css, but some things can
  // only be spotted from their computed style, so they get tagged by hand as they
  // appear (FIX="flip" undoes the inversion for that element and everything in it):
  //  - photos set via background-image;
  //  - text laid over a photo or video, which was designed against that photo;
  //  - blocks that were already dark (dark headers, footers, sections), which
  //    would otherwise turn light; and light cards inside those, flipped once more;
  //  - strongly coloured bars and buttons, whose text loses contrast when inverted;
  //  - dark see-through backdrops behind popups (FIX="scrim");
  //  - black logos and icons on a clear background (FIX="ink"), left inverted.

  const SKIP_TAGS = /^(IMG|PICTURE|VIDEO|CANVAS|IFRAME|EMBED|OBJECT|SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE|SOURCE|BR|HEAD|TITLE)$/;
  const queue = new Map(); // node -> scan its subtree too?
  let checked = new WeakSet();
  const noFlip = new WeakSet(); // blocks that mustn't flip: they hold a fixed child or are mostly canvas
  const overlays = new WeakSet(); // blocks laid over a photo, flipped along with it
  const imageFacts = new Map(); // image URL -> { ink, clear }, or a Set of elements waiting for them
  const parkedFixed = new Set(); // hidden or off-screen fixed elements, watched in case they appear
  const scrimColour = new WeakMap(); // backdrop -> its own colour (night.css overrides it once tagged)
  const shadowInverted = new WeakMap(); // shadow root -> whether its contents sat in an inverted page when last scanned
  let walker = null;
  let pumping = false;

  // Look again at everything drawn inside el once it flips or un-flips: its own contents,
  // and content slotted into it from outside a web component (a caption inside the
  // component's caption box), which isn't part of its own contents.
  function recheckInside(el) {
    checked.delete(el);
    queue.set(el, true);
    for (const slot of el.tagName === 'SLOT' ? [el] : el.querySelectorAll('slot')) {
      for (const s of slot.assignedElements({ flatten: true })) {
        checked.delete(s);
        queue.set(s, true);
      }
    }
  }

  // Shadow DOM can't see the page's stylesheets, so each shadow root adopts this.
  const shadowSheet = new CSSStyleSheet();
  shadowSheet.replaceSync(`@media screen {
    :is(img:not([src*=".svg" i], [src^="data:image/svg" i]), video, iframe, embed:not([type="application/pdf"]), object),
    [${FIX}="flip"] { filter: var(--nightread-undo) !important; }
    [${FIX}="flip"] :is(img, video, iframe, embed, object) { filter: none !important; }
    [${FIX}="flip"] [${FIX}="flip"] :is(img:not([src*=".svg" i], [src^="data:image/svg" i]), video, iframe, embed:not([type="application/pdf"]), object) {
      filter: var(--nightread-undo) !important;
    }
    img[${FIX}="ink"] { filter: none !important; }
    :is(img, video, iframe, embed, object)[${FIX}="undo"][${FIX}="undo"][${FIX}="undo"][${FIX}="undo"] { filter: var(--nightread-undo) !important; }
    :is(img, video, iframe, embed, object)[${FIX}="plain"][${FIX}="plain"][${FIX}="plain"][${FIX}="plain"] { filter: none !important; }
    [${FIX}="flip"][${BACKDROP}] {
      backdrop-filter: var(--nightread-redo) var(--nightread-backdrop) !important;
      -webkit-backdrop-filter: var(--nightread-redo) var(--nightread-backdrop) !important;
    }
    [${FIX}="scrim"] { background-color: rgb(255 255 255 / 0.6) !important; }
  }`);

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') {
        for (const n of r.addedNodes) if (n.nodeType === Node.ELEMENT_NODE) queue.set(n, true);
      } else if (r.target === root) {
        if (active && !root.hasAttribute(ON)) root.setAttribute(ON, ''); // page wiped our switch
      } else {
        checked.delete(r.target);
        if (!queue.has(r.target)) queue.set(r.target, false);
        // Inside a flipped block, opening something (a class, hidden or aria-expanded
        // change) can reveal a fixed menu anywhere in it, so look through all of it.
        // Inline style changes don't count: carousels and animations fire them constantly.
        const block = r.attributeName !== 'style' && r.target.closest?.(`[${FIX}="flip"]`);
        if (block) recheckInside(block);
      }
    }
    if (parkedFixed.size) checkParkedSoon();
    pump();
  });

  // A fixed menu or flyout parked off-screen inside a flipped block can slide in after
  // any change on the page (often a class on <body>, sometimes with a transition), so
  // look again right after the change and once the transition has had time to run.
  let parkedCheck = 0;
  function checkParkedSoon() {
    if (parkedCheck) return;
    parkedCheck = requestAnimationFrame(() => {
      checkParked();
      setTimeout(() => {
        parkedCheck = 0;
        checkParked();
      }, 400);
    });
  }
  function checkParked() {
    for (const el of parkedFixed) {
      if (!el.isConnected) parkedFixed.delete(el);
      else if (onScreen(el)) {
        parkedFixed.delete(el);
        checked.delete(el);
        queue.set(el, false); // it will un-flip whatever is around it
      }
    }
    pump();
  }
  const onScreen = (el) => {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
  };
  const watch = (node) =>
    observer.observe(node, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'open', 'aria-expanded', 'src', 'srcset', ON],
    });

  function startScanning() {
    watch(root);
    rescan();
  }

  function rescan() {
    if (!active) return;
    checked = new WeakSet();
    queue.set(root, true);
    pump();
  }

  function stopScanning() {
    observer.disconnect();
    queue.clear();
    walker = null;
  }

  function pump() {
    if (pumping || (!queue.size && !walker)) return;
    pumping = true;
    requestIdleCallback(work, { timeout: 300 });
  }

  function work(deadline) {
    pumping = false;
    const stop = performance.now() + Math.max(deadline.timeRemaining(), 6);
    const pending = new Map(); // element -> new FIX value
    const alone = new Set(); // elements looked at without their contents
    while (performance.now() < stop) {
      let node;
      if (walker) {
        node = walker.nextNode();
        if (!node) {
          walker = null;
          continue;
        }
      } else {
        const next = queue.entries().next();
        if (next.done) break;
        const [n, deep] = next.value;
        queue.delete(n);
        if (!n.isConnected || (deep && checked.has(n))) continue;
        if (deep) walker = document.createTreeWalker(n, NodeFilter.SHOW_ELEMENT, skipSvg);
        else alone.add(n);
        node = n;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) {
        checked.add(node); // a shadow root
        continue;
      }
      try {
        inspect(node, pending);
      } catch (err) {
        // One odd element on someone else's page mustn't stall the rest of the scan.
        console.debug('Night Reader skipped an element', node, err);
      }
    }
    // A block kept as designed that blurs what's behind it (a frosted caption, a see-through
    // header) would see the page through its own filter too; night.css turns what it sees
    // back first, given the block's own blur in --nightread-backdrop. Read those blurs
    // before writing anything, so styles are worked out once.
    const blurs = new Map();
    for (const [el, fix] of pending) {
      if (fix !== 'flip' || el.hasAttribute(BACKDROP)) continue;
      const style = getComputedStyle(el);
      const blur = style.backdropFilter || style.webkitBackdropFilter;
      if (blur && blur !== 'none') blurs.set(el, blur);
    }
    for (const [el, fix] of pending) {
      const flipped = el.getAttribute(FIX) === 'flip';
      fix ? el.setAttribute(FIX, fix) : el.removeAttribute(FIX);
      if (blurs.has(el)) {
        el.style.setProperty('--nightread-backdrop', blurs.get(el));
        el.setAttribute(BACKDROP, '');
      } else if (fix !== 'flip' && el.hasAttribute(BACKDROP)) {
        el.removeAttribute(BACKDROP);
        el.style.removeProperty('--nightread-backdrop');
      }
      // Everything drawn inside now sits in a different filter, so look through it again,
      // unless it's about to be looked through anyway; a web component's contents always.
      if (flipped !== (fix === 'flip') && (alone.has(el) || shadowOf(el))) recheckInside(el);
    }
    pump();
  }

  const skipSvg = { acceptNode: (n) => (n instanceof SVGElement ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) };

  function inspect(el, pending) {
    checked.add(el);
    const fixOf = (a) => (pending.has(a) ? pending.get(a) : a.getAttribute(FIX));
    // Does el sit inside an odd number of filters (the page's, plus flips around it)?
    const insideInverted = () => {
      let inverted = true;
      for (let a = composedParent(el); a && a !== root; a = composedParent(a)) if (fixOf(a) === 'flip') inverted = !inverted;
      return inverted;
    };

    const shadow = shadowOf(el);
    if (shadow) {
      // A web component's contents are drawn inside every block around it, so they're
      // looked at again whenever one of those blocks flips.
      const inner = insideInverted() !== (el.getAttribute(FIX) === 'flip');
      if (shadowInverted.get(shadow) !== inner) {
        shadowInverted.set(shadow, inner);
        checked.delete(shadow);
      }
      if (!checked.has(shadow)) {
        if (!shadow.adoptedStyleSheets.includes(shadowSheet)) {
          shadow.adoptedStyleSheets.push(shadowSheet);
          shadow.addEventListener('load', onImageLoad, true); // load events stay inside the shadow root
        }
        watch(shadow);
        queue.set(shadow, true);
      }
    }
    if (el === root || el === document.body || el instanceof SVGElement) return;
    const unflipAround = (keep) => {
      for (let a = composedParent(el); a && a !== root; a = composedParent(a)) {
        if (fixOf(a) !== 'flip' || keep(a)) continue;
        noFlip.add(a);
        pending.set(a, null);
        recheckInside(a); // what's inside now sits in the inverted page again
      }
    };
    // A canvas (maps, charts, Google Docs) inverts nicely with the page, so a dark
    // block that's mostly canvas, like the black frame behind a map, stays unflipped.
    if (el.tagName === 'CANVAS') {
      const area = (r) => r.width * r.height;
      const canvas = area(el.getBoundingClientRect());
      unflipAround((a) => canvas < area(a.getBoundingClientRect()) * 0.5);
    }
    if (MEDIA_TAGS.test(el.tagName)) {
      const inverted = insideInverted();
      // What an image shows, not its src: a lazy image's src is often an SVG placeholder
      // while srcset or a <source> supplies the photo.
      const url = el.currentSrc || el.src || '';
      // SVG images (and thumbnails made from them) invert along with the page, as night.css
      // says, and so does a label on one, like a place name on a map; so do PDFs.
      const asPage = (el.tagName === 'IMG' && looksSvg(url)) || isPdf(el);
      let fix = null;
      if ((el.tagName === 'IMG' || el.tagName === 'VIDEO') && inverted) {
        // Only pictures shown as designed carry what's laid over them.
        if (!asPage) flipOverlays(el, pending, fixOf, el.tagName === 'VIDEO' ? 'video' : url);
        if (el.tagName === 'IMG') {
          // Logo- and icon-sized images only: photos are never dark ink on a clear background.
          const r = el.getBoundingClientRect();
          const small = r.width >= 8 && r.height >= 8 && r.width <= 600 && r.height <= 300;
          if (small && isInk(url, el)) fix = 'ink';
        }
      }
      fix ||= mediaFix(el, inverted && !asPage, fixOf);
      if (fix !== fixOf(el)) pending.set(el, fix);
    }
    if (SKIP_TAGS.test(el.tagName)) return;

    const style = getComputedStyle(el);
    // A filter traps fixed children inside its box, so nothing around a visible one may
    // flip. Hidden or off-screen ones (a closed mobile menu, a cart flyout waiting at
    // the edge) are watched instead, and caught as soon as they come into view.
    if (style.position === 'fixed') {
      if (onScreen(el)) unflipAround(() => false);
      else parkedFixed.add(el);
    }

    // Laid over a photo: shown as designed along with it, whatever its own background.
    // If a block around it has since been kept as designed too (a whole carousel slide),
    // it already is, and flipping it again would turn it back.
    if (overlays.has(el) && !noFlip.has(el)) {
      const fix = insideInverted() ? 'flip' : null;
      if (fixOf(el) !== fix) pending.set(el, fix); // (it may have just been queued in this pass)
      return;
    }

    // The first layer that's a picture rather than SVG (a play button can sit on top of it).
    const imageUrl = [...style.backgroundImage.matchAll(/url\("?(.*?)"?\)/g)].map((m) => m[1]).find((u) => !looksSvg(u));
    const photo = !!imageUrl;
    // Once tagged as a backdrop its computed colour is night.css's override, not its own.
    const bg = (el.getAttribute(FIX) === 'scrim' && scrimColour.get(el)) || paintedColour(style);
    const inverted = insideInverted();
    if (!photo && bg[3] <= 0.1) {
      // Light text sitting straight on a page whose own background is dark (a dark page
      // carrying light cards, like Airbnb in dark mode): that background stays dark
      // here, so the text keeps its own colour too instead of turning dark-on-dark.
      const keep = inverted && hasOwnText(el) && luminance(toRGBA(style.color)) > 0.4 && onDarkPage(el, fixOf);
      if ((keep ? 'flip' : null) !== fixOf(el)) pending.set(el, keep ? 'flip' : null);
      return;
    }

    const box = el.getBoundingClientRect();
    let fix = null;
    if (photo) {
      // Skip icon sprites and page-wide textures; keep anything photo-sized. A logo set
      // as a background image is still a logo, so dark ink stays inverted.
      const photoSized = box.width >= 48 && box.height >= 48 && !(box.width > innerWidth * 0.9 && box.height > innerHeight * 1.5);
      const ink = box.width <= 600 && box.height <= 300 && isInk(imageUrl, el);
      // A mostly see-through picture (decorative stripes, a cut-out) isn't a backdrop:
      // kept as designed, its text would sit over the page's own background, which is
      // dark here. JPEGs can't be see-through; anything else is measured.
      const seeThrough = !isJpeg(imageUrl) && (imageInfo(imageUrl, el)?.clear ?? 0) > 0.1;
      // (If the frame around it draws a dark layer on top, the whole frame is kept instead.)
      if (inverted && photoSized && !ink && !seeThrough) fix = flipOverlays(el, pending, fixOf, imageUrl) === 'frame' ? null : 'flip';
    } else if (bg[3] > 0.9 && box.width >= 24 && box.height >= 14) {
      // Anything from a button or code block up to a whole dark page wrapper.
      const lum = luminance(bg);
      if (!inverted) {
        // A light card or button inside a block kept dark: darken it as well.
        if (lum > 0.5) fix = 'flip';
      } else if (lum < 0.2) {
        // Already dark or darkish (a black hero, a dark-green header, a slate button, a
        // code block): keep it as designed, or it would turn into a light patch.
        fix = 'flip';
      } else if (lum < 0.6 && box.height <= innerHeight * 3) {
        // Mid-tone colours, like a bright orange bar, can lose most of their contrast
        // inverted (it stays mid-orange while its black text turns white). Keep the
        // original only then; otherwise darker wins.
        const text = toRGBA(style.color);
        const kept = contrastRatio(bg, text);
        const turned = contrastRatio(asInverted(bg), asInverted(text));
        if (turned < 4.5 && kept > turned) fix = 'flip';
      }
    } else if (inverted && style.position === 'fixed' && bg[3] < 0.95 && isDark(bg)) {
      if (box.width >= innerWidth * 0.9 && box.height >= innerHeight * 0.9) {
        fix = 'scrim';
        scrimColour.set(el, bg);
      }
    }
    if (fix === 'flip' && noFlip.has(el)) fix = null;
    // Whatever is laid over a block kept dark (a transparent menu on a dark banner) goes with it.
    if (fix === 'flip' && inverted && !photo) flipOverlays(el, pending, fixOf, 'solid');
    if (fix !== fixOf(el)) pending.set(el, fix);
  }

  const MEDIA_TAGS = /^(IMG|VIDEO|IFRAME|EMBED|OBJECT)$/;
  const looksSvg = (url) => /\.svg|^data:image\/svg/i.test(url);
  const isPdf = (el) => el.tagName === 'EMBED' && /^application\/pdf$/i.test(el.getAttribute('type') || '');

  // night.css gives media the undo filter at the top level, none inside a flipped block and
  // the undo again inside two; but filters stack along the drawing order, and CSS can't
  // count past two or see a flipped block outside the web component a picture sits in.
  // Where its answer comes out wrong, say it outright: FIX="undo" or FIX="plain".
  function mediaFix(el, wantUndo, fixOf) {
    let flips = 0; // flipped blocks around el that night.css can see
    for (let a = el.parentElement; a; a = a.parentElement) if (fixOf(a) === 'flip') flips++;
    const svgSrc = el.tagName === 'IMG' && looksSvg(el.getAttribute('src') || '');
    const cssUndo = !svgSrc && !isPdf(el) && flips !== 1;
    return wantUndo === cssUndo ? null : wantUndo ? 'undo' : 'plain';
  }

  const coversBox = (style) => /^(auto|auto auto|cover|100% 100%)$/.test(style.backgroundSize);
  const hasOwnText = (el) => [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.data.trim());

  // Does el sit straight on the page's own background, and is that background dark?
  function onDarkPage(el, fixOf) {
    if (!isDark(pageBackground())) return false;
    for (let a = composedParent(el); a && a !== document.body && a !== root; a = composedParent(a)) {
      if (fixOf(a) === 'flip') return false;
      const s = getComputedStyle(a);
      if (toRGBA(s.backgroundColor)[3] > 0.1 || s.backgroundImage !== 'none') return false;
    }
    return true;
  }

  // A see-through dark layer: a dimming colour or a dark-to-clear gradient, the kind
  // drawn over a picture so that white text on it reads.
  function drawsDarkLayer(style, pseudo = false) {
    if (pseudo && (style.content === 'none' || !/absolute|fixed/.test(style.position))) return false;
    const bg = toRGBA(style.backgroundColor);
    if (bg[3] > 0.1 && bg[3] < 0.95 && isDark(bg)) return true;
    if (!style.backgroundImage.includes('gradient(') || !coversBox(style)) return false;
    const stops = (style.backgroundImage.match(/rgba?\([^)]*\)/g) || []).map(toRGBA);
    return stops.some((c) => c[3] >= 0.2 && isDark(c)) && stops.every((c) => c[3] < 0.1 || isDark(c));
  }

  // Text laid over a photo, a video or a block kept dark was designed against it, so
  // anything sitting mostly on top of a large one (a headline on a hero image, a menu
  // over a dark banner, the dark gradient behind a caption) is kept as designed too,
  // instead of turning dark-on-dark. When the frame around a picture draws that dark
  // layer itself (as a ::before or ::after), the whole frame is kept instead, and
  // 'frame' is returned. `behind` is 'solid' for a block, 'video', or an image's URL.
  // Over a transparent picture text shows against the page, which stays dark, so it
  // stays inverted; a video can be transparent too, so only light text is kept on one.
  function flipOverlays(media, pending, fixOf, behind) {
    const m = media.getBoundingClientRect();
    // Pictures must be photo-sized; a block kept dark can be a thin bar, like a promo strip
    // whose colour is a separate layer behind its text.
    const big = behind === 'solid' ? m.width >= 120 && m.height >= 16 : m.width >= 150 && m.height >= 100;
    if (!big || !media.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
    const reach = m.width * m.height * 1.6;
    const keep = (el) => {
      overlays.add(el);
      if (fixOf(el) !== 'flip') pending.set(el, 'flip');
      recheckInside(el); // what's inside is now shown as designed
    };
    const found = [];
    for (let prev = media, a = composedParent(media); a && a !== root && a !== document.body; prev = a, a = composedParent(a)) {
      const ab = a.getBoundingClientRect();
      if (ab.width * ab.height > reach) break;
      if (!noFlip.has(a) && ['::before', '::after'].some((p) => drawsDarkLayer(getComputedStyle(a, p), true))) {
        keep(a);
        return 'frame';
      }
      const children = [...a.children];
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        if (child === prev || overlays.has(child) || noFlip.has(child)) continue;
        const c = child.getBoundingClientRect();
        // A wrapper with no size of its own can still place text over the picture (like a
        // headline positioned from inside a zero-height box on an Amazon card): look inside.
        if ((!c.width || !c.height) && children.length < 60 && child.checkVisibility()) {
          children.push(...child.children);
          continue;
        }
        const overlap = Math.max(0, Math.min(c.right, m.right) - Math.max(c.left, m.left)) *
          Math.max(0, Math.min(c.bottom, m.bottom) - Math.max(c.top, m.top));
        if (!c.width || !c.height || overlap < c.width * c.height * 0.5) continue;
        const style = getComputedStyle(child);
        const wanted = child.textContent.trim()
          ? behind !== 'video' || luminance(toRGBA(style.color)) > 0.4
          : drawsDarkLayer(style);
        if (wanted) found.push(child);
      }
    }
    if (!found.length || (behind !== 'solid' && behind !== 'video' && !isOpaque(behind, media))) return null;
    // A caption drawn inside a dark box that is kept too (now or earlier) already shows as designed.
    const inKeptBox = (el) => {
      for (let a = composedParent(el); a && a !== root; a = composedParent(a)) {
        if (found.includes(a) || (overlays.has(a) && fixOf(a) === 'flip')) return true;
      }
      return false;
    };
    for (const child of found) if (!inKeptBox(child)) keep(child);
    return null;
  }

  // What the background page measured about an image: { ink, clear }, where ink means
  // dark marks on a clear background (a black logo) and clear is the transparent share.
  // Null while it's still measuring; the element is looked at again once it answers.
  function imageInfo(url, el) {
    if (!url || url.startsWith('blob:')) return null;
    const known = imageFacts.get(url);
    if (known && !(known instanceof Set)) return known;
    if (known) {
      known.add(el);
      return null;
    }
    imageFacts.set(url, new Set([el]));
    const settle = (facts) => {
      const waiting = imageFacts.get(url);
      imageFacts.set(url, facts || { ink: false, clear: 1 });
      if (!(waiting instanceof Set)) return;
      for (const w of waiting) {
        checked.delete(w);
        queue.set(w, false);
      }
      pump();
    };
    try {
      chrome.runtime.sendMessage({ type: 'image', url }).then(settle, () => settle(null));
    } catch {
      settle(null); // the extension was reloaded
    }
    return null;
  }
  const isJpeg = (url) => /\.jpe?g([?#]|$)/i.test(url || '');
  const isInk = (url, el) => !!url && !isJpeg(url) && !!imageInfo(url, el)?.ink;
  const isOpaque = (url, el) => isJpeg(url) || imageInfo(url, el)?.clear < 0.02;

  function onImageLoad(e) {
    if (!active || !(e.target instanceof HTMLImageElement)) return;
    checked.delete(e.target);
    queue.set(e.target, false);
    pump();
  }

  // --- Start ------------------------------------------------------------------

  // Go dark immediately so light pages never flash white while settings load;
  // storage answers within a few milliseconds and corrects this if needed.
  apply(true);

  chrome.storage.local.get({ enabled: true, disabledSites: [], darkSites: {} }, (s) => {
    enabled = s.enabled;
    siteOff = s.disabledSites.includes(host);
    if (!judged) nativeDark = !!s.darkSites[host];
    refresh();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !(changes.enabled || changes.disabledSites)) return;
    if (changes.enabled) enabled = changes.enabled.newValue !== false;
    if (changes.disabledSites) siteOff = (changes.disabledSites.newValue || []).includes(host);
    refresh();
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type !== 'toggle-site') return;
    chrome.storage.local.get({ disabledSites: [] }, ({ disabledSites }) => {
      const sites = disabledSites.filter((h) => h !== host);
      if (sites.length === disabledSites.length) sites.push(host);
      chrome.storage.local.set({ disabledSites: sites });
    });
  });

  // Images get their size, and their pixels can be checked, only once loaded; a lazy one's
  // photo (its currentSrc) is known only then too.
  document.addEventListener('load', onImageLoad, true);

  // Sites that are already dark (or follow macOS dark mode) are left alone. Judged
  // again after load, and twice more later for pages that render late; each
  // time the page is rescanned too, since sizes and late shadow roots settle by then.
  const settle = () => {
    judgePage();
    rescan();
  };
  document.addEventListener('DOMContentLoaded', judgePage, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !judgeWhenShown) return;
    judgeWhenShown = false;
    settle();
    setTimeout(settle, 1500);
  });
  window.addEventListener('load', () => {
    settle();
    setTimeout(settle, 1500);
    setTimeout(settle, 5000); // pages still filling in at load can look dark (just a photo banner)
  }, { once: true });
})();
