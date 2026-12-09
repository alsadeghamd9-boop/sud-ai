import crypto from 'node:crypto';
import { db, getSetting, uid } from './db.mjs';
import { generateProposalForContact } from './ai.mjs';
import { queryDataJudProcess, auditLeadWebsite } from './packs.mjs';
import { sendWhatsAppText } from './baileys.mjs';
import { moveKanbanCard } from './kanban.mjs';
import { createMeeting, getAvailability } from './google-calendar.mjs';
import { checkProductAvailability, listCatalogProducts } from './catalog-v3.mjs';

export const MCP_TOOLS = [
  {
    name: 'list_contacts',
    description: 'يعرض جهات الاتصال والعملاء المحتملين في CRM مع المرحلة وقيمة الصفقة.',
    inputSchema: { type: 'object', properties: { stage: { type: 'string' } } },
  },
  {
    name: 'get_contact_dossier',
    description: 'يقرأ الملف الكامل وآخر رسائل جهة الاتصال.',
    inputSchema: { type: 'object', properties: { contact_id: { type: 'string' } }, required: ['contact_id'] },
  },
  {
    name: 'send_whatsapp_message',
    description: 'يرسل رسالة WhatsApp (عبر Baileys إن كان متصلاً) ويسجلها في صندوق الوارد.',
    inputSchema: {
      type: 'object',
      properties: { contact_id: { type: 'string' }, text: { type: 'string' } },
      required: ['contact_id', 'text'],
    },
  },
  {
    name: 'move_pipeline_stage',
    description: 'ينقل جهة اتصال في مسار كانبان (جديد، تأهيل، عرض، اجتماع، مغلق).',
    inputSchema: {
      type: 'object',
      properties: { contact_id: { type: 'string' }, stage: { type: 'string' } },
      required: ['contact_id', 'stage'],
    },
  },
  {
    name: 'list_products',
    description: 'يعرض المنتجات والخدمات والأسعار والمخزون المسجّل في CRM.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'create_proposal',
    description: 'ينشئ عرض سعر مخصصاً لجهة الاتصال من ملفها والكتالوج.',
    inputSchema: {
      type: 'object',
      properties: { contact_id: { type: 'string' }, product_id: { type: 'string' } },
      required: ['contact_id'],
    },
  },
  {
    name: 'check_calendar_availability',
    description: 'يتحقق من الأوقات المتاحة في المواعيد وتقويم جوجل (حسب صلاحيات الوكلاء).',
    inputSchema: {
      type: 'object',
      properties: {
        date: { type: 'string', description: 'YYYY-MM-DD' },
        duration_minutes: { type: 'number' },
      },
      required: ['date'],
    },
  },
  {
    name: 'schedule_meeting',
    description: 'يجدول اجتماعاً في المواعيد وينشئ رابط Google Meet فعلياً في تقويم جوجل المتصل (حسب صلاحيات الوكلاء).',
    inputSchema: {
      type: 'object',
      properties: {
        contact_id: { type: 'string' },
        title: { type: 'string' },
        scheduled_at: { type: 'string' },
        duration_minutes: { type: 'number' },
        meet_url: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['contact_id', 'title', 'scheduled_at'],
    },
  },
  {
    name: 'query_datajud_process',
    description: 'يستعلم عن قضية فعلية في API العامة DataJud (CNJ) ويبسّط التحركات.',
    inputSchema: { type: 'object', properties: { cnj_number: { type: 'string' } }, required: ['cnj_number'] },
  },
  {
    name: 'audit_lead_website',
    description: 'يجري تدقيقاً تقنياً سريعاً لموقع عميل محتمل قبل التواصل.',
    inputSchema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
  },
];

export async function handleMcpRequest(req, res) {
  const token = String(getSetting('mcp_token', '') || '');
  const auth = String(req.headers.authorization || '');
  // Só pelo header: token na URL (?token=) fica gravado em log de proxy e no histórico.
  const provided = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const valid =
    token && Buffer.byteLength(provided) === Buffer.byteLength(token) && crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(token));

  if (!valid) {
    return res.status(401).json({
      jsonrpc: '2.0',
      id: req.body?.id ?? null,
      error: { code: -32001, message: 'رمز MCP غير صالح. انسخ الرمز من تبويب التوصيلات -> MCP.' },
    });
  }

  const { id = null, method, params = {} } = req.body || {};

  if (method === 'initialize') {
    return res.json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'zapflow-os-crm', version: '1.0.0' },
      },
    });
  }

  if (method === 'tools/list') {
    return res.json({ jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } });
  }

  if (method === 'tools/call') {
    const toolName = params.name;
    const args = params.arguments || {};
    try {
      let result;
      if (toolName === 'list_contacts') {
        result = args.stage
          ? db.prepare('SELECT * FROM contacts WHERE stage = ? ORDER BY last_message_at DESC').all(args.stage)
          : db.prepare('SELECT * FROM contacts ORDER BY last_message_at DESC').all();
      } else if (toolName === 'get_contact_dossier') {
        const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(args.contact_id);
        const messages = db.prepare('SELECT * FROM messages WHERE contact_id = ? ORDER BY created_at ASC').all(args.contact_id);
        result = { contact, dossier: contact ? JSON.parse(contact.dossier_json || '{}') : null, messages };
      } else if (toolName === 'send_whatsapp_message') {
        const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(args.contact_id);
        if (!contact) throw new Error('جهة الاتصال غير موجودة');
        const wa = await sendWhatsAppText(contact.phone, args.text);
        const now = new Date().toISOString();
        db.prepare('INSERT INTO messages (id, contact_id, sender, agent_name, body, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          uid('msg'), contact.id, 'ai', 'بوت خارجي (MCP)', args.text, JSON.stringify(wa), now
        );
        db.prepare('UPDATE contacts SET last_message_at = ? WHERE id = ?').run(now, contact.id);
        result = { ok: true, ...wa };
      } else if (toolName === 'move_pipeline_stage') {
        result = moveKanbanCard({
          board: 'commercial',
          entityId: args.contact_id,
          toStage: args.stage,
          actor: 'mcp',
        });
      } else if (toolName === 'list_products') {
        result = listCatalogProducts({ search: args.q || '', type: args.type || null, category: args.category || null });
      } else if (toolName === 'check_product_availability') {
        result = checkProductAvailability({ productId: args.product_id || null, query: args.query || '', quantity: Number(args.quantity) || 1 });
      } else if (toolName === 'create_proposal') {
        result = await generateProposalForContact(args.contact_id, args.product_id);
      } else if (toolName === 'check_calendar_availability') {
        result = await getAvailability({
          date: args.date,
          durationMinutes: args.duration_minutes || 30,
          actor: 'agent',
        });
      } else if (toolName === 'schedule_meeting') {
        result = await createMeeting(
          {
            contact_id: args.contact_id,
            title: args.title,
            scheduled_at: args.scheduled_at,
            duration_minutes: args.duration_minutes || 30,
            meet_url: args.meet_url || '',
            notes: args.notes || 'مجدول عبر MCP',
            attendees: args.attendees || [],
          },
          { actor: 'agent' }
        );
      } else if (toolName === 'query_datajud_process') {
        result = await queryDataJudProcess(args.cnj_number);
      } else if (toolName === 'audit_lead_website') {
        result = await auditLeadWebsite(args.url);
      } else {
        throw new Error(`أداة MCP غير معروفة: ${toolName}`);
      }

      return res.json({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] },
      });
    } catch (err) {
      return res.json({
        jsonrpc: '2.0',
        id,
        error: { code: -32000, message: err.message },
      });
    }
  }

  return res.json({ jsonrpc: '2.0', id, error: { code: -32601, message: `طريقة غير مدعومة: ${method}` } });
}
