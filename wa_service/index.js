/**
 * خدمة الواتساب المجاني لإرسال رموز التحقق (Baileys — واتساب متعدد الأجهزة).
 * تتصل بواتساب عبر ربط جهاز (QR)، وتُرسل رسائل نصية مجاناً من رقم المالك.
 * يستدعيها الباك إند (FastAPI) عبر HTTP محلي محميّ بترويسة سرية.
 */
const express = require('express');
const pino = require('pino');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
// Baileys 7.x (ESM) — يُحمَّل ديناميكياً. الإصدار 6.x كان يفشل بـ bad-request مع الأرقام الجديدة
let makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, makeCacheableSignalKeyStore;
async function loadBaileys() {
  if (makeWASocket) return;
  const B = await import('@whiskeysockets/baileys');
  makeWASocket = B.makeWASocket || B.default?.default || B.default;
  ({ useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, makeCacheableSignalKeyStore } = B);
}

const PORT = process.env.WA_SERVICE_PORT || 3002;
const HOST = process.env.WA_SERVICE_HOST || '127.0.0.1';
const AUTH_TOKEN = process.env.WA_SERVICE_TOKEN || '';
const AUTH_DIR = process.env.WA_AUTH_DIR || '/app/wa_service/auth';

const logger = pino({ level: 'warn' });

let sock = null;
let connected = false;
let currentQR = null; // dataURL
let lastError = null;
let starting = false;
let reconnectDelay = 5000;  // backoff exponential (max 60s)
let reconnectTimer = null;

// ═══════════════════════════════════════════════════════════════════════════
// 🔑 Message store للـ Baileys getMessage callback — يُصلح "Waiting for this message"
// سبب "Waiting for this message": عند فشل فك تشفير رسالة عند المستقبِل، Baileys
// يحتاج استرجاع الرسالة الأصلية لإعادة إرسالها (retry). بدون هذه الذاكرة، الرسالة
// تبقى عالقة إلى الأبد عند المستقبِل.
// v2 Feb 2026: الذاكرة + ملف Persistent (يبقى بين إعادة التشغيل)
// نحفظ آخر 2000 رسالة لمدة 7 أيام (WhatsApp retry window ≈ 7 أيام)
// ═══════════════════════════════════════════════════════════════════════════
const MESSAGE_STORE = new Map();  // key = `${remoteJid}:${id}`, value = { message, savedAt }
const MESSAGE_STORE_MAX = 2000;
const MESSAGE_STORE_TTL_MS = 7 * 24 * 3600 * 1000;  // 7 أيام (نافذة إعادة الإرسال في WhatsApp)
const MESSAGE_STORE_FILE = path.join(AUTH_DIR, 'message-store.json');

// تحميل الذاكرة من القرص عند الإقلاع
function loadMessageStore() {
  try {
    if (!fs.existsSync(MESSAGE_STORE_FILE)) return;
    const raw = fs.readFileSync(MESSAGE_STORE_FILE, 'utf8');
    const data = JSON.parse(raw);
    const now = Date.now();
    let loaded = 0;
    for (const [k, v] of Object.entries(data || {})) {
      if (v && v.savedAt && (now - v.savedAt) < MESSAGE_STORE_TTL_MS) {
        MESSAGE_STORE.set(k, v);
        loaded++;
      }
    }
    console.log(`[MessageStore] Loaded ${loaded} messages from disk`);
  } catch (e) { console.error('[MessageStore] Load failed:', e.message); }
}

// حفظ دوري على القرص (كل دقيقتين)
let saveStoreScheduled = false;
function scheduleSaveStore() {
  if (saveStoreScheduled) return;
  saveStoreScheduled = true;
  setTimeout(() => {
    try {
      if (!fs.existsSync(AUTH_DIR)) fs.mkdirSync(AUTH_DIR, { recursive: true });
      const obj = Object.fromEntries(MESSAGE_STORE);
      fs.writeFileSync(MESSAGE_STORE_FILE, JSON.stringify(obj), 'utf8');
    } catch (e) { /* ignore */ }
    saveStoreScheduled = false;
  }, 120000);  // كل دقيقتين
}

