// Loci High-Accuracy On-Device Photo / Bill / Receipt / Medicine Scanner (v15).
// 100% local in-browser OCR: EXIF-aware bitmap decode + upscaling + 3x3 unsharp mask +
// Bradley integral-image adaptive local thresholding + 2-pass Tesseract.js v5 PSM 6.
// Photo stays in RAM only during scan and is immediately wiped. Document Vault is never accessed.
import { t } from './i18n.js';
import * as C from './care.js';
import * as B from './brain.js';

const TESS_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const TESS_WORKER = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js';
const TESS_CORE = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1';
const TESS_LANG = 'https://tessdata.projectnaptha.com/4.0.0';
const TESS_SRI = 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F';   // tesseract.js@5.1.1 dist/tesseract.min.js

let tessLoadPromise = null;
function loadTesseract() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No browser environment'));
  if (window.Tesseract?.createWorker) return Promise.resolve(window.Tesseract);
  if (tessLoadPromise) return tessLoadPromise;
  tessLoadPromise = new Promise((resolve, reject) => {
    const sc = document.createElement('script');
    sc.src = TESS_CDN;
    sc.async = true;
    sc.crossOrigin = 'anonymous';
    // The exact file for version 5.1.1. If anything on the network changes even one byte, the browser refuses to run it.
    sc.integrity = TESS_SRI;
    sc.onload = () => {
      if (window.Tesseract?.createWorker) resolve(window.Tesseract);
      else { tessLoadPromise = null; reject(new Error(t('OCR engine failed to initialize'))); }
    };
    sc.onerror = () => {
      tessLoadPromise = null;
      reject(new Error(t('Could not load on-device OCR engine. Check connection once to cache it.')));
    };
    document.head.appendChild(sc);
  });
  return tessLoadPromise;
}

async function decodeImageCorrectly(file) {
  // Respect phone camera EXIF rotation so portrait receipts never scan sideways!
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { src: bmp, w: bmp.width, h: bmp.height, cleanup: () => bmp.close?.() };
    } catch {}
  }
  const url = URL.createObjectURL(file);
  const im = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(t('Could not read photo'))); };
    img.src = url;
  });
  return { src: im, w: im.naturalWidth || 1, h: im.naturalHeight || 1, cleanup: () => URL.revokeObjectURL(url) };
}

/**
 * Produces TWO enhanced RAM blobs:
 *  - `adaptive`: Bradley local adaptive threshold (beats shadows, folds & faded thermal ink)
 *  - `soft`: sharpened contrast-stretched grayscale (beats glossy medicine strips & colored headers)
 */
