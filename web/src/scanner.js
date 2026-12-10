// Loci On-Device Privacy-First Photo / Bill / Receipt / Medicine / Label Scanner.
// 100% local in-browser OCR (Canvas enhancement + WebAssembly Tesseract.js v5).
// ZERO cloud image uploads. Photo is held in RAM only during scan and immediately wiped.
// Document Vault is strictly isolated and never accessed here.
import { t } from './i18n.js';
import * as C from './care.js';
import * as B from './brain.js';

const TESS_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
const TESS_WORKER = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js';
const TESS_CORE = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5';
const TESS_LANG = 'https://tessdata.projectnaptha.com/4.0.0';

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
    sc.onload = () => {
      if (window.Tesseract?.createWorker) resolve(window.Tesseract);
      else { tessLoadPromise = null; reject(new Error(t('OCR engine failed to initialize'))); }
    };
    sc.onerror = () => {
      tessLoadPromise = null;
      reject(new Error(t('Could not load on-device OCR engine. Check internet connection once to cache it.')));
    };
    document.head.appendChild(sc);
  });
  return tessLoadPromise;
}

/**
 * Enhances a camera photo in an offscreen canvas (grayscale + percentile contrast stretch + mild sharpen)
 * so faded thermal receipts, glossy medicine strips, and utility bills read far more cleanly.
 * Immediately revokes object URLs and clears canvas memory afterward.
 */
async function preprocessForOcr(file) {
  const url = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error(t('Could not read photo')));
      im.src = url;
    });
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    // Grayscale + histogram percentile contrast stretch (handles dim lighting & thermal fades)
    const idata = ctx.getImageData(0, 0, w, h);
    const d = idata.data;
    const hist = new Uint32Array(256);
    const lum = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const y = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      lum[p] = y;
      hist[y]++;
    }
    const total = w * h;
    let lo = 0, hi = 255, acc = 0;
    const loCut = total * 0.03, hiCut = total * 0.97;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= loCut) { lo = v; break; }
    }
    acc = 0;
    for (let v = 255; v >= 0; v--) {
      acc += hist[v];
      if (acc >= total - hiCut) { hi = v; break; }
    }
    const span = Math.max(24, hi - lo);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      let norm = ((lum[p] - lo) * 255) / span;
      if (norm < 0) norm = 0;
      else if (norm > 255) norm = 255;
      // Gentle S-curve boost to separate ink from paper background
      const boosted = norm < 128
        ? Math.max(0, norm * 0.88)
        : Math.min(255, 128 + (norm - 128) * 1.15);
      d[i] = d[i + 1] = d[i + 2] = boosted;
    }
    ctx.putImageData(idata, 0, 0);

    const blob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
    return blob || file;
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Runs 100% on-device OCR on a File/Blob. Never uploads or persists the image.
 * Returns { rawText, cleanText, engine, confidence }.
 */
export async function scanPhotoLocally(file, onProgress) {
  if (!file) throw new Error(t('No photo selected'));
  onProgress?.(10, t('Enhancing photo in memory…'));
  const processed = await preprocessForOcr(file);

  // Fast path: native browser TextDetector API when available
  if (typeof window !== 'undefined' && 'TextDetector' in window) {
    try {
      onProgress?.(35, t('Scanning with device OCR…'));
      const bmp = await createImageBitmap(processed);
      try {
        const det = new window.TextDetector();
        const blocks = await det.detect(bmp);
        const text = (blocks || []).map((b) => b.rawValue || '').filter(Boolean).join('\n').trim();
        if (text.length >= 12) {
          onProgress?.(100, t('Scan complete · photo cleared from memory'));
          return { rawText: text, cleanText: B.stripPiiForScan(text), engine: 'native', confidence: 90 };
        }
      } finally {
        bmp.close?.();
      }
    } catch {}
  }

  // Primary cross-platform on-device engine: Tesseract.js v5 WebAssembly (runs locally in browser worker)
  onProgress?.(22, t('Loading local OCR engine…'));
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
          onProgress?.(30 + Math.round((m.progress || 0) * 25), t('Caching local language pack…'));
        } else if (m.status === 'recognizing text') {
          onProgress?.(55 + Math.round((m.progress || 0) * 42), t('Reading text on-device…'));
        }
      },
    });
    const res = await worker.recognize(processed);
    const rawText = String(res?.data?.text || '').trim();
    const confidence = Math.round(Number(res?.data?.confidence || 0));
    onProgress?.(100, t('Scan complete · photo wiped from memory'));
    return { rawText, cleanText: B.stripPiiForScan(rawText), engine: 'wasm', confidence };
  } finally {
    if (worker) await worker.terminate().catch(() => {});
  }
}

