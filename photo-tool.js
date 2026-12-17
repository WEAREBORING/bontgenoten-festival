// Fototool (/image-compress): de klant maakt een foto klaar voor een beeldveld van het CMS. Kies waar hij voor is, zet de
// foto erin, verschuif de uitsnede, download een AVIF op de maat van dat veld en onder zijn gewicht. Alles gebeurt in de
// browser: de resizer en encoder (jSquash, die van Squoosh, open source) komen de eerste keer van jsDelivr in een worker,
// en de foto verlaat de computer niet. Recept van Paaspop (/dev/foto) en Extrema (/dev/photo-tool): lanczos3 naar de maat
// van het veld, AVIF 4:4:4, kwaliteit 70 en 5 lager zolang hij te zwaar is (tot 50), dus het gewicht beslist, niet een
// vaste kwaliteit (een lage vaste kwaliteit smeert korrel uit). Veel foto's tegelijk: elke foto krijgt het midden, de
// resultaten staan in een raster, een klik opent de uitsnede, en alles komt als één zip.
// Niet in site.js: site.js laadt dit bestand (en photo-tool.css ernaast) alleen waar [data-bgf-photo-tool] staat.
// Hook: [data-bgf-photo-tool] (een leeg blok; het script schrijft de tool erin). Zet data-photo-tool-status (ready,
// working, done, error) op het blok.
const AVIF = 'https://cdn.jsdelivr.net/npm/@jsquash/avif@2.1.1';
const RESIZE = 'https://cdn.jsdelivr.net/npm/@jsquash/resize@2.1.0';
const QUALITIES = [70, 65, 60, 55, 50];
const ZIP = 'https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js';
// Photos made at the same time, each in its own worker.
const SLOTS = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));

// Eén per plek waar een foto heen gaat: het label, het CMS-veld, de maat en het gewicht; note: wat de klant over de
// uitsnede moet weten. Maat = de grootste kaart (480 × 600 bij 1024 breed, 4:5) keer ~1,5.
export const PRESETS = [
  { key: 'artiest', label: 'Artiest', field: 'Line-up › Foto', width: 900, height: 1125, kb: 120, note: 'De middelste kaart van de line-up toont de hele foto. De kaarten ernaast zijn smaller en tonen alleen het midden: houd de artiest in het midden.' },
];

// The part of the source the frame shows and the size it is written at. zoom 1 is the largest crop of the preset's
// shape (cover); x and y (0 to 1) place it. Never larger than the source: a small photo stays small, not blurred up.
const place = (p) => p.upload ?? `in het CMS bij ${p.field}`;

export function crop(source, preset, { zoom = 1, x = 0.5, y = 0.5 } = {}) {
  const ratio = preset.width / preset.height;
  let sw = Math.min(source.width, source.height * ratio) / zoom;
  let sh = sw / ratio;
  const sx = (source.width - sw) * x;
  const sy = (source.height - sh) * y;
  const scale = Math.min(1, preset.width / sw);
  return { sx, sy, sw, sh, width: Math.round(sw * scale), height: Math.round(sh * scale), small: sw < preset.width };
}

export default function init({ ready }) {
  ready(() => document.querySelectorAll('[data-bgf-photo-tool]').forEach(setup));
}

const html = String.raw;

