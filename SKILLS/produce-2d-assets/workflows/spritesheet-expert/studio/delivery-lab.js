/* Local inspection only. Verify file bytes before decoding or showing any art. */
import {exactFile, hashFile, indexFiles, safeRelative} from './artifacts.js';
import {paintMatte} from './matte.js';
import {renderCommand} from './commands.js';

const $ = id => document.getElementById(id);
const tabs = [...document.querySelectorAll('[data-view]')];
const items = $('items');
const stage = $('stage');
const canvas = $('canvas');
const imageUrls = [];
const start = $('start');
const jsonLimit = 16 * 1024 * 1024;
let files, manifests, current, version = 0, receiptVersion = 0;
let selected = 0, view = 'atlas', zoom = 1, background = 'checker', overlay = true;
let pan = [0, 0], drag;
const announce = message => { $('status').textContent = message; };
const parent = path => path.slice(0, path.lastIndexOf('/') + 1);

for (const height of [52, 74, 96, 60, 70, 58, 54, 48, 88, 100]) {
  const slot = document.createElement('span');
  slot.style.setProperty('--height', height + '%');
  items.append(slot);
}

function reset() {
  version++;
  for (const url of imageUrls.splice(0)) URL.revokeObjectURL(url);
  current = null;
  drag = null;
  $('run').hidden = $('panel').hidden = $('item-info').hidden = items.hidden = true;
  document.querySelector('nav').hidden = true;
  $('download').disabled = true;
  $('check-output').textContent = '';
  items.replaceChildren();
  canvas.width = 0;
  start.hidden = false;
  start.scrollTop = 0;
  window.scrollTo(0, 0);
}

function message(title, detail = 'Nothing leaves this computer.', path = '', error = false) {
  start.classList.toggle('bad', error);
  start.querySelector('h2').textContent = title;
  start.querySelector('code').textContent = path;
  start.querySelector('code').hidden = !path;
  start.querySelector('p').textContent = detail;
  start.querySelector('.fine').hidden = true;
  start.querySelector('button.go').hidden = !error;
  $('choices').hidden = true;
  announce([error ? 'BLOCKED' : '', title, path, detail].join(' '));
}

function block(error) {
  reset();
  if (error.path) {
    message('One file is not the one in the manifest',
      'It changed after the run was made. Nothing is shown until the files match.', error.path, true);
  } else if (error.message.startsWith('Missing exact artifact: ')) {
    message('A file is missing',
      'The manifest names it, but it is not in the folder. Nothing is shown until it is there.',
      error.message.slice('Missing exact artifact: '.length), true);
  } else {
    message('This run cannot be opened', error.message + '. Choose a complete item-atlas run.', '', true);
  }
}

async function readDirectory(entry, prefix, result) {
  const path = prefix + entry.name;
  if (!safeRelative(path) || result.has(path)) throw new Error('Duplicate or unsafe path: ' + path);
  if (entry.isFile) {
    result.set(path, await new Promise((resolve, reject) => entry.file(resolve, reject)));
    return;
  }
  const reader = entry.createReader();
  while (true) {
    const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
    if (!batch.length) return;
    for (const child of batch) await readDirectory(child, path + '/', result);
  }
}