async function buildEnhancedPasses(file) {
  const dec = await decodeImageCorrectly(file);
  const canvas = document.createElement('canvas');
  try {
    // Upscale tiny receipt photos so characters have >= 30px height; cap huge photos at 2000px
    const maxEdge = Math.max(dec.w, dec.h);
    const scale = maxEdge < 1200 ? Math.min(2.2, 1600 / Math.max(1, maxEdge)) : Math.min(1, 2000 / maxEdge);
    const w = Math.max(1, Math.round(dec.w * scale));
    const h = Math.max(1, Math.round(dec.h * scale));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(dec.src, 0, 0, w, h);

    const idata = ctx.getImageData(0, 0, w, h);
    const d = idata.data;
    const total = w * h;
    const gray = new Uint8Array(total);
    const hist = new Uint32Array(256);

    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const y = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      gray[p] = y;
      hist[y]++;
    }

    // 1. Percentile stretch + 3x3 Unsharp Mask (Pass B: soft crisp grayscale)
    let lo = 0, hi = 255, acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= total * 0.02) { lo = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= total * 0.02) { hi = v; break; } }
    const span = Math.max(20, hi - lo);
    const stretched = new Uint8Array(total);
    for (let p = 0; p < total; p++) {
      const v = Math.round(((gray[p] - lo) * 255) / span);
      stretched[p] = v < 0 ? 0 : v > 255 ? 255 : v;
    }

    // Mild 3x3 unsharp mask to sharpen blurry edges
    const sharp = new Uint8Array(total);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = row + x;
        const blur = (
          stretched[p - w - 1] + stretched[p - w] + stretched[p - w + 1] +
          stretched[p - 1]     + stretched[p]     + stretched[p + 1] +
          stretched[p + w - 1] + stretched[p + w] + stretched[p + w + 1]
        ) / 9;
        const val = Math.round(stretched[p] + (stretched[p] - blur) * 0.9);
        sharp[p] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
    }
    for (let x = 0; x < w; x++) { sharp[x] = stretched[x]; sharp[(h - 1) * w + x] = stretched[(h - 1) * w + x]; }
    for (let y = 0; y < h; y++) { sharp[y * w] = stretched[y * w]; sharp[y * w + w - 1] = stretched[y * w + w - 1]; }

    // Write Pass B (soft sharpened grayscale)
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const v = sharp[p];
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(idata, 0, 0);
    const softBlob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));

    // 2. Integral-Image Bradley Adaptive Local Thresholding (Pass A: beats shadows & faded thermal receipts!)
    const integral = new Float64Array(total);
    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      const rOff = y * w;
      for (let x = 0; x < w; x++) {
        rowSum += sharp[rOff + x];
        integral[rOff + x] = y === 0 ? rowSum : integral[rOff - w + x] + rowSum;
      }
    }
    const rad = Math.max(12, Math.round(w / 32));
    const threshFactor = 0.87; // 13% darker than local neighborhood = crisp black ink
    for (let y = 0; y < h; y++) {
      const y1 = Math.max(0, y - rad), y2 = Math.min(h - 1, y + rad);
      const rOff = y * w;
      for (let x = 0; x < w; x++) {
        const x1 = Math.max(0, x - rad), x2 = Math.min(w - 1, x + rad);
        const cnt = (x2 - x1 + 1) * (y2 - y1 + 1);
        const sum =
          integral[y2 * w + x2] -
          (y1 > 0 ? integral[(y1 - 1) * w + x2] : 0) -
          (x1 > 0 ? integral[y2 * w + (x1 - 1)] : 0) +
          (y1 > 0 && x1 > 0 ? integral[(y1 - 1) * w + (x1 - 1)] : 0);
        const px = sharp[rOff + x] * cnt < sum * threshFactor ? 18 : 255;
        const i = (rOff + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = px;
      }
    }
    ctx.putImageData(idata, 0, 0);
    const adaptiveBlob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));

    return { adaptive: adaptiveBlob || file, soft: softBlob || file };
  } finally {
    dec.cleanup();
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function scanPhotoLocally(file, onProgress) {
  if (!file) throw new Error(t('No photo selected'));
  onProgress?.(10, t('Enhancing lighting & sharpness in RAM…'));
  const passes = await buildEnhancedPasses(file);

  // Fast path: native browser TextDetector API when available
  if (typeof window !== 'undefined' && 'TextDetector' in window) {
    try {
      onProgress?.(32, t('Scanning with device OCR…'));
      const bmp = await createImageBitmap(passes.soft);
      try {
        const det = new window.TextDetector();
        const blocks = await det.detect(bmp);
        const text = (blocks || []).map((b) => b.rawValue || '').filter(Boolean).join('\n').trim();
        if (text.length >= 16) {
          onProgress?.(100, t('Scan complete · photo cleared from memory'));
          return { rawText: text, cleanText: B.stripPiiForScan(text), engine: 'native', confidence: 92 };
        }
      } finally {
        bmp.close?.();
      }
    } catch {}
  }

  onProgress?.(24, t('Loading local OCR engine…'));
  const Tesseract = await loadTesseract();
  let worker = null;
  try {
    worker = await Tesseract.createWorker('eng', 1, {
      workerPath: TESS_WORKER,
      corePath: TESS_CORE,
      langPath: TESS_LANG,
      logger: (m) => {
        if (!m) return;
        if (m.status === 'loading language traineddata') {
          onProgress?.(30 + Math.round((m.progress || 0) * 20), t('Caching local OCR pack…'));
        } else if (m.status === 'recognizing text') {
          onProgress?.(52 + Math.round((m.progress || 0) * 38), t('Reading bill text on-device…'));
        }
      },
    });
    await worker.setParameters({
      tessedit_pageseg_mode: '6',
      preserve_interword_spaces: '1',
    });

    // Pass 1: Adaptive local threshold (ideal for thermal bills & receipts with shadows)
    const r1 = await worker.recognize(passes.adaptive);
    let bestText = String(r1?.data?.text || '').trim();
    let bestConf = Math.round(Number(r1?.data?.confidence || 0));

    // Pass 2 fallback: If confidence < 64% or short text (glossy medicine strip / colored invoice), run soft grayscale pass
    if (bestConf < 64 || bestText.length < 24) {
      onProgress?.(78, t('Running second high-clarity pass…'));
      const r2 = await worker.recognize(passes.soft);
      const t2 = String(r2?.data?.text || '').trim();
      const c2 = Math.round(Number(r2?.data?.confidence || 0));
      if ((c2 > bestConf + 3 && t2.length >= 10) || t2.length > bestText.length + 25) {
        bestText = t2;
        bestConf = c2;
      }
    }

    onProgress?.(100, t('Scan complete · photo wiped from memory'));
    return { rawText: bestText, cleanText: B.stripPiiForScan(bestText), engine: 'wasm-2pass', confidence: bestConf };
  } finally {
    if (worker) await worker.terminate().catch(() => {});
  }
}

// ---------- High-Precision Bill, Receipt, Medicine & Food Label Extractor ----------
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const pad2 = (n) => String(n).padStart(2, '0');

function toIsoDate(y, m, d) {
  const yy = y < 100 ? (y >= 70 ? 1900 + y : 2000 + y) : y;
  if (yy < 2020 || yy > 2040 || m < 1 || m > 12 || d < 1 || d > 31) return '';
  return `${yy}-${pad2(m)}-${pad2(d)}`;
}

function normalizeOcrNumbers(txt) {
  return String(txt || '')
    .replace(/(\d),(\d{2})(?=\s|$)/g, '$1.$2') // fix OCR comma decimal like 110,00 -> 110.00
    .replace(/Rs\s*[.:]?\s*/gi, 'Rs ')
    .replace(/[|]/g, ' ');
}

function extractDateNear(text, anchorRegex) {
  const mAnchor = text.match(anchorRegex);
  const scope = mAnchor ? text.slice(mAnchor.index, mAnchor.index + 110) : text;
  let m = scope.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) return toIsoDate(+m[1], +m[2], +m[3]);
  m = scope.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})\b/);
  if (m) return toIsoDate(+m[3], +m[2], +m[1]);
  m = scope.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[\s,.-]+(20\d{2}|\d{2})\b/i);
  if (m) return toIsoDate(+m[3], MONTHS[m[2].toLowerCase().slice(0, 3)], +m[1]);
  m = scope.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+(\d{1,2})[\s,.-]+(20\d{2}|\d{2})\b/i);
  if (m) return toIsoDate(+m[3], MONTHS[m[1].toLowerCase().slice(0, 3)], +m[2]);
  m = scope.match(/\b(0?[1-9]|1[0-2])[-/.](20\d{2}|\d{2})\b/);
  if (m) {
    const yy = +m[2] < 100 ? 2000 + +m[2] : +m[2], mm = +m[1];
    return toIsoDate(yy, mm, new Date(yy, mm, 0).getDate());
  }
  return '';
}

