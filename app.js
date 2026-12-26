// ============================================================
//  วงล้อส่วนลด — app.js (Minimal Premium Edition)
//  UI/UX ใหม่ทั้งหมด · โครง backend / LIFF / cache / history / ลอจิกเกม คงเดิม
//  สถานะหน้าจอควบคุมผ่าน data-state บน #revealCard: PRP_OK
//  loading | idle | play | result | empty | error
// ============================================================

const GAS_URL = 'https://script.google.com/macros/s/AKfycbw6QhU3fUwvVO5UdG3qNKRLa4cdx9AIcW9IiJwm65TxfAtwHhsXK--2PG2dXsjWCkJ8/exec';
const LIFF_ID = '2004478373-pUgVSZTj';

// milestone → ชื่อคูปอง — ลำดับนี้คือลำดับที่ stock queue จะเปิดก่อน-หลัง
const LB_CONFIG = [
  { milestone: 7,  name: 'กล่อง 7 วัน',  tier: 'silver' },
  { milestone: 14, name: 'กล่อง 14 วัน', tier: 'gold'   },
  { milestone: 21, name: 'กล่อง 21 วัน', tier: 'plat'   },
  { milestone: 28, name: 'กล่อง 28 วัน', tier: 'legend' },
];
const TIER_COLORS = { silver:'#7F93AD', gold:'#B38A38', plat:'#8574B5', legend:'#B5505E', paid:'#3F98A8' };

const stockLabels = {
  "7": "เช็คอินครบ 7 วัน", "14": "เช็คอินครบ 14 วัน", "21": "เช็คอินครบ 21 วัน", "28": "เช็คอินครบ 28 วัน",
  "PAID": "ชำระบิลตรงเวลา"
};

const REDUCED_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

let liffReady   = false;
let liffProfile = null;
let currentRoomNo = null;
let currentTierLabel = null;

// ============================================================
//  THEME — สี tier ของผู้เช่า (โทนหม่น ใช้เป็นสีเน้นเท่านั้น)
//  pas/pas2 = พื้นหลังการ์ด (พาสเทล) · ink = ตัวอักษรบนพาสเทล · accent = แถบ/จุด/วงแหวน · tint = พื้นส่วนล่างตั๋ว
// ============================================================
const THEME = {
  "Member":   { deep:"#25453A", accent:"#4E8F78", tint:"#EAF3EF", line:"#C5DDD3", ink:"#2F6553", pas:"#CFE9DE", pas2:"#A9D6C4", a1:"#3CB88F", a2:"#1F8A66", a3:"#0C5740" },
  "Silver":   { deep:"#2D3B52", accent:"#6F86A6", tint:"#ECF0F6", line:"#CAD5E4", ink:"#3D5677", pas:"#D6E2F1", pas2:"#B4C8E2", a1:"#6B97E0", a2:"#3A66B5", a3:"#1B3B7E" },
  "Gold":     { deep:"#5A4419", accent:"#B38A38", tint:"#F6F0E2", line:"#E3D2A8", ink:"#7A5C1D", pas:"#F6E6BE", pas2:"#EBCF8E", a1:"#F7BE2E", a2:"#CC8A08", a3:"#84540A" },
  "Platinum": { deep:"#3E3563", accent:"#8574B5", tint:"#F0EDF7", line:"#D8D0EA", ink:"#56478A", pas:"#E0D9F3", pas2:"#C6BBE8", a1:"#A275EA", a2:"#7440C2", a3:"#451F8A" },
  "Diamond":  { deep:"#1F4A54", accent:"#3F98A8", tint:"#E7F3F5", line:"#BFDFE4", ink:"#1F6572", pas:"#CBE9EE", pas2:"#A3D3DC", a1:"#1DBFD8", a2:"#0E8CA3", a3:"#095A6B" },
  "Legend":   { deep:"#5C2530", accent:"#B5505E", tint:"#F8ECEE", line:"#E8C6CB", ink:"#86303C", pas:"#F5D5DA", pas2:"#EAB0BA", a1:"#EE4D68", a2:"#C21F3E", a3:"#7A0E26" },
  "Founder":  { deep:"#5C3A1E", accent:"#B8763E", tint:"#FDF6EC", line:"#D9B382", ink:"#8A4B1F", pas:"#F3DDBF", pas2:"#E4C193", a1:"#F29A41", a2:"#C46A18", a3:"#7A3B0A" },
};
function applyTier(tierLabel) {
  const t = THEME[tierLabel] || THEME["Member"];
  const s = document.documentElement.style;
  s.setProperty('--tier', t.accent);
  s.setProperty('--tier-deep', t.deep);
  s.setProperty('--tier-soft', t.tint);
  s.setProperty('--tier-line', t.line);
  s.setProperty('--tier-ink', t.ink);
  s.setProperty('--pas', t.pas);
  s.setProperty('--pas2', t.pas2);
  s.setProperty('--pin', t.ink);
  // สีตัวเลขรางวัลบนตั๋ว: ชุด 3 เฉดสดของแต่ละระดับ (สว่าง / กลาง / เข้ม)
  s.setProperty('--amt-1', t.a1);
  s.setProperty('--amt-2', t.a2);
  s.setProperty('--amt-3', t.a3);
  s.setProperty('--amt-sh', t.a3 + '44');
  s.setProperty('--tier-glow', t.accent + '38');
  s.setProperty('--tier-glow-2', t.accent + '1A');
  if (wheelCtx && wheelValues.length) drawWheel();
}

// หน้าวงล้อแยกตามกล่อง: ทุกช่อง = รางวัลจริงของกล่องนั้น (ไม่มีตัวล่อ) กล่องละ 12 ช่อง
// รางวัลธรรมดาซ้ำ 2 ช่อง · รางวัลหายาก/Jackpot ช่องเดียว (ตรงกับโอกาสจริง) · ช่องสีทอง = ค่าสูงสุดของหน้านั้น
// กล่อง PAID มี 100 = Jackpot (สุ่มในฟังก์ชัน open_loot_box) · แก้ตาราง loot_box แล้วต้องแก้รายการนี้ให้ตรงด้วย
const JACKPOT_AMOUNT = 100;
const BOX_FACES = {
  '7':    [5, 5, 7, 7, 10, 10, 12, 12, 15, 15, 18, 20],
  '14':   [5, 5, 8, 8, 10, 10, 15, 15, 20, 20, 25, 30],
  '21':   [10, 10, 12, 12, 15, 15, 18, 18, 20, 20, 25, 35],
  '28':   [10, 10, 15, 15, 20, 20, 25, 25, 30, 30, 40, 50],
  'PAID': [10, 10, 15, 15, 20, 20, 20, 30, 30, 40, 50, 100]
};
const faceFor = key => BOX_FACES[String(key)] || BOX_FACES['7'];

// ============================================================
//  CACHE (sessionStorage) — stale-while-revalidate
//  โชว์ผลล่าสุดทันทีตอนเปิดแอปรอบถัดไป แล้วค่อยทับด้วยของจริงจาก backend
// ============================================================
const CACHE_MAX_AGE_MS = 30 * 60 * 1000; // เก่าเกิน 30 นาทีไม่ใช้

function cacheKey(mode, param) {
  return `gacha_cache_${mode}_${param}`;
}

function saveCacheSnapshot(result) {
  try {
    if (!bootMode || !bootParam) return;
    sessionStorage.setItem(
      cacheKey(bootMode, bootParam),
      JSON.stringify({ result, ts: Date.now() })
    );
  } catch (e) {
    // sessionStorage อาจเต็ม/ถูกบล็อก (private mode ฯลฯ) — ไม่ critical ข้ามไปเฉยๆ
  }
}

function clearCacheSnapshot() {
  try { if (bootMode && bootParam) sessionStorage.removeItem(cacheKey(bootMode, bootParam)); } catch (e) {}
}

function tryRenderFromCache(mode, param) {
  try {
    const raw = sessionStorage.getItem(cacheKey(mode, param));
    if (!raw) return false;
    const { result, ts } = JSON.parse(raw);
    if (!result || Date.now() - ts > CACHE_MAX_AGE_MS) return false;
    applyRoomData(result);
    renderStateUI(); // ปุ่มเริ่มยังซ่อนอยู่ จนกว่าข้อมูลจริงจะมา (busy = true)
    instruction.textContent = "กำลังอัปเดตข้อมูลล่าสุด...";
    removeBootMask();
    return true;
  } catch (e) {
    return false;
  }
}

async function callGAS(action, params = {}, timeoutMs = 10000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);

  try {
    const res = await fetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action, ...params }),
      signal: ctrl.signal
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const text = await res.text();

    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error('Backend ส่งข้อมูลไม่ใช่ JSON');
    }
  } finally {
    clearTimeout(t);
  }
}

// ============================================================
//  DOM refs
// ============================================================
const revealCard    = document.getElementById('revealCard');   // .app — ถือ data-state
const instruction   = document.getElementById('instruction');
const stockCount    = document.getElementById('stockCount');
const retryBtn      = document.getElementById('retryBtn');
const respinBtn     = document.getElementById('respinBtn');
const respinSheet   = document.getElementById('respinSheet');
const claimRow      = document.getElementById('claimRow');
const cabRoomBadge  = document.getElementById('cabRoomBadge');
const emptyCard     = document.getElementById('emptyCard');
const screenFlash   = document.getElementById('screenFlash');
const confettiLayer = document.getElementById('confettiLayer');
const toastEl       = document.getElementById('toast');

const board       = document.getElementById('board');
const titleText   = document.getElementById('titleText');
const hint        = document.getElementById('hint');
const ticket      = document.getElementById('ticket');
const ticketAmt   = document.getElementById('ticketAmount');
const ticketTier  = document.getElementById('ticketTier');
const ticketDesc  = document.getElementById('ticketDesc');
const claimBtn    = document.getElementById('claimBtn');
const startBtn    = document.getElementById('startBtn');
const helperBtn   = document.getElementById('helperBtn');
const helperSheet = document.getElementById('helperSheet');
const bgm         = document.getElementById('bgm');
const btnMusic    = document.getElementById('btn-music');
const wheelCanvas  = document.getElementById('wheelCanvas');
const wheelPointerEl = document.querySelector('.wheel-pointer');
const wheelCtx     = wheelCanvas.getContext('2d');

// stock = milestone keys (string) ที่มีคูปองเปิดได้จริงตอนนี้ เรียงตามลำดับที่จะเปิด
// lootTokens = { "7": token, "PAID": token, ... } token จริงจาก backend สำหรับแต่ละ milestone
let stock = [];
let lootTokens = {};
let busy = true;        // true จนกว่าจะโหลดข้อมูลจริงเสร็จ / กำลังเล่นรอบอยู่
let loadFailed = false; // โหลดข้อมูลล่าสุดล้มเหลว (ใช้คงสถานะ error ไว้ ไม่ให้ถูกทับด้วยข้อมูลเก่า)
let manualRetryCount = 0; // จำนวนครั้งที่ผู้ใช้กด "ลองอีกที" แล้วยังพลาดซ้ำ — ใช้แนะนำให้เปิดลิงก์ใหม่หลังลองหลายครั้งไม่สำเร็จ

// ============================================================
//  UI helpers
// ============================================================
function setState(s) { revealCard.dataset.state = s; if (s !== 'play' && wheelPointerEl) wheelPointerEl.style.transform = ''; }

// เดิมใช้ไฮไลต์แถบขั้นตอน (หมุน/เฉลย) — เอาแถบออกแล้วเพราะเห็นผลตอนวงล้อหยุดอยู่แล้ว
// เก็บฟังก์ชันไว้เป็นจุดเรียกเปล่าๆ กันโค้ดจุดอื่นที่ยังเรียก setPhase(...) พัง
function setPhase(_n) {}

function setTitle(text) {
  if (titleText.textContent === text) return;
  titleText.textContent = text;
  titleText.classList.remove('swap');
  void titleText.offsetWidth;
  titleText.classList.add('swap');
}
function setHint(text) { hint.textContent = text; }

let toastTimer = null;
function showToast(msg, type = 'success', duration = 3000) {
  toastEl.textContent = msg;
  toastEl.className = 'toast ' + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.className = 'toast'; }, duration);
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
}

function showError(msg, retryable = false) {
  loadFailed = true;
  setState('error');
  setPhase(0);
  setTitle('ไม่สามารถเชื่อมต่อได้');
  // ลองใหม่ด้วยตัวเองไม่ได้ผลติดต่อกันหลายครั้ง — session อาจหมดอายุ แนะนำให้เปิดลิงก์ใหม่แทน
  const hintText = manualRetryCount >= 2
    ? `${msg} ลองหลายครั้งแล้วยังไม่สำเร็จ กรุณาปิดหน้านี้แล้วเปิดลิงก์ใหม่อีกครั้ง`
    : msg;
  setHint(hintText);
  instruction.textContent = '';
  stockCount.textContent = '–';
  startBtn.classList.add('hide');
  showEmptySlots();
  retryBtn.style.display = retryable ? 'block' : 'none';
}

// ============================================================
//  LIFF
// ============================================================
async function initLiff() {
  if (liffReady && liffProfile) return;   // เรียกซ้ำตอนกดลองใหม่ ไม่ต้อง init ซ้ำ
  try {
    await liff.init({ liffId: LIFF_ID, withLoginOnExternalBrowser: true });
    liffReady = true;
    if (!liff.isLoggedIn()) { liff.login({ redirectUri: location.href }); return; }
    liffProfile = await liff.getProfile();
  } catch (e) {
    console.warn('LIFF init failed:', e);
    liffReady = false;
  }
}

// ============================================================
//  ชื่อคูปอง / ข้อความประกอบ
// ============================================================
function boxNameFor(milestone) {
  if (String(milestone) === 'PAID') return 'กล่องชำระบิลตรงเวลา';
  const cfg = LB_CONFIG.find(c => c.milestone === Number(milestone));
  return cfg ? cfg.name : 'Special';
}
function couponSummary(milestone) {
  const reason = stockLabels[String(milestone)];
  const via = /^(เช็คอิน|ชำระ)/.test(reason || '') ? 'จากการ' : 'จาก';
  return reason ? `สิทธิ์${via}${reason}` : `สิทธิ์ ${boxNameFor(milestone)}`;
}

function updateStockCount() {
  stockCount.textContent = stock.length;
}

// วาดหน้า idle / empty ตาม stock (ไม่แตะปุ่ม)
function renderStateUI() {
  setPhase(0);
  if (stock.length > 0) {
    setState('idle');
    hideEmptyCard();
    setTitle('พร้อมลุ้นรางวัลแล้ว');
    setHint(couponSummary(stock[0]));
    buildIdlePreview();
  } else {
    setState('empty');
    setTitle('ขณะนี้ไม่มีสิทธิ์ลุ้นรางวัล');
    setHint('สิทธิ์ใหม่จะปรากฏเมื่อเช็คอินครบตามเกณฑ์ หรือชำระบิลตรงเวลา');
    showEmptySlots();
    loadEmptyCard();
  }
}