async function inspect(list, directory) {
  reset();
  const epoch = version;
  message('Reading the manifests in this folder');
  try {
    const indexed = indexFiles(list);
    if (directory) await readDirectory(directory, '', indexed);
    if (epoch !== version) return;
    files = indexed;
    manifests = new Map();
    for (const [path, file] of files) {
      if (!/manifest[^/]*\.json$/i.test(path) || file.size > jsonLimit) continue;
      const text = await file.text();
      if (epoch !== version) return;
      let manifest;
      try { manifest = JSON.parse(text); } catch { continue; }
      if (manifest?.kind === 'deterministic-item-atlas' && manifest.schemaVersion === 'deterministic-item-sheet-v1') {
        manifests.set(path, manifest);
      }
    }
    if (!manifests.size) {
      message('This is not an item-atlas run',
        'No supported manifest was found. Choose the complete folder that the skill wrote, not a folder inside it.', '', true);
    } else if (manifests.size === 1) {
      await load(manifests.keys().next().value);
    } else {
      message('Which one do you want to look at?', 'This folder has ' + manifests.size + ' manifests.');
      $('choices').replaceChildren();
      $('manifest').replaceChildren();
      for (const [path, manifest] of manifests) {
        $('manifest').add(new Option(path, path));
        const button = document.createElement('button');
        const code = document.createElement('code');
        code.textContent = path;
        button.append(code, (manifest.items?.length ?? 0) + ' sprites');
        button.onclick = () => load(path);
        $('choices').append(button);
      }
      $('choices').hidden = false;
      $('choices').firstElementChild.focus();
    }
  } catch (error) {
    if (version === epoch) block(error);
  }
}

for (const button of document.querySelectorAll('[data-open]')) button.onclick = () => $('folder').click();
$('folder').onchange = event => {
  const list = [...event.target.files];
  event.target.value = '';
  if (list.length) inspect(list);
};
$('manifest').onchange = event => load(event.target.value);
window.addEventListener('dragover', event => event.preventDefault());
window.addEventListener('drop', event => {
  event.preventDefault();
  const entries = [...event.dataTransfer.items].filter(item => item.kind === 'file');
  const folder = entries.length === 1 && entries[0].webkitGetAsEntry?.();
  if (folder?.isDirectory) inspect([], folder);
  else block(new Error('Drop one folder'));
});

async function verify(path, expected, known) {
  const actual = known ?? await hashFile(exactFile(files, path));
  if (actual !== expected) throw Object.assign(new Error('Changed file'), {path});
  return actual;
}

// A complete workflow also pins the manifest, masks and other stage outputs.
// Standalone atlases have only the identities in the selected manifest.
async function checkWorkflow(path, manifestHash, hashes, epoch) {
  const root = parent(path);
  for (let dir = root; dir; dir = parent(dir.slice(0, -1))) {
    const file = files.get(dir + 'workflow.json');
    if (!file) continue;
    if (file.size > jsonLimit) throw new Error('Oversized workflow.json');
    const workflow = JSON.parse(await file.text());
    if (workflow.schemaVersion !== 'item-atlas-workflow-v1' || dir + workflow.manifest !== path) continue;
    await verify(path, workflow.manifestSha256, manifestHash);
    await verify(dir + 'input/source.png', workflow.config.sourceSha256);
    for (const step of Object.values(workflow.stages)) {
      for (const [relative, digest] of Object.entries(step.artifacts || {})) {
        if (epoch !== version) return;
        const key = dir + relative;
        const known = key === path ? manifestHash : key.startsWith(root) ? hashes[key.slice(root.length)] : null;
        await verify(key, digest, known);
      }
    }
    break;
  }
}

async function image(path) {
  const url = URL.createObjectURL(exactFile(files, path));
  imageUrls.push(url);
  const img = new Image();
  img.alt = '';
  img.src = url;
  await img.decode();
  if (img.width * img.height > 50_000_000) throw new Error('Image exceeds pixel budget: ' + path);
  return img;
}

const pageId = (manifest, item) => manifest.pages ? item.geometry.pageId : 'page-0001';
function validateItems(manifest, atlases) {
  const ids = new Set();
  const rect = box => Array.isArray(box) && box.length === 4 && box.every(Number.isInteger);
  for (const item of manifest.items) {
    if (typeof item.id !== 'string' || !item.id || ids.has(item.id)) throw new Error('Duplicate or missing stable ID');
    ids.add(item.id);
    const atlas = atlases.get(pageId(manifest, item));
    if (!atlas) throw new Error('Missing page: ' + item.id);
    const {frame, pivot, cellRect} = item.geometry;
    if (!rect(frame) || !rect(cellRect) || !rect(item.source.bbox)) throw new Error('Invalid bounds: ' + item.id);
    const [x, y, w, h] = frame;
    if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > atlas.width || y + h > atlas.height) {
      throw new Error('Invalid frame: ' + item.id);
    }
    if (!Array.isArray(pivot) || pivot.length !== 2 || !pivot.every(v => Number.isFinite(v) && v >= 0 && v <= 1)) {
      throw new Error('Invalid pivot: ' + item.id);
    }
  }
}

