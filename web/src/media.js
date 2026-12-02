// Photos and voice notes are made small on the phone before they are sealed and sent.
export async function shrinkImage(file, max = 1280, q = 0.78) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!bmp) throw new Error('That photo could not be opened.');
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', q));
  let bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.length > 1.5e6) { const b2 = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.5)); bytes = new Uint8Array(await b2.arrayBuffer()); }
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
  const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (capture) i.capture = capture;
  i.onchange = () => res(i.files?.[0] || null); i.oncancel = () => res(null); i.click();
});
export const saveFile = (name, text, type = 'application/json') => {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type })); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
};