// ============================================================
//  ตัวช่วยก่อนลุ้น (จ่ายด้วยแต้มเช็คอิน) — เลือกได้ 1 ตัวต่อกล่อง ฝั่ง backend ตัดสินราคา/สิทธิ์/แต้มทั้งหมด
//  ฝั่งนี้แค่ถามตัวเลือก (helperInfo) แล้วส่งชื่อตัวช่วยไปพร้อมคำขอเปิดกล่อง (openLootBox + helper)
// ============================================================
// g = เกรดตัวช่วย (S สูงสุด · A+ · A · B+ · B · C) เรียงตามส่วนลดที่เพิ่มเฉลี่ย โดยตัวเกรดสูงตั้งให้เจอน้อยกว่าและแลกแพงกว่า (น้ำหนัก/ราคาใน helper_config)  '?' = MYSTERY (สุ่มข้ามเกรด)
const HELPER_META = {
  safem: { name: 'SAFE-', g: 'C', short: 'SAFE-', desc: 'มีโอกาส 30% ที่จะป้องกันการได้รับส่วนลดต่ำที่สุด' },
  nudge: { name: 'NUDGE', g: 'C', short: 'NUDGE', desc: 'มีโอกาส 25% ที่จะเพิ่มส่วนลดขึ้น 1 ระดับ' },
  coin:  { name: 'COIN TWIN', g: 'C', short: 'COIN TWIN', desc: 'มีโอกาส 30% ที่จะสุ่มเพิ่มอีก 1 ครั้ง และเลือกส่วนลดที่มีมูลค่าสูงกว่า' },
  boost: { name: 'BOOSTER', g: 'C', short: 'BOOSTER', desc: 'เพิ่มโอกาสได้รับส่วนลดมูลค่าสูงขึ้นเล็กน้อย' },
  floor: { name: 'SAFE+', g: 'B',   short: 'SAFE+',   desc: 'ป้องกันการได้รับส่วนลดระดับต่ำที่สุดของกล่อง' },
  up:    { name: 'UPGRADE', g: 'A+', short: 'UPGRADE', desc: 'เพิ่มโอกาสได้รับส่วนลดจากกล่องระดับถัดไป' },
  two:   { name: 'TWIN', g: 'B',   short: 'TWIN',    desc: 'สุ่ม 2 ครั้ง และเลือกส่วนลดที่มีมูลค่าสูงกว่า' },
  triple:{ name: 'TRIPLE', g: 'A',  short: 'TRIPLE',  desc: 'สุ่ม 3 ครั้ง และเลือกส่วนลดที่มีมูลค่าสูงที่สุด' },
  magnet:{ name: 'MAGNET', g: 'B+',  short: 'MAGNET',  desc: 'เพิ่มโอกาสได้รับส่วนลดมูลค่าสูงของกล่อง' },
  vip:   { name: 'LEGEND TOUCH', g: 'B+', short: 'LEGEND', desc: 'สุ่มส่วนลด 1 ครั้ง ด้วยอัตราการสุ่มของสมาชิกระดับ Legend' },
  comeback: { name: 'COMEBACK', g: 'C', short: 'COMEBACK', desc: 'สุ่มส่วนลดใหม่อีก 1 ครั้ง เมื่อได้รับส่วนลดต่ำที่สุด' },
  safe2: { name: 'SAFE++', g: 'S', short: 'SAFE++', desc: 'ป้องกันการได้รับส่วนลด 2 ระดับที่ต่ำที่สุดของกล่อง' },
  crown: { name: 'CROWN TOUCH', g: 'A', short: 'CROWN', desc: 'เพิ่มส่วนลดที่ได้รับขึ้น 1 ระดับ' },
  wind:  { name: 'SECOND WIND', g: 'B+', short: 'WIND', desc: 'ปรับส่วนลดขึ้นเป็นระดับค่ากลาง เมื่อผลการสุ่มต่ำกว่าระดับดังกล่าว' },
  allin: { name: 'ALL-IN', g: 'B', short: 'ALL-IN', desc: 'สุ่มเลือกระหว่างส่วนลดต่ำสุดและสูงสุด ด้วยโอกาส 50%' },
  x2:    { name: 'X2', g: 'SSS', short: 'X2', desc: 'เพิ่มส่วนลดที่ได้รับเป็น 2 เท่า' },
  royal: { name: 'ROYAL DRAW', g: 'S', short: 'ROYAL', desc: 'มีโอกาส 30% ที่จะได้รับส่วนลดสูงสุดของกล่อง และรับประกันส่วนลดไม่ต่ำกว่าระดับค่ากลาง' },
  flip:  { name: 'FLIP X2', g: 'SS', short: 'FLIP X2', desc: 'มีโอกาส 50% ที่จะได้รับส่วนลด 2 เท่าจากผลการสุ่ม' },
  slot:  { name: 'MATCH 3', g: 'SS', short: 'MATCH 3', desc: 'สุ่ม 3 ครั้ง และเลือกส่วนลดที่มีมูลค่าสูงที่สุด หากทั้ง 3 ครั้งได้เท่ากัน รับส่วนลดสูงสุดของกล่อง 2 เท่า' },
  jackshot: { name: 'JACKPOT SHOT', g: 'A', short: 'JACKPOT', desc: 'มีโอกาส 10% ที่จะได้รับส่วนลดสูงสุดของกล่อง 2 เท่า' },
  reverse: { name: 'REVERSE', g: 'A+', short: 'REVERSE', desc: 'เพิ่มโอกาสได้รับส่วนลดมูลค่าสูง และลดโอกาสได้รับส่วนลดมูลค่าต่ำ' },
  warp:  { name: 'WARP', g: 'A+', short: 'WARP', desc: 'เปลี่ยนไปใช้ชุดรางวัลจากกล่องระดับเดียวกันหรือสูงกว่า' },
  lift:  { name: 'LIFT', g: 'C+', short: 'LIFT', desc: 'เพิ่มส่วนลดขึ้น 1 ระดับ เมื่อสุ่มได้ส่วนลดใน 2 ระดับที่ต่ำที่สุด' },
  mystery:  { name: 'MYSTERY', g: '?',  short: 'MYSTERY',  desc: 'สุ่มเลือกตัวช่วยอัตโนมัติ 1 รายการ จากระดับ C ถึง S' }
};
const MYST_NAME = { boost: 'BOOSTER', floor: 'SAFE+', up: 'UPGRADE', two: 'TWIN', triple: 'TRIPLE', magnet: 'MAGNET', comeback: 'COMEBACK' };
let helperData = null;       // { token, points, options:[{key,price,affordable}] }
let helperLoading = null;    // promise ระหว่างโหลด
let helperChoice = null;     // ref ที่เลือกไว้ (หรือ null)
let helperPick = null;       // ref ที่กำลังเลือกในแผ่น (ยังไม่ยืนยัน)
// ref ของตัวเลือก: คูปองตัวช่วยฟรี = 'v<id>' | ตัวช่วยจ่ายแต้ม = key  (ตัวช่วยเดียวกันอาจมีทั้งคูปองและแบบจ่ายแต้ม จึงต้องแยก)
const refOf = (o) => (o.voucher ? 'v' + o.voucher : o.key);
const optByRef = (ref) => (helperData ? helperData.options.find((o) => refOf(o) === ref) : null);
const hasVoucher = () => !!(helperData && helperData.options.some((o) => o.voucher));
const TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
function thDay(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? Number(m[3]) + ' ' + TH_MON[Number(m[2]) - 1] : ''; }

// คูปองตัวช่วยฟรี: ที่มา + วันหมดอายุ (เหลืออีกกี่วัน) — วันนับตามเวลาไทย
function daysLeft(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!m) return 99;
  const today = new Date(Date.now() + 7 * 3600 * 1000);
  const t0 = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - t0) / 86400000);
}
function vouSrcLabel(src) { return src === 'paid' ? 'ฟรี · จ่ายตรงเวลา' : 'ฟรี · ห้องโชคดี'; }
function vouLeftText(iso) {
  const n = daysLeft(iso);
  return n <= 0 ? 'หมดอายุวันนี้' : 'หมดอายุอีก ' + n + ' วัน (' + thDay(iso) + ')';
}

function currentToken() { return stock.length ? lootTokens[stock[0]] : null; }
function currentIsPaid() { return stock.length && stock[0] === 'PAID'; }

function resetHelper() {
  helperChoice = null; helperPick = null; helperData = null; helperLoading = null;
  helperBtn.classList.remove('on');
  document.getElementById('helperBtnText').textContent = 'ตัวช่วย';
  helperSheet.hidden = true;
}

function loadHelperInfo() {
  const token = currentToken();
  if (!token || currentIsPaid()) return Promise.resolve(null);
  if (helperData && helperData.token === token) return Promise.resolve(helperData);
  if (helperLoading) return helperLoading;
  helperLoading = callGAS('helperInfo', { token, tierLabel: currentTierLabel }, 8000)
    .then((r) => {
      helperLoading = null;
      if (r && r.success && r.eligible && Array.isArray(r.options) && r.options.length) {
        helperData = { token, points: Number(r.points) || 0, options: r.options };
      } else {
        helperData = { token, points: Number(r.points) || 0, options: [] };
      }
      syncHelperBtn();
      return helperData;
    })
    .catch(() => { helperLoading = null; return null; });
  return helperLoading;
}

// ปุ่มตัวช่วยโชว์เมื่อปุ่ม "ลุ้นรางวัล" โชว์ (ยกเว้นกล่อง PAID หรือ backend บอกว่าไม่มีตัวช่วย)
function syncHelperBtn() {
  const idle = !startBtn.classList.contains('hide');
  const noOpt = helperData && helperData.options.length === 0;
  helperBtn.style.display = (idle && !currentIsPaid() && !noOpt) ? '' : 'none';
  if (idle && !currentIsPaid()) loadHelperInfo();
  updateHelperHints();
}

// คำแนะนำตัวช่วย (แสดงเฉพาะเมื่อมีตัวช่วยที่แต้มพอซื้อได้อย่างน้อย 1 ตัว และไม่ใช่กล่อง PAID)
//  - ทุกครั้งที่ขึ้นกล่องใบใหม่: ฟองแนะนำ 9 วินาที (กด ✕ ปิดเองได้) + ปุ่มตัวช่วยเรืองจนกว่าจะเปิดดู
//  - ไม่จำค่าใดๆ ในเครื่องผู้ใช้ (ไม่ใช้ localStorage) และฟองลอยเหนือปุ่ม ไม่กินพื้นที่ วงล้อจึงไม่ขยับ/ไม่เล็กลง
let helperTipTimer = null;
let helperTipToken = null;     // token ของกล่องที่ฟองเคยขึ้นแล้ว (กันขึ้นซ้ำในกล่องใบเดิม)
let helperOpenedToken = null;  // token ของกล่องที่ผู้ใช้เปิดดูตัวช่วยแล้ว (เลิกเรืองปุ่ม)
const helperTipEl = document.getElementById('helperTip');
const helperTipTxt = helperTipEl.querySelector('span');
const HELPER_TIP_DEFAULT = helperTipTxt.textContent;
function hideHelperTip() {
  clearTimeout(helperTipTimer);
  helperTipEl.hidden = true;
}
function updateHelperHints() {
  const idle = !startBtn.classList.contains('hide');
  const tk = currentToken();
  const ok = idle && !currentIsPaid() && helperData && helperData.token === tk &&
             helperData.options.some((o) => o.affordable);
  if (!ok) {
    helperBtn.classList.remove('nudge');
    hideHelperTip();
    return;
  }
  if (helperTipToken !== tk) {
    helperTipToken = tk;
    const vo = helperData.options.find((o) => o.voucher);   // มีคูปองตัวช่วยฟรี: ฟองบอกวันหมดอายุ (ไม่บอกชื่อตัวช่วย)
    helperTipTxt.textContent = vo ? 'คุณมีตัวช่วยฟรี หมดอายุ ' + thDay(vo.expires) : HELPER_TIP_DEFAULT;
    helperTipEl.hidden = false;
    clearTimeout(helperTipTimer);
    helperTipTimer = setTimeout(hideHelperTip, 9000);
  }
  helperBtn.classList.toggle('nudge', helperOpenedToken !== tk);
}
document.getElementById('helperTipX').addEventListener('click', hideHelperTip);
new MutationObserver(syncHelperBtn).observe(startBtn, { attributes: true, attributeFilter: ['class'] });

// เริ่มดึงตัวช่วยของกล่องใบถัดไปทันทีที่ backend ตอบว่าเปิดกล่องสำเร็จ (แต้มถูกหักแล้ว) — ระหว่างที่วงล้อยังหมุนไปหยุดอยู่
// พอถึงตาใบถัดไป ข้อมูลมาถึงตั้งนานแล้ว กดตัวช่วยจึงขึ้นทันที
let pendingHint = null;      // ข้อความใต้หัวข้อตอนขึ้นผล (ตัวช่วย TWIN/UPGRADE บอกผลที่เกิดขึ้น)
function setHelperHint(res, fromMilestone) {
  pendingHint = null;
  if (!res || !res.success || res.already) return;
  const amt = Number(res.discount_amount) || 0;
  if (res.helper_used === 'two' && res.draws) {
    const p = String(res.draws).split(',').map(Number);
    if (p.length === 2 && p[0] !== p[1]) pendingHint = `TWIN ได้ ${p[0]} กับ ${p[1]} บาท เลือก ${amt} บาท`;
    else if (p.length === 2) pendingHint = `TWIN ได้ ${amt} บาททั้งสองครั้ง เลือก ${amt} บาท`;
  } else if (res.helper_used === 'triple' && res.draws) {
    const p = String(res.draws).split(',').map(Number);
    if (p.length === 3) pendingHint = `TRIPLE ได้ ${p.join(' กับ ')} บาท เลือก ${amt} บาท`;
  } else if (res.helper_used === 'up') {
    const n = NEXT_BOX[fromMilestone];
    if (n) pendingHint = `UPGRADE ลุ้นด้วยรางวัลของกล่อง ${n} วัน`;
  } else if (res.helper_used === 'x2' && res.draws) {
    pendingHint = `X2 วงล้อได้ ${Number(res.draws)} บาท คูณ 2 เป็น ${amt} บาท`;
  } else if (res.helper_used === 'flip' && res.draws) {
    const base = Number(res.draws);
    pendingHint = amt > base ? `FLIP X2 ลุ้นได้! วงล้อได้ ${base} บาท คูณ 2 เป็น ${amt} บาท` : `FLIP X2 รอบนี้ไม่ได้คูณ ได้ ${amt} บาทตามปกติ`;
  } else if (res.helper_used === 'jackshot' && res.draws) {
    const base = Number(res.draws);
    pendingHint = amt > base ? `JACKPOT SHOT โดน! ก้อนสูงสุด ${base} บาท คูณ 2 เป็น ${amt} บาท` : `JACKPOT SHOT รอบนี้ไม่โดน ได้ ${amt} บาทตามปกติ`;
  } else if (res.helper_used === 'slot' && res.draws) {
    const cut = String(res.draws).indexOf('|');
    const p = String(res.draws).slice(0, cut < 0 ? undefined : cut).split(',').map(Number);
    const land = cut < 0 ? amt : Number(String(res.draws).slice(cut + 1));
    if (p.length === 3 && amt > land) pendingHint = `MATCH 3 ออก ${p[0]} ทั้ง 3 ครั้ง! ได้ก้อนสูงสุด ${land} บาท คูณ 2 เป็น ${amt} บาท`;
    else if (p.length === 3) pendingHint = `MATCH 3 ได้ ${p.join(' กับ ')} บาท เลือก ${amt} บาท`;
  } else if (res.helper_used === 'reverse') {
    pendingHint = `REVERSE กลับด้านโอกาสของกล่องแล้ว ได้ ${amt} บาท`;
  } else if (res.helper_used === 'warp' && /^from \d+$/.test(String(res.draws || ''))) {
    const n = String(res.draws).slice(5);
    pendingHint = String(n) === String(fromMilestone) ? `WARP สุ่มแล้วยังอยู่กล่อง ${n} วัน` : `WARP กระโดดไปใช้รางวัลของกล่อง ${n} วัน`;
  } else if (res.helper_used === 'safem') {
    const d = String(res.draws || '');
    pendingHint = d === 'save' ? 'SAFE- ติด! กันไม่ให้ได้ส่วนลดต่ำสุด ได้ ' + amt + ' บาท' : d === 'miss' ? 'SAFE- รอบนี้ไม่ติด ได้ ' + amt + ' บาท' : 'SAFE- ไม่ได้ส่วนลดต่ำสุด ได้ ' + amt + ' บาท ตามปกติ';
  } else if (res.helper_used === 'nudge') {
    const d = String(res.draws || '');
    pendingHint = (d === 'up' || d === 'top') ? 'NUDGE ติด! ส่วนลดขยับขึ้น 1 ระดับ ได้ ' + amt + ' บาท' : 'NUDGE รอบนี้ไม่ขยับ ได้ ' + amt + ' บาท';
  } else if (res.helper_used === 'coin') {
    const m = String(res.draws || '').match(/^(hit|miss):(\d+)(?:,(\d+))?/);
    if (m && m[1] === 'hit' && m[3] !== undefined) pendingHint = m[2] === m[3] ? 'COIN TWIN ติด! ได้ ' + amt + ' บาททั้งสองครั้ง' : 'COIN TWIN ติด! ได้ ' + m[2] + ' กับ ' + m[3] + ' บาท เลือก ' + amt + ' บาท';
    else pendingHint = 'COIN TWIN รอบนี้ไม่ติด ได้ ' + amt + ' บาท';
  } else if (res.helper_used === 'vip') {
    pendingHint = 'LEGEND TOUCH ลุ้นด้วยสิทธิ์ระดับ Legend';
  } else if (res.helper_used === 'comeback') {
    pendingHint = comebackHint(res.draws);
  } else if (res.helper_used === 'mystery' && res.draws) {
    const cut = String(res.draws).indexOf('|');
    const eff = cut < 0 ? String(res.draws) : String(res.draws).slice(0, cut);
    const sub = cut < 0 ? '' : String(res.draws).slice(cut + 1);
    const nm = MYST_NAME[eff] || eff;
    const p = sub.split(',').map(Number);
    let more = '';
    if (eff === 'two' && p.length === 2) more = p[0] !== p[1] ? ` · ได้ ${p[0]} กับ ${p[1]} บาท เลือก ${amt} บาท` : ` · ได้ ${amt} บาททั้งสองครั้ง`;
    else if (eff === 'triple' && p.length === 3) more = ` · ได้ ${p.join(' กับ ')} บาท เลือก ${amt} บาท`;
    else if (eff === 'up' && /^from \d+$/.test(sub)) more = ` · ลุ้นด้วยรางวัลของกล่อง ${sub.slice(5)} วัน`;
    else if (eff === 'comeback') more = comebackHint(sub).replace('COMEBACK', ' ·');
    pendingHint = `MYSTERY สุ่มได้ ${nm}${more}`;
  }
}
function comebackHint(draws) {
  const p = String(draws || '').split(',').map(Number).filter((n) => !isNaN(n));
  if (p.length === 2) return `COMEBACK ได้ต่ำสุด ${p[0]} บาท จึงสุ่มใหม่ ได้ ${p[1]} บาท`;
  if (p.length === 1) return `COMEBACK ได้ ${p[0]} บาท ไม่ต้องสุ่มใหม่`;
  return 'COMEBACK';
}
let helperNext = null;       // { token, p: promise, data }
function prefetchNextHelper() {
  const t2 = stock.length > 1 ? lootTokens[stock[1]] : null;
  if (!t2 || stock[1] === 'PAID') { helperNext = null; return; }
  const slot = { token: t2, data: null };
  slot.p = callGAS('helperInfo', { token: t2, tierLabel: currentTierLabel }, 8000).then((r) => {
    if (r && r.success) {
      slot.data = { token: t2, points: Number(r.points) || 0,
                    options: (r.eligible && Array.isArray(r.options)) ? r.options : [] };
    }
    return slot.data;
  }).catch(() => null);
  helperNext = slot;
}
function adoptNextHelper() {
  const slot = helperNext; helperNext = null;
  helperData = null; helperLoading = null;
  if (slot && slot.token === currentToken()) {
    if (slot.data) { helperData = slot.data; syncHelperBtn(); return; }
    helperLoading = slot.p.then((d) => {
      helperLoading = null;
      if (d) { helperData = d; syncHelperBtn(); }
      return helperData;
    });
    return;
  }
  refreshHelperInfo();
}

