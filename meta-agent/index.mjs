#!/usr/bin/env node
// وكيل محلي: يقرأ رسائل فيسبوك/ماسنجر/إنستجرام، يبعتها لـ sud-ai، ويكتب الرد في نفس المحادثة.
// بيشتغل على جهاز صاحب التطبيق فقط، وبيستخدم بروفايل كروم محفوظ عشان الدخول ما يتكرر.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, 'config.json');
const LOG_DIR = path.join(__dirname, 'logs');
const PROFILE_DIR = path.join(__dirname, 'profile');
const SEEN_PATH = path.join(__dirname, 'seen.json');
const DIAGNOSE = process.argv.includes('--diagnose');

fs.mkdirSync(LOG_DIR, { recursive: true });

function log(...parts) {
  const line = `[${new Date().toISOString()}] ${parts.join(' ')}`;
  console.log(line);
  try {
    fs.appendFileSync(path.join(LOG_DIR, 'agent.log'), line + '\n');
  } catch {}
}

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    console.error('ما لقيت ملف الإعدادات. انسخ config.example.json إلى config.json وعدّل القيم.');
    process.exit(1);
  }
  // بعض برامج ويندوز بتكتب علامة BOM في أول الملف، وJSON.parse بيرفضها.
  const rawConfig = fs.readFileSync(CONFIG_PATH, 'utf8').replace(/^\uFEFF/, '');
  const cfg = JSON.parse(rawConfig);
  if (!cfg.serverUrl) throw new Error('serverUrl ناقص في config.json');
  if (!cfg.token || String(cfg.token).startsWith('حط هنا')) {
    throw new Error('التوكن ناقص في config.json: خذه من التطبيق > الإعدادات > MCP');
  }
  return {
    pollMs: 5000,
    replyDelayMs: 2000,
    typingDelayMs: 1200,
    headed: true,
    ...cfg,
  };
}

function loadSeen() {
  try {
    return JSON.parse(fs.readFileSync(SEEN_PATH, 'utf8'));
  } catch {
    return {};
  }
}
function saveSeen(seen) {
  try {
    fs.writeFileSync(SEEN_PATH, JSON.stringify(seen, null, 2));
  } catch (err) {
    log('تحذير: ما قدرنا نحفظ seen.json:', err.message);
  }
}