async function load(path) {
  reset();
  const epoch = version;
  const manifest = manifests.get(path);
  const root = parent(path);
  try {
    const {items: sprites, evidence} = manifest;
    if (!Array.isArray(sprites) || !sprites.length || sprites.length > 10000) throw new Error('Invalid item inventory');
    const pages = manifest.pages || [{id: 'page-0001', ...manifest.atlas}];
    const needed = [...pages.map(page => [page.path, page.sha256]),
      [evidence.sourceRgba, evidence.sourceRgbaSha256],
      ...sprites.map(item => [item.artifacts.rgba, item.artifacts.sha256])];
    const hashes = Object.create(null);
    const manifestSha256 = await hashFile(files.get(path));
    for (const [i, [relative, digest]] of needed.entries()) {
      if (epoch !== version) return;
      message('Checking ' + (i + 1) + ' of ' + needed.length + ' files');
      hashes[relative] = await verify(root + relative, digest);
    }
    if (epoch !== version) return;
    await checkWorkflow(path, manifestSha256, hashes, epoch);
    const atlases = new Map();
    let totalPixels = 0;
    for (const page of pages) {
      if (epoch !== version) return;
      totalPixels += page.width * page.height;
      if (totalPixels > 50_000_000 || atlases.has(page.id)) throw new Error('Invalid page count or pixel budget');
      const atlas = await image(root + page.path);
      if (atlas.width !== page.width || atlas.height !== page.height) throw new Error('Wrong page dimensions: ' + page.path);
      atlases.set(page.id, atlas);
    }
    if (epoch !== version) return;
    validateItems(manifest, atlases);
    const source = await image(root + evidence.sourceRgba);
    if (source.width !== manifest.source.width || source.height !== manifest.source.height) {
      throw new Error('Wrong source dimensions: ' + evidence.sourceRgba);
    }
    const thumbs = [];
    for (const item of sprites) {
      if (epoch !== version) return;
      thumbs.push(await image(root + item.artifacts.rgba));
    }
    if (epoch !== version) return;
    const run = {manifest, path, root, hashes, manifestSha256, atlases, source, thumbs,
      count: needed.length, pending: sprites.filter(item => item.review?.status !== 'approved').length};
    const local = files.get(root + 'qa/delivery-check.json') || files.get(root + 'delivery-check.json');
    run.receipt = await checkReceipt(run, local, epoch);
    if (epoch !== version) return;
    current = run;
    selected = 0;
    $('path').hidden = manifests.size > 1;
    $('manifest').hidden = manifests.size === 1;
    $('manifest').value = path;
    $('path').textContent = $('path').title = path;
    $('match').textContent = run.count + ' files match';
    start.hidden = true;
    $('run').hidden = items.hidden = document.querySelector('nav').hidden = $('panel').hidden = false;
    buildShelf();
    setView('atlas');
    showDelivery();
    announce(sprites.length + ' sprites. ' + run.count + ' file references verified. ' + run.pending + ' awaiting approval.');
  } catch (error) {
    if (version === epoch) block(error);
  }
}

function nameOf(item, index) {
  const type = item.classification?.canonicalType;
  return type && type !== 'unknown' ? type : 'Sprite ' + (index + 1);
}

function symbol(element, id) {
  element.querySelector('use').setAttribute('href', '#' + id);
  element.className = id === 'tick' ? '' : id === 'cross' ? 'bad' : 'wait';
}

function review(item) {
  const status = item.review?.status;
  if (status === 'approved') return ['tick', 'Approved'];
  if (!status || status === 'pending') return ['clock', 'Waiting for review'];
  return ['cross', status];
}