function storeMessage(remoteJid, id, message) {
  if (!remoteJid || !id || !message) return;
  // تنظيف دوري: احذف أقدم المدخلات إن تجاوز الحجم
  if (MESSAGE_STORE.size >= MESSAGE_STORE_MAX) {
    const oldest = MESSAGE_STORE.keys().next().value;
    if (oldest) MESSAGE_STORE.delete(oldest);
  }
  MESSAGE_STORE.set(`${remoteJid}:${id}`, { message, savedAt: Date.now() });
  scheduleSaveStore();
}

function getStoredMessage(key) {
  const entry = MESSAGE_STORE.get(key);
  if (!entry) return null;
  if (Date.now() - entry.savedAt > MESSAGE_STORE_TTL_MS) {
    MESSAGE_STORE.delete(key);
    return null;
  }
  return entry.message;
}

// تحميل الذاكرة فور الإقلاع
loadMessageStore();

// تنظيف دوري للمدخلات المنتهية (كل 10 دقائق)
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of MESSAGE_STORE.entries()) {
    if (now - v.savedAt > MESSAGE_STORE_TTL_MS) MESSAGE_STORE.delete(k);
  }
}, 10 * 60 * 1000);

function resetAuthDir() {
  try {
    if (!fs.existsSync(AUTH_DIR)) return;
    for (const f of fs.readdirSync(AUTH_DIR)) {
      try { fs.unlinkSync(path.join(AUTH_DIR, f)); } catch (_) {}
    }
    console.log('WA auth dir reset for fresh pairing');
  } catch (e) { console.error('resetAuthDir error:', e.message); }
}

async function tearDownSock() {
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  try { if (sock) { sock.end && sock.end(undefined); sock.ev && sock.ev.removeAllListeners && sock.ev.removeAllListeners(); } } catch (_) {}
  sock = null;
  connected = false;
  currentQR = null;
}

async function startSock() {
  if (starting) return;
  starting = true;
  try {
    await loadBaileys();
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
    sock = makeWASocket({
      version,
      auth: {
        creds: state.creds,
        // تخزين مفاتيح Signal مؤقتاً في الذاكرة — يُسرّع فك التشفير 10x
        keys: makeCacheableSignalKeyStore(state.keys, logger),
      },
      logger,
      browser: ['Maestro EGP', 'Chrome', '1.0.0'],
      markOnlineOnConnect: false,
      // ⚡ لا تزامن تاريخ الرسائل القديمة — نحن نرسل فقط
      syncFullHistory: false,
      // 🔑 الحل الحاسم لـ "Waiting for this message":
      //    Baileys يستدعي هذه الدالة عندما يُطلب منه إعادة إرسال رسالة فشلت
      //    عند المستقبِل. نُرجع نص الرسالة من الذاكرة ليعيد تشفيرها وإرسالها.
      //    v2: نعيد undefined (ليس ''), وذلك يُشير لـBaileys بتوليد sessionReset
      //    لإصلاح جلسة Signal التالفة بدل الحلقة اللانهائية.
      getMessage: async (key) => {
        const storeKey = `${key.remoteJid}:${key.id}`;
        const msg = getStoredMessage(storeKey);
        if (msg) return msg;
        // fallback: undefined → Baileys سيُنشئ session reset (أفضل من string فارغ)
        return undefined;
      },
      // استعادة الاتصال التلقائية عند فشل مؤقت (أسرع = أفضل)
      retryRequestDelayMs: 1000,
      // الحد الأقصى لمحاولات إعادة الإرسال قبل الاستسلام (منع حلقات)
      maxMsgRetryCount: 5,
      // إرسال presence مرة واحدة بعد الاتصال
      emitOwnEvents: false,
      // عدم تنزيل الوسائط الواردة (نحن مرسل فقط)
      shouldIgnoreJid: () => false,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;
      if (qr) {
        try {
          currentQR = await QRCode.toDataURL(qr);
          lastError = null;
          reconnectDelay = 5000;  // Reset on successful QR
        } catch (e) { currentQR = null; }
      }
      if (connection === 'open') {
        connected = true;
        currentQR = null;
        lastError = null;
        reconnectDelay = 5000;
        console.log('WA connected ✅');
      }
      if (connection === 'close') {
        connected = false;
        const code = lastDisconnect?.error?.output?.statusCode;
        const msg = lastDisconnect?.error?.message || null;
        // 408 = timeout بلا مسح — طبيعي، لا نعرضه كخطأ للمستخدم
        if (code !== 408 && msg !== 'Connection Closed') {
          lastError = msg;
        }
        console.log('WA closed. code=', code, 'msg=', msg);
        if (code === DisconnectReason.loggedOut) {
          currentQR = null;
          lastError = 'تم تسجيل الخروج — أعد ربط الجهاز';
        } else {
          starting = false;
          // exponential backoff: 5s → 10s → 20s → 40s → 60s (capped)
          const delay = reconnectDelay;
          reconnectDelay = Math.min(reconnectDelay * 2, 60000);
          reconnectTimer = setTimeout(() => startSock().catch(() => {}), delay);
          return;
        }
      }
    });
  } catch (e) {
    lastError = e.message;
    console.error('startSock error:', e.message);
  } finally {
    starting = false;
  }
}

