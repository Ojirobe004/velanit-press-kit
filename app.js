'use strict';

const data = id => JSON.parse(document.getElementById(id).textContent);
const scenes = data('scenes');
const media = data('media-data');
const query = selector => document.querySelector(selector);
const dialog = query('#object-dialog');
const image = query('.scene-art');
const hotspots = query('#hotspots');
const inspect = query('#inspect');
let activeScene;
let movedSection;
let placeholder;
let opener;
let feedbackTimer;
document.body.classList.add('enhanced');

function announce(message, within) {
  const element = within ? query('#dialog-feedback') : query('#feedback');
  if (!element) return;
  clearTimeout(feedbackTimer);
  element.textContent = message;
  feedbackTimer = setTimeout(() => { element.textContent = ''; }, 4200);
}

function hotspot(label, x, y, href, option) {
  const anchor = document.createElement('a');
  anchor.className = 'hotspot' + (option ? ' doorway' : '');
  anchor.href = href;
  anchor.style.setProperty('--x', x + '%');
  anchor.style.setProperty('--y', y + '%');
  if (!option) anchor.dataset.object = href.slice(1);
  anchor.textContent = label;
  return anchor;
}

function showScene(scene) {
  if (activeScene === scene.id) return;
  activeScene = scene.id;
  query('#place-name').textContent = scene.name;
  image.classList.remove('arriving');
  if (image.getAttribute('src') !== 'assets/' + scene.id + '.webp') {
    image.src = 'assets/' + scene.id + '.webp';
    image.decode().then(() => {
      if (activeScene === scene.id) image.classList.add('arriving');
    }).catch(() => {});
  }
  image.alt = scene.alt;
  hotspots.replaceChildren(hotspot(scene.object, scene.x, scene.y, '#' + scene.target, false));
  const door = scene.door || {
    scene: scene.id === 'path' ? 'courtyard' : 'study',
    name: scene.id === 'path' ? 'Courtyard' : 'Study',
    x: 49, y: 54
  };
  hotspots.append(hotspot(door.name, door.x, door.y, '#scene-' + door.scene, true));
  inspect.href = '#' + scene.target;
  inspect.dataset.object = scene.target;
  inspect.textContent = scene.hint;
  document.querySelectorAll('[data-scene]').forEach(node => {
    if (node.dataset.scene === scene.id) node.setAttribute('aria-current', 'location');
    else node.removeAttribute('aria-current');
  });
}

const destinations = new Set(['press','overview','restoration','foraging','factsheet','media','trailers','contact','sources']);

function route(move) {
  const hash = location.hash.slice(1);
  if (dialog.open) { returnSection(); dialog.close(); }
  const scene = scenes.find(item => 'scene-' + item.id === hash);
  document.body.classList.toggle('direct', destinations.has(hash));
  if (scene || !activeScene) showScene(scene || scenes[0]);
  if (!move) return;
  requestAnimationFrame(() => {
    const target = scene ? query('#world') : hash && document.getElementById(hash);
    if (target) target.scrollIntoView({block:'start'});
  });
}
window.addEventListener('hashchange', () => route(true));
route(Boolean(location.hash));

function openResource(id, trigger) {
  const section = document.getElementById(id);
  if (!section || dialog.open || typeof dialog.showModal !== 'function') return false;
  opener = trigger;
  placeholder = document.createComment('Resource location');
  section.before(placeholder);
  movedSection = section;
  query('#dialog-title').textContent = query('#place-name').textContent;
  const announcer = document.createElement('div');
  announcer.id = 'dialog-feedback';
  announcer.className = 'inline-feedback';
  announcer.setAttribute('role','status');
  query('#dialog-body').replaceChildren(section, announcer);
  dialog.showModal();
  dialog.scrollTop = 0;
  return true;
}
function returnSection() {
  if (!placeholder) return;
  placeholder.replaceWith(movedSection);
  placeholder = null;
  movedSection = null;
}
dialog.addEventListener('close', () => {
  returnSection();
  opener?.focus({preventScroll:true});
});
query('#close-dialog').addEventListener('click', () => dialog.close());
document.addEventListener('click', event => {
  const anchor = event.target.closest('a');
  if (anchor && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
    if (anchor.dataset.object && openResource(anchor.dataset.object, anchor)) {
      event.preventDefault();
      return;
    }
    if (dialog.open && anchor.getAttribute('href')?.startsWith('#')) {
      returnSection();
      dialog.close();
    }
  }
  const button = event.target.closest('[data-copy]');
  if (button) {
    const el = document.getElementById(button.dataset.copy);
    const value = (el.content ? el.content.textContent : el.textContent).trim();
    copy(value, button);
  }
});

async function copy(value, button) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const input = document.createElement('textarea');
    input.value = value;
    input.setAttribute('aria-label','Text to copy');
    input.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    (dialog.open ? dialog : document.body).append(input);
    input.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch {}
    input.remove();
    button.focus({preventScroll:true});
    if (!copied) {
      announce('Clipboard unavailable. Select the text or use the factsheet download.', dialog.open);
      return;
    }
  }
  announce('Copied to clipboard.', dialog.open);
}