function buildShelf() {
  const sprites = current.manifest.items;
  const tallest = Math.max(...sprites.map(item => item.geometry.frame[3]));
  const shelf = document.createDocumentFragment();
  sprites.forEach((item, i) => {
    const button = $('sprite').content.firstElementChild.cloneNode(true);
    const [icon, label] = review(item);
    button.setAttribute('aria-label', nameOf(item, i) + ', ' + label);
    const img = current.thumbs[i];
    img.style.height = item.geometry.frame[3] / tallest * 100 + '%';
    button.firstElementChild.append(img);
    symbol(button.lastElementChild, icon);
    button.querySelector('small span').textContent = i + 1;
    button.onclick = () => {
      if (view === 'delivery') setView('atlas');
      choose(i);
    };
    shelf.append(button);
  });
  items.replaceChildren(shelf);
}

function choose(index) {
  const sprites = current.manifest.items;
  selected = (index + sprites.length) % sprites.length;
  const button = items.children[selected];
  for (const child of items.children) {
    child.setAttribute('aria-pressed', child === button);
    child.tabIndex = child === button ? 0 : -1;
  }
  if (items.contains(document.activeElement)) button.focus({preventScroll: true});
  if (button.offsetLeft < items.scrollLeft) items.scrollLeft = button.offsetLeft;
  if (button.offsetLeft + button.offsetWidth > items.scrollLeft + items.clientWidth) {
    items.scrollLeft = button.offsetLeft + button.offsetWidth - items.clientWidth;
  }
  const item = sprites[selected];
  const {frame, pivot} = item.geometry;
  const [icon, label] = review(item);
  const position = ([x, y]) => 'x ' + x + ', y ' + y;
  $('name').textContent = nameOf(item, selected);
  $('counter').textContent = (selected + 1) + ' of ' + sprites.length;
  symbol($('review'), icon);
  $('review').querySelector('span').textContent = label;
  $('size').textContent = frame[2] + ' × ' + frame[3] + ' px';
  $('in-atlas').textContent = position(frame);
  $('in-source').textContent = position(item.source.bbox);
  $('pivot').textContent = pivot.join(', ');
  $('page').textContent = pageId(current.manifest, item);
  $('item-id').textContent = item.id;
  $('help').textContent = {
    atlas: 'The pink box is this sprite. Gray boxes are the space kept for each one.',
    source: 'The pink box is where this sprite was cut from the drawing.',
    placement: pivot[1] === 1 ? 'The line is the ground. The sprite stands on it.' :
      'The line passes through the pivot of every sprite. If a sprite stands on the ground, its pivot goes at its feet.',
  }[view];
  announce($('name').textContent + ', ' + $('counter').textContent + ', ' + label);
  pan = [0, 0];
  draw();
}

function setView(next) {
  view = next;
  for (const tab of tabs) {
    const active = tab.dataset.view === view;
    tab.setAttribute('aria-selected', active);
    tab.tabIndex = active ? 0 : -1;
    if (active) $('panel').setAttribute('aria-labelledby', tab.id);
  }
  const delivery = view === 'delivery';
  document.body.classList.toggle('delivering', delivery);
  $('item-info').hidden = $('visual').hidden = delivery;
  $('delivery').hidden = !delivery;
  $('panel').scrollTop = 0;
  if (!delivery) choose(selected);
}

function box(ctx, x, y, w, h, color, line) {
  ctx.strokeStyle = color;
  ctx.lineWidth = line;
  ctx.strokeRect(x, y, w, h);
}

