// Photos and voice notes are made small on the phone before they are sealed and sent.
function loadImgFallback(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That photo could not be opened.')); };
    img.src = url;
  });
}

export async function shrinkImage(file, max = 1280, q = 0.78) {
  let src = null, w0 = 0, h0 = 0, close = null;
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file).catch(() => null));
    if (bmp) { src = bmp; w0 = bmp.width; h0 = bmp.height; close = () => { try { bmp.close(); } catch {} }; }
  }
  if (!src) {
    const img = await loadImgFallback(file);
    src = img; w0 = img.naturalWidth || img.width; h0 = img.naturalHeight || img.height;
  }
  if (!w0 || !h0) { close?.(); throw new Error('That photo could not be opened.'); }
  const k = Math.min(1, max / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(src, 0, 0, w, h);
  close?.();
  const toBytes = async (qual) => {
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', qual));
    if (!blob) throw new Error('Could not process that photo.');
    return new Uint8Array(await blob.arrayBuffer());
  };
  let bytes = await toBytes(q);
  if (bytes.length > 1.45e6) bytes = await toBytes(0.5);
  if (bytes.length > 1.55e6) throw new Error('That photo is too large.');
  return bytes;
}

export async function startRecording(maxSecs = 120) {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('This phone cannot record voice notes here.');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => { throw new Error('The microphone is blocked. Allow it in your phone settings.'); });
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 }), chunks = [], t0 = Date.now();
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start();
  const auto = setTimeout(() => { try { rec.state !== 'inactive' && rec.stop(); } catch {} }, maxSecs * 1000);
  const done = new Promise((res) => { rec.onstop = () => { clearTimeout(auto); stream.getTracks().forEach((x) => x.stop()); res(new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' })); }; });
  return {
    async stop() { try { rec.state !== 'inactive' && rec.stop(); } catch {} const blob = await done; return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: blob.type, secs: Math.round((Date.now() - t0) / 100) / 10 }; },
    cancel() { clearTimeout(auto); rec.onstop = null; try { rec.state !== 'inactive' && rec.stop(); } catch {} stream.getTracks().forEach((x) => x.stop()); },
    started: t0,
  };
}

export const pickFile = (accept = 'image/*', capture) => new Promise((res) => {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = accept;
  if (capture) i.capture = capture;
  i.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
  document.body.appendChild(i);
  let done = false;
  const finish = (file) => {
    if (done) return;
    done = true;
    i.remove();
    res(file || null);
  };
  i.onchange = () => finish(i.files?.[0] || null);
  i.oncancel = () => finish(null);
  i.click();
});

export const saveFile = (name, text, type = 'application/json') => {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type })); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
};
