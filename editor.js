/* Image editor, shared by every page. On in the editor build (html[data-editor="on"]) or with ?edit=1 in the address.
   Click or drop an image on any photo or logo. Uploads are kept in this browser (IndexedDB).
   "Download site" saves index.html with every uploaded image built in, and the editor switched off. */
(() => {
  const SOURCE = '<!doctype html>\n' + document.documentElement.outerHTML;
  const root = document.documentElement;
  // Edit mode follows you from page to page: once the editor is on, every page of the site opens in edit mode in this browser
  const FLAG = 'vs-site-editing';
  let remembered = false; try { remembered = localStorage.getItem(FLAG) === '1'; } catch (e) {}
  if (/[?&]edit=0/.test(location.search)) { remembered = false; try { localStorage.removeItem(FLAG); } catch (e) {} }
  // Inside mobile-preview.html: show your saved uploads, without the editing tools
  const preview = window.name === 'vs-preview';
  const on = preview || root.dataset.editor === 'on' || /[?&]edit=1/.test(location.search) || remembered;
  if (on && !preview) { try { localStorage.setItem(FLAG, '1'); } catch (e) {} }
  const MAX = 2000;
  let PAGE = decodeURIComponent(location.pathname.split('/').pop() || '') || 'index.html';
  if (PAGE === 'editor.html' || !/\.html?$/.test(PAGE)) PAGE = 'index.html';
  const st = document.createElement('style'); st.textContent = 'html.editing .film.empty .film-ph{color:#f0f0f0;outline:2px dashed rgba(240,240,240,.35);outline-offset:-18px}\n.ed-bar{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:95;display:flex;align-items:center;gap:6px;padding:6px;font:500 13px/1 "Geist",ui-sans-serif,system-ui,sans-serif;letter-spacing:.02em;text-transform:uppercase;color:#f0f0f0;background:rgba(23,23,23,.72);-webkit-backdrop-filter:blur(22px);backdrop-filter:blur(22px);border:1px solid rgba(255,255,255,.14);box-shadow:0 20px 60px -20px rgba(0,0,0,.6);max-width:calc(100vw - 24px);flex-wrap:wrap;justify-content:center}\n.ed-bar button{height:38px;padding:0 14px;border:1px solid rgba(255,255,255,.18);background:transparent;color:inherit;cursor:pointer;font:inherit;letter-spacing:inherit;text-transform:inherit;white-space:nowrap;transition:background .25s,color .25s}\n.ed-bar button:hover{background:rgba(255,255,255,.12)}\n.ed-bar button.on{background:#f0f0f0;color:#171717}\n.ed-bar button.go{background:#a3844c;border-color:#a3844c;color:#fff}\n.ed-bar .ed-msg{padding:0 10px;color:#bdbdbd;text-transform:none;letter-spacing:0;font-weight:400;max-width:340px}\nhtml.editing img[data-slot],html.editing .logo[data-logo]{cursor:copy;outline:2px dashed transparent;outline-offset:-2px;transition:outline-color .2s}\nhtml.editing img[data-slot]:hover,html.editing .logo[data-logo]:hover,html.editing .drop{outline-color:#a3844c}\nhtml.editing .logo[data-logo]{outline-offset:4px}\nhtml.editing a,html.editing summary{cursor:default}\n.ed-tip{position:fixed;z-index:96;pointer-events:none;padding:8px 10px;font:500 12px/1.2 "Geist",ui-sans-serif,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.02em;background:#a3844c;color:#fff;opacity:0;transition:opacity .15s}\n.ed-tip.show{opacity:1}\n.ed-phone{position:fixed;inset:0;z-index:2147483646;background:rgba(10,10,10,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px}.ed-phone-frame{width:390px;height:min(844px,calc(100vh - 90px));border:12px solid #0d0d0d;border-radius:46px;overflow:hidden;background:#fff;box-shadow:0 30px 80px -30px #000}.ed-phone-frame iframe{width:100%;height:100%;border:0;display:block}.ed-phone-x{font:500 12px/1 "Geist",ui-sans-serif,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.04em;padding:12px 16px;background:#f0f0f0;color:#171717;border:0;cursor:pointer}'; document.head.append(st);

  const ph = (w, h, label) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#e9e5dc"/><rect x="1" y="1" width="${w-2}" height="${h-2}" fill="none" stroke="#c9bfae" stroke-width="2" stroke-dasharray="10 8"/>` +
    (label ? `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="Geist,Arial,sans-serif" font-weight="500" font-size="${Math.max(12, Math.min(w, h) / 16)}" letter-spacing="1" fill="#8a7d66">${label}</text>` : '') + '</svg>');

  // Mark every local image as a slot; show a placeholder where the file is missing
  const imgs = [...document.querySelectorAll('img')].filter(i => { const s = i.getAttribute('src') || ''; return s && !/^(https?:|data:)/.test(s); });
  const fill = i => { if (i.dataset.filled) return; i.dataset.empty = '1'; i.src = ph(+i.getAttribute('width') || 800, +i.getAttribute('height') || 1000, on && !preview ? 'CLICK OR DROP AN IMAGE' : ''); };
  imgs.forEach(i => {
    i.dataset.slot = i.getAttribute('src');
    if (i.complete && i.naturalWidth === 0) fill(i); else i.addEventListener('error', () => fill(i), { once: true });
  });
  if (!on) return;
  if (!preview) root.classList.add('editing');
  if (!preview) document.querySelectorAll('[data-film] .film-ph-t').forEach(t => { t.textContent = 'Click or drop a video'; });

  // Storage
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('vs-site-editor', 1); r.onupgradeneeded = () => r.result.createObjectStore('slots'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = (mode, fn) => db().then(d => new Promise((res, rej) => { const t = d.transaction('slots', mode); const out = fn(t.objectStore('slots')); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }));
  const put = (k, v) => tx('readwrite', s => s.put(v, k));
  const all = () => db().then(d => new Promise((res, rej) => { const out = {}; const c = d.transaction('slots').objectStore('slots').openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } else res(out); }; c.onerror = () => rej(c.error); }));
  const clear = () => tx('readwrite', s => s.clear());
  const del = k => tx('readwrite', s => s.delete(k));

  // Apply an upload to every matching image or logo
  const apply = (key, blob) => {
    const url = URL.createObjectURL(blob);
    if (key.startsWith('video:')) {
      document.querySelectorAll('video[data-vslot]').forEach(v => { if ('video:' + v.dataset.vslot === key) { v.dataset.filled = '1'; v.src = url; v.load(); v.closest('[data-film]').classList.remove('empty'); v.play().catch(() => {}); } });
      return;
    }
    if (key.startsWith('logo:')) {
      const slug = key.slice(5), im = new Image();
      im.onload = () => document.querySelectorAll(`.logo[data-logo="${CSS.escape(slug)}"]`).forEach(el => window.setLogo && setLogo(el, url, im.naturalWidth / im.naturalHeight));
      im.src = url;
    } else {
      document.querySelectorAll('img[data-slot]').forEach(i => { if (i.dataset.slot === key) { i.dataset.filled = '1'; delete i.dataset.empty; i.loading = 'eager'; i.src = url; } });
    }
  };

  // Downscale photos so the exported page stays light; keep SVG and small files as they are
  const prepare = async (file, isLogo) => {
    if (file.type === 'image/svg+xml' || file.size < 300 * 1024) return file;
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, (isLogo ? 800 : MAX) / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const type = isLogo ? 'image/png' : 'image/webp';
      return await new Promise(r => c.toBlob(b => r(b || file), type, .86));
    } catch (e) { return file; }
  };

  // UI
  const bar = document.createElement('div'); bar.className = 'ed-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Image editor');
  bar.innerHTML = '<button type="button" class="on" data-a="toggle">Editing on</button><span class="ed-msg" aria-live="polite">Click or drop an image on any photo or logo.</span><button type="button" data-a="phone">Phone view</button><button type="button" class="go" data-a="export">' + (PAGE === 'index.html' ? 'Download site' : 'Download page') + '</button><button type="button" data-a="reset">Clear uploads</button>';
  const tip = document.createElement('div'); tip.className = 'ed-tip'; tip.textContent = 'Replace image';
  const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*,.svg'; input.hidden = true;
  const mount = () => { if (!preview) document.body.append(bar, tip, input); };
  document.body ? mount() : document.addEventListener('DOMContentLoaded', mount);
  const msg = t => { bar.querySelector('.ed-msg').textContent = t; };

  let editing = !preview, target = null, armedReset = false;
  const keyFor = el => el.matches('.logo[data-logo]') ? 'logo:' + el.dataset.logo : el.matches('video') ? 'video:' + el.dataset.vslot : el.dataset.slot;
  const findTarget = n => n && n.closest && (n.closest('.logo[data-logo]') || n.closest('img[data-slot]') || (n.closest('[data-film]') && n.closest('[data-film]').querySelector('video[data-vslot]')));

  const handle = async (el, file) => {
    const key = keyFor(el), isVid = key.startsWith('video:');
    if (!file || !(isVid ? /^video\//.test(file.type) : /^image\//.test(file.type))) { msg(isVid ? 'Drop a video file (MP4 works best).' : 'That file is not an image.'); return; } const blob = isVid ? file : await prepare(file, key.startsWith('logo:'));
    apply(key, blob);
    try { await put(key, blob); msg('Saved in this browser. ' + (key.startsWith('logo:') ? 'Logo: ' + key.slice(5) : key.split('/').pop()) + (isVid && file.size > 12e6 ? ' Large video: aim for under 8 MB.' : '')); }
    catch (e) { msg('Shown, but this browser would not store it. Download the site before leaving.'); }
  };

  document.addEventListener('click', e => {
    if (!editing || bar.contains(e.target)) return;
    const el = findTarget(e.target); if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    // Option/Alt + click: remove this upload and bring back the original
    if (e.altKey) {
      const key = el.matches('video') ? 'video:' + el.dataset.vslot : el.matches('.logo') ? 'logo:' + el.dataset.logo : el.dataset.slot;
      del(key).then(() => location.reload()).catch(() => msg('Could not remove it in this browser.'));
      return;
    }
    target = el; input.accept = el.matches('video') ? 'video/*' : 'image/*,.svg'; input.value = ''; input.click();
  }, true);
  input.addEventListener('change', () => { if (target && input.files[0]) handle(target, input.files[0]); });
  document.addEventListener('dragover', e => { if (!editing) return; const el = findTarget(e.target); if (el) { e.preventDefault(); document.querySelectorAll('.drop').forEach(x => x !== el && x.classList.remove('drop')); el.classList.add('drop'); } });
  document.addEventListener('dragleave', e => { const el = findTarget(e.target); el && el.classList.remove('drop'); });
  document.addEventListener('drop', e => { if (!editing) return; const el = findTarget(e.target); if (!el) return; e.preventDefault(); el.classList.remove('drop'); handle(el, e.dataTransfer.files[0]); });
  document.addEventListener('mouseover', e => { const el = editing && findTarget(e.target); if (!el) { tip.classList.remove('show'); return; } const r = el.getBoundingClientRect(); tip.textContent = el.matches('video') ? (el.dataset.filled ? 'Replace video · ⌥-click to remove' : 'Upload video') : el.dataset && el.dataset.empty ? 'Upload image' : (el.matches('.logo') ? 'Replace logo' : el.dataset.filled ? 'Replace image · ⌥-click to remove' : 'Replace image'); tip.style.left = Math.max(8, r.left) + 'px'; tip.style.top = (r.top > 110 ? r.top - 34 : r.top + 8) + 'px'; tip.classList.add('show'); });

  const toDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  bar.addEventListener('click', async e => {
    const a = e.target.closest('button'); if (!a) return;
    if (a.dataset.a === 'phone') {
      // The same page at iPhone width, with every upload from this browser
      const ov = document.createElement('div'); ov.className = 'ed-phone';
      ov.innerHTML = '<div class="ed-phone-frame"><iframe name="vs-preview" title="Phone view"></iframe></div><button type="button" class="ed-phone-x">Close phone view</button>';
      const fr = ov.querySelector('iframe');
      fr.addEventListener('load', () => { all().then(saved => { try { fr.contentWindow.postMessage({ vsUploads: saved }, '*'); } catch (err) {} }).catch(() => {}); });
      fr.src = location.href.split('#')[0];
      ov.querySelector('.ed-phone-x').addEventListener('click', () => ov.remove());
      ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
      document.body.append(ov); return;
    }
    if (a.dataset.a === 'toggle') {
      editing = !editing; root.classList.toggle('editing', editing); try { localStorage.setItem(FLAG, editing ? '1' : '0'); } catch (e) {} a.classList.toggle('on', editing); a.textContent = editing ? 'Editing on' : 'Editing off'; tip.classList.remove('show');
    }
    if (a.dataset.a === 'reset') {
      if (!armedReset) { armedReset = true; a.textContent = 'Click again to clear'; setTimeout(() => { armedReset = false; a.textContent = 'Clear uploads'; }, 3000); return; }
      try { await clear(); } catch (err) {}
      location.reload();
    }
    if (a.dataset.a === 'export') {
      msg('Building the page...');
      let saved = {}; try { saved = await all(); } catch (err) {}
      let html = SOURCE.replace(/<html[^>]*>/, '<html lang="en">');
      let n = 0;
      const videos = [];
      for (const [k, blob] of Object.entries(saved)) {
        if (k.startsWith('video:')) { videos.push([k.slice(6), blob]); continue; }
        const url = await toDataURL(blob);
        if (k.startsWith('logo:')) html = html.replace(new RegExp('data-logo="' + esc(k.slice(5)) + '"', 'g'), m => m + ' data-src="' + url + '"');
        else html = html.replace(new RegExp('src="' + esc(k) + '"', 'g'), 'src="' + url + '"');
        n++;
      }
      videos.forEach(([path, b]) => { if (/webm/.test(b.type)) html = html.split(path).join(path.replace(/\.mp4$/, '.webm')); });
      const file = new Blob([html], { type: 'text/html' });
      let dl = null; try { dl = window.claude && await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 1500))]); } catch (err) {}
      try {
        if (dl) { await dl.save({ filename: PAGE, data: file }); }
        else { const u = URL.createObjectURL(file), l = document.createElement('a'); l.href = u; l.download = PAGE; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
        msg(`Saved ${PAGE} with ${n} image${n === 1 ? '' : 's'} built in. Put it where the original page lives.`);
        for (const [path, b] of videos) {
          const ext = /webm/.test(b.type) ? 'webm' : 'mp4';
          const name = path.split('/').pop().replace(/\.\w+$/, '.' + ext);
          if (dl) await dl.save({ filename: name, data: b });
          else { const u = URL.createObjectURL(b), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000); await new Promise(r => setTimeout(r, 600)); }
        }
        if (videos.length) msg(`Saved ${PAGE} and ${videos.length} video${videos.length === 1 ? '' : 's'}. Put each video in the folder shown in the README (assets/, assets/products/ or assets/gallery/).`);
      } catch (err) { msg(err && err.code === 'declined' ? 'Download cancelled.' : 'This view cannot save files. Open the page in a browser to download.'); }
    }
  });

  // Restore earlier uploads
  if (preview) window.addEventListener('message', e => { const u = e.data && e.data.vsUploads; if (u) Object.entries(u).forEach(([k, bl]) => { try { apply(k, bl); } catch (err) {} }); });
  all().then(saved => { Object.entries(saved).forEach(([k, b]) => apply(k, b)); const n = Object.keys(saved).length; if (n) msg(`${n} upload${n === 1 ? '' : 's'} restored. Click or drop to replace.`); }).catch(() => msg('Uploads will not be remembered in this browser. Download the site when done.'));
})();