function placement(ctx, width, height, hot) {
  paintMatte(ctx, width, height, background);
  const {manifest, atlases} = current;
  const sprites = manifest.items;
  const {frame, pivot} = sprites[selected].geometry;
  const ink = ['white', 'gray'].includes(background) ? '#111' : '#fff';
  const y = Math.round(height / 2 + pan[1] + frame[3] * zoom * (pivot[1] - 0.5));
  const left = Math.round(width / 2 + pan[0] - frame[2] * zoom / 2);
  if (overlay) {
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, y, width, 1);
    ctx.globalAlpha = 1;
  }
  function put(index, x) {
    const item = sprites[index];
    const g = item.geometry;
    const w = g.frame[2] * zoom, h = g.frame[3] * zoom;
    const top = Math.round(y - h * g.pivot[1]);
    ctx.globalAlpha = index === selected ? 1 : 0.38;
    ctx.drawImage(atlases.get(pageId(manifest, item)), ...g.frame, x, top, w, h);
    ctx.globalAlpha = 1;
    if (!overlay) return;
    const px = Math.round(x + w * g.pivot[0]);
    const thickness = index === selected ? 2 : 1;
    ctx.fillStyle = index === selected ? hot : ink;
    ctx.fillRect(px - 9, y, 18, thickness);
    ctx.fillRect(px, y - 9, thickness, 18);
    if (index === selected) box(ctx, x - 0.5, top - 0.5, w + 1, h + 1, hot, 2);
  }
  const gap = 36 * zoom;
  let x = left;
  for (let i = selected - 1; i >= 0 && x > 0; i--) {
    x -= gap + sprites[i].geometry.frame[2] * zoom;
    put(i, x);
  }
  x = left + frame[2] * zoom + gap;
  for (let i = selected + 1; i < sprites.length && x < width; i++) {
    put(i, x);
    x += sprites[i].geometry.frame[2] * zoom + gap;
  }
  put(selected, left);
}

function sourceRect(item) {
  const [x, y, right, bottom] = item.source.bbox;
  return [x, y, right - x, bottom - y];
}

// Keep the selected crop in sight when the whole image no longer fits.
function offset(size, center, space, shift) {
  const rest = space - size * zoom;
  const origin = rest >= 40 ? rest / 2 : Math.max(rest - 20, Math.min(20, space / 2 - center * zoom));
  return Math.round(origin + shift);
}

function draw() {
  if (!current || view === 'delivery') return;
  const width = canvas.width = stage.clientWidth;
  const height = canvas.height = stage.clientHeight;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const hot = getComputedStyle(document.documentElement).getPropertyValue('--hot').trim();
  if (view === 'placement') return placement(ctx, width, height, hot);

  const {manifest, atlases, source} = current;
  const item = manifest.items[selected];
  const page = pageId(manifest, item);
  const original = view === 'source';
  const base = original ? source : atlases.get(page);
  const [x, y, w, h] = original ? sourceRect(item) : item.geometry.frame;
  const ox = offset(base.width, x + w / 2, width, pan[0]);
  const oy = offset(base.height, y + h / 2, height, pan[1]);
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, base.width * zoom, base.height * zoom);
  ctx.clip();
  // Only paint the visible matte, even for a huge sheet at 8×.
  ctx.translate(ox % 24 - 24, oy % 24 - 24);
  paintMatte(ctx, width + 48, height + 48, background);
  ctx.restore();
  ctx.drawImage(base, ox, oy, base.width * zoom, base.height * zoom);
  if (!overlay) return;
  for (const sprite of manifest.items) {
    if (!original && pageId(manifest, sprite) !== page) continue;
    const [a, b, sw, sh] = original ? sourceRect(sprite) : sprite.geometry.cellRect;
    box(ctx, ox + a * zoom + 0.5, oy + b * zoom + 0.5, sw * zoom, sh * zoom, '#808080', 1);
  }
  box(ctx, ox + x * zoom, oy + y * zoom, w * zoom, h * zoom, hot, 3);
}