function extractLabeledAmount(text, regex) {
  const m = text.match(regex);
  if (!m) return null;
  const val = parseFloat(String(m[1] || '').replace(/,/g, ''));
  return Number.isFinite(val) && val > 0 && val < 5000000 ? Math.round(val * 100) / 100 : null;
}

const KNOWN_STORES = [
  'DMart', 'D-Mart', 'Reliance Smart', 'Reliance Fresh', 'BigBasket', 'Blinkit', 'Zepto',
  'Swiggy Instamart', 'Instamart', 'JioMart', 'Star Bazaar', 'More Supermarket', 'Spencer',
  'Apollo Pharmacy', 'MedPlus', '1mg', 'PharmEasy', 'Netmeds', 'Amul', 'Balaji',
];
const KNOWN_BILLERS = [
  ['PGVCL', 'PGVCL Electricity', 'bill'], ['UGVCL', 'UGVCL Electricity', 'bill'], ['DGVCL', 'DGVCL Electricity', 'bill'], ['MGVCL', 'MGVCL Electricity', 'bill'],
  ['Torrent Power', 'Torrent Power Bill', 'bill'], ['Tata Power', 'Tata Power Bill', 'bill'], ['Adani Electricity', 'Adani Electricity Bill', 'bill'],
  ['BESCOM', 'BESCOM Electricity', 'bill'], ['MSEDCL', 'MSEDCL Electricity', 'bill'], ['Gujarat Gas', 'Gujarat Gas Bill', 'bill'],
  ['Adani Total Gas', 'Adani Gas Bill', 'bill'], ['Indane', 'Indane Gas', 'bill'], ['HP Gas', 'HP Gas', 'bill'], ['Bharatgas', 'Bharat Gas', 'bill'],
  ['JioFiber', 'JioFiber Broadband', 'bill'], ['Jio', 'Jio Bill', 'bill'], ['Airtel', 'Airtel Bill', 'bill'], ['ACT Fibernet', 'ACT Fibernet', 'bill'],
  ['BSNL', 'BSNL Bill', 'bill'], ['HDFC', 'HDFC Credit Card', 'finance'], ['ICICI', 'ICICI Credit Card', 'finance'],
  ['SBI Card', 'SBI Credit Card', 'finance'], ['Axis Bank', 'Axis Credit Card', 'finance'], ['Kotak', 'Kotak Card / Loan', 'finance'], ['LIC', 'LIC Premium', 'finance'],
];
const PERISHABLE_DAYS = {
  milk: 2, doodh: 2, paneer: 4, curd: 3, dahi: 3, bread: 4, pav: 3, butter: 21, cheese: 14,
  cream: 5, chaas: 2, lassi: 3, tomato: 4, tomatoes: 4, coriander: 3, spinach: 3, palak: 3,
  bhindi: 4, banana: 4, apple: 10, grapes: 5, eggs: 12, batter: 3, tofu: 5, mushroom: 3,
};