// ---- جانب السيرفر ----
async function askServer(cfg, payload) {
  const res = await fetch(`${cfg.serverUrl.replace(/\/$/, '')}/api/v1/channels/inbox`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.token}` },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`السيرفر رفض الرسالة (${res.status}): ${body.error || 'بدون تفصيل'}`);
  return body;
}

async function pingServer(cfg) {
  const res = await fetch(`${cfg.serverUrl.replace(/\/$/, '')}/api/v1/channels/ping`, {
    headers: { authorization: `Bearer ${cfg.token}` },
  });
  if (!res.ok) throw new Error(`فحص الاتصال فشل (${res.status})`);
  return res.json();
}

// ---- جانب المتصفح ----
const THREAD_LIST = {
  messenger: ['a[href*="/t/"]', '[role="navigation"] a[role="link"]'],
  instagram: ['a[href*="/direct/t/"]'],
};

async function readLastMessage(page) {
  return page.evaluate(() => {
    const root = document.querySelector('[role="main"]') || document.body;
    const nodes = [...root.querySelectorAll('div[dir="auto"], span[dir="auto"]')];
    let last = null;
    for (const node of nodes) {
      const text = (node.innerText || '').trim();
      if (!text) continue;
      if (last && last.text === text) continue;
      last = { text, node };
    }
    if (!last) return null;
    const r = last.node.getBoundingClientRect();
    const base = root.getBoundingClientRect();
    const outgoing = r.left + r.width / 2 > base.left + base.width / 2;
    return { text: last.text, outgoing };
  });
}

async function currentThreadId(page) {
  const url = page.url();
  const m = url.match(/\/t\/([^/?#]+)/);
  return m ? m[1] : null;
}

async function listThreads(page, channel) {
  const selectors = THREAD_LIST[channel] || [];
  for (const sel of selectors) {
    try {
      const handles = await page.$$(sel);
      if (handles.length) return handles;
    } catch {}
  }
  return [];
}

async function sendReply(page, text) {
  const composerSelectors = [
    'div[role="main"] div[contenteditable="true"][role="textbox"]',
    'div[contenteditable="true"][role="textbox"]',
    'div[contenteditable="true"]',
  ];
  let box = null;
  for (const sel of composerSelectors) {
    box = await page.$(sel);
    if (box) break;
  }
  if (!box) throw new Error('ما لقينا خانة الكتابة في المحادثة');
  await box.click();
  await page.keyboard.type(text, { delay: 25 });
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
}

async function diagnose(page, channel) {
  const threads = await listThreads(page, channel);
  log(`تشخيص ${channel}: ${threads.length} محادثة ظاهرة في القائمة، الرابط الحالي ${page.url()}`);
  const last = await readLastMessage(page);
  log(`تشخيص ${channel}: آخر رسالة مقروءة = ${last ? `"${last.text}" (${last.outgoing ? 'صادرة' : 'واردة'})` : 'ما لقينا شي'}`);
}

async function main() {
  const cfg = loadConfig();
  log('بدء التشغيل. فحص الاتصال بالسيرفر...');
  const info = await pingServer(cfg).catch((err) => {
    log('ما قدرنا نوصل للسيرفر:', err.message);
    return null;
  });
  if (info) log('السيرفر جاهز. القنوات المدعومة:', (info.channels || []).join(', '));

  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    console.error('مكتبة playwright ما منصبة. شغّل: npm install ثم npm run install-browser');
    process.exit(1);
  }

  fs.mkdirSync(PROFILE_DIR, { recursive: true });
  const launchOptions = {
    headless: !cfg.headed,
    viewport: null,
    args: ['--disable-blink-features=AutomationControlled'],
  };
  // المتصفح: بنستخدم المثبّت على الويندوز (Edge أو Chrome) عشان ما ننزل 300 ميجا.
  // لو ما موجود، بنرجع للمتصفح اللي بيجي مع المكتبة.
  const channel = String(cfg.browserChannel || '').trim();
  let context = null;
  if (channel) {
    try {
      context = await chromium.launchPersistentContext(PROFILE_DIR, { ...launchOptions, channel });
      log(`استخدمنا المتصفح المثبّت: ${channel}`);
    } catch (err) {
      log(`ما قدرنا نفتح ${channel} (${err.message}). بنجرب المتصفح الافتراضي.`);
    }
  }
  if (!context) {
    context = await chromium.launchPersistentContext(PROFILE_DIR, launchOptions);
    log('استخدمنا متصفح المكتبة.');
  }
  context.on('close', () => {
    log('المتصفح اتقفل. بنوقف.');
    process.exit(0);
  });

  const pages = {};
  for (const [channel, conf] of Object.entries(cfg.channels || {})) {
    if (!conf?.enabled) continue;
    const page = await context.newPage();
    await page.goto(conf.url, { waitUntil: 'domcontentloaded' }).catch(() => {});
    pages[channel] = page;
    log(`فتحنا ${channel}: ${conf.url}`);
  }
  if (!Object.keys(pages).length) {
    log('ما في قناة مفعّلة في config.json.');
    return;
  }

  if (DIAGNOSE) {
    await new Promise((r) => setTimeout(r, 8000));
    for (const [channel, page] of Object.entries(pages)) await diagnose(page, channel);
    log('التشخيص خلص. اقفل النافذة.');
    return;
  }

  log('بدأنا نراقب. سجّل الدخول في النوافذ المفتوحة لو لسه ما دخلت.');
  const seen = loadSeen();

  const loop = async () => {
    for (const [channel, page] of Object.entries(pages)) {
      try {
        const threads = await listThreads(page, channel);
        for (const handle of threads.slice(0, 25)) {
          try {
            await handle.click({ timeout: 4000 });
            await page.waitForTimeout(1200);
            const threadId = (await currentThreadId(page)) || (await handle.getAttribute('href')) || '';
            if (!threadId) continue;
            const last = await readLastMessage(page);
            if (!last || last.outgoing) continue;
            const key = `${channel}:${threadId}`;
            if (seen[key] === last.text) continue;
            seen[key] = last.text;
            saveSeen(seen);

            const externalId = threadId.replace(/[^\w.-]/g, '').slice(0, 60) || key;
            log(`${channel}: رسالة جديدة في ${externalId} → السيرفر`);
            const answer = await askServer(cfg, {
              channel: channel === 'messenger' ? 'messenger' : 'instagram',
              externalId,
              name: '',
              text: last.text,
              messageId: `${channel}:${externalId}:${Buffer.from(last.text).toString('base64').slice(0, 24)}`,
            });
            const replies = (answer.replies || []).filter(Boolean);
            if (!replies.length) {
              log(`${channel}: ما في رد (${answer.paused ? 'الرد التلقائي موقوف في المحادثة' : answer.aiError || 'بدون سبب'}). ما بنكتب شي.`);
              continue;
            }
            await page.waitForTimeout(Number(cfg.typingDelayMs) || 0);
            for (const reply of replies) {
              await page.waitForTimeout(Number(cfg.replyDelayMs) || 0);
              await sendReply(page, reply);
              log(`${channel}: كتبنا الرد (${reply.length} حرف)`);
            }
          } catch (err) {
            log(`${channel}: خطأ في محادثة: ${err.message}`);
          }
        }
      } catch (err) {
        log(`${channel}: خطأ في المراقبة: ${err.message}`);
      }
    }
  };

  // حلقة مستمرة: كل pollMs نمر على القنوات.
  for (;;) {
    await loop();
    await new Promise((r) => setTimeout(r, Number(cfg.pollMs) || 5000));
  }
}

main().catch((err) => {
  log('توقف بسبب خطأ:', err.message);
  process.exit(1);
});