async function checkReceipt(run, file, epoch, serial = receiptVersion) {
  if (!file) return 'not supplied; Python pixel ownership check has not been demonstrated';
  const {manifest, hashes, root} = run;
  const required = [...Object.keys(hashes), manifest.evidence.pendingMask, manifest.evidence.discardedMask];
  try {
    if (file.size > jsonLimit) throw new Error('Receipt exceeds size budget.');
    const receipt = JSON.parse(await file.text());
    if (receipt.schemaVersion !== 'item-delivery-check-v1' || receipt.manifestSha256 !== run.manifestSha256) {
      throw new Error('It belongs to another manifest.');
    }
    const {status, draft, verifiedArtifacts, integrityErrors, reviewBlockers} = receipt;
    if (!['pass', 'review-required', 'invalid'].includes(status) || typeof draft !== 'boolean' ||
        !Array.isArray(integrityErrors) || !Array.isArray(reviewBlockers)) throw new Error('Malformed receipt status.');
    if (!verifiedArtifacts || typeof verifiedArtifacts !== 'object' || Array.isArray(verifiedArtifacts) ||
        required.some(path => !Object.hasOwn(verifiedArtifacts, path))) throw new Error('Receipt is missing required artifact hashes.');
    if (status === 'pass' && (integrityErrors.length || (!draft && reviewBlockers.length))) {
      throw new Error('Contradictory pass receipt.');
    }
    for (const [relative, expected] of Object.entries(verifiedArtifacts)) {
      if (epoch !== version || serial !== receiptVersion) return;
      if (!safeRelative(relative)) throw new Error('Unsafe artifact path.');
      await verify(root + relative, expected);
    }
    return {status, draft, reviewBlockers, manifestAndRecordedArtifactsMatch: true, authenticatedSignature: false};
  } catch (error) {
    if (error.path || error.message.startsWith('Missing exact artifact: ')) throw error;
    return 'REJECTED: ' + error.message;
  }
}

function reportText() {
  return JSON.stringify({
    schemaVersion: 'item-browser-inspection-v1', authority: 'inspection-only',
    manifestSha256: current.manifestSha256, fileIdentity: 'verified', integrityErrors: [],
    unresolvedItemReviews: current.pending, pendingPixelsDeclared: current.manifest.completion?.pendingPixels ?? null,
    pythonReceipt: current.receipt, engineSmokeTested: false, verifiedFileHashes: current.hashes,
  }, null, 2);
}

function pixelResult(receipt) {
  if (typeof receipt === 'string') {
    return receipt.startsWith('REJECTED: ')
      ? ['cross', 'The receipt does not match this run', receipt.slice(10)]
      : ['dash', 'The pixels have not been checked', 'Run the check, then add its receipt.'];
  }
  if (receipt.status === 'invalid') return ['cross', 'The pixel check failed', 'Check the files and run the pixel check again.'];
  if (receipt.draft || receipt.status === 'review-required') {
    return ['clock', 'The pixels were checked and wait for review', receipt.draft
      ? 'It is a draft receipt. A draft never approves a delivery.' : 'The receipt lists unresolved reviews.'];
  }
  return ['tick', 'The pixels passed the check', 'The receipt belongs to this manifest and its files.'];
}

function commands(path) {
  const command = (script, ...args) => {
    const argv = ['python', 'scripts/' + script, '--manifest', path, ...args];
    if (/^[a-zA-Z0-9_./-]+$/.test(path)) return argv.join(' ');
    const shell = navigator.platform.startsWith('Win') ? 'powershell' : 'posix';
    return renderCommand(argv, shell);
  };
  return command('validate_item_delivery.py') + ' > delivery-check.json\n' +
    command('export_item_atlas.py', '--output-dir', 'new-export');
}

function showDelivery() {
  const {pending, manifest, receipt, count} = current;
  const total = manifest.items.length;
  $('verdict').textContent = pending
    ? pending + ' of ' + total + (total === 1 ? ' sprite still needs' : ' sprites still need') + ' a person to look at ' + (total === 1 ? 'it' : 'them')
    : 'Every sprite is approved';
  $('originals').textContent = count + ' files match the hashes in the manifest.';
  const [icon, title, description] = pixelResult(receipt);
  const pixels = $('pixels');
  symbol(pixels, icon);
  pixels.querySelector('h3').textContent = title;
  pixels.querySelector('p').textContent = description;
  $('add-receipt').textContent = icon === 'dash' ? 'Add receipt' : 'Add another receipt';
  const art = $('art');
  symbol(art, pending ? 'clock' : 'tick');
  art.querySelector('h3').textContent = pending ? 'The artwork is waiting' : 'The artwork is approved';
  art.querySelector('p').textContent = pending
    ? pending + (pending === 1 ? ' sprite has' : ' sprites have') + ' no approval. A person decides that, not this page.'
    : 'Each sprite has its approval in the manifest.';
  $('commands').textContent = commands(current.path);
  $('check-output').textContent = reportText();
  $('download').disabled = false;
}