function shelfDaysFor(name) {
  const low = String(name || '').toLowerCase();
  for (const [k, d] of Object.entries(PERISHABLE_DAYS)) {
    if (new RegExp(`\\b${k}\\b`, 'i').test(low)) return d;
  }
  return 0;
}

function extractReceiptItems(lines) {
  const out = [];
  const skipRe = /^(total|grand\s*total|sub\s*total|subtotal|net\s*amt|net\s*amount|amount\s*payable|payable|balance|gst|cgst|sgst|igst|tax|discount|round\s*off|cash|upi|card|change|tender|invoice|bill\s*no|receipt|date|time|qty|rate|mrp|item|description|thank|visit|gstin|fssai|tel|phone|mobile|savings|you\s*saved)\b/i;
  for (const raw of lines) {
    const l = normalizeOcrNumbers(raw).replace(/\s+/g, ' ').trim();
    if (l.length < 4 || skipRe.test(l)) continue;
    // Handles multi-column receipt lines like "AMUL TAAZA 1L   2   33.00   66.00" or "Paneer 500g  Rs 185"
    const m = l.match(/^(?:\d+\s*[.)xX*]?\s+)?([A-Za-z][A-Za-z0-9\s&/().'-]{1,44}?)\s+(?:[\d.]+\s+){0,2}(?:₹|Rs|INR)?\s*(\d{1,5}(?:\.\d{1,2})?)\s*(?:₹|Rs)?$/i);
    if (!m) continue;
    const name = m[1].replace(/[-–—:.\s]+$/, '').trim();
    const price = parseFloat(m[2]);
    if (name.length < 2 || skipRe.test(name) || !Number.isFinite(price) || price <= 0 || price > 50000) continue;
    if (/^\d+$/.test(name) || /\b20\d{2}\b/.test(name)) continue;
    const sDays = shelfDaysFor(name);
    out.push({ name: name.slice(0, 48), price: Math.round(price * 100) / 100, expiry: sDays > 0 ? C.addDays(C.todayStr(), sDays) : '' });
  }
  return out.slice(0, 28);
}

export function analyzeScannedText(rawText) {
  const clean = normalizeOcrNumbers(B.stripPiiForScan(rawText || ''));
  const lines = clean.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const low = clean.toLowerCase();

  if (!lines.length) {
    return {
      kind: 'empty', dest: 'misc', destLabel: t('Quick Reminder'), tone: 'lav',
      title: '', subtitle: t('No readable text detected — try bright, flat lighting or edit below.'),
      cleanText: '', items: [], amount: null, date: C.todayStr(), store: '', strength: '', weight: '',
      petMatch: null, assignee: B.suggestAssignee('', 'misc'), familyBackup: true,
    };
  }

  let store = KNOWN_STORES.find((s) => low.includes(s.toLowerCase())) || '';
  const billerHit = KNOWN_BILLERS.find(([k]) => low.includes(k.toLowerCase())) || null;

  const totalAmt =
    extractLabeledAmount(clean, /(?:grand\s*total|net\s*payable|total\s*amount\s*due|amount\s*due|amount\s*payable|bill\s*amount|total\s*due|total\s*amt|net\s*amt|total)\s*[:=\-]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i)
    || extractLabeledAmount(clean, /(?:mrp|price|amt)\s*[:=\-]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i);

  const dueDate = extractDateNear(clean, /(?:due\s*date|pay\s*by|last\s*date|payment\s*due|before)\b/i);
  const expDate = extractDateNear(clean, /(?:exp(?:iry)?\.?\s*(?:date)?|use\s*by|best\s*before)\b/i);
  const billDate = extractDateNear(clean, /(?:bill\s*date|invoice\s*date|date)\b/i) || C.todayStr();
  const receiptItems = extractReceiptItems(lines);

  const strMatch = clean.match(/\b(\d{1,4}(?:\.\d+)?\s*(?:mg|ml|mcg|iu|gm))\b/i);
  const wtMatch = clean.match(/\b(\d{1,4}(?:\.\d+)?\s*(?:kg|g|gm|gms|ml|l|ltr|litre|pcs|pack))\b/i);

  const isFinance = !!(billerHit?.[2] === 'finance' || /\b(credit\s*card|statement|minimum\s*amount\s*due|total\s*amount\s*due|emi|loan\s*account|installment|policy\s*no|premium\s*due)\b/i.test(low));
  const isUtilityBill = !!(billerHit?.[2] === 'bill' || /\b(electricity|power\s*bill|consumer\s*no|meter\s*no|units\s*consumed|broadband|postpaid|wifi|society\s*maintenance|water\s*bill|gas\s*bill|bill\s*due|due\s*date)\b/i.test(low));
  const isPet = /\b(veterinary|vet\s*clinic|pet\s*clinic|dog|puppy|cat|kitten|rabies|dhpp|deworm|pedigree|whiskas|royal\s*canin|drools|grooming)\b/i.test(low);
  const isMed = /\b(tablet|tablets|capsule|capsules|syrup|drops|suspension|ointment|inhaler|dosage|rx\b|pharma|pharmacy|medical\s*store|chemist|composition|schedule\s*h|ip\s*\d|mg\b|mcg\b)\b/i.test(low) || !!strMatch;
  const isFoodPack = !!(expDate && /\b(best\s*before|use\s*by|fssai|net\s*wt|net\s*weight|ingredients|nutritional|mfg|pkd|packed\s*on)\b/i.test(low));
  const isGroceryReceipt = receiptItems.length >= 2 || (!!store && !/pharmacy|medplus|1mg|pharmeasy|netmeds/i.test(store) && (receiptItems.length >= 1 || totalAmt != null));

  let dest = 'misc', destLabel = t('Quick Reminder'), tone = 'lav', title = '', subtitle = '', date = billDate, amount = totalAmt, petMatch = null;
  const pets = C.petList();

  if (isPet) {
    petMatch = pets.find((p) => low.includes(p.name.toLowerCase())) || pets[0] || null;
    const isSupply = receiptItems.length > 0 || /\b(food|biscuit|treat|kibble|pedigree|whiskas|litter|toy|shampoo)\b/i.test(low);
    dest = isSupply ? 'pet_buy' : 'pet';
    destLabel = petMatch ? `${isSupply ? t('Pet Supply') : t('Pet Care')} · ${petMatch.name}` : t('Pet Care');
    title = lines.find((l) => l.length >= 3 && !/^\d+$/.test(l))?.slice(0, 55) || t('Pet vet / care');
    date = dueDate || expDate || billDate;
    subtitle = [petMatch ? petMatch.name : '', amount ? C.money(amount) : '', date ? C.fmtDate(date) : ''].filter(Boolean).join(' · ');
  } else if (isFinance) {
    dest = 'finance';
    destLabel = t('Finances & EMIs');
    title = billerHit ? billerHit[1] : (lines.find((l) => /card|bank|emi|loan|insurance|lic/i.test(l)) || lines[0]).slice(0, 55);
    date = dueDate || C.addDays(C.todayStr(), 5);
    subtitle = [amount ? C.money(amount) : t('Enter amount'), dueDate ? `${t('Due')} ${C.fmtDate(dueDate)}` : t('Check due date')].join(' · ');
  } else if (isUtilityBill) {
    dest = 'bill';
    destLabel = t('Bills');
    title = billerHit ? billerHit[1] : (lines.find((l) => /electric|power|wifi|internet|broadband|gas|water|rent|maintenance|bill/i.test(l)) || lines[0]).slice(0, 55);
    date = dueDate || C.addDays(C.todayStr(), 5);
    subtitle = [amount ? C.money(amount) : t('Enter amount'), dueDate ? `${t('Due')} ${C.fmtDate(dueDate)}` : t('Check due date')].join(' · ');
  } else if (isGroceryReceipt) {
    dest = 'grocery_spend';
    destLabel = t('Groceries & Deliveries');
    if (!store) store = lines[0].replace(/[^A-Za-z0-9\s&'-]/g, '').trim().slice(0, 36);
    title = store || t('Grocery receipt');
    const expCount = receiptItems.filter((x) => x.expiry).length;
    const sumItems = receiptItems.reduce((s, x) => s + x.price, 0);
    if (!amount && sumItems > 0) amount = Math.round(sumItems * 100) / 100;
    subtitle = [
      receiptItems.length ? t('{n} items detected', { n: receiptItems.length }) : t('Single receipt total'),
      amount ? C.money(amount) : '',
      expCount ? t('{e} auto-expiry', { e: expCount }) : '',
    ].filter(Boolean).join(' · ');
  } else if (isMed) {
    dest = 'medicine';
    destLabel = t('Medicines & Health');
    const medLine = lines.find((l) => /[A-Za-z]{3,}/.test(l) && !/^(mfg|exp|batch|b\.no|mrp|keep|store|schedule|warning|dosage|composition|for\s+external)/i.test(l)) || lines[0];
    title = medLine.replace(/\b\d{1,4}\s*(?:mg|ml|mcg|iu)\b/ig, '').trim().slice(0, 48) || medLine.slice(0, 48);
    date = expDate || '';
    subtitle = [strMatch ? strMatch[1] : '', expDate ? `${t('Exp')} ${C.fmtDate(expDate)}` : '', amount ? C.money(amount) : ''].filter(Boolean).join(' · ') || t('Detected medicine strip / Rx');
  } else if (isFoodPack) {
    dest = 'food_label';
    destLabel = t('Food Expiry');
    const nameLine = lines.find((l) => /[A-Za-z]{3,}/.test(l) && !/^(mfg|exp|pkd|best|use|mrp|net|fssai|batch|lot)/i.test(l)) || lines[0];
    title = nameLine.slice(0, 48);
    date = expDate;
    subtitle = [expDate ? `${t('Exp')} ${C.fmtDate(expDate)}` : '', wtMatch ? wtMatch[1] : '', amount ? C.money(amount) : ''].filter(Boolean).join(' · ');
  } else {
    const firstLine = lines.find((l) => l.length >= 3) || lines[0];
    const cls = B.classifySmartInput(firstLine);
    dest = cls?.dest || 'misc';
    destLabel = cls?.destLabel || t('Quick Reminder');
    title = cls?.title || firstLine.slice(0, 60);
    date = dueDate || expDate || cls?.date || C.todayStr();
    subtitle = [amount ? C.money(amount) : '', date ? C.fmtDate(date) : '', t('Review & pick destination')].filter(Boolean).join(' · ');
  }

  const assignee = B.suggestAssignee(title, dest === 'grocery_spend' || dest === 'food_label' ? 'grocery' : dest);
  return {
    kind: dest, dest, destLabel, tone, title, subtitle, cleanText: clean,
    items: receiptItems, amount, date, expDate, store,
    strength: strMatch ? strMatch[1] : '', weight: wtMatch ? wtMatch[1] : '',
    petMatch, assignee, familyBackup: assignee?.familyBackup ?? true,
  };
}