// ดึงตัวช่วย/แต้มล่าสุดของกล่องใบถัดไปไว้ล่วงหน้า (หลังเปิดกล่องหรือหลังลุ้นอีกครั้ง แต้มเปลี่ยน) เพื่อให้กดปุ่มตัวช่วยแล้วขึ้นทันที
function refreshHelperInfo() {
  helperData = null; helperLoading = null;
  if (stock.length && stock[0] !== 'PAID') loadHelperInfo();
}

const NEXT_BOX = { '7': '14', '14': '21', '21': '28' };
function upgradeDesc() {
  const n = NEXT_BOX[stock[0]];
  return n ? `ลุ้นด้วยรางวัลของกล่อง ${n} วัน` : HELPER_META.up.desc;
}

// ป้ายเกรด: S ทอง · A/A+ ม่วง (A+ มีขอบทอง) · B/B+ ฟ้า (B+ มีขอบอ่อน) · C เทา · ? รุ้ง (MYSTERY)
function gradeBadge(g) {
  const i = document.createElement('i');
  i.className = 'gr gr-' + (g === '?' ? 'Q' : String(g).replace('+', 'p')) + (String(g).indexOf('+') > 0 ? ' gr-plus' : '');
  i.textContent = g || '';
  i.setAttribute('aria-label', g === '?' ? 'สุ่มข้ามเกรด' : 'เกรด ' + g);
  return i;
}

// รายการ "รู้จักตัวช่วยทั้งหมด" (ข้อความคงที่จาก HELPER_META) — เติมครั้งเดียวตอนโหลดหน้า
(function fillHelperInfo() {
  const ul = document.getElementById('hsInfoList');
  if (!ul) return;
  const GR_ORDER = ['SSS', 'SS', 'S', 'A+', 'A', 'B+', 'B', 'C+', 'C', '?'];   // เรียงตารางตามเกรด
  Object.keys(HELPER_META).sort((x, y) => GR_ORDER.indexOf(HELPER_META[x].g) - GR_ORDER.indexOf(HELPER_META[y].g)).forEach((k) => {
    const li = document.createElement('li');
    li.appendChild(gradeBadge(HELPER_META[k].g));
    const b = document.createElement('b'); b.textContent = HELPER_META[k].name;
    const s = document.createElement('span'); s.textContent = HELPER_META[k].desc;
    li.appendChild(b); li.appendChild(s);
    ul.appendChild(li);
  });
})();

function renderHelperSheet() {
  const d = helperData;
  document.getElementById('hsPoints').textContent = d ? d.points : 0;
  const list = document.getElementById('hsList');
  list.innerHTML = '';
  (d ? d.options : []).forEach((o) => {
    const meta = HELPER_META[o.key]; if (!meta) return;
    const off = !o.affordable;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hs-opt' + (off ? ' off' : '') + (o.voucher ? ' vou' : '') + (helperPick === refOf(o) ? ' sel' : '');
    b.innerHTML = '<span class="hs-radio"></span><span class="hs-txt"><span class="hs-name"></span><span class="hs-desc"></span></span><span class="hs-price"></span>';
    b.querySelector('.hs-name').textContent = meta.name;
    b.querySelector('.hs-name').appendChild(gradeBadge(meta.g));
    b.querySelector('.hs-desc').textContent = off ? 'แต้มไม่พอ' : (o.key === 'up' ? upgradeDesc() : meta.desc);
    if (o.voucher) {   // คูปองตัวช่วยฟรี (ได้จากห้องโชคดีตัวช่วย): ไม่หักแต้ม + บอกวันหมดอายุ
      const exp = document.createElement('span'); exp.className = 'hs-exp' + (daysLeft(o.expires) <= 3 ? ' soon' : ''); exp.textContent = vouSrcLabel(o.source) + ' · ' + vouLeftText(o.expires);
      b.querySelector('.hs-txt').appendChild(exp);
      b.querySelector('.hs-price').textContent = 'ฟรี';
    } else {
      b.querySelector('.hs-price').textContent = o.price + ' แต้ม';
    }
    if (!off) b.addEventListener('click', () => { helperPick = refOf(o); renderHelperSheet(); });
    list.appendChild(b);
  });
  const yes = document.getElementById('hsYes');
  const sel = d && d.options.find((o) => refOf(o) === helperPick);
  yes.disabled = !sel;
  yes.textContent = sel ? (sel.voucher ? 'ยืนยัน · ใช้ตัวช่วยฟรี' : `ยืนยัน · ${sel.price} แต้ม`) : 'เลือกตัวช่วย';
}

helperBtn.addEventListener('click', async () => {
  if (busy) return;
  helperOpenedToken = currentToken();
  helperBtn.classList.remove('nudge');
  hideHelperTip();
  helperPick = helperChoice;
  const token = currentToken();
  if (helperData && helperData.token === token && helperData.options.length) {   // ข้อมูลพร้อมแล้ว: ขึ้นรายการทันที ไม่โชว์ "กำลังโหลด"
    renderHelperSheet();
    helperSheet.hidden = false;
    return;
  }
  helperSheet.hidden = false;
  document.getElementById('hsList').innerHTML = '<p class="hs-sub" style="margin:18px 0">กำลังโหลด...</p>';
  const d = await loadHelperInfo();
  if (!d || !d.options.length) {
    helperSheet.hidden = true;
    showToast(d ? 'ตอนนี้ไม่มีตัวช่วยสำหรับกล่องนี้' : 'โหลดตัวช่วยไม่สำเร็จ กรุณาลองใหม่', 'error', 3000);
    return;
  }
  renderHelperSheet();
});
document.getElementById('hsNo').addEventListener('click', () => {
  helperChoice = null; helperPick = null;
  helperBtn.classList.remove('on');
  document.getElementById('helperBtnText').textContent = 'ตัวช่วย';
  helperSheet.hidden = true;
});
document.getElementById('hsYes').addEventListener('click', () => {
  const o = optByRef(helperPick);
  if (!o) return;
  helperChoice = refOf(o);
  helperBtn.classList.add('on');
  document.getElementById('helperBtnText').textContent = `${HELPER_META[o.key].short} · ${o.voucher ? 'ฟรี' : o.price + ' แต้ม'}`;
  helperSheet.hidden = true;
});
helperSheet.addEventListener('click', (e) => { if (e.target === helperSheet) helperSheet.hidden = true; });

function updateStartState() {
  renderStateUI();
  instruction.textContent = '';
  startBtn.classList.toggle('hide', stock.length === 0);
}

// ============================================================
//  กันไม่ให้ค้างตลอดไปถ้า backend ไม่ตอบเลย
// ============================================================
function withTimeout(promise, ms, fallback) {
  return Promise.race([
    promise,
    new Promise(resolve => setTimeout(() => resolve(fallback), ms))
  ]);
}
const wait = ms => new Promise(r => setTimeout(r, ms));

// ============================================================
//  REVEAL FX
// ============================================================
function spawnConfetti(count) {
  if (REDUCED_MOTION) return;
  const colors = PAL.drops || ['#E8B94A', '#F6D77C', '#C8202E', 'var(--tier)'];
  const shape = PAL.shape;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'confetti-piece';
    const w = 3 + Math.random() * 3;
    const h = w * (2 + Math.random() * 1.5);
    if (shape) { const sz = w * (shape === 'snow' ? 1.8 : shape === 'drop' ? 2.2 : 3.2); p.style.width = sz + 'px'; p.style.height = (shape === 'drop' ? sz * 1.35 : sz) + 'px'; p.classList.add('shape-' + shape); }
    else { p.style.width = w + 'px'; p.style.height = h + 'px'; }
    p.style.left = (Math.random() * 100) + 'vw';
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.animationDuration = (2.6 + Math.random() * 1.6) + 's';
    p.style.animationDelay = (Math.random() * 0.6) + 's';
    confettiLayer.appendChild(p);
    setTimeout(() => p.remove(), 5000);
  }
}

// ---------- Jackpot Celebration ----------
// ฝนเหรียญ/ดาวทอง 3 ระลอก (ไม่ใช้แฟลชเต็มจอ) — ใช้เฉพาะตอนได้ Jackpot
function spawnGoldShower() {
  if (REDUCED_MOTION) return;
  const wave = (n) => {
    for (let i = 0; i < n; i++) {
      const p = document.createElement('div');
      const star = Math.random() < 0.35;
      p.className = 'confetti-piece gold' + (star ? ' star' : '');
      const s = 7 + Math.random() * 7;
      p.style.width = s + 'px'; p.style.height = s + 'px';
      p.style.left = (Math.random() * 100) + 'vw';
      p.style.animationDuration = (2.4 + Math.random() * 1.8) + 's';
      p.style.animationDelay = (Math.random() * 0.5) + 's';
      confettiLayer.appendChild(p);
      setTimeout(() => p.remove(), 5200);
    }
  };
  wave(34); setTimeout(() => wave(26), 700); setTimeout(() => wave(20), 1500);
}

// รางวัลหายากของกล่อง (2 ช่องสูงสุดที่ไม่ใช่ Jackpot): ฝนทอง 3 ระลอก (~5-6 วินาที) เพิ่มจากกระดาษสี — ตั๋ว/ข้อความเหมือนเดิม
function spawnRareShower() {
  if (REDUCED_MOTION) return;
  const wave = (n) => {
    for (let i = 0; i < n; i++) {
      const p = document.createElement('div');
      p.className = 'confetti-piece gold' + (Math.random() < 0.3 ? ' star' : '');
      const s = 6 + Math.random() * 5;
      p.style.width = s + 'px'; p.style.height = s + 'px';
      p.style.left = (Math.random() * 100) + 'vw';
      p.style.animationDuration = (3.2 + Math.random() * 1.6) + 's';
      p.style.animationDelay = (Math.random() * 0.6) + 's';
      confettiLayer.appendChild(p);
      setTimeout(() => p.remove(), 7000);
    }
  };
  // 3 ระลอก ห่างกันราว 1.2 วินาที (นานกว่ากล่องปกติ แต่สั้นกว่า Jackpot)
  wave(18); setTimeout(() => wave(16), 1200); setTimeout(() => wave(14), 2400);
  setTimeout(() => spawnConfetti(14), 1200);
}
// รางวัลหายาก = รางวัลฐาน (ก่อนคูณ) เป็น 2 ค่าสูงสุดของหน้าวงล้อที่ได้ (ไม่นับ Jackpot)
function isRarePrize(faceKey, base) {
  const vals = [...new Set(faceFor(faceKey))].filter(v => v < JACKPOT_AMOUNT).sort((a, b) => b - a);
  return vals.slice(0, 2).includes(Number(base));
}

// ตัวเลขนับขึ้นจาก 0 ตอนเฉลย
function countUp(el, to, dur = 900) {
  if (REDUCED_MOTION || to <= 0) { el.textContent = to; return; }
  const t0 = performance.now();
  const ease = p => 1 - Math.pow(1 - p, 3);
  (function tick(now) {
    const p = Math.min(1, (now - t0) / dur);
    el.textContent = Math.round(to * ease(p));
    if (p < 1) requestAnimationFrame(tick);
  })(t0);
  setTimeout(() => { el.textContent = to; }, dur + 150); // กันกรณีแท็บถูกพัก rAF
}