$('add-receipt').onclick = () => $('receipt').click();
$('receipt').onchange = async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!current || !file) return;
  const run = current, serial = ++receiptVersion;
  $('download').disabled = true;
  $('check-output').textContent = '';
  symbol($('pixels'), 'dash');
  $('pixels').querySelector('h3').textContent = 'Checking receipt';
  $('pixels').querySelector('p').textContent = '';
  try {
    const receipt = await checkReceipt(run, file, version, serial);
    if (run !== current || serial !== receiptVersion) return;
    run.receipt = receipt;
    showDelivery();
    announce(pixelResult(receipt)[1]);
  } catch (error) {
    if (run === current && serial === receiptVersion) block(error);
  }
};

$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('commands').textContent);
    $('copy').textContent = 'Commands copied';
    announce('Commands copied');
  } catch {
    $('copy').textContent = 'Select and copy the commands above';
  }
  setTimeout(() => { $('copy').textContent = 'Copy commands'; }, 2000);
};

$('download').onclick = () => {
  const url = URL.createObjectURL(new Blob([reportText()], {type: 'application/json'}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'browser-inspection.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce('Inspection record saved');
};

for (const tab of tabs) tab.onclick = () => setView(tab.dataset.view);
$('previous').onclick = () => choose(selected - 1);
$('next').onclick = () => choose(selected + 1);

function controls() {
  for (const button of $('zoom').children) button.setAttribute('aria-pressed', Number(button.value) === zoom);
  for (const button of $('background').children) button.setAttribute('aria-pressed', button.value === background);
  $('overlay').setAttribute('aria-pressed', overlay);
  draw();
}

function magnify(value) {
  zoom = Math.max(1, Math.min(8, value));
  pan = [0, 0];
  controls();
}

for (const button of $('zoom').children) button.onclick = () => magnify(Number(button.value));
for (const button of $('background').children) button.onclick = () => {
  background = button.value;
  controls();
};
$('overlay').onclick = () => {
  overlay = !overlay;
  controls();
};

document.addEventListener('keydown', event => {
  if (!current || event.altKey || event.metaKey || event.ctrlKey || event.target.matches('input, select, textarea')) return;
  const delta = {ArrowLeft: -1, ArrowRight: 1}[event.key];
  if (delta && tabs.includes(event.target)) {
    const tab = tabs[(tabs.indexOf(event.target) + delta + tabs.length) % tabs.length];
    tab.click();
    tab.focus();
  } else if (delta && (view !== 'delivery' || items.contains(event.target))) {
    if (view === 'delivery') setView('atlas');
    choose(selected + delta);
  } else if (view !== 'delivery' && ['+', '=', '-'].includes(event.key)) {
    magnify(event.key === '-' ? zoom / 2 : zoom * 2);
  } else return;
  event.preventDefault();
});

stage.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  stage.setPointerCapture(event.pointerId);
  drag = [event.clientX - pan[0], event.clientY - pan[1]];
};
stage.onpointermove = event => {
  if (!drag || !stage.hasPointerCapture(event.pointerId)) return;
  pan = [Math.round(event.clientX - drag[0]), Math.round(event.clientY - drag[1])];
  draw();
};
stage.onlostpointercapture = () => { drag = null; };
new ResizeObserver(draw).observe(stage);
$('theme-toggle').addEventListener('click', () => requestAnimationFrame(draw));
controls();
