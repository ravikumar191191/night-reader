// Night Reader: the toolbar button toggles dark mode everywhere;
// right-clicking it offers a per-site switch.

const ICONS = {
  on: { 16: 'icons/on-16.png', 32: 'icons/on-32.png' },
  off: { 16: 'icons/off-16.png', 32: 'icons/off-32.png' },
};
const HINT = 'click or ⌥⇧D to toggle, right-click for this site';

async function isEnabled() {
  const { enabled = true } = await chrome.storage.local.get('enabled');
  return enabled;
}

async function paintDefaultIcon() {
  const on = await isEnabled();
  chrome.action.setIcon({ path: on ? ICONS.on : ICONS.off });
  chrome.action.setTitle({ title: `Night Reader: ${on ? 'on' : 'off'} (${HINT})` });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'toggle-site', title: 'Turn off / on for this site', contexts: ['action'] });
  });
  paintDefaultIcon();
});
chrome.runtime.onStartup.addListener(paintDefaultIcon);

chrome.action.onClicked.addListener(async () => {
  await chrome.storage.local.set({ enabled: !(await isEnabled()) });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.enabled) paintDefaultIcon();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'toggle-site' && tab?.id >= 0) {
    chrome.tabs.sendMessage(tab.id, { type: 'toggle-site' }).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === 'image') {
    imageFacts(msg.url).then(reply);
    return true; // reply comes later
  }
  if (msg?.type === 'state') showState(msg, sender);
});

// Each page reports what it's doing, so its tab shows the right icon and tooltip.
function showState(msg, sender) {
  const tabId = sender.tab?.id;
  if (tabId == null || sender.frameId !== 0) return;
  const { enabled, siteOff, nativeDark, host } = msg;
  const status = !enabled ? 'off'
    : siteOff ? `off for ${host}`
    : nativeDark ? 'on (this page is already dark, so it is left as is)'
    : 'on';
  chrome.action.setIcon({ tabId, path: enabled && !siteOff ? ICONS.on : ICONS.off }).catch(() => {});
  chrome.action.setTitle({ tabId, title: `Night Reader: ${status} (${HINT})` }).catch(() => {});
}

// Two facts about an image the page shows: is it dark ink on a clear background, like
// a black logo or icon (those read fine inverted along with the page but vanish if
// restored to black on charcoal), and how much of it is transparent (text laid over a
// transparent picture sits against the page, not the picture). Pages can't read pixels
// of images from other sites, so the check happens here; it fetches only images the
// page already shows, without cookies, and only logos or pictures with text on them.
const UNKNOWN = { ink: false, clear: 1 };
const factsByUrl = new Map();
function imageFacts(url) {
  if (!factsByUrl.has(url)) {
    if (factsByUrl.size > 2000) factsByUrl.clear();
    factsByUrl.set(url, measure(url).catch(() => UNKNOWN));
  }
  return factsByUrl.get(url);
}

async function measure(url) {
  if (!/^(https?|data):/.test(url)) return UNKNOWN;
  const res = await fetch(url, { credentials: 'omit' });
  const type = res.headers.get('content-type') || '';
  if (!res.ok) return UNKNOWN;
  if (/^image\/jpe?g/.test(type)) return { ink: false, clear: 0 }; // JPEGs have no transparency
  if (!/^image\/(png|webp|gif|avif)/.test(type)) return UNKNOWN;
  const size = 64;
  const bitmap = await createImageBitmap(await res.blob(), { resizeWidth: size, resizeHeight: size });
  const ctx = new OffscreenCanvas(size, size).getContext('2d');
  ctx.drawImage(bitmap, 0, 0);
  return pixelFacts(ctx.getImageData(0, 0, size, size).data);
}

// #region pixel-facts (shared with the Safari script, which tools/build.mjs builds)
// { ink, clear } from an image's RGBA pixels: ink = mostly dark marks on a largely clear
// background; clear = the transparent share.
function pixelFacts(data) {
  const total = data.length / 4;
  let clear = 0;
  let solid = 0;
  let dark = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 16) clear++;
    else if (data[i + 3] >= 128) {
      solid++;
      // Too dark to see on charcoal (contrast under ~2.5:1). Bright brand colours,
      // like a red logo, show up fine and keep their colour.
      if (0.2126 * LINEAR[data[i]] + 0.7152 * LINEAR[data[i + 1]] + 0.0722 * LINEAR[data[i + 2]] < 0.1) dark++;
    }
  }
  return { ink: clear >= total * 0.15 && solid > 0 && dark >= solid * 0.6, clear: clear / total };
}

// sRGB byte -> linear light, for relative luminance.
const LINEAR = Array.from({ length: 256 }, (_, v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
// #endregion