// ---------- Smart Structured Field Extraction (Dates, Amounts, Store, Medicine, Line Items) ----------
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const pad2 = (n) => String(n).padStart(2, '0');

function toIsoDate(y, m, d) {
  const yy = y < 100 ? (y >= 70 ? 1900 + y : 2000 + y) : y;
  if (yy < 2020 || yy > 2040 || m < 1 || m > 12 || d < 1 || d > 31) return '';
  return `${yy}-${pad2(m)}-${pad2(d)}`;
}

function extractDateNear(text, anchorRegex) {
  const mAnchor = text.match(anchorRegex);
  const scope = mAnchor ? text.slice(mAnchor.index, mAnchor.index + 90) : text;
  // 1. YYYY-MM-DD
  let m = scope.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) return toIsoDate(+m[1], +m[2], +m[3]);
  // 2. DD/MM/YYYY or DD-MM-YY
  m = scope.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})\b/);
  if (m) return toIsoDate(+m[3], +m[2], +m[1]);
  // 3. DD MMM YYYY (e.g. 15 Dec 2026)
  m = scope.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[\s,.-]+(20\d{2}|\d{2})\b/i);
  if (m) return toIsoDate(+m[3], MONTHS[m[2].toLowerCase().slice(0, 3)], +m[1]);
  // 4. MMM DD, YYYY (e.g. Dec 15, 2026)
  m = scope.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+(\d{1,2})[\s,.-]+(20\d{2}|\d{2})\b/i);
  if (m) return toIsoDate(+m[3], MONTHS[m[1].toLowerCase().slice(0, 3)], +m[2]);
  // 5. MM/YYYY or MM/YY (common on medicine strips & food labels -> end of month)
  m = scope.match(/\b(0?[1-9]|1[0-2])[-/.](20\d{2}|\d{2})\b/);
  if (m) {
    const yy = +m[2] < 100 ? 2000 + +m[2] : +m[2];
    const mm = +m[1];
    const lastDay = new Date(yy, mm, 0).getDate();
    return toIsoDate(yy, mm, lastDay);
  }
  return '';
}

function extractLabeledAmount(text, regex) {
  const m = text.match(regex);
  if (!m) return null;
  const raw = String(m[1] || '').replace(/,/g, '');
  const val = parseFloat(raw);
  return Number.isFinite(val) && val > 0 && val < 5000000 ? Math.round(val * 100) / 100 : null;
}