const motion = query('#motion');
function setMotion(reduce) {
  document.documentElement.classList.toggle('reduced', reduce);
  motion.setAttribute('aria-pressed', String(reduce));
}
try { setMotion(localStorage.getItem('velanit-reduced-motion') === 'true'); } catch {}
motion.addEventListener('click', () => {
  const reduce = motion.getAttribute('aria-pressed') !== 'true';
  setMotion(reduce);
  try { localStorage.setItem('velanit-reduced-motion', String(reduce)); } catch {}
});

const reveal = query('#reveal');
const comparison = query('#comparison');
function compare() {
  comparison.style.setProperty('--reveal', reveal.value + '%');
  query('#reveal-value').textContent = reveal.value + '% restored';
  reveal.setAttribute('aria-valuetext', reveal.value + '% restored');
}
reveal.addEventListener('input', compare);
query('#reset-reveal').addEventListener('click', () => { reveal.value = 50; compare(); });
function drag(event) {
  const rect = comparison.getBoundingClientRect();
  reveal.value = Math.round(Math.max(0, Math.min(1, (rect.right - event.clientX) / rect.width)) * 100);
  compare();
}
comparison.style.touchAction = 'pan-y';
comparison.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  comparison.setPointerCapture(event.pointerId);
  drag(event);
});
comparison.addEventListener('pointermove', event => {
  if (comparison.hasPointerCapture(event.pointerId)) drag(event);
});
compare();

const search = query('#search');
const category = query('#category');
const rows = [...document.querySelectorAll('.media-row')];
function filter() {
  const words = search.value.toLowerCase().trim().split(/\s+/);
  let count = 0;
  for (const row of rows) {
    const match = (!category.value || row.dataset.category === category.value) &&
      words.every(word => row.dataset.query.includes(word));
    row.hidden = !match;
    if (match) count += 1;
  }
  query('#media-count').textContent = count + (count === 1 ? ' resource' : ' resources');
  query('#empty').hidden = count > 0;
}
search.addEventListener('input', filter);
category.addEventListener('change', filter);
query('#reset-media').addEventListener('click', () => { search.value = ''; category.value = ''; filter(); search.focus(); });
query('#export-links').addEventListener('click', () => {
  const selected = new Set(rows.flatMap(row => {
    const check = row.querySelector('input');
    return check.checked ? [check.value] : [];
  }));
  if (!selected.size) { announce('Select at least one source link.', dialog.open); return; }
  const list = media.filter(item => selected.has(item.id)).map(item =>
    [item.name, item.url, 'Source: ' + item.source, item.rights].join('\n')
  );
  const url = URL.createObjectURL(new Blob([
    'Velanit — selected official source links\nIndependent list by IB Digital. This export is a link list and grants no rights.\n\n',
    list.join('\n\n')
  ], {type:'text/plain;charset=utf-8'}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'velanit-media-links.txt';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce('Selected links exported.', dialog.open);
});

query('#load-video').addEventListener('click', () => {
  const frame = document.createElement('iframe');
  frame.title = 'Velanit official trailer by Ivasan Games';
  frame.src = 'https://www.youtube-nocookie.com/embed/hIHo0G6V2Pw';
  frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  query('#theatre').replaceChildren(frame);
  frame.focus();
});

const assetDialog = query('#asset-dialog');
const assetPreview = query('#asset-preview');
const assetSource = query('#asset-source');
let assetOpener;

document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-asset]');
  if (!trigger || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const item = media.find(entry => entry.id === trigger.dataset.asset);
  if (!item) return;
  event.preventDefault();
  query('#asset-back-label').textContent = trigger.closest('.media-list') ? 'Back to media' : 'Back to previous view';
  assetOpener = trigger;
  query('#asset-title').textContent = item.name;
  query('#asset-credit').textContent = 'Source: ' + item.credit + ' · ' + item.rights;
  assetSource.href = item.url;
  assetPreview.replaceChildren();
  if (item.width && item.height) {
    const figure = document.createElement('figure');
    const image = new Image(item.width, item.height);
    const caption = document.createElement('figcaption');
    image.alt = item.alt;
    caption.textContent = item.width + ' × ' + item.height + ' · ' + item.format;
    image.addEventListener('error', () => {
      if (!figure.isConnected) return;
      figure.remove();
      assetPreview.textContent = 'The image could not load here. Open the official source to view it.';
    }, {once:true});
    image.src = item.url;
    figure.append(image, caption);
    assetPreview.append(figure);
  } else {
    assetPreview.textContent = item.assetClass + ' · ' + item.era;
  }
  assetDialog.showModal();
});

assetDialog.addEventListener('close', () => {
  assetPreview.replaceChildren();
  assetOpener?.focus({preventScroll:true});
  assetOpener = undefined;
});

window.addEventListener('hashchange', () => {
  if (assetDialog.open) assetDialog.close();
});