// ============================================================
//  SUSPENSE REVEAL — วงล้อเปิดคูปอง
//  1 รอบ = 1 กล่อง (stock[0]) — ยิง openLootBox จริง "ตอนผู้เล่นกดหมุน" (ไม่ใช่ตอนกดเริ่ม)
//  ถ้าผู้เล่นยังไม่กดหมุน/ปิดหน้าไปก่อน คูปองจะยังไม่ถูกใช้ กลับมาเล่นใหม่ได้
//  ตัวเลขบนวงล้อคือรางวัลจริงของกล่องนั้น (BOX_FACES) ผลที่ได้จริงเฉลยจาก backend ตอนวงล้อหยุดเท่านั้น
// ============================================================
let wheelValues = [];       // รางวัลจริง 12 ช่องของกล่องรอบนี้ สับตำแหน่งไว้บนวงล้อ
let wheelFaceKey = null;    // กล่องที่หน้าวงล้อปัจจุบันเป็นของ
let wheelRotation = 0;      // มุมหมุนปัจจุบัน (เรเดียน)
let wheelSize = 0;          // ขนาดจริง (css px) ของ canvas — คำนวณใหม่จาก .board ผ่าน layoutWheel()
let wheelLoopHandle = null; // requestAnimationFrame handle ของช่วงหมุนวนไม่ทราบผล
let wheelVelocity = 0;      // ความเร็วปัจจุบัน (เรเดียน/ms) — เก็บไว้ต่อเนื่องจังหวะตอนเข้าสู่ช่วงชะลอ
const WHEEL_V0 = 0.011;     // ความเร็วสูงสุดตอนหมุนวน (เรเดียน/ms)
const MIN_SPIN_MS  = 2500;  // หมุนเร็วคงที่อย่างน้อยกี่ ms ก่อนเริ่มชะลอ
const DECEL_MIN_MS = 5000;  // ช่วงชะลอจนหยุดอย่างน้อยกี่ ms — ปรับตัวเลขนี้ได้ (แนะนำ 5000–6000)
// สีบนวงล้อ — ช่องที่มีค่ามากที่สุดเป็นสีทองเสมอ ที่เหลือสลับแดง/ครีมเริ่มจากช่องถัดจากทองตามเข็มนาฬิกา
// (12 ช่อง = ทอง 1 + แดง/ครีมสลับกัน 11 ช่อง จึงไม่มีสีซ้ำชิดกัน) ไม่ผูกกับ tier ของผู้เช่า
// ตัวเลขสับตำแหน่งใหม่ทุกรอบ ทองจึงย้ายตามเลขสูงสุดไปด้วย
// ============================================================
//  ธีมเทศกาล — เลือกอัตโนมัติจากเดือน (FEST_PERIODS) เดือนที่ไม่อยู่ในตาราง = วงล้อปกติแดงทองเดิม
//  เพิ่มธีมใหม่ = เพิ่มชุดสีใน PALS + แถวใน FEST_PERIODS + ข้อความใน FEST_TEXT + สไตล์ใน style.css (html[data-fest="ชื่อ"])
//  ลองดูธีมนอกช่วงเดือนได้โดยต่อท้ายลิงก์ ?fest=songkran (ผู้ใช้ทั่วไปไม่เห็น)
// ============================================================
const PALS = {
  normal: { red:{bg:'#C8202E',ink:'#FFF4D6'}, cream:{bg:'#FFF1DC',ink:'#8E1019'}, gold:{bg:'#E8B94A',ink:'#4A0E14'},
            rim:['#FFE9A8','#E8B94A','#B97F1C','#F6D77C'], groove:'#5A0E16', stroke:'rgba(255,233,168,.9)', bulbOn:'#FFFBE6', bulbGlow:'rgba(255,226,140,.95)', bulbOff:'#C98E22', deco:'bulb', drops:null, shape:null },
  valentine: { red:{bg:'#D8315B',ink:'#FFFFFF'}, cream:{bg:'#FFEAF0',ink:'#B01E4A'}, gold:{bg:'#F6C26B',ink:'#6A1530'},
            rim:['#FFE0EA','#F28FB0','#C2466F','#FFC2D6'], groove:'#7A1237', stroke:'rgba(255,255,255,.95)', bulbOn:'#FFFFFF', bulbGlow:'rgba(255,140,185,.95)', bulbOff:'#E07AA0', deco:'heart', drops:['#FF5C8A','#FFB3C7','#FFFFFF','#E0315B'], shape:'heart' },
  songkran: { red:{bg:'#1597C2',ink:'#FFFFFF'}, cream:{bg:'#E8F9FD',ink:'#0A6A8E'}, gold:{bg:'#FFC94D',ink:'#6A3B00'},
            rim:['#BFEFFF','#52C6E8','#1A8DB5','#A7E6F7'], groove:'#0B5878', stroke:'rgba(255,255,255,.95)', bulbOn:'#FFB000', bulbGlow:'rgba(255,190,40,.9)', bulbOff:'#F08A00', deco:'flower', drops:['#58C8EE','#BFEFFF','#FFFFFF','#FFB000'], shape:'drop' },
  loykrathong: { red:{bg:'#1E3F8F',ink:'#FFE9A8'}, cream:{bg:'#FFF0D2',ink:'#1B2F6E'}, gold:{bg:'#FFB62E',ink:'#3A1A00'},
            rim:['#FFE9A8','#E8B94A','#9C6B12','#FFE08A'], groove:'#0A1740', stroke:'rgba(255,233,168,.9)', bulbOn:'#FFD36A', bulbGlow:'rgba(255,165,40,.95)', bulbOff:'#9C6B12', deco:'flame', drops:['#FFB62E','#FFD36A','#FFF3C4','#FF8A1F'], shape:'spark' },
  christmas: { red:{bg:'#C21F2E',ink:'#FFFFFF'}, cream:{bg:'#FFFFFF',ink:'#1E6B3C'}, gold:{bg:'#F2C14E',ink:'#4A0E14'},
            rim:['#8EDDA9','#2E9A5A','#14653A','#6CC48E'], groove:'#0B3A22', stroke:'rgba(255,255,255,.95)', bulbOn:'#FFFFFF', bulbGlow:'rgba(255,255,255,.9)', bulbOff:'#7FA890', deco:'light', drops:['#FFFFFF','#E4F2FF','#FFFFFF','#C9E6FF'], shape:'snow' }
};
const FEST_PERIODS = window.FEST_PERIODS || [];   // ตารางเดือนอยู่ใน <head> ของ index.html
let PAL = PALS.normal;
function currentFest() {
  const q = new URLSearchParams(location.search).get('fest');
  if (q && PALS[q]) return q;
  const md = new Date(Date.now() + 7 * 3600e3).toISOString().slice(5, 10);
  const hit = FEST_PERIODS.find(f => md >= f.from && md <= f.to);
  return hit ? hit.name : null;
}
function setFest(name) {
  PAL = PALS[name] || PALS.normal;
  if (name && PALS[name]) document.documentElement.dataset.fest = name;
  const hg = document.getElementById('histGarland');   // พวงตกแต่งหัวหน้าประวัติ = สำเนาพวงด้านบนของธีมนั้น
  if (hg) { hg.innerHTML = ''; const src = name && document.querySelector('.fest-top svg[data-for="' + name + '"]'); if (src) hg.appendChild(src.cloneNode(true)); }
  else delete document.documentElement.dataset.fest;
  if (typeof wheelValues !== 'undefined' && wheelValues.length) drawWheel();
}
const SLICE_RED   = { bg: '#C8202E', ink: '#FFF4D6' };
const SLICE_CREAM = { bg: '#FFF1DC', ink: '#8E1019' };
const SLICE_GOLD  = { bg: '#E8B94A', ink: '#4A0E14' };
function sliceStyle(i, n, goldIdx) {
  if (i === goldIdx) return PAL.gold;
  const k = (i - goldIdx - 1 + n) % n;   // ลำดับตั้งแต่ช่องหลังทองเป็นต้นไป
  return k % 2 === 0 ? PAL.red : PAL.cream;
}
const RIM_BULBS = 20; // จำนวนหลอดไฟบนกรอบทอง

// ============================================================
//  เพลงพื้นหลัง — สุ่ม 1 เพลงจาก BGM_LIST ตอนโหลดหน้า (ไฟล์อยู่ assets/ ต้องนำไปวางเอง)
//  เริ่มเล่นตอนกด "ลุ้นรางวัล" เท่านั้น (ต้องมี user gesture เบราว์เซอร์/LIFF ถึงจะยอมให้เล่น)
//  หยุดทันทีตอนออกจากหน้า/ปิด LIFF ผ่าน pagehide — ปุ่มลำโพงคุมแค่ mute ไม่ทำให้เพลงหยุดเล่นจริง
//  (เอาเสียงสังเคราะห์ Web Audio ชุดเดิม — ensureAudio/playTick/playWin — ออกแล้ว เพราะเล่นทับกับเพลงนี้)
// ============================================================
const BGM_LIST = ['assets/bgm1.mp3', 'assets/bgm2.mp3', 'assets/bgm3.mp3', 'assets/bgm4.mp3', 'assets/bgm5.mp3'];
bgm.src = BGM_LIST[Math.floor(Math.random() * BGM_LIST.length)]; // ตั้ง src ไว้ล่วงหน้า กดเริ่มแล้วเล่นได้ทันที
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
let musicOn = lsGet('bgmOn') !== '0'; // ค่าเริ่มต้น = เปิดเสียง
bgm.volume = 0.65;
bgm.muted = !musicOn;

function setMusicBtnUI() {
  btnMusic.setAttribute('aria-pressed', String(musicOn));
  btnMusic.setAttribute('aria-checked', String(musicOn));
}
setMusicBtnUI();

btnMusic.addEventListener('click', () => {
  musicOn = !musicOn;
  bgm.muted = !musicOn;
  lsSet('bgmOn', musicOn ? '1' : '0');
  setMusicBtnUI();
});

window.addEventListener('pagehide', () => { bgm.pause(); });

// เริ่มโหลดไฟล์เพลงหลังข้อมูลหลักมาแล้วเท่านั้น (ไม่แย่งเน็ตกับการโหลดข้อมูล)
let bgmWarmed = false;
function warmBgm() {
  if (bgmWarmed) return;
  bgmWarmed = true;
  try { bgm.preload = 'auto'; bgm.load(); } catch (e) {}
}


function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ขนาด canvas ผูกกับความกว้างจริงของบอร์ด (รองรับ retina ผ่าน devicePixelRatio) — เรียกตอน build และตอน resize
// ปรับขนาดกรอบวงล้อให้เต็มพื้นที่ว่างจริงของ .stage (ทั้งกว้างและสูง) — ไม่ต้องเลื่อนจอ ใหญ่สุดเท่าที่จอให้
function fitBoard() {
  const stage = board.parentElement;
  if (!stage) return;
  const cs = getComputedStyle(stage);
  const h = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const w = stage.clientWidth;
  const size = Math.floor(Math.min(w, h, 420));
  if (size >= 200) board.style.width = size + 'px';
}