function setup(root) {
  root.classList.add('photo-tool_component');
  root.innerHTML = html`
    <header class="photo-tool_header">
      <p class="photo-tool_eyebrow">Bontgenoten · Fototool</p>
      <h1 class="photo-tool_title">Foto klaarmaken voor het CMS</h1>
      <p class="photo-tool_intro">Kies waar de foto voor is en zet hem erin. Je krijgt een licht bestand op de juiste maat terug. De foto blijft op je eigen computer.</p>
    </header>
    <div class="photo-tool_grid">
      <div class="photo-tool_steps">
        <fieldset class="photo-tool_step">
          <legend class="photo-tool_step-title"><span class="photo-tool_number">1</span>Waar is de foto voor?</legend>
          <div class="photo-tool_presets">
            ${PRESETS.map((p, i) => html`
              <label class="photo-tool_preset">
                <input type="radio" name="photo-tool-preset" value="${p.key}"${i === 0 ? ' checked' : ''}>
                <span class="photo-tool_shape"><span style="width: ${(2.25 * p.width) / Math.max(p.width, p.height)}rem; height: ${(2.25 * p.height) / Math.max(p.width, p.height)}rem"></span></span>
                <span class="photo-tool_preset-text">
                  <span class="photo-tool_preset-name">${p.label}</span>
                  <span class="photo-tool_preset-size">${p.width} × ${p.height} · max ${p.kb} KB</span>
                </span>
              </label>`).join('')}
          </div>
        </fieldset>
        <div class="photo-tool_step">
          <p class="photo-tool_step-title"><span class="photo-tool_number">2</span>Kies je foto's</p>
          <label class="photo-tool_drop" data-photo-tool-drop>
            <input type="file" accept="image/*" multiple class="photo-tool_file">
            <span class="photo-tool_drop-main">Sleep je foto's hierheen</span>
            <span class="photo-tool_drop-sub">of klik om ze te kiezen · één foto of honderden tegelijk · JPG, PNG, WebP of AVIF</span>
          </label>
        </div>
      </div>
      <div class="photo-tool_step photo-tool_result">
        <p class="photo-tool_step-title"><span class="photo-tool_number">3</span>Controleer en download</p>
        <div class="photo-tool_frame" data-lenis-prevent tabindex="0" aria-label="Uitsnede: sleep of gebruik de pijltjestoetsen om te verschuiven">
          <canvas class="photo-tool_canvas"></canvas>
          <p class="photo-tool_empty">Hier zie je straks de uitsnede</p>
        </div>
        <div class="photo-tool_controls" hidden>
          <p class="photo-tool_hint">Sleep de foto om de uitsnede te verschuiven.</p>
          <label class="photo-tool_zoom">Inzoomen <input type="range" min="1" max="3" step="0.01" value="1"></label>
        </div>
        <p class="photo-tool_note" hidden></p>
        <p class="photo-tool_status" role="status" aria-live="polite"></p>
        <p class="photo-tool_warning" hidden></p>
        <div class="photo-tool_batch" data-lenis-prevent hidden></div>
        <div class="photo-tool_actions" hidden>
          <a class="photo-tool_button" download>Download foto</a>
          <button type="button" class="photo-tool_button" data-photo-tool-zip hidden>Download alles als zip</button>
          <button type="button" class="photo-tool_button is-secondary">Nieuwe foto's</button>
        </div>
        <p class="photo-tool_next" hidden></p>
      </div>
    </div>`;

  const $ = (selector) => root.querySelector(selector);
  const fileInput = $('.photo-tool_file');
  const drop = $('[data-photo-tool-drop]');
  const frame = $('.photo-tool_frame');
  const canvas = $('.photo-tool_canvas');
  const zoomInput = $('.photo-tool_zoom input');
  const status = $('.photo-tool_status');
  const warning = $('.photo-tool_warning');
  const download = $('.photo-tool_button');
  const again = $('.photo-tool_button.is-secondary');
  const next = $('.photo-tool_next');
  const note = $('.photo-tool_note');
  const grid = $('.photo-tool_batch');
  const zip = $('[data-photo-tool-zip]');
  const actions = $('.photo-tool_actions');
  const show = (el, on) => { el.hidden = !on; };

  let image = null; // the decoded photo (ImageBitmap)
  let name = 'foto';
  let view = { zoom: 1, x: 0.5, y: 0.5 };
  let url = null; // the object URL of the last result
  let job = 0; // only the newest encode may write its result
  let timer = 0;
  let batch = null; // many photos: { file, name, view, state, version, blob, url, small, tile }
  let current = null; // the photo of the batch in the frame
  const preset = () => PRESETS.find((p) => p.key === root.querySelector('input[name="photo-tool-preset"]:checked').value);
  const setStatus = (state, text) => { root.setAttribute('data-photo-tool-status', state); status.textContent = text; };
  setStatus('ready', '');

  // The frame shows the crop at the preset's shape, drawn from the source for this screen. Zoom goes no further than
  // the field's own size, so zooming in never makes the file smaller than the field asks.
  const draw = () => {
    const p = preset();
    frame.style.aspectRatio = `${p.width} / ${p.height}`;
    note.textContent = p.note || '';
    note.hidden = !p.note;
    if (!image) return;
    const most = Math.min(3, Math.max(1, crop(image, p).sw / p.width));
    zoomInput.max = most;
    zoomInput.disabled = most === 1;
    view.zoom = Math.min(view.zoom, most);
    zoomInput.value = view.zoom;
    const c = crop(image, p, view);
    const box = frame.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, c.sx, c.sy, c.sw, c.sh, 0, 0, canvas.width, canvas.height);
  };

  // A moment after the last change the crop is written and encoded.
  const schedule = () => {
    draw();
    if (!image) return;
    clearTimeout(timer);
    if (batch) {
      const item = current;
      timer = setTimeout(() => { requeue(item); pump(); }, 350);
      return;
    }
    show(actions, false);
    show(next, false);
    setStatus('working', 'Even wachten, de foto wordt kleiner gemaakt…');
    timer = setTimeout(make, 350);
  };

  const make = async () => {
    const mine = ++job;
    const p = preset();
    const c = crop(image, p, view);
    warning.textContent = c.small
      ? `Deze foto is kleiner dan nodig: ${c.width} px breed, het veld vraagt ${p.width}. Hij kan onscherp worden; gebruik een grotere als je die hebt.`
      : '';
    show(warning, c.small);
    try {
      const blob = await shrink(image, c, p);
      if (mine !== job) return;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      const kb = Math.round(blob.size / 1024);
      const fits = blob.size <= p.kb * 1024;
      download.href = url;
      download.download = `${p.key}-${name}.avif`;
      setStatus('done', `${fits ? '✓' : '!'} ${kb} KB · ${c.width} × ${c.height} px · AVIF${fits ? '' : ` · zwaarder dan ${p.kb} KB, maar zo licht als het kan zonder dat het lelijk wordt`}`);
      next.textContent = `Upload dit bestand ${place(p)}.`;
      show(actions, true);
      show(next, true);
    } catch (error) {
      if (mine !== job) return;
      console.error('[photo-tool]', error);
      setStatus('error', 'Het verkleinen lukte niet. Laad de pagina opnieuw en probeer het nog eens; lukt het weer niet, gebruik dan Chrome, Edge, Firefox of Safari op een computer.');
    }
  };

  const isPhoto = (file) => file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name);
  const slug = (file) => file.name.replace(/\.[^.]+$/, '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'foto';

  // A batch asks one thing of the page: how far it is. The screen reader hears the end, not every photo.
  const progress = () => {
    const done = batch.filter((item) => item.state === 'done').length;
    const failed = batch.filter((item) => item.state === 'error').length;
    const left = batch.length - done - failed;
    status.setAttribute('aria-live', left ? 'off' : 'polite');
    if (left) setStatus('working', `Even wachten, ${done + failed} van de ${batch.length} foto's klaar… Laat dit tabblad open.`);
    else setStatus(failed ? 'error' : 'done', failed ? `${done} foto's klaar, ${failed} niet gelukt. Die staan niet in de zip; exporteer ze als JPG en zet ze er opnieuw in.` : `✓ Alle ${done} foto's zijn klaar.`);
    const small = batch.filter((item) => item.small).length;
    warning.textContent = small ? `${small} ${small === 1 ? 'foto is' : "foto's zijn"} kleiner dan nodig en ${small === 1 ? 'kan' : 'kunnen'} onscherp worden (met een ! in het overzicht).` : '';
    show(warning, small > 0);
    next.textContent = `Pak de zip uit en upload elke foto ${place(preset())}. Elk bestand houdt de naam van je originele foto.`;
    show(actions, !left && done > 0);
    show(next, !left && done > 0);
  };

  const paint = (item) => {
    item.tile.classList.toggle('is-small', !!item.small);
    item.tile.classList.toggle('is-failed', item.state === 'error');
    item.tile.classList.toggle('is-current', item === current);
    const img = item.tile.firstElementChild;
    if (item.url && img.src !== item.url) img.src = item.url;
    img.hidden = !item.url;
  };

  // The photo goes back in line. A result still on its way for the old crop no longer counts.
  const requeue = (item) => {
    item.version += 1;
    item.state = 'waiting';
    progress();
  };

  const work = async (item, slot) => {
    const { version } = item;
    item.state = 'working';
    try {
      const bitmap = await createImageBitmap(item.file);
      const p = preset();
      const c = crop(bitmap, p, item.view);
      const blob = await shrink(bitmap, c, p, slot);
      bitmap.close();
      if (version !== item.version) return;
      if (item.url) URL.revokeObjectURL(item.url);
      item.blob = blob;
      item.url = URL.createObjectURL(blob);
      item.small = c.small;
      item.state = 'done';
    } catch (error) {
      if (version !== item.version) return;
      console.error('[photo-tool]', item.file.name, error);
      item.state = 'error';
    }
    paint(item);
    if (batch?.includes(item)) progress();
  };

  let running = 0;
  const pump = () => {
    while (running < SLOTS && batch?.some((candidate) => candidate.state === 'waiting')) {
      const slot = running++;
      (async () => {
        let item;
        while ((item = batch?.find((candidate) => candidate.state === 'waiting'))) await work(item, slot);
        running -= 1;
      })();
    }
  };

  const select = async (item) => {
    const previous = current;
    current = item;
    if (previous) paint(previous);
    paint(item);
    let bitmap;
    try {
      bitmap = await createImageBitmap(item.file);
    } catch {
      return; // the tile says it failed
    }
    if (current !== item) return bitmap.close();
    image?.close();
    image = bitmap;
    view = item.view;
    root.classList.add('is-loaded');
    show($('.photo-tool_controls'), true);
    draw();
  };

  const startBatch = (files) => {
    batch?.forEach((item) => item.url && URL.revokeObjectURL(item.url));
    const taken = new Set();
    batch = files.map((file) => {
      let name_ = slug(file);
      for (let n = 2; taken.has(name_); n += 1) name_ = `${slug(file)}-${n}`;
      taken.add(name_);
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'photo-tool_thumb';
      tile.setAttribute('aria-label', `Uitsnede aanpassen: ${file.name}`);
      tile.title = file.name;
      tile.innerHTML = '<img alt="" hidden>';
      const item = { file, name: name_, view: { zoom: 1, x: 0.5, y: 0.5 }, state: 'waiting', version: 0, tile };
      tile.addEventListener('click', () => select(item));
      return item;
    });
    grid.replaceChildren(...batch.map((item) => item.tile));
    show(grid, true);
    show(download, false);
    show(zip, true);
    syncShape();
    select(batch[0]);
    progress();
    pump();
  };

  const syncShape = () => {
    const p = preset();
    grid.style.setProperty('--photo-tool-shape', `${p.width} / ${p.height}`);
  };

  // Stored, not compressed: an AVIF does not get smaller in a zip.
  zip.addEventListener('click', async () => {
    try {
      const { zipSync } = await import(/* @vite-ignore */ ZIP);
      const files = {};
      for (const item of batch) {
        if (item.state === 'done') files[`${preset().key}-${item.name}.avif`] = [new Uint8Array(await item.blob.arrayBuffer()), { level: 0 }];
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([zipSync(files)], { type: 'application/zip' }));
      link.download = `bontgenoten-${preset().key}-fotos.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch (error) {
      console.error('[photo-tool]', error);
      setStatus('error', 'De zip maken lukte niet. Controleer je internetverbinding en probeer het nog eens.');
    }
  });

  const take = (list) => {
    const files = [...(list || [])];
    if (!files.length) return;
    const photos = files.filter(isPhoto);
    if (!photos.length) {
      setStatus('error', 'Dit is geen foto. Kies een JPG, PNG, WebP of AVIF. Een hele map werkt niet: open de map en selecteer de foto\'s zelf.');
      return;
    }
    if (photos.length > 1) {
      startBatch(photos);
      return;
    }
    batch = null;
    current = null;
    grid.replaceChildren();
    show(grid, false);
    show(zip, false);
    show(download, true);
    status.setAttribute('aria-live', 'polite');
    open(photos[0]);
  };

  const open = async (file) => {
    try {
      image = await createImageBitmap(file);
    } catch {
      image = null;
      setStatus('error', 'Deze foto kan de browser niet openen. Komt hij van een iPhone (HEIC)? Exporteer hem dan eerst als JPG, of gebruik Safari.');
      return;
    }
    name = slug(file);
    view = { zoom: 1, x: 0.5, y: 0.5 };
    zoomInput.value = 1;
    root.classList.add('is-loaded');
    show(root.querySelector('.photo-tool_controls'), true);
    schedule();
    encoder(); // starts fetching the encoder while the first crop waits
  };

  fileInput.addEventListener('change', () => take(fileInput.files));
  drop.addEventListener('dragover', (event) => { event.preventDefault(); drop.classList.add('is-over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
  drop.addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('is-over');
    take(event.dataTransfer.files);
  });
  // A photo dropped anywhere on the page opens too, instead of the browser leaving the page for it.
  window.addEventListener('dragover', (event) => event.preventDefault());
  window.addEventListener('drop', (event) => { event.preventDefault(); if (!drop.contains(event.target)) take(event.dataTransfer?.files); });
  window.addEventListener('paste', (event) => take(event.clipboardData?.files));
  root.addEventListener('change', (event) => { 
    if (event.target.name !== 'photo-tool-preset') return;
    if (!batch) return schedule();
    // Another field, another shape: every photo starts over from its middle.
    syncShape();
    batch.forEach((item) => { item.view = { zoom: 1, x: 0.5, y: 0.5 }; item.small = false; item.version += 1; item.state = 'waiting'; paint(item); });
    view = current.view;
    draw();
    progress();
    pump();
  });
  zoomInput.addEventListener('input', () => {
    view.zoom = Number(zoomInput.value);
    schedule();
  });
  again.addEventListener('click', () => {
    fileInput.value = '';
    fileInput.click();
  });

  // Dragging the photo moves the crop the same distance on screen.
  frame.addEventListener('pointerdown', (event) => {
    if (!image) return;
    frame.setPointerCapture(event.pointerId);
    const start = { px: event.clientX, py: event.clientY, x: view.x, y: view.y };
    const c = crop(image, preset(), view);
    const box = frame.getBoundingClientRect();
    const perPixel = c.sw / box.width; // source pixels per screen pixel
    const move = (e) => {
      const free = { x: image.width - c.sw, y: image.height - c.sh };
      if (free.x > 0) view.x = clamp(start.x - ((e.clientX - start.px) * perPixel) / free.x);
      if (free.y > 0) view.y = clamp(start.y - ((e.clientY - start.py) * perPixel) / free.y);
      draw();
    };
    const up = () => {
      frame.removeEventListener('pointermove', move);
      frame.removeEventListener('pointerup', up);
      frame.removeEventListener('pointercancel', up);
      schedule();
    };
    frame.addEventListener('pointermove', move);
    frame.addEventListener('pointerup', up);
    frame.addEventListener('pointercancel', up);
  });
  frame.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[event.key];
    if (!image || !step) return;
    event.preventDefault();
    view.x = clamp(view.x + step[0]);
    view.y = clamp(view.y + step[1]);
    schedule();
  });
  new ResizeObserver(draw).observe(frame);
  draw();
}

const clamp = (value) => Math.min(1, Math.max(0, value));

// The crop, still larger than the field: lanczos3 in the worker makes the last step, as sharp does. A very large photo
// first goes down in halves (sharp shrinks a JPEG on load the same way), so the worker never gets more than about 4x.
function cropped(image, c) {
  let source = image;
  let sx = c.sx;
  let sy = c.sy;
  let sw = c.sw;
  let sh = c.sh;
  while (sw / 2 >= c.width * 2) {
    const half = new OffscreenCanvas(Math.round(sw / 2), Math.round(sh / 2));
    const ctx = half.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, half.width, half.height);
    source = half;
    [sx, sy, sw, sh] = [0, 0, half.width, half.height];
  }
  const out = new OffscreenCanvas(Math.max(c.width, Math.round(sw)), Math.max(c.height, Math.round(sh)));
  const ctx = out.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, out.width, out.height);
  return ctx.getImageData(0, 0, out.width, out.height);
}

// To the field's size and as light as its weight asks; the worker does both.
function shrink(image, c, p, slot = 0) {
  return encode(cropped(image, c), { width: c.width, height: c.height, bytes: p.kb * 1024, qualities: QUALITIES }, slot);
}

// Resizer and encoder run in a worker, so the page keeps moving while they work. Their wasm is compiled from the file
// itself: the bundled modules of jsDelivr cannot find it next to themselves.
const workers = [];
let asks = 0;
const waiting = new Map();
function encoder(slot = 0) {
  if (workers[slot]) return workers[slot];
  const source = `
    import encode, { init } from '${AVIF}/encode.js/+esm';
    import resize, { initResize } from '${RESIZE}/+esm';
    const ready = Promise.all([
      WebAssembly.compileStreaming(fetch('${AVIF}/codec/enc/avif_enc.wasm')).then((module) => init(module)),
      WebAssembly.compileStreaming(fetch('${RESIZE}/lib/resize/pkg/squoosh_resize_bg.wasm')).then((module) => initResize(module)),
    ]);
    onmessage = async ({ data }) => {
      try {
        await ready;
        const { width, height, bytes, qualities } = data.target;
        // In sRGB and not premultiplied, as sharp resizes.
        const pixels = data.pixels.width === width && data.pixels.height === height
          ? data.pixels
          : await resize(data.pixels, { width, height, method: 'lanczos3', premultiply: false, linearRGB: false });
        let buffer;
        for (const quality of qualities) {
          buffer = await encode(pixels, { quality, subsample: 3 }); // 4:4:4 as sharp: 4:2:0 smears skin and fine colour
          if (buffer.byteLength <= bytes) break;
        }
        postMessage({ id: data.id, buffer }, [buffer]);
      } catch (error) {
        postMessage({ id: data.id, error: String(error) });
      }
    };`;
  const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const done = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.error) done.reject(new Error(data.error));
    else done.resolve(new Blob([data.buffer], { type: 'image/avif' }));
  };
  worker.onerror = (event) => waiting.forEach(({ reject }) => reject(new Error(event.message || 'worker failed')));
  workers[slot] = worker;
  return worker;
}

function encode(pixels, target, slot) {
  const id = ++asks;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    encoder(slot).postMessage({ id, pixels, target }, [pixels.data.buffer]);
  });
}