function auth(req, res, next) {
  if (!AUTH_TOKEN) return next();
  if (req.headers['x-wa-token'] !== AUTH_TOKEN) {
    return res.status(401).json({ ok: false, error: 'unauthorized' });
  }
  next();
}

const app = express();
app.use(express.json());

app.get('/status', auth, (req, res) => {
  res.json({ connected, qr: currentQR, error: lastError });
});

app.post('/send', auth, async (req, res) => {
  try {
    const { phone, message } = req.body || {};
    if (!phone || !message) return res.status(400).json({ ok: false, error: 'phone_and_message_required' });
    if (!connected || !sock) return res.status(503).json({ ok: false, error: 'not_connected' });
    const digits = String(phone).replace(/[^0-9]/g, '');
    let jid = `${digits}@s.whatsapp.net`;
    // تحقق أن الرقم مسجّل في واتساب
    let exists = true;
    try {
      const r = await sock.onWhatsApp(jid);
      exists = Array.isArray(r) && r.length > 0 && r[0]?.exists;
      if (exists && r[0]?.jid) jid = r[0].jid;
    } catch (e) { /* تجاهل الفحص وحاول الإرسال */ }
    if (!exists) return res.status(422).json({ ok: false, error: 'not_on_whatsapp' });
    // v2 Feb 2026: assertSessions قبل الإرسال — يُجبر Baileys على بناء جلسة Signal
    //   جديدة إذا كانت الحالية تالفة. هذا يحل "Waiting for this message" للرسائل الجديدة.
    try { await sock.assertSessions([jid], false); } catch (_) {}
    const content = { text: message };
    const sent = await sock.sendMessage(jid, content);
    // 🔑 حفظ الرسالة في الذاكرة لإعادة الإرسال عند فشل فك التشفير عند المستقبِل
    if (sent?.key?.id) {
      storeMessage(jid, sent.key.id, content);
    }
    res.json({ ok: true, id: sent?.key?.id });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// إرسال رسالة مع صورة (لهوية موحّدة: شعار + محتوى caption)
// body: { phone, caption, image_b64 } — image_b64 = base64 بلا prefix
app.post('/send-media', auth, async (req, res) => {
  try {
    const { phone, caption, image_b64 } = req.body || {};
    if (!phone || !image_b64) return res.status(400).json({ ok: false, error: 'phone_and_image_required' });
    if (!connected || !sock) return res.status(503).json({ ok: false, error: 'not_connected' });
    const digits = String(phone).replace(/[^0-9]/g, '');
    let jid = `${digits}@s.whatsapp.net`;
    let exists = true;
    try {
      const r = await sock.onWhatsApp(jid);
      exists = Array.isArray(r) && r.length > 0 && r[0]?.exists;
      if (exists && r[0]?.jid) jid = r[0].jid;
    } catch (e) { /* ignore */ }
    if (!exists) return res.status(422).json({ ok: false, error: 'not_on_whatsapp' });
    const imgBuffer = Buffer.from(image_b64, 'base64');
    // v2 Feb 2026: assertSessions قبل الإرسال — يُصلح جلسة Signal التالفة
    try { await sock.assertSessions([jid], false); } catch (_) {}
    const content = { image: imgBuffer, caption: caption || '' };
    const sent = await sock.sendMessage(jid, content);
    // 🔑 حفظ الرسالة لإعادة الإرسال عند فشل فك التشفير
    if (sent?.key?.id) {
      storeMessage(jid, sent.key.id, content);
    }
    res.json({ ok: true, id: sent?.key?.id });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/logout', auth, async (req, res) => {
  try {
    if (sock) { try { await sock.logout(); } catch (e) {} }
    connected = false; currentQR = null; sock = null;
    // احذف ملفات الجلسة لإجبار QR جديد
    try {
      const fs = require('fs');
      fs.rmSync(AUTH_DIR, { recursive: true, force: true });
    } catch (e) {}
    setTimeout(() => startSock().catch(() => {}), 1000);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/reconnect', auth, async (req, res) => {
  try { await startSock(); res.json({ ok: true }); }
  catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

// ربط برقم الهاتف (Pairing Code) — بديل مسح QR: المالك يُدخل رقمه ويحصل على رمز يُدخله في واتساب
app.post('/pair', auth, async (req, res) => {
  try {
    const { phone, force } = req.body || {};
    if (!phone) return res.status(400).json({ ok: false, error: 'phone_required' });
    if (connected) return res.status(400).json({ ok: false, error: 'already_connected' });
    const digits = String(phone).replace(/[^0-9]/g, '');
    if (digits.length < 8) return res.status(400).json({ ok: false, error: 'invalid_phone' });
    
    // إعادة تهيئة كاملة (إن طلب المستخدم force أو الجلسة تالفة)
    if (force || (sock && sock.authState?.creds?.registered)) {
      await tearDownSock();
      resetAuthDir();
    }
    if (!sock) {
      await startSock();
      // انتظر حتى يستقر الـsocket ويسمح بطلب الرمز
      for (let i = 0; i < 15 && !sock?.authState; i++) {
        await new Promise((r) => setTimeout(r, 500));
      }
      // انتظر إضافي لضمان أن الـsocket جاهز لاستقبال طلب رمز الربط
      await new Promise((r) => setTimeout(r, 2500));
    }
    if (sock?.authState?.creds?.registered) return res.status(400).json({ ok: false, error: 'already_registered' });
    
    // جرّب requestPairingCode مع إعادة محاولة عند فشل مؤقت
    let code = null, attempts = 0, lastErr = null;
    while (!code && attempts < 5) {
      try {
        code = await sock.requestPairingCode(digits);
      } catch (e) {
        lastErr = e;
        attempts++;
        console.log(`pair attempt ${attempts} failed:`, e.message);
        // إذا الـsocket مغلق، ابدأ واحدة جديدة
        if (e.message && (e.message.includes('Connection Closed') || e.message.includes('closed'))) {
          starting = false;
          await new Promise((r) => setTimeout(r, 1000));
          try { await startSock(); } catch (_) {}
          await new Promise((r) => setTimeout(r, 2000));
        } else {
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    }
    if (!code) {
      const em = (lastErr && lastErr.message) ? lastErr.message : 'pairing_failed';
      // ترجم رسالة Baileys المزعجة لرسالة عربية أوضح
      const friendly = em.includes('Connection Closed')
        ? 'الخدمة تُعيد الاتصال — انتظر 15 ثانية ثم اضغط "توليد الرمز" مرة أخرى.'
        : em;
      return res.status(500).json({ ok: false, error: friendly });
    }
    const formatted = code.match(/.{1,4}/g)?.join('-') || code;
    res.json({ ok: true, code: formatted });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// تصفير كامل للجلسة — يُطهّر مجلد auth ويُعيد التشغيل
app.post('/reset', auth, async (req, res) => {
  try {
    await tearDownSock();
    resetAuthDir();
    lastError = null;
    reconnectDelay = 5000;
    startSock().catch(() => {});
    res.json({ ok: true, message: 'reset scheduled' });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.listen(PORT, HOST, () => {
  console.log(`WA service listening on ${HOST}:${PORT}`);
  startSock().catch((e) => console.error(e.message));
});