const KNOWN_STORES = [
  'DMart', 'D-Mart', 'Reliance Smart', 'Reliance Fresh', 'BigBasket', 'Blinkit', 'Zepto',
  'Swiggy Instamart', 'Instamart', 'JioMart', 'Star Bazaar', 'More Supermarket', 'Spencer',
  'Apollo Pharmacy', 'MedPlus', '1mg', 'PharmEasy', 'Netmeds', 'Amul', 'Balaji',
];
const KNOWN_BILLERS = [
  ['PGVCL', 'PGVCL Electricity', 'bill'],
  ['UGVCL', 'UGVCL Electricity', 'bill'],
  ['DGVCL', 'DGVCL Electricity', 'bill'],
  ['MGVCL', 'MGVCL Electricity', 'bill'],
  ['Torrent Power', 'Torrent Power Bill', 'bill'],
  ['Tata Power', 'Tata Power Bill', 'bill'],
  ['Adani Electricity', 'Adani Electricity Bill', 'bill'],
  ['BESCOM', 'BESCOM Electricity', 'bill'],
  ['MSEDCL', 'MSEDCL Electricity', 'bill'],
  ['Gujarat Gas', 'Gujarat Gas Bill', 'bill'],
  ['Adani Total Gas', 'Adani Gas Bill', 'bill'],
  ['Indane', 'Indane Gas', 'bill'],
  ['HP Gas', 'HP Gas', 'bill'],
  ['Bharatgas', 'Bharat Gas', 'bill'],
  ['JioFiber', 'JioFiber Broadband', 'bill'],
  ['Jio', 'Jio Bill', 'bill'],
  ['Airtel', 'Airtel Bill', 'bill'],
  ['ACT Fibernet', 'ACT Fibernet', 'bill'],
  ['BSNL', 'BSNL Bill', 'bill'],
  ['HDFC', 'HDFC Credit Card', 'finance'],
  ['ICICI', 'ICICI Credit Card', 'finance'],
  ['SBI Card', 'SBI Credit Card', 'finance'],
  ['Axis Bank', 'Axis Credit Card', 'finance'],
  ['Kotak', 'Kotak Card / Loan', 'finance'],
  ['LIC', 'LIC Premium', 'finance'],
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
  const skipRe = /^(total|grand\s*total|sub\s*total|subtotal|net\s*amt|net\s*amount|amount\s*payable|payable|balance|gst|cgst|sgst|igst|tax|discount|round\s*off|cash|upi|card|change|tender|invoice|bill\s*no|receipt|date|time|qty|rate|mrp|item|description|thank|visit|gstin|fssai|tel|phone|mobile)\b/i;
  for (const raw of lines) {
    const l = raw.replace(/[|]/g, ' ').replace(/\s+/g, ' ').trim();
    if (l.length < 4 || skipRe.test(l)) continue;
    // Match trailing price like "Amul Taaza 1L   66.00" or "Paneer 500g Rs 185" or "1 x Curd 45"
    const m = l.match(/^(?:\d+\s*[xX*]\s*)?([A-Za-z][A-Za-z0-9\s&/().'-]{1,46}?)\s+(?:\d+\s+)?(?:₹|Rs\.?|INR)?\s*(\d{1,5}(?:\.\d{1,2})?)\s*(?:₹|Rs\.?)?$/i);
    if (!m) continue;
    let name = m[1].replace(/[-–—:.\s]+$/, '').trim();
    const price = parseFloat(m[2]);
    if (name.length < 2 || skipRe.test(name) || !Number.isFinite(price) || price <= 0 || price > 50000) continue;
    // Filter out barcode/date false positives
    if (/^\d+$/.test(name) || /\b20\d{2}\b/.test(name)) continue;
    const sDays = shelfDaysFor(name);
    out.push({
      name: name.slice(0, 48),
      price: Math.round(price * 100) / 100,
      expiry: sDays > 0 ? C.addDays(C.todayStr(), sDays) : '',
    });
  }
  return out.slice(0, 25);
}

/**
 * Classifies OCR text from ANY household photo (bill, receipt, medicine strip, food pack, pet bill, note)
 * and returns a structured, editable preview with smart destination + historical assignee + family backup.
 */
export function analyzeScannedText(rawText) {
  const clean = B.stripPiiForScan(rawText || '');
  const lines = clean.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const low = clean.toLowerCase();

  if (!lines.length) {
    return {
      kind: 'empty',
      dest: 'misc',
      destLabel: t('Quick Reminder'),
      tone: 'lav',
      emoji: '🔔',
      title: '',
      subtitle: t('No readable text detected — try better lighting or type/edit below.'),
      cleanText: '',
      items: [],
      amount: null,
      date: C.todayStr(),
      store: '',
      strength: '',
      weight: '',
      petMatch: null,
      assignee: B.suggestAssignee('', 'misc'),
      familyBackup: true,
    };
  }

  // 1. Detect store or known biller
  let store = KNOWN_STORES.find((s) => low.includes(s.toLowerCase())) || '';
  let billerHit = KNOWN_BILLERS.find(([k]) => low.includes(k.toLowerCase())) || null;

  // 2. Extract totals, due dates, expiry dates, weights, strengths
  const totalAmt =
    extractLabeledAmount(clean, /(?:grand\s*total|net\s*payable|total\s*amount\s*due|amount\s*due|amount\s*payable|bill\s*amount|total\s*due|total\s*amt|total)\s*[:=\-]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i)
    || extractLabeledAmount(clean, /(?:mrp|price)\s*[:=\-]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i);

  const dueDate = extractDateNear(clean, /(?:due\s*date|pay\s*by|last\s*date|payment\s*due|before)\b/i);
  const expDate = extractDateNear(clean, /(?:exp(?:iry)?\.?\s*(?:date)?|use\s*by|best\s*before)\b/i);
  const billDate = extractDateNear(clean, /(?:bill\s*date|invoice\s*date|date)\b/i) || C.todayStr();
  const receiptItems = extractReceiptItems(lines);

  const strMatch = clean.match(/\b(\d{1,4}(?:\.\d+)?\s*(?:mg|ml|mcg|iu|gm))\b/i);
  const wtMatch = clean.match(/\b(\d{1,4}(?:\.\d+)?\s*(?:kg|g|gm|gms|ml|l|ltr|litre|pcs|pack))\b/i);

  // 3. Score candidate document types
  const isFinance = !!(billerHit?.[2] === 'finance' || /\b(credit\s*card|statement|minimum\s*amount\s*due|total\s*amount\s*due|emi|loan\s*account|installment|policy\s*no|premium\s*due)\b/i.test(low));
  const isUtilityBill = !!(billerHit?.[2] === 'bill' || /\b(electricity|power\s*bill|consumer\s*no|meter\s*no|units\s*consumed|broadband|postpaid|wifi|society\s*maintenance|water\s*bill|gas\s*bill|bill\s*due|due\s*date)\b/i.test(low));
  const isPet = /\b(veterinary|vet\s*clinic|pet\s*clinic|dog|puppy|cat|kitten|rabies|dhpp|deworm|pedigree|whiskas|royal\s*canin|drools|grooming)\b/i.test(low);
  const isMed = /\b(tablet|tablets|capsule|capsules|syrup|drops|suspension|ointment|inhaler|dosage|rx\b|pharma|pharmacy|medical\s*store|chemist|composition|schedule\s*h|ip\s*\d|mg\b|mcg\b)\b/i.test(low) || !!strMatch;
  const isFoodPack = !!(expDate && /\b(best\s*before|use\s*by|fssai|net\s*wt|net\s*weight|ingredients|nutritional|mfg|pkd|packed\s*on)\b/i.test(low));
  const isGroceryReceipt = receiptItems.length >= 2 || (!!store && !/pharmacy|medplus|1mg|pharmeasy|netmeds/i.test(store) && (receiptItems.length >= 1 || totalAmt != null));

  let dest = 'misc', destLabel = t('Quick Reminder'), tone = 'lav', emoji = '🔔', title = '', subtitle = '', date = billDate, amount = totalAmt;
  let petMatch = null;
  const pets = C.petList();

  if (isPet) {
    petMatch = pets.find((p) => low.includes(p.name.toLowerCase())) || pets[0] || null;
    const isSupply = receiptItems.length > 0 || /\b(food|biscuit|treat|kibble|pedigree|whiskas|litter|toy|shampoo)\b/i.test(low);
    dest = isSupply ? 'pet_buy' : 'pet';
    destLabel = petMatch ? `${isSupply ? t('Pet Supply') : t('Pet Care')} · ${petMatch.name}` : t('Pet Care');
    tone = 'teal';
    emoji = petMatch ? C.petSpeciesInfo(petMatch.species)[2] : '🐾';
    title = lines.find((l) => l.length >= 3 && !/^\d+$/.test(l))?.slice(0, 55) || t('Pet vet / care');
    date = dueDate || expDate || billDate;
    subtitle = [petMatch ? petMatch.name : '', amount ? C.money(amount) : '', date ? C.fmtDate(date) : ''].filter(Boolean).join(' · ');
  } else if (isFinance) {
    dest = 'finance';
    destLabel = t('Finances & EMIs');
    tone = 'amber';
    emoji = '💳';
    title = billerHit ? billerHit[1] : (lines.find((l) => /card|bank|emi|loan|insurance|lic/i.test(l)) || lines[0]).slice(0, 55);
    date = dueDate || C.addDays(C.todayStr(), 5);
    subtitle = [amount ? C.money(amount) : t('Enter amount'), dueDate ? `${t('Due')} ${C.fmtDate(dueDate)}` : t('Check due date')].join(' · ');
  } else if (isUtilityBill) {
    dest = 'bill';
    destLabel = t('Bills');
    tone = 'amber';
    emoji = '⚡';
    title = billerHit ? billerHit[1] : (lines.find((l) => /electric|power|wifi|internet|broadband|gas|water|rent|maintenance|bill/i.test(l)) || lines[0]).slice(0, 55);
    date = dueDate || C.addDays(C.todayStr(), 5);
    subtitle = [amount ? C.money(amount) : t('Enter amount'), dueDate ? `${t('Due')} ${C.fmtDate(dueDate)}` : t('Check due date')].join(' · ');
  } else if (isGroceryReceipt) {
    dest = 'grocery_spend';
    destLabel = t('Monthly Spend + Food Expiry');
    tone = 'green';
    emoji = '🧾';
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
    tone = 'rose';
    emoji = '💊';
    const medLine = lines.find((l) => /[A-Za-z]{3,}/.test(l) && !/^(mfg|exp|batch|b\.no|mrp|keep|store|schedule|warning|dosage|composition|for\s+external)/i.test(l)) || lines[0];
    title = medLine.replace(/\b\d{1,4}\s*(?:mg|ml|mcg|iu)\b/ig, '').trim().slice(0, 48) || medLine.slice(0, 48);
    date = expDate || '';
    subtitle = [strMatch ? strMatch[1] : '', expDate ? `${t('Exp')} ${C.fmtDate(expDate)}` : '', amount ? C.money(amount) : ''].filter(Boolean).join(' · ') || t('Detected medicine strip / Rx');
  } else if (isFoodPack) {
    dest = 'food_label';
    destLabel = t('Food Expiry');
    tone = 'green';
    emoji = '🥗';
    const nameLine = lines.find((l) => /[A-Za-z]{3,}/.test(l) && !/^(mfg|exp|pkd|best|use|mrp|net|fssai|batch|lot)/i.test(l)) || lines[0];
    title = nameLine.slice(0, 48);
    date = expDate;
    subtitle = [expDate ? `${t('Exp')} ${C.fmtDate(expDate)}` : '', wtMatch ? wtMatch[1] : '', amount ? C.money(amount) : ''].filter(Boolean).join(' · ');
  } else {
    // Fallback to Smart Add text classifier on the first clean line
    const firstLine = lines.find((l) => l.length >= 3) || lines[0];
    const cls = B.classifySmartInput(firstLine);
    dest = cls?.dest || 'misc';
    destLabel = cls?.destLabel || t('Quick Reminder');
    tone = cls?.tone || 'lav';
    emoji = cls?.emoji || '🔔';
    title = cls?.title || firstLine.slice(0, 60);
    date = dueDate || expDate || cls?.date || C.todayStr();
    subtitle = [amount ? C.money(amount) : '', date ? C.fmtDate(date) : '', t('Review & pick destination')].filter(Boolean).join(' · ');
  }

  const assignee = B.suggestAssignee(title, dest === 'grocery_spend' || dest === 'food_label' ? 'grocery' : dest);
  return {
    kind: dest,
    dest,
    destLabel,
    tone,
    emoji,
    title,
    subtitle,
    cleanText: clean,
    items: receiptItems,
    amount,
    date,
    expDate,
    store,
    strength: strMatch ? strMatch[1] : '',
    weight: wtMatch ? wtMatch[1] : '',
    petMatch,
    assignee,
    familyBackup: assignee?.familyBackup ?? true,
  };
}