function layoutWheel() {
  fitBoard();
  const size = board.clientWidth * 0.92; // ตรงกับ width 92% ใน .wheel-canvas
  if (!size) return;
  wheelSize = size;
  const dpr = window.devicePixelRatio || 1;
  wheelCanvas.width = size * dpr;
  wheelCanvas.height = size * dpr;
  wheelCanvas.style.width = size + 'px';
  wheelCanvas.style.height = size + 'px';
  wheelCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', () => { layoutWheel(); drawWheel(); });
// พื้นที่ว่างเปลี่ยน (แถบ LINE ซ่อน/แสดง, หมุนจอ, ฟอนต์โหลดเสร็จ) — คำนวณขนาดและวาดใหม่ให้ตรงเสมอ
if (window.ResizeObserver) new ResizeObserver(() => { layoutWheel(); drawWheel(); }).observe(board.parentElement);

function currentSliceIndex() {
  const n = wheelValues.length;
  if (!n) return 0;
  const slice = (Math.PI * 2) / n;
  const pointerAngle = -Math.PI / 2;
  const normalized = ((pointerAngle - wheelRotation) % (Math.PI * 2) + Math.PI * 4) % (Math.PI * 2);
  return Math.floor(normalized / slice);
}

function drawWheel(highlightIdx) {
  if (!wheelCtx || !wheelSize) return;
  const ctx = wheelCtx;
  const center = wheelSize / 2;
  const R = wheelSize / 2 - 3;      // รัศมีนอกสุด (ขอบกรอบทอง)
  const rimW = R * 0.11;            // ความหนากรอบทอง
  const r = R - rimW;               // รัศมีของช่องรางวัล
  const n = wheelValues.length;
  if (!n) return;
  const slice = (Math.PI * 2) / n;

  ctx.clearRect(0, 0, wheelSize, wheelSize);

  // กรอบทอง (ไม่หมุนตามช่อง) + ร่องแดงเข้มด้านใน
  const rim = ctx.createLinearGradient(0, 0, wheelSize, wheelSize);
  rim.addColorStop(0, PAL.rim[0]);
  rim.addColorStop(0.35, PAL.rim[1]);
  rim.addColorStop(0.65, PAL.rim[2]);
  rim.addColorStop(1, PAL.rim[3]);
  ctx.beginPath();
  ctx.arc(center, center, R, 0, Math.PI * 2);
  ctx.fillStyle = rim;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(center, center, r + 1.5, 0, Math.PI * 2);
  ctx.fillStyle = PAL.groove;
  ctx.fill();

  // ช่องรางวัล (ช่องที่มีเลขสูงสุดเป็นสีทอง)
  const goldIdx = wheelValues.indexOf(Math.max(...wheelValues));
  for (let i = 0; i < n; i++) {
    const start = wheelRotation + i * slice;
    const end = start + slice;
    const c = sliceStyle(i, n, goldIdx);
    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.arc(center, center, r, start, end);
    ctx.closePath();
    ctx.fillStyle = c.bg;
    ctx.fill();

    if (i === highlightIdx) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#FFE9A8';
      ctx.fill();
      ctx.restore();
    }

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = PAL.stroke;
    ctx.stroke();

    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(start + slice / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = c.ink;
    const fontSize = Math.max(13, Math.min(26, wheelSize * (n > 8 ? 0.052 : 0.06)));
    ctx.font = '600 ' + fontSize + 'px "Anuphan","Sarabun",sans-serif';
    ctx.fillText(wheelValues[i] + '฿', r - 14, fontSize * 0.32);
    ctx.restore();
  }

  // ประกายบนช่องรางวัลสูงสุด (เฉพาะตอนนิ่ง) — ชวนให้อยากลุ้นช่องทอง
  if (!REDUCED_MOTION && goldIdx >= 0 && revealCard.dataset.state !== 'play') {
    const ga = wheelRotation + goldIdx * slice + slice / 2, gr = r * 0.5;
    const gx = center + Math.cos(ga) * gr, gy = center + Math.sin(ga) * gr;
    const gOn = Math.floor(performance.now() / 420) % 2 === 0, gs = wheelSize * (gOn ? 0.034 : 0.018);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.fillStyle = '#FFFBE6'; ctx.shadowColor = '#FFFFFF'; ctx.shadowBlur = 8;
    ctx.beginPath();
    for (let q = 0; q < 8; q++) { const rr = (q % 2) ? gs * 0.28 : gs, qa = q * Math.PI / 4; ctx.lineTo(Math.cos(qa) * rr, Math.sin(qa) * rr); }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // หลอดไฟบนกรอบ — สลับติด/ดับทุก ~0.4 วินาที (ปิดเมื่อผู้ใช้ตั้งค่าลดแอนิเมชัน)
  const phase = REDUCED_MOTION ? 0 : Math.floor(performance.now() / (revealCard.dataset.state === 'play' ? 180 : 420)) % 2;
  const rb = R - rimW / 2;
  for (let i = 0; i < RIM_BULBS; i++) {
    const ang = (i / RIM_BULBS) * Math.PI * 2 - Math.PI / 2;
    const on = (i + phase) % 2 === 0;
    const bx = center + Math.cos(ang) * rb, by = center + Math.sin(ang) * rb, R = rimW * 0.27;
    ctx.save();
    let fill = on ? PAL.bulbOn : PAL.bulbOff;
    if (PAL.deco === 'light') fill = (on ? ['#FF4A4A', '#FFD84A', '#FFFFFF', '#5CE08A'] : ['#A33B3B', '#A88A22', '#9DB5A5', '#2E8A52'])[i % 4];   // ไฟคริสต์มาสสลับสี
    if (on) { ctx.shadowColor = (PAL.deco === 'light') ? fill : PAL.bulbGlow; ctx.shadowBlur = 8; }
    ctx.fillStyle = fill;
    ctx.beginPath();
    if (PAL.deco === 'heart') {                         // หัวใจ
      const s = R * 1.55;
      ctx.moveTo(bx, by + s * 0.5);
      ctx.bezierCurveTo(bx - s * 1.1, by - s * 0.1, bx - s * 0.5, by - s * 0.85, bx, by - s * 0.32);
      ctx.bezierCurveTo(bx + s * 0.5, by - s * 0.85, bx + s * 1.1, by - s * 0.1, bx, by + s * 0.5);
    } else if (PAL.deco === 'flame') {                  // เปลวเทียนกระทง
      const s = R * 1.7;
      ctx.moveTo(bx, by - s * 0.95);
      ctx.bezierCurveTo(bx + s * 0.85, by - s * 0.2, bx + s * 0.7, by + s * 0.6, bx, by + s * 0.6);
      ctx.bezierCurveTo(bx - s * 0.7, by + s * 0.6, bx - s * 0.85, by - s * 0.2, bx, by - s * 0.95);
    } else {
      ctx.arc(bx, by, R, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
    if (PAL.deco === 'flower') {                       // ดอกดาวเรือง (พวงมาลัยรอบวงล้อ): กลีบรอบวง + เกสรกลาง
      for (let q = 0; q < 6; q++) { const a = q * Math.PI / 3; ctx.beginPath(); ctx.arc(bx + Math.cos(a) * rimW * 0.2, by + Math.sin(a) * rimW * 0.2, rimW * 0.15, 0, Math.PI * 2); ctx.fillStyle = on ? '#FFC21A' : '#F28C00'; ctx.fill(); }
      ctx.beginPath(); ctx.arc(bx, by, rimW * 0.12, 0, Math.PI * 2); ctx.fillStyle = '#C45A00'; ctx.fill();
    }
  }
  ctx.shadowBlur = 0;
  updatePointer();
}

// ลูกศรชี้สะดุ้งตามหมุดทุกช่องที่ผ่าน + เสียงติ๊กเบาๆ (เฉพาะตอนเปิดเสียงไว้ และไม่เกินราว 11 ครั้ง/วินาที)
let lastPtrIdx = -1, lastTickAt = 0, tickAudio = null;
function ensureTickAudio() {
  try {
    if (!tickAudio) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) tickAudio = new AC(); }
    if (tickAudio && tickAudio.state === 'suspended') tickAudio.resume();
  } catch (e) {}
}
document.addEventListener('pointerdown', ensureTickAudio, { passive: true });
function tickSound() {
  if (!tickAudio || !musicOn || tickAudio.state !== 'running') return;
  try {
    const t = tickAudio.currentTime, o = tickAudio.createOscillator(), g = tickAudio.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(700, t + 0.03);
    g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    o.connect(g); g.connect(tickAudio.destination);
    o.start(t); o.stop(t + 0.05);
  } catch (e) {}
}
function updatePointer() {
  if (!wheelPointerEl) return;
  if (REDUCED_MOTION || revealCard.dataset.state !== 'play' || !wheelValues.length) {
    if (wheelPointerEl.style.transform) wheelPointerEl.style.transform = '';
    return;
  }
  const n = wheelValues.length, slice = Math.PI * 2 / n;
  const norm = (((-Math.PI / 2 - wheelRotation) % (Math.PI * 2)) + Math.PI * 4) % (Math.PI * 2);
  const pos = norm / slice, idx = Math.floor(pos), f = pos - idx;
  const now = performance.now();
  if (idx !== lastPtrIdx) { lastPtrIdx = idx; if (now - lastTickAt > 90) { lastTickAt = now; tickSound(); } }
  const k = f > 0.65 ? (f - 0.65) / 0.35 : 0;          // หมุดดันปลายลูกศร แล้วดีดกลับ
  wheelPointerEl.style.transform = 'translateX(-50%) rotate(' + (-16 * k * k).toFixed(2) + 'deg)';
}

// ให้หลอดไฟกระพริบตอนวงล้ออยู่นิ่ง (ตอนหมุน/ชะลอ มีการวาดทุกเฟรมอยู่แล้ว)
if (!REDUCED_MOTION) {
  setInterval(() => {
    const s = revealCard.dataset.state;
    if (document.hidden || (s !== 'idle' && s !== 'empty' && s !== 'loading')) return;
    drawWheel();
  }, 420);
}

// สับตัวเลขล่อใหม่ 1 ชุดสำหรับรอบนี้ — ใช้ทั้งพรีวิวตอน idle และตอนเริ่มเล่นจริง
// สับแล้วจัดให้เลขซ้ำไม่อยู่ติดกัน (รวมช่องแรก-ช่องสุดท้ายที่ต่อวง)
function shuffleSpaced(arr) {
  for (let t = 0; t < 200; t++) {
    const a = shuffleArray([...arr]);
    if (a.every((v, i) => v !== a[(i + 1) % a.length])) return a;
  }
  return shuffleArray([...arr]);
}
function buildWheelValues(key) {
  wheelFaceKey = BOX_FACES[String(key)] ? String(key) : '7';
  wheelValues = shuffleSpaced(faceFor(wheelFaceKey));
  wheelRotation = 0;
  layoutWheel();
  drawWheel();
}

function buildIdlePreview() {
  const want = stock && stock.length ? String(stock[0]) : null;
  if (!wheelValues.length || (want && BOX_FACES[want] && want !== wheelFaceKey)) { buildWheelValues(want); return; }
  layoutWheel();
  drawWheel();
}
function showEmptySlots() {
  layoutWheel();
  drawWheel();
}

// หมุนวนต่อเนื่องระหว่างที่ยังไม่รู้ผลจริงจาก backend (ไม่ทราบเป้าหมาย จึงเร่งขึ้นไปที่ความเร็วสูงสุดแล้วคงที่)
function startContinuousSpin() {
  let last = null;
  wheelVelocity = 0;
  let lastTickIdx = null;
  const accel = 0.00004; // เร่งความเร็วช่วงแรก (ถึง WHEEL_V0 ภายใน ~275ms)
  function loop(ts) {
    if (last == null) last = ts;
    const dt = ts - last; last = ts;
    wheelVelocity = Math.min(WHEEL_V0, wheelVelocity + accel * dt);
    wheelRotation += wheelVelocity * dt;
    const idx = currentSliceIndex();
    if (idx !== lastTickIdx) { lastTickIdx = idx; }
    drawWheel();
    wheelLoopHandle = requestAnimationFrame(loop);
  }
  wheelLoopHandle = requestAnimationFrame(loop);
}
function stopContinuousSpin() {
  if (wheelLoopHandle) cancelAnimationFrame(wheelLoopHandle);
  wheelLoopHandle = null;
}

// หมุนวนรอผลจริงจาก backend อย่างน้อย MIN_SPIN_MS (กันดูเหมือนหยุดกึกทันทีถ้า backend ตอบไวเกินไป
// และให้เวลาเร่งขึ้นความเร็วสูงสุดก่อน จะได้ชะลอต่อเนื่องแบบไม่สะดุดในขั้นตอนถัดไป)
async function spinWhileWaiting(apiPromise) {
  startContinuousSpin();
  const [result] = await Promise.all([apiPromise, wait(MIN_SPIN_MS)]);
  return result;
}

// เมื่อรู้ผลจริงแล้ว — ชะลอจากความเร็วปัจจุบันไปหยุดที่ช่องตรงกับรางวัลจริง
// ใช้ cubic ease-out: ความเร็วเริ่มต้น = v0 พอดี (ต่อเนื่องจากช่วงหมุนวน) แล้วค่อยๆ ช้าลงจนหยุด
// ระยะทาง delta ถูกบังคับให้ไม่น้อยกว่า v0 x DECEL_MIN_MS / 3 จึงชะลออย่างน้อย DECEL_MIN_MS ทุกรอบ (T = 3 x delta / v0)
// หน้าวงล้อของรางวัลที่ได้จริง: ตัวช่วยบางตัวทำให้ได้รางวัลจากกล่องอื่น (UPGRADE/WARP/MYSTERY) → สลับหน้าให้ตรง
function prizeFaceKey(result, milestone) {
  const h = result && result.helper_used;
  const d = String((result && result.draws) || '');
  if (h === 'up' && NEXT_BOX[milestone]) return NEXT_BOX[milestone];
  if (h === 'warp') { const m = d.match(/^from (\d+)$/); if (m) return m[1]; }
  if (h === 'mystery') { const m = d.match(/^up\|from (\d+)$/); if (m) return m[1]; }
  return String(milestone);
}
function setWheelFace(key) {
  wheelFaceKey = String(key);
  wheelValues = shuffleSpaced(faceFor(key));
}

async function landOnAmount(amount, faceKey) {
  const v0 = wheelVelocity || WHEEL_V0;
  stopContinuousSpin();
  if (faceKey && BOX_FACES[String(faceKey)] && String(faceKey) !== wheelFaceKey && faceFor(faceKey).includes(amount)) setWheelFace(faceKey);

  const hits = wheelValues.map((v, i) => v === amount ? i : -1).filter(i => i >= 0);
  let targetIndex = hits.length ? hits[Math.floor(Math.random() * hits.length)] : -1;   // เลขซ้ำหลายช่อง สุ่มหยุดช่องใดช่องหนึ่ง
  if (targetIndex === -1) {
    // เผื่อ backend ส่งค่านอกชุดตัวเลขล่อ (ไม่ควรเกิดตามปกติ) — สุ่มช่องแล้วสลับให้โชว์ค่าจริงตอนจะหยุด
    targetIndex = Math.floor(Math.random() * wheelValues.length);
    wheelValues[targetIndex] = amount;
  }

  const TAU = Math.PI * 2;
  const n = wheelValues.length;
  const slice = TAU / n;
  const pointerAngle = -Math.PI / 2;
  const targetCenter = targetIndex * slice + slice / 2;
  const jitter = (Math.random() - 0.5) * slice * 0.6;      // หยุดในช่องแต่ไม่ตรงกลางเป๊ะทุกครั้ง (ไม่เข้าใกล้ขอบช่อง)
  const finalMod = (((pointerAngle - targetCenter + jitter) % TAU) + TAU) % TAU;

  const startRotation = wheelRotation;
  const minDelta = (v0 * DECEL_MIN_MS) / 3;
  let delta = (((finalMod - startRotation) % TAU) + TAU) % TAU;
  while (delta < minDelta) delta += TAU;
  const decelDuration = (3 * delta) / v0;

  await new Promise(resolve => {
    let startTime = null;
    function frame(ts) {
      if (!startTime) startTime = ts;
      const t = Math.min(1, (ts - startTime) / decelDuration);
      wheelRotation = startRotation + delta * (1 - Math.pow(1 - t, 3));
      drawWheel();                                          // ไม่ไฮไลต์ช่องระหว่างชะลอ — ผู้เล่นจะได้ไม่รู้ผลก่อนวงล้อหยุด
      if (t < 1) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });

  // เหวี่ยงส่ายเล็กน้อยก่อนหยุดสนิท เหมือนวงล้อจริงที่มีแรงเฉื่อย — ใช้เท่ากันทุกช่อง ไม่เกี่ยวกับมูลค่ารางวัล
  await new Promise(resolve => {
    const base = wheelRotation;
    let t0 = null;
    const dur = 700;
    function frame(ts) {
      if (!t0) t0 = ts;
      const t = Math.min(1, (ts - t0) / dur);
      const decay = Math.pow(1 - t, 2);
      wheelRotation = base + Math.sin(t * Math.PI * 3) * 0.045 * decay;
      drawWheel();                                          // ช่วงส่ายก่อนหยุดก็ยังไม่ไฮไลต์
      if (t < 1) requestAnimationFrame(frame);
      else { wheelRotation = base; drawWheel(); resolve(); }   // หยุดสนิท ไม่ไฮไลต์ช่อง
    }
    requestAnimationFrame(frame);
  });
}

// ตั๋วเฉลยรางวัล — เรียกตอนวงล้อหยุดแล้ว (celebrate=true) หรือตอนกู้คืนผลเก่าแบบเงียบๆ (celebrate=false)
function presentTicket(milestone, amount, celebrate = true, rare = false) {
  const isJackpot = String(milestone) === 'PAID' && Number(amount) >= JACKPOT_AMOUNT;
  ticketTier.textContent = isJackpot ? 'Jackpot' : boxNameFor(milestone);
  ticket.classList.toggle('jackpot', isJackpot);
  revealCard.dataset.jp = isJackpot ? '1' : '0';   // เปิดแสงรัศมีทองหลังตั๋วผ่าน CSS
  ticketDesc.textContent = 'หักจากบิลรอบถัดไปโดยอัตโนมัติ';
  ticket.setAttribute('aria-label', `${boxNameFor(milestone)} ส่วนลดค่าเช่า ${amount} บาท`);
  ticket.classList.add('show');
  claimBtn.classList.add('show');
  if (celebrate) {
    countUp(ticketAmt, amount);
    if (isJackpot) spawnGoldShower();
    else if (rare) { spawnConfetti(24); spawnRareShower(); }
    else spawnConfetti(16);
  } else {
    ticketAmt.textContent = amount;
  }
}

// เล่น 1 รอบเต็ม: สับเลขล่อ → ยิง backend จริงทันที (กดเริ่มครั้งเดียวจบ) → หมุนวนรอผล → ชะลอไปหยุดที่ผลจริง → เฉลย
async function playRound(milestone, requestOpen, spinText, respinToken) {
  setState('play');
  revealCard.dataset.jp = '0';
  buildWheelValues(milestone);
  ticket.classList.remove('show');
  claimBtn.classList.remove('show');

  setPhase(1);
  setTitle((spinText && spinText.title) || 'กำลังลุ้นรางวัล');
  setHint((spinText && spinText.hint) || 'กรุณารอสักครู่');

  // ยิงคำขอเปิดคูปองจริงทันทีที่เริ่มรอบ (ผู้เล่นกดเริ่มไปแล้วครั้งเดียว ถือว่าคอมมิทแล้ว)
  const apiPromise = requestOpen();

  const result = await spinWhileWaiting(apiPromise);

  if (!result || !result.success) {
    stopContinuousSpin();
    return { success: false, result };
  }

  const amount = Number(result.discount_amount) || 0;
  // ถามสิทธิ์ลุ้นอีกครั้งตั้งแต่ได้ผล (ระหว่างวงล้อกำลังหยุด) เพื่อให้ปุ่มคู่ขึ้นพร้อมตั๋วในจังหวะเดียว ไม่ขยับทีหลัง
  const respinPre = (respinToken && milestone !== 'PAID')
    ? callGAS('respinInfo', { token: respinToken }, 8000).catch(() => null)
    : null;
  setPhase(2);
  // X2 / FLIP X2 / JACKPOT SHOT / MATCH 3: วงล้อหยุดที่ช่องเดิม (ค่าก่อนคูณอยู่ท้าย draws) แต่ตั๋วโชว์ตัวเลขหลังคูณ
  const landBase = ['x2', 'flip', 'jackshot', 'slot'].includes(result.helper_used) ? Number(String(result.draws || '').split('|').pop()) : 0;
  const faceKey = prizeFaceKey(result, milestone);
  const baseAmt = landBase > 0 ? landBase : amount;
  await landOnAmount(baseAmt, faceKey);

  await wait(500); // ให้วงล้อนิ่งสนิทและเห็นช่องที่หยุดสักครู่ แล้วขึ้นตั๋วเลย (ตัดแฟลชหน้าจอออกแล้ว)

  const offer = respinPre ? await withTimeout(respinPre, 1500, null) : null;   // ปกติตอบแล้วก่อนถึงตรงนี้ ไม่เสียเวลา

  setState('result');
  const jackpot = String(milestone) === 'PAID' && amount >= JACKPOT_AMOUNT;
  const rare = !jackpot && faceKey !== 'PAID' && isRarePrize(faceKey, baseAmt);
  setTitle(jackpot ? 'JACKPOT! ยินดีด้วย' : 'ขอแสดงความยินดี');
  setHint(jackpot ? 'รางวัลพิเศษประจำเดือนนี้ เป็นของคุณ' : (pendingHint || 'คุณได้รับส่วนลดค่าเช่า'));
  pendingHint = null;
  applyRespinOffer(offer);          // จัดแถวปุ่มก่อน แล้วค่อยโชว์ตั๋ว+ปุ่ม พร้อมกัน
  presentTicket(milestone, amount, true, rare);

  return { success: true, result };
}

// แสดงผลแบบเร็ว (ไม่เล่นเกมใหม่) — ใช้ตอนกู้คืนผลที่เปิดสำเร็จไปแล้วจริง (เช่นหลัง error/retry)
function showQuickTicket(milestone, amount) {
  stopContinuousSpin();
  setState('result');
  setPhase(2);
  setTitle('สิทธิ์นี้ถูกใช้แล้ว');
  setHint('นี่คือส่วนลดที่คุณได้รับ');
  presentTicket(milestone, amount, false);
}

// ============================================================
//  ลุ้นอีกครั้งด้วยแต้มเช็คอิน (กล่อง 7/14/21/28 เท่านั้น — ไม่รวม PAID) — ปุ่มขึ้นเฉพาะตอนได้รางวัลต่ำสุดของกล่อง
//  ฝั่ง backend ตัดสินทุกอย่าง (สิทธิ์ ราคา เวลา แต้ม) — ฝั่งนี้แค่ถามสิทธิ์แล้วแสดงปุ่ม
// ============================================================
let lastOpen = null;       // { milestone, token, amount } ของกล่องที่เพิ่งเปิด
let respinInfo = null;     // { cost, points } ที่ backend ตอบล่าสุด
let respinTimer = null;
const RESPIN_WINDOW_MS = 10 * 60 * 1000 - 20000;   // ซ่อนปุ่มก่อน backend ตัดเวลา (10 นาที) เล็กน้อย

function hideRespin() {
  clearTimeout(respinTimer);
  respinBtn.style.display = 'none';
  claimRow.classList.remove('two');
  respinSheet.hidden = true;
  respinInfo = null;
}

function applyRespinOffer(r) {
  if (!r || !r.success || !r.eligible) return;
  respinInfo = { cost: Number(r.cost) || 0, points: Number(r.points) || 0 };
  respinBtn.innerHTML = 'ลุ้นอีกครั้ง';
  respinBtn.style.display = 'flex';
  respinBtn.classList.remove('in'); void respinBtn.offsetWidth; respinBtn.classList.add('in');
  claimRow.classList.add('two');
  clearTimeout(respinTimer);
  respinTimer = setTimeout(hideRespin, RESPIN_WINDOW_MS);
}

respinBtn.addEventListener('click', () => {
  if (!lastOpen || !respinInfo) return;
  document.getElementById('respinCost').textContent = respinInfo.cost;
  document.getElementById('respinCost2').textContent = respinInfo.cost;
  document.getElementById('respinOld').textContent = lastOpen.amount;
  respinSheet.hidden = false;
});
function showRespinResult(oldAmt, newAmt) {
  if (newAmt > oldAmt) {
    setTitle('เพิ่มขึ้นแล้ว!');
    setHint(`เพิ่มจาก ${oldAmt} เป็น ${newAmt} บาท`);
  } else {
    setTitle('เท่าเดิม แต่คุณลองแล้ว');
    setHint(`ส่วนลด ${newAmt} บาท เป็นอันสุดท้ายของกล่องนี้`);
  }
}
document.getElementById('respinNo').addEventListener('click', () => { respinSheet.hidden = true; });

document.getElementById('respinYes').addEventListener('click', async () => {
  if (busy || !lastOpen) return;
  const open = lastOpen;
  hideRespin();
  busy = true;
  claimBtn.classList.remove('show');

  const call = () => callGAS('respinLootBox', { token: open.token }, 30000)
    .catch(() => ({ success: false, hardFail: true }));
  const outcome = await playRound(open.milestone, () => withTimeout(call(), 30000, { success: false, hardFail: true }),
    { title: 'ลองอีกสักตั้ง!', hint: 'กำลังหมุน...' });

  if (outcome.success) {
    const newAmt = Number(outcome.result.discount_amount) || 0;
    lastOpen = null;
    refreshHelperInfo();   // แต้มลด ต้องอัปเดตตัวเลือกตัวช่วยของกล่องถัดไป
    showRespinResult(open.amount, newAmt);
    busy = false;
    return;
  }

  // ไม่สำเร็จ: ถ้าไม่รู้ผล (เน็ตสะดุด) ลองถามซ้ำ 1 ครั้ง — ฝั่ง backend ส่งซ้ำได้อย่างปลอดภัย (คืนผลเดิม ไม่หักแต้มซ้ำ)
  let r = outcome.result;
  if (r && r.hardFail) { await wait(1500); r = await call(); }
  if (r && r.success) {
    const newAmt = Number(r.discount_amount) || 0;
    setState('result');
    showRespinResult(open.amount, newAmt);
    presentTicket(open.milestone, newAmt, false);
    lastOpen = null;
    refreshHelperInfo();
  } else {
    // กลับไปแสดงตั๋วใบเดิม (ผลเดิมยังอยู่ ไม่เสียแต้มถ้า backend ไม่ได้หัก)
    setState('result');
    setTitle('ขอแสดงความยินดี');
    setHint('คุณได้รับส่วนลดค่าเช่า');
    presentTicket(open.milestone, open.amount, false);
    showToast((r && !r.hardFail && r.message) || 'ยังไม่ทราบผล กรุณาตรวจสอบในประวัติ', 'error', 5000);
    lastOpen = null;
  }
  busy = false;
});

async function startRound() {
  if (busy) return; // กันกดซ้ำระหว่างรอบกำลังเล่นอยู่
  if (stock.length === 0) { instruction.textContent = "ขณะนี้ไม่มีสิทธิ์ให้ใช้"; return; }
  busy = true;
  hideRespin();
  startBtn.classList.add('hide');
  retryBtn.style.display = 'none';
  instruction.textContent = "";

  const milestone = stock[0];
  const token = lootTokens[milestone];
  const chosen = (milestone !== 'PAID' && helperChoice) ? optByRef(helperChoice) : null;
  const helperKey = chosen ? chosen.key : '';
  const voucherId = (chosen && chosen.voucher) ? chosen.voucher : 0;   // คูปองฟรี: ส่ง id ไปด้วย ฐานข้อมูลตรวจเจ้าของ/วันหมดอายุเอง
  helperSheet.hidden = true;

  const HARD_TIMEOUT_MS = 30000;   // เวลารอ backend หลังผู้เล่นกดเริ่ม (มิลลิวินาที) — ปรับตัวเลขนี้ได้

  // ส่งคำขอเปิดจริง "ตอนผู้เล่นกดเริ่ม" (playRound เป็นคนเรียก)
  // request ไม่ถูกยกเลิกแม้ backend จะตอบช้า (auto-resync ผ่าน HARD_TIMEOUT_MS ถ้าช้าเกินไปจริงๆ)
  const requestOpen = () => {
    const realPromise = callGAS('openLootBox', voucherId ? { token, helper: helperKey, voucher: voucherId } : { token, helper: helperKey }, 45000).catch((err) => {
      console.error('openLootBox failed:', err);
      return { success: false, message: 'เชื่อมต่อกับระบบไม่สำเร็จ' };
    });
    realPromise.then((res) => { setHelperHint(res, milestone); if (res && res.success) pfCache = null; if (res && res.success && !res.already) prefetchNextHelper(); });
    return withTimeout(
      realPromise,
      HARD_TIMEOUT_MS,
      { success: false, message: 'ระบบตอบสนองช้า กำลังตรวจสอบผลให้อัตโนมัติ', hardFail: true }
    );
  };

  const outcome = await playRound(milestone, requestOpen, null, token);

  resetHelper();   // ไม่ว่าสำเร็จหรือไม่ ล้างตัวช่วยที่เลือกไว้ (ราคา/แต้มอาจเปลี่ยน ให้เลือกใหม่ได้)
  if (outcome.success) {
    stock.shift();
    delete lootTokens[milestone];
    adoptNextHelper();   // กล่องใบถัดไป (ถ้ามี): ใช้ข้อมูลที่ดึงรอไว้แล้วตั้งแต่ backend ตอบ (ไม่มี = ดึงใหม่)
    lastOpen = { milestone, token, amount: Number(outcome.result.discount_amount) || 0 };
    updateStockCount();
    clearCacheSnapshot();   // กันหน้าเปิดรอบหน้าโชว์สิทธิ์เก่าที่เพิ่งใช้ไป
    busy = false;
    return;
  }

  // ── เปิดไม่สำเร็จ: sync ข้อมูลใหม่ แล้วเช็คว่าจริงๆ เปิดสำเร็จไปแล้วหรือเปล่า ──
  const result = outcome.result;
  if (result && result.hardFail) {
    showToast('ระบบตอบสนองช้า กำลังตรวจสอบผลให้อัตโนมัติ', 'error', 4000);
  } else {
    showToast(result?.message || 'ไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง', 'error', 4000);
  }
  setPhase(0);
  setTitle('กำลังตรวจสอบข้อมูล');
  setHint('');
  instruction.textContent = "กำลังอัปเดตข้อมูลล่าสุด...";

  // ถ้า openLootBox ยังประมวลผลอยู่ ให้เวลาสั้น ๆ ก่อนอ่านสถานะใหม่
  // โดยไม่ยิง openLootBox ซ้ำ ป้องกันการเปิดซ้ำ/แข่งกันเขียนข้อมูล
  ticket.classList.remove('show');
  claimBtn.classList.remove('show');
  stopContinuousSpin();

  if (result && result.hardFail) {
    // backend อาจยังประมวลผลอยู่ — เช็กสถานะซ้ำสูงสุด 4 รอบ (ห่างกัน ~2.5 วินาที) ไม่ยิง openLootBox ซ้ำ
    for (let i = 0; i < 4; i++) {
      await wait(2500);
      await reloadLootBoxData();
      if (loadFailed || !stock.includes(milestone)) break;
    }
  } else {
    await reloadLootBoxData();
  }

  if (!stock.includes(milestone)) {
    // กล่องนี้หายจาก stock แล้ว = เปิดสำเร็จไปแล้วจริง — ดึงผลจริงมาโชว์แทน
    try {
      const historyResult = await callGAS('getLootHistory', { roomNo: currentRoomNo });
      const months = [...(historyResult.history || [])].sort((x, y) => String(y.month).localeCompare(String(x.month)));
      const thisMonth = months.find(h =>
        h.items.some(it => String(it.tier) === String(milestone) && it.opened)
      );
      const matchedItem = thisMonth?.items.find(it => String(it.tier) === String(milestone) && it.opened);

      if (matchedItem) {
        showQuickTicket(milestone, matchedItem.amount);
      } else {
        showToast('สิทธิ์นี้ถูกใช้เรียบร้อยแล้ว กำลังเปิดประวัติให้ดูผล', 'success', 6000);
        openHistoryOverlay('his');
        updateStartState();
      }
    } catch (e) {
      showToast('สิทธิ์นี้ถูกใช้เรียบร้อยแล้ว กำลังเปิดประวัติให้ดูผล', 'success', 6000);
      openHistoryOverlay('his');
      updateStartState();
    }
  } else if (!loadFailed) {
    // ยังไม่เปิดจริง — กลับสู่สถานะพร้อมเริ่มใหม่ ให้ลองแตะเริ่มอีกครั้ง
    updateStartState();
  }
  // ถ้าซิงค์ไม่สำเร็จ คงหน้า error + ปุ่มลองใหม่ไว้ (showError จัดการแล้ว)
  busy = false;
}

claimBtn.addEventListener('click', () => {
  hideRespin();
  lastOpen = null;
  ticket.classList.remove('show');
  claimBtn.classList.remove('show');
  updateStockCount();
  updateStartState();
});
startBtn.addEventListener('click', () => {
  bgm.play().catch(() => {}); // กัน error เต็มหน้าถ้าเบราว์เซอร์ยังบล็อกอยู่ ไม่กระทบการเล่นเกม
  startRound();
});
retryBtn.addEventListener('click', () => {
  manualRetryCount++;
  retryBtn.classList.add('loading');
  instruction.textContent = 'กำลังเชื่อมต่อใหม่...';
  reloadLootBoxData().finally(() => retryBtn.classList.remove('loading'));
});

// ============================================================
//  RENDER จากข้อมูลจริง (getLootBoxDataByRoom / getLootBoxData)
// ============================================================
function updateRoomLabel(room) {
  currentRoomNo = room;
  rememberRoom(room);
  renderRoomBadge();
  showHistoryButton();
}
// แสดง "ห้อง 208 · Silver" ให้ผู้ใช้เห็นว่ากำลังใช้สิทธิ์ระดับไหน
function renderRoomBadge() {
  if (!currentRoomNo) return;
  cabRoomBadge.hidden = false;
  cabRoomBadge.innerHTML =
    '<span class="rp-room">ห้อง ' + esc(currentRoomNo) + '</span>' +
    (currentTierLabel ? '<span class="rp-sep">·</span><i class="rp-dot"></i><span>ระดับสมาชิก ' + esc(currentTierLabel) + '</span>' : '') +
    '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 1.5 7 5l-3.5 3.5"/></svg>';
}

function applyRoomData(result) {
  if (result.roomNo) updateRoomLabel(result.roomNo);
  if (result.tierLabel) { currentTierLabel = result.tierLabel; applyTier(currentTierLabel); renderRoomBadge(); }

  stock = [];
  lootTokens = {};
  const order = ['PAID', 7, 14, 21, 28]; // PAID ได้จากจ่ายบิล มักได้เร็วกว่าเช็คอินครบ 7 วันเสมอ เลยเปิดก่อน
  const boxes = result.boxes || {};
  order.forEach(m => {
    const info = boxes[m] || {};
    if (info.token && !info.opened) {
      const key = String(m);
      stock.push(key);
      lootTokens[key] = info.token;
    }
  });

  // ข้อมูลตัวช่วยที่ backend แนบมากับข้อมูลกล่อง (ไม่ต้องเรียก helperInfo แยก) — ใช้เฉพาะเมื่อ token ตรงกับกล่องใบแรก
  const h = result.helper;
  if (h && stock.length && h.token === lootTokens[stock[0]] && stock[0] !== 'PAID') {
    helperData = {
      token: h.token,
      points: Number(h.points) || 0,
      options: (h.eligible && Array.isArray(h.options)) ? h.options : []
    };
    if (helperChoice && !helperData.options.some((o) => refOf(o) === helperChoice && o.affordable)) {
      helperChoice = null;
      helperBtn.classList.remove('on');
      document.getElementById('helperBtnText').textContent = 'ตัวช่วย';
    }
  }

  updateStockCount();
}

function renderCabinet(result) {
  loadFailed = false;
  manualRetryCount = 0;
  retryBtn.style.display = 'none';
  applyRoomData(result);
  busy = false;
  updateStartState();
  syncHelperBtn();
  saveCacheSnapshot(result);
  warmBgm();
}


async function callGASWithRetry(action, params, retries = 1, delayMs = 1200, timeoutMs = 10000) {
  try {
    return await callGAS(action, params, timeoutMs);
  } catch (e) {
    if (retries > 0) {
      await new Promise(r => setTimeout(r, delayMs));
      return callGASWithRetry(action, params, retries - 1, delayMs, timeoutMs);
    }
    throw e;
  }
}

const DATA_FETCH_TIMEOUT_MS = 10000;   // เวลารอโหลดข้อมูลต่อครั้ง (ลองใหม่อัตโนมัติ 1 รอบถ้าพลาด รวมสูงสุดราว 10+10 วินาที)

async function loadLootBoxForRoom(roomNo) {
  ibBtn.hidden = false;
  refreshVouchers(String(roomNo).trim());      // ดึงคูปองคู่ขนานกับข้อมูลกล่อง ไม่ต้องรอกัน
  try {
    const result = await callGASWithRetry('getLootBoxDataByRoom', { roomNo }, 1, 1200, DATA_FETCH_TIMEOUT_MS);
    if (!result.success) { showError(result.message || 'ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง', true); return; }
    renderCabinet(result);
  } catch (e) {
    console.error('loadLootBoxForRoom failed:', e);
    showError('ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง', true);
  }
}
async function loadLootBoxByToken(token) {
  try {
    const result = await callGASWithRetry('getLootBoxData', { token }, 1, 1200, DATA_FETCH_TIMEOUT_MS);
    if (!result.success) { showError(result.message || 'ลิงก์ไม่ถูกต้อง กรุณาขอลิงก์ใหม่', true); return; }
    renderCabinet(result);
  } catch (e) {
    console.error('loadLootBoxByToken failed:', e);
    showError('ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง', true);
  }
}
async function loadLootBoxByUserId(userId) {
  try {
    const result = await callGASWithRetry('getLootBoxData', { userId }, 1, 1200, DATA_FETCH_TIMEOUT_MS);
    if (!result.success) { showError(result.message || 'ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง', true); return; }
    renderCabinet(result);
  } catch (e) {
    console.error('loadLootBoxByUserId failed:', e);
    showError('ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง', true);
  }
}

// ============================================================
//  HISTORY BUTTON + SHEET
// ============================================================
function showHistoryButton() {
  document.getElementById('btn-inbox').hidden = false;
  refreshVouchers();
}

// ── หน้า "ข้อความ": ทั้งหมด / สิทธิพิเศษ / ประวัติ — สิทธิพิเศษ = คูปองตัวช่วยฟรีที่ใช้ได้ (ดึงจาก profileInfo ไม่ต้องมีกล่อง)
let ibVouchers = null, ibHistory = null, ibTab = 'all';
const ibBtn = document.getElementById('btn-inbox');
function vouchersUsable(list) {
  return (Array.isArray(list) ? list : []).filter(v => v && v.helper && daysLeft(v.expires) >= 0);
}
const VOU_LS = (room) => 'gacha_vou_' + room;
let vouInflight = null;
function loadCachedVouchers(room) {           // แสดงจุดแดงทันทีจากครั้งก่อน (วันหมดอายุกรองใหม่ทุกครั้ง)
  try {
    const raw = localStorage.getItem(VOU_LS(room));
    if (raw) { ibVouchers = vouchersUsable(JSON.parse(raw)); renderVouchers(); }
  } catch (e) {}
}
async function refreshVouchers(room) {
  room = room || currentRoomNo;
  if (!room) return;
  if (ibVouchers === null) loadCachedVouchers(room);
  try {
    let data = null;
    if (pfCache && pfCache.room === room && Date.now() - pfCache.ts < PF_CACHE_MS) data = pfCache.data;
    else {
      if (!vouInflight || vouInflight.room !== room) {
        vouInflight = { room, p: callGAS('profileInfo', { roomNo: room }) };
      }
      const cur = vouInflight;
      const res = await cur.p;
      if (vouInflight === cur) vouInflight = null;
      if (!res || !res.success || !res.profile) return;           // ล้มเหลว: ใช้ค่าเดิม
      pfCache = { room, ts: Date.now(), data: res.profile };
      data = res.profile;
    }
    const all = Array.isArray(data.vouchers) ? data.vouchers : [];
    try { localStorage.setItem(VOU_LS(room), JSON.stringify(all.map(v => ({ helper: v.helper, source: v.source, expires: v.expires })))); } catch (e) {}
    ibVouchers = vouchersUsable(all);
    renderVouchers();
  } catch (e) { vouInflight = null; }
}
function vouchersHtml(list) {
  return list.map(v => {
    const m = HELPER_META[v.helper], n = daysLeft(v.expires);
    return `<div class="ib-item"><span class="ib-ic"><svg aria-hidden="true"><use href="#i-gift"/></svg></span>
      <div><p class="ib-t">ตัวช่วยฟรี 1 ใบ · ${esc(pfHelperName(v.helper))}</p>
      <p class="ib-d">ใช้กับกล่องเช็คอิน</p>
      <p class="ib-m${n <= 3 ? ' soon' : ''}">หมดอายุ ${esc(thDay(v.expires))} · ${n <= 0 ? 'หมดอายุวันนี้' : 'เหลือ ' + n + ' วัน'}</p></div></div>`;
  }).join('');
}
function renderVouchers() {
  const list = ibVouchers || [];
  ibBtn.classList.toggle('has-dot', list.length > 0);
  document.getElementById('ibTabVou').classList.toggle('dot', list.length > 0);
  const html = list.length ? vouchersHtml(list) : '';
  document.getElementById('ib-all-vou').innerHTML = html ? '<p class="ib-sec">สิทธิพิเศษ</p>' + html : '';
  document.getElementById('ib-vou').innerHTML = html || `<div class="h-empty">
      <p class="h-empty-title">ยังไม่มีสิทธิพิเศษตอนนี้</p>
      <p>ตัวช่วยฟรีได้จากห้องโชคดีของวัน หรือการจ่ายบิลตรงเวลา</p></div>`;
}
function setIbTab(t) {
  ibTab = t;
  document.querySelectorAll('.ib-tab').forEach(b => {
    const on = b.dataset.tab === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.getElementById('ib-all').hidden = t !== 'all';
  document.getElementById('ib-vou').hidden = t !== 'vou';
  document.getElementById('ib-his').hidden = t !== 'his';
  document.getElementById('history-body').scrollTop = 0;
}
document.querySelectorAll('.ib-tab').forEach(b => b.addEventListener('click', () => setIbTab(b.dataset.tab)));
function setHistPane(html, allHtml) {      // allHtml = เนื้อหาแท็บ "ทั้งหมด" (ประวัติเดือนล่าสุดเท่านั้น)
  document.getElementById('ib-his').innerHTML = html;
  document.getElementById('ib-all-his').innerHTML = allHtml === undefined ? html : allHtml;
}

const TH_MONTHS = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
                    'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];

function formatMonthLabel(monthKey) {
  const [y, m] = String(monthKey).split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${TH_MONTHS[m - 1]} ${y + 543}`;
}

function getTierMeta(tierRaw) {
  if (String(tierRaw).trim() === 'PAID') {
    return { name: 'ชำระบิลตรงเวลา', reason: '', color: TIER_COLORS.paid };
  }
  const cfg = LB_CONFIG.find(c => c.milestone === Number(tierRaw));
  if (cfg) return { name: 'เช็คอิน ' + cfg.milestone + ' วัน', reason: '', color: TIER_COLORS[cfg.tier] };
  return { name: 'ไม่ทราบ', reason: '', color: '#8B929C' };
}

// ลูกศรชี้ลงบอกว่ามีรายการให้เลื่อนต่อ: โผล่เฉพาะเมื่อเนื้อหายาวเกินจอ และจางหายเมื่อเลื่อนลงเกิน ~40px
(function () {
  const hb = document.getElementById('history-body'), hint = document.getElementById('histHint');
  if (!hb || !hint) return;
  const update = () => {
    const more = hb.scrollHeight - hb.clientHeight > 24;
    hint.classList.toggle('show', more && hb.scrollTop < 40);
  };
  hb.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  new MutationObserver(() => requestAnimationFrame(update)).observe(hb, { childList: true, subtree: true });
  if (window.ResizeObserver) new ResizeObserver(update).observe(hb);
})();

let historyLastFocus = null;

function openHistoryOverlay(tab) {
  const overlay = document.getElementById('history-overlay');
  if (overlay.classList.contains('active')) return;
  historyLastFocus = document.activeElement;
  overlay.classList.add('active');
  document.body.classList.add('lock');
  revealCard.inert = true;
  setIbTab(tab === 'his' || tab === 'vou' ? tab : 'all');
  renderVouchers();
  document.getElementById('history-close').focus();
  loadHistory();
  pfCache = null; refreshVouchers();
}
function closeHistoryOverlay() {
  document.getElementById('history-overlay').classList.remove('active');
  document.body.classList.remove('lock');
  revealCard.inert = false;
  if (historyLastFocus && historyLastFocus.focus) historyLastFocus.focus();
}
document.getElementById('history-overlay').addEventListener('click', (e) => {
  if (e.target.id === 'history-overlay') closeHistoryOverlay();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById('history-overlay').classList.contains('active')) {
    closeHistoryOverlay();
  }
});

// ============================================================
//  PROFILE SHEET — โปรไฟล์ย่อ ดึงข้อมูลตอนแตะป้ายเท่านั้น (หน้าวงล้อไม่ช้าลง) เก็บแคช 60 วินาที
// ============================================================
let pfLastFocus = null, pfCache = null;
const PF_CACHE_MS = 60 * 1000;
const pfOverlay = document.getElementById('profile-overlay');
const pfBody = document.getElementById('pf-body');

function pfSkeleton() {
  const b = (w, h) => `<i class="pf-skel" style="width:${w};height:${h}"></i>`;
  pfBody.innerHTML = `
    <div class="pf-head"><div class="pf-av">${esc(currentRoomNo || '')}</div>
      <div class="pf-name"><b>ห้อง ${esc(currentRoomNo || '')}</b>${b('55%','12px')}</div></div>
    <div class="pf-total">${b('40%','12px')}<div style="height:8px"></div>${b('50%','28px')}</div>
    <div class="pf-cards">${b('100%','62px')}${b('100%','62px')}</div>
    <div style="height:14px"></div>${b('100%','44px')}`;
}
function pfSinceText(s) {
  if (!s) return '';
  const p = [];
  if (s.years)  p.push(s.years + ' ปี');
  if (s.months) p.push(s.months + ' เดือน');
  if (s.days || !p.length) p.push((s.days || 0) + ' วัน');
  return 'เช่ามา ' + p.join(' ');
}
function pfMonthsText(m) {
  m = Math.max(0, Number(m) || 0);
  const y = Math.floor(m / 12), r = m % 12, p = [];
  if (y) p.push(y + ' ปี');
  if (r || !y) p.push(r + ' เดือน');
  return p.join(' ');
}
// เกณฑ์ระดับสมาชิก (ตรงกับ getTierInfo ใน GAS / เมนู "ระดับสมาชิก" ใน LINE — ถ้าแก้เกณฑ์ใน GAS ให้แก้ตารางนี้ด้วย)
const TIER_TABLE = [
  { label: 'Member',   emoji: '🏠',  yr: 'น้อยกว่า 1 ปี' },
  { label: 'Silver',   emoji: '🥈',  yr: '1 – 3 ปี' },
  { label: 'Gold',     emoji: '🥇',  yr: '3 – 5 ปี' },
  { label: 'Platinum', emoji: '💎',  yr: '5 – 7 ปี' },
  { label: 'Diamond',  emoji: '💠',  yr: '7 – 10 ปี' },
  { label: 'Legend',   emoji: '👑',  yr: '10 – 15 ปี' },
  { label: 'Founder',  emoji: '🏛️', yr: '15 ปีขึ้นไป' }
];
function tierTableHtml(cur) {
  return `<details class="pf-tiers"><summary>ดูระดับสมาชิกทั้งหมด</summary><ul>` +
    TIER_TABLE.map(t => `<li${t.label === cur ? ' class="on"' : ''}><span class="pt-e">${t.emoji}</span><span class="pt-n">${t.label}${t.label === cur ? '<em>คุณอยู่ที่นี่</em>' : ''}</span><span class="pt-y">${t.yr}</span></li>`).join('') +
    `</ul><p>นับจากวันที่เริ่มสัญญาเช่าถึงปัจจุบัน</p></details>`;
}

// ── การ์ดความคืบหน้าตอนไม่มีกล่องให้กด (ข้อมูลชุดเดียวกับหน้าโปรไฟล์) ──
const svgI = (n) => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;   // ไอคอนแทนตัวเลขในวงกลม: ของขวัญ = กำลังจะได้/รอเปิด · กุญแจ = ยังไม่ถึง
function renderEmptyCard(d) {
  const num = (n) => Number(n || 0).toLocaleString('th-TH');
  const boxMap = {};
  (d.boxes || []).forEach(b => { boxMap[String(b.tier)] = b; });
  const streak = Math.max(0, Number(d.streak || 0));
  const nextBox = [7, 14, 21, 28].find(t => !boxMap[String(t)]);
  const nodes = [7, 14, 21, 28].map(t => {
    const b = boxMap[String(t)];
    if (b && b.opened) return `<div class="ec-node done"><i>✓</i>${t} วัน</div>`;
    return `<div class="ec-node${t === nextBox ? ' next' : ''}"><i>${svgI(t === nextBox ? 'gift' : 'lock')}</i>${t} วัน</div>`;
  }).join('');
  const x = streak >= 7 ? 12.5 + Math.min(streak - 7, 21) / 21 * 75 : streak / 7 * 12.5;   // 7/14/21/28 วัน = กึ่งกลางช่อง 1-4
  const fillW = Math.max(0, Math.min(75, x - 12.5));
  const nextLine = nextBox
    ? (nextBox - streak > 0 ? `เช็คอินอีก <b>${nextBox - streak} วัน</b> ได้กล่อง ${nextBox} วัน` : `เช็คอินวันนี้เพื่อรับกล่อง <b>${nextBox} วัน</b>`)
    : 'ได้ครบทุกกล่องแล้วรอบนี้';
  const bonus = Number(d.birthday_bonus || 0);
  emptyCard.innerHTML = `
    <div class="ec-label">เช็คอินต่อเนื่อง</div>
    <div class="ec-streak">${num(streak)}<span>วัน</span></div>
    <div class="ec-track"><div class="ec-fill" style="width:${fillW}%"></div>${nodes}</div>
    <p class="ec-next">${nextLine}</p>
    <div class="ec-total">
      <small>ส่วนลดสะสมรอบนี้</small>
      <strong>${num(d.total_discount)}<span>บาท</span></strong>
      <em>จากกล่อง ${num(d.box_discount)} + แต้มเช็คอิน ${num(d.points)}${bonus > 0 ? ' + โบนัสวันเกิด ' + num(bonus) : ''}</em>
    </div>
    <div class="ec-more">แตะดูข้อมูลห้อง ›</div>`;
  emptyCard.hidden = false;
  revealCard.classList.add('has-card');
  requestAnimationFrame(() => emptyCard.classList.add('show'));
}
function hideEmptyCard() {
  emptyCard.classList.remove('show');
  revealCard.classList.remove('has-card');
}
// เริ่มโหลดข้อมูลโปรไฟล์ล่วงหน้า พร้อมกับข้อมูลกล่อง (ไม่ต้องรอรู้ว่าไม่มีกล่องก่อนแล้วค่อยโหลด) — พังเงียบๆ ได้ ผลเก็บใน pfCache
let pfInflight = null;
function prefetchProfile(room) {
  try {
    if (!room || (pfInflight && pfInflight.room === room)) return;
    if (pfCache && pfCache.room === room && Date.now() - pfCache.ts < PF_CACHE_MS) return;
    const p = callGAS('profileInfo', { roomNo: room }).then((res) => {
      if (!res || !res.success || !res.profile) return null;
      pfCache = { room, ts: Date.now(), data: res.profile };
      return res.profile;
    }).catch(() => null);
    pfInflight = { room, p };
    p.then(() => { if (pfInflight && pfInflight.p === p) pfInflight = null; });
  } catch (e) { /* ข้าม */ }
}
// จำห้องล่าสุดของเครื่องนี้ (ต่อ userId) เพื่อเริ่มโหลดล่วงหน้าได้แม้เปิดจากเมนู LINE ที่ยังไม่รู้ห้อง — ถ้าห้องไม่ตรงจะไม่ถูกใช้ (ตรวจห้องก่อนใช้ทุกครั้ง)
function lastRoomKey() { return 'prp_lastroom_' + (bootParam || ''); }
function rememberRoom(room) { try { if (bootMode === 'userId' && room) localStorage.setItem(lastRoomKey(), String(room)); } catch (e) {} }
function recallRoom() { try { return localStorage.getItem(lastRoomKey()) || null; } catch (e) { return null; } }

async function loadEmptyCard() {
  if (!currentRoomNo) return;
  try {
    let data = null;
    if (pfCache && pfCache.room === currentRoomNo && Date.now() - pfCache.ts < PF_CACHE_MS) data = pfCache.data;
    else {
      if (pfInflight && pfInflight.room === currentRoomNo) data = await pfInflight.p;   // มีคำขอที่เริ่มไว้ล่วงหน้าแล้ว รอตัวเดิม ไม่ยิงซ้ำ
      if (!data) {
        const res = await callGAS('profileInfo', { roomNo: currentRoomNo });
        if (!res || !res.success || !res.profile) throw new Error('load');
        pfCache = { room: currentRoomNo, ts: Date.now(), data: res.profile };
        data = res.profile;
      }
    }
    if (revealCard.dataset.state === 'empty') renderEmptyCard(data);   // โหลดมาถึงตอนยังว่างอยู่เท่านั้น
  } catch (e) { /* โหลดไม่ได้ = ใช้หน้าเดิม (วงล้อจาง) */ }
}
emptyCard.addEventListener('click', openProfile);
emptyCard.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProfile(); } });

function pfHelperName(key) { return (HELPER_META[key] && HELPER_META[key].name) || key; }
function renderProfile(d) {
  const num = (n) => Number(n || 0).toLocaleString('th-TH');
  const boxMap = {};
  (d.boxes || []).forEach(b => { boxMap[String(b.tier)] = b; });
  const nextBoxDot = [7, 14, 21, 28].find(t => !boxMap[String(t)]);
  const dots = [7, 14, 21, 28].map(t => {
    const b = boxMap[String(t)];
    if (b && b.opened) return `<div class="pf-dot done"><i>✓</i>${t} วัน</div>`;
    if (b) return `<div class="pf-dot ready"><i>${svgI('gift')}</i>รอเปิด</div>`;
    return `<div class="pf-dot${t === nextBoxDot ? ' next' : ''}"><i>${svgI(t === nextBoxDot ? 'gift' : 'lock')}</i>${t} วัน</div>`;
  }).join('');
  const lines = [];
  (d.helpers || []).forEach(h => {
    const box = /^\d+$/.test(String(h.tier)) ? 'เช็คอิน ' + esc(h.tier) + ' วัน' : 'ชำระบิลตรงเวลา';
    const tags = [];
    if (h.helper) tags.push(`<em class="pf-tag">ตัวช่วย ${esc(pfHelperName(h.helper))}</em>`);
    if (h.respun) tags.push('<em class="pf-tag">ลุ้นอีกครั้ง</em>');
    const amt = Number(h.discount || 0);
    lines.push(`<li><span>${box}${tags.length ? '<br>' + tags.join(' ') : ''}</span><span>${amt > 0 ? 'ลด ' + num(amt) + ' บาท' : esc(h.prize || '-')}</span></li>`);
  });
  const since = pfSinceText(d.since);
  const tierObj = d.tier && d.tier.label ? d.tier : null;
  const streak = Number(d.streak || 0);
  const nextBox = [7, 14, 21, 28].find(t => !boxMap[String(t)]);
  const nextLine = nextBox
    ? (nextBox - streak > 0
        ? `เช็คอินต่อเนื่อง ${num(streak)} วัน · เช็คอินอีก ${nextBox - streak} วัน ได้กล่อง ${nextBox} วัน`
        : `เช็คอินต่อเนื่อง ${num(streak)} วัน · เช็คอินวันนี้เพื่อรับกล่อง ${nextBox} วัน`)
    : `เช็คอินต่อเนื่อง ${num(streak)} วัน · ได้ครบทุกกล่องแล้วรอบนี้`;
  const tierHtml = tierObj ? `
    <div class="pf-tier">
      <div class="pf-tier-top"><b>${esc(tierObj.emoji || '')} ${esc(tierObj.label)}</b></div>
      <div class="pf-bar"><i style="width:${Math.max(0, Math.min(100, Number(tierObj.progress) || 0))}%"></i></div>
      <p class="pf-tier-next">${tierObj.nextLabel ? 'ระดับถัดไป ' + esc((tierObj.nextEmoji || '') + ' ' + tierObj.nextLabel).trim() + ' · อีก ' + esc(pfMonthsText(tierObj.monthsLeft)) : 'ระดับสูงสุดแล้ว'}</p>
      <small>ระดับสมาชิกนับจากระยะเวลาที่เช่า และมีผลต่อโอกาสได้ส่วนลดในกล่องสุ่ม</small>
      ${tierTableHtml(tierObj.label)}
    </div>` : '';
  const bonus = Number(d.birthday_bonus || 0);
  const pending = Number(d.pending_boxes || 0);
  const cutDays = (d.cut_days === 0 || d.cut_days > 0) ? Number(d.cut_days) : null;
  const bdayHtml = bonus > 0
    ? `<div class="pf-banner bday"><span>🎂</span><span><b>เดือนเกิดของห้องนี้</b> รับโบนัส ${num(bonus)} บาทในบิลรอบนี้</span></div>` : '';
  const warnHtml = (pending > 0 && cutDays !== null && cutDays <= 5)
    ? `<div class="pf-banner warn"><span>⏰</span><span><b>มีกล่องรอเปิด ${num(pending)} ใบ</b> ${cutDays === 0 ? 'หมดอายุวันนี้' : 'หมดอายุวันที่ ' + esc(d.cut_day) + ' (อีก ' + cutDays + ' วัน)'}<br><button type="button" class="pf-link" data-pf-close="1">ไปเปิดกล่อง ›</button></span></div>` : '';
  // ตัวช่วยฟรีที่ยังใช้ได้ (มาจากห้องโชคดีตัวช่วย) — ไม่มี = ซ่อนทั้งหัวข้อ
  const vous = Array.isArray(d.vouchers) ? d.vouchers : [];
  const vouHtml = vous.length ? `
    <h3 class="pf-sec s-vou">ตัวช่วยฟรีของฉัน</h3>
    <ul class="pf-help pf-vou">${vous.map(v => {
      const m = HELPER_META[v.helper];
      return `<li><div class="pf-vou-main"><span>${m ? gradeBadge(m.g).outerHTML : ''}${esc(pfHelperName(v.helper))}</span><small class="pf-vou-src">${esc(vouSrcLabel(v.source))}</small>${m && m.desc ? `<small>${esc(m.desc)}</small>` : ''}</div><span class="${daysLeft(v.expires) <= 3 ? 'pf-vou-soon' : ''}">${esc(vouLeftText(v.expires))}</span></li>`;
    }).join('')}</ul>
    <p class="pf-vou-note">ใช้ได้กับวงล้อส่วนลด</p>` : '';
  pfBody.innerHTML = `
    ${bdayHtml}${warnHtml}
    <div class="pf-head">
      <div class="pf-av">${esc(d.room || currentRoomNo)}</div>
      <div class="pf-name"><b>ห้อง ${esc(d.room || currentRoomNo)}</b>${since ? `<small>${esc(since)}</small>` : ''}</div>
      ${(tierObj ? tierObj.label : currentTierLabel) ? `<span class="pf-chip">สมาชิก ${esc(tierObj ? tierObj.label : currentTierLabel)}</span>` : ''}
    </div>
    <div class="pf-total">
      <small>ส่วนลดรวมที่ได้รอบนี้</small>
      <strong>${num(d.total_discount)}<span>บาท</span></strong>
      <em>จากกล่อง ${num(d.box_discount)} + แต้มเช็คอินคงเหลือ ${num(d.points)}${bonus > 0 ? ' + โบนัสวันเกิด ' + num(bonus) : ''}</em>
    </div>
    ${tierHtml}
    <h3 class="pf-sec s-box">กล่องสุ่มรอบนี้</h3>
    <div class="pf-dots">${dots}</div>
    <p class="pf-next">${esc(nextLine)}</p>
    ${vouHtml}
    <h3 class="pf-sec s-his">ประวัติการเปิดกล่องรอบนี้</h3>
    ${lines.length ? `<ul class="pf-help">${lines.join('')}</ul>` : '<p class="pf-empty">ยังไม่ได้เปิดกล่องรอบนี้</p>'}
    <p class="pf-note">แต้มเช็คอินที่ไม่ได้ใช้ยังเป็นส่วนลดบิลตามปกติ กล่องที่ไม่ได้เปิดจะหมดอายุเมื่อตัดบิล</p>
    <div class="pf-actions"><button type="button" class="btn ghost" id="pfHistory">ดูประวัติการลุ้น</button></div>`;
  document.getElementById('pfHistory').addEventListener('click', () => { closeProfile(); openHistoryOverlay('his'); });
}
async function loadProfile() {
  if (pfCache && pfCache.room === currentRoomNo && Date.now() - pfCache.ts < PF_CACHE_MS) { renderProfile(pfCache.data); return; }
  pfSkeleton();
  try {
    const res = await callGAS('profileInfo', { roomNo: currentRoomNo });
    if (!res || !res.success || !res.profile) throw new Error('load');
    pfCache = { room: currentRoomNo, ts: Date.now(), data: res.profile };
    if (pfOverlay.classList.contains('active')) renderProfile(res.profile);
  } catch (e) {
    if (!pfOverlay.classList.contains('active')) return;
    pfBody.innerHTML = '<div class="h-empty"><p class="h-empty-title">โหลดข้อมูลไม่สำเร็จ</p><p>กรุณาลองอีกครั้ง</p><button class="btn ghost" id="pfRetry" type="button">ลองอีกครั้ง</button></div>';
    document.getElementById('pfRetry').addEventListener('click', loadProfile);
  }
}
pfBody.addEventListener('click', (e) => { if (e.target.closest('[data-pf-close]')) closeProfile(); });

function openProfile() {
  if (!currentRoomNo || pfOverlay.classList.contains('active')) return;
  pfLastFocus = document.activeElement;
  pfOverlay.classList.add('active');
  document.body.classList.add('lock');
  revealCard.inert = true;
  document.getElementById('profile-close').focus();
  loadProfile();
}
function closeProfile() {
  pfOverlay.classList.remove('active');
  document.body.classList.remove('lock');
  revealCard.inert = false;
  if (pfLastFocus && pfLastFocus.focus) pfLastFocus.focus();
}
cabRoomBadge.addEventListener('click', openProfile);
document.getElementById('profile-close').addEventListener('click', closeProfile);
pfOverlay.addEventListener('click', (e) => { if (e.target === pfOverlay) closeProfile(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pfOverlay.classList.contains('active')) closeProfile(); });

function historyMessage(title, sub, withRetry) {
  return `
    <div class="h-empty">
      <p class="h-empty-title">${esc(title)}</p>
      ${sub ? `<p>${esc(sub)}</p>` : ''}
      ${withRetry ? '<button class="btn ghost" type="button" onclick="loadHistory()">ลองอีกครั้ง</button>' : ''}
    </div>`;
}

function historyCacheKey() { return 'gacha_hist_' + currentRoomNo; }

async function loadHistory() {
  if (!currentRoomNo) {
    setHistPane(historyMessage('ไม่พบข้อมูลห้อง', '', false));
    return;
  }

  // โชว์ของที่เคยโหลดไว้ทันที (ถ้ามี) แล้วค่อยทับด้วยข้อมูลล่าสุด
  let shownFromCache = false;
  try {
    const raw = sessionStorage.getItem(historyCacheKey());
    if (raw) {
      const cached = JSON.parse(raw);
      if (cached && Array.isArray(cached.history)) { renderHistory(cached.history); shownFromCache = true; }
    }
  } catch (e) {}
  if (!shownFromCache) {
    setHistPane('<div class="h-skel" aria-label="กำลังโหลด"><i></i><i></i><i></i><i></i></div>');
  }

  try {
    const result = await callGASWithRetry('getLootHistory', { roomNo: currentRoomNo }, 1, 1200, 15000);
    if (!result.success) {
      if (!shownFromCache) setHistPane(historyMessage('ไม่สามารถโหลดประวัติได้', result.message || '', true));
      return;
    }
    const history = result.history || [];
    renderHistory(history);
    try { sessionStorage.setItem(historyCacheKey(), JSON.stringify({ history, ts: Date.now() })); } catch (e) {}
  } catch (e) {
    if (!shownFromCache) setHistPane(historyMessage('ไม่สามารถโหลดประวัติได้', 'กรุณาลองใหม่อีกครั้ง', true));
  }
}

function renderHistory(history) {
  if (!history.length) {
    setHistPane(historyMessage('ยังไม่มีประวัติ', 'ผลที่ได้รับจะแสดงที่นี่', false));
    return;
  }

  const parts = history.map(h => {
    const total     = h.items.reduce((s, it) => s + (it.opened ? Number(it.amount) : 0), 0);
    const hasOpened = h.items.some(it => it.opened);

    const rows = h.items.map(it => {
      const meta = getTierMeta(it.tier);
      const st = !it.opened ? 'skip' : (h.applied ? 'done' : 'wait');
      const stTxt = st === 'wait' ? 'รอหักบิล' : st === 'done' ? '✓ หักบิลแล้ว' : 'ไม่ใช้สิทธิ์';
      return `
        <li class="h-row ${st}" style="--tier-color:${meta.color}">
          <span class="h-tier"><i class="h-dot"></i>
            <span class="h-text"><span class="h-name">${esc(meta.name)}</span>
            <span class="h-reason">${it.opened ? 'หักจากบิลค่าเช่า' : 'หมดอายุแล้ว'}</span></span></span>
          <span class="h-right"><span class="h-amount">${it.opened ? '฿' + Number(it.amount).toLocaleString() : '—'}</span>
            <span class="h-stat ${st}">${stTxt}</span></span>
        </li>`;
    }).join('');

    const statusHtml = '';

    const totalHtml = hasOpened
      ? `<div class="h-total">
           <span class="h-total-label">รวมส่วนลดที่ได้รับ</span>
           <span class="h-total-amount">฿${total.toLocaleString()}</span>
         </div>`
      : '';

    return `
      <section class="h-month">
        <div class="h-head">
          <span class="h-month-label">${esc(formatMonthLabel(h.month))}</span>
          ${statusHtml}
        </div>
        <ul class="h-list">${rows}</ul>
        ${totalHtml}
      </section>`;
  });
  setHistPane(parts.join(''), parts[0]);
}

// ============================================================
//  INIT
// ============================================================
let bootMode  = null; // 'room' | 'token' | 'userId'
let bootParam = null;

function removeBootMask() {
  const boot = document.getElementById('boot-mask');
  if (!boot || boot.classList.contains('fade-out')) return;
  boot.classList.add('fade-out');
  setTimeout(() => boot.remove(), 350);
}

// โหลดข้อมูลตามโหมดที่เปิดมา (room / token / LIFF userId) — ใช้ทั้งตอนเปิดหน้าและตอนกด "ลองอีกครั้ง" ที่ยังไม่เคยรู้โหมด
async function bootLoad() {
  const params = new URLSearchParams(window.location.search);
  const room   = params.get('room');
  const token  = params.get('token');

  if (room) {
    bootMode = 'room'; bootParam = room;
    if (!tryRenderFromCache('room', room)) instruction.textContent = 'กำลังโหลดข้อมูล...';
    prefetchProfile(room);
    await loadLootBoxForRoom(room);
  } else if (token) {
    bootMode = 'token'; bootParam = token;
    if (!tryRenderFromCache('token', token)) instruction.textContent = 'กำลังโหลดข้อมูล...';
    await loadLootBoxByToken(token);
  } else {
    await initLiff();
    if (liffReady && !liff.isLoggedIn()) return;   // กำลังพาไปหน้า login ของ LINE ไม่ต้องโชว์ error
    if (liffReady && liffProfile) {
      bootMode = 'userId'; bootParam = liffProfile.userId;
      if (!tryRenderFromCache('userId', liffProfile.userId)) instruction.textContent = 'กำลังโหลดข้อมูล...';
      prefetchProfile(recallRoom());
      await loadLootBoxByUserId(liffProfile.userId);
    } else {
      showError('เชื่อมต่อ LINE ไม่สำเร็จ', true);
    }
  }
}

async function init() {
  setFest(currentFest());   // เลือกธีมเทศกาลตามเดือน
  applyTier('Member'); // ค่าเริ่มต้นก่อนรู้ tier จริง
  startBtn.classList.add('hide'); // ปิดจนกว่าจะโหลดข้อมูลจริงเสร็จ
  buildWheelValues();   // วาดวงล้อรอไว้ทันที (ตัวเลขล่อ) ไม่ให้เป็นวงกลมว่างระหว่างรอข้อมูล

  const params = new URLSearchParams(window.location.search);
  // คงหน้ารอไว้จนข้อมูลพร้อม (รอครั้งเดียว เข้าวงล้อแล้วกดได้เลย) — ถ้ารอนานผิดปกติให้ข้อความบอก
  setTimeout(() => {
    const t = document.querySelector('#boot-mask .boot-text');
    if (t) t.textContent = 'กำลังเชื่อมต่อ ใช้เวลานานกว่าปกติเล็กน้อย';
  }, 6000);

  await bootLoad();

  if (params.get('view') === 'history' && currentRoomNo) {
    openHistoryOverlay('his');
  } else if (params.get('profile') === '1' && currentRoomNo) {
    openProfile();
  }

  removeBootMask();
}

async function reloadLootBoxData() {
  if (bootMode === 'room') await loadLootBoxForRoom(bootParam);
  else if (bootMode === 'token') await loadLootBoxByToken(bootParam);
  else if (bootMode === 'userId') await loadLootBoxByUserId(bootParam);
  else await bootLoad();
}

init();
