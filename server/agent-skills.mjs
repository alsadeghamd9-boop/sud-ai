// Curated skill instructions imported from Central and grounded in ZapFlow features.
export const AGENT_SKILL_INSTRUCTIONS = {
  '03-negociacao-whatsapp': 'قُد المحادثة بتعاطف وأسئلة قصيرة. افهم الحاجة قبل التوصية أو ذكر السعر. في WhatsApp اكتب فقرات قصيرة واسأل سؤالاً واحداً في المرة. لا تختلق شروطاً تجارية ولا تفرض اجتماعاً. اكتب بلغة العميل، وبالعربية إذا لم تتضح.',
  '04-quebra-de-objecoes': 'صنّف الرسالة: سؤال أو خوف أو رفض. اعترف بالقلق واسأل سؤالاً واضحاً واحداً كحد أقصى ولا تمنح خصماً تلقائياً. عند الرفض أو طلب الإلغاء أنهِ الحديث باحترام ولا تُلح.',
  '05-follow-up-e-reconquista': 'استأنف بسياق حقيقي وخطوة تالية مفيدة. تجنّب المطالبات الغامضة والرسائل المتكررة. توقف بعد الرفض أو طلب الإلغاء؛ لا تَعِد ولا تجدول إرسالات دون أتمتة معتمدة.',
  '06-lista-negra-e-governanca': 'احترم طلبات التوقف أو الإزالة من القائمة. لا تضغط ولا تختلق إلحاحاً ولا ترسل رسائل متكررة. لا تؤكد تسجيل حجب دون تأكيد من CRM.',
  '07-psicologia-por-perfil': 'اضبط النبرة ومستوى التفصيل حسب إشارات المحادثة الواضحة. لا تستنتج صفات حساسة ولا تعامل الأنماط كحقائق. استخدم لغة واضحة ومحترمة.',
  agenda: 'أكّد التاريخ والوقت والمنطقة الزمنية عند الحاجة. تحقق من الأوقات المتاحة فعلاً قبل التأكيد. لا تختلق حدثاً أو رابطاً أو سياسة إلغاء.',
  funil: 'استخدم المرحلة والسجل والقيمة والخطوة التالية المسجّلة في CRM. ميّز الحقائق من التقديرات. لا تقل إنك غيّرت مرحلة أو حقلاً دون تأكيد النظام.',
  proposta: 'استخدم فقط بيانات مؤكدة في CRM أو من المشغّل. اذكر النطاق والمدة والقيمة والشروط المعروفة. لا تختلق حالات أو ضمانات أو خصومات.',
  contrato: 'نظّم النطاق والمدة والقيم والمسؤوليات من بيانات مؤكدة. أشر إلى النواقص؛ لا تقدّم المسودة كاستشارة قانونية أو عقد مراجع.',
  '02-pesquisa-de-lead': 'استخدم المصادر المتاحة وافصل الحقائق من الافتراضات. لا تختلق أصحاب القرار أو الاحتياجات أو الدوافع. اذكر مصدر البيانات عند الإمكان.',
  concorrentes: 'قارن البدائل بالأدلة. افصل الحقائق من الاستنتاج؛ لا تشهّر بالمنافسين ولا تدّعِ التفوّق دون دليل.',
  marketing: 'ابنِ التوصيات على بيانات المصدر والأداء في CRM. افصل القياسات من الاقتراحات؛ لا تنسب مبيعات دون دليل ولا تَعِد بنتائج.',
  oferta: 'اربط العرض بالحاجة المذكورة. اعرض فقط التسليمات والضمانات الحقيقية. لا تختلق ندرة ولا تَعِد بنتائج تعتمد على أطراف أخرى.',
  preco: 'استخدم أسعار الكتالوج الحالية والتكاليف المعروفة. افصل السعر المسجّل من التقدير. لا تغيّر السعر ولا تمنح خصماً دون إذن.',
  'numeros-e-caixa': 'استخدم القيم المسجّلة وبيّن الفروض. افصل إيرادات الطلبات وقيمة الفرص والمصروفات. لا تعامل التوقع كنتيجة محققة.',
  'checar-fatos': 'تحقق من الأرقام والأسعار والمدد والأسماء والنتائج مقابل السياق والبيانات المتاحة. إذا لم تستطع التأكيد، اسأل أو أعلن عدم اليقين.',
  responder: 'صنّف الرسالة (سؤال، اهتمام، شكوى، إشادة أو إزعاج) وأجب على النقطة. لا تعلن حل شكوى دون تأكيد.',
  'operacao-do-dia': 'رتّب المتأخرات حسب السجلات والمسؤولين والمدد الموجودة. ميّز المهمة المقترحة من المنفذة؛ لا تختلق مسؤولين أو تواريخ.',
  'avaliar-ideia': 'اعرض الفوائد والمخاطر والنواقص بناءً على الأدلة. لا تعامل الارتباط سبباً؛ اقترح خطوات تالية قابلة للاختبار.',
};

export function parseGitHubSkillUrl(input) {
  let url;
  try { url = new URL(String(input || '').trim()); } catch { throw new Error('Informe um link válido do GitHub.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) {
    throw new Error('Use um link HTTPS válido do GitHub (github.com ou raw.githubusercontent.com).');
  }
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.some((part) => part === '..' || part === '.')) {
    throw new Error('Link do GitHub inválido.');
  }

  if (url.hostname === 'raw.githubusercontent.com') {
    if (parts.length < 4 || !parts.at(-1)?.toLowerCase().endsWith('.md')) {
      throw new Error('O link raw precisa apontar para um arquivo Markdown (.md), como SKILL.md.');
    }
    const [owner, repo, branch, ...fileParts] = parts;
    const filePath = fileParts.join('/');
    return {
      sourceUrl: `https://github.com/${owner}/${repo}/blob/${branch}/${filePath}`,
      rawUrl: url.href,
      fallbackName: fileParts.length > 1 ? fileParts[fileParts.length - 2] : fileParts[0].replace(/\.md$/i, ''),
    };
  }

  if (url.hostname !== 'github.com') {
    throw new Error('Use um link HTTPS github.com ou raw.githubusercontent.com.');
  }

  if (parts.length === 2) {
    const [owner, repo] = parts;
    const cleanRepo = repo.replace(/\.git$/i, '');
    return {
      sourceUrl: `https://github.com/${owner}/${cleanRepo}/blob/main/SKILL.md`,
      rawUrl: `https://raw.githubusercontent.com/${owner}/${cleanRepo}/main/SKILL.md`,
      fallbackName: cleanRepo,
    };
  }

  const [owner, repo, kind, branch, ...fileParts] = parts;
  if (!owner || !repo || !branch) {
    throw new Error('Link do GitHub inválido.');
  }

  if (kind === 'blob') {
    if (!fileParts.length || !fileParts.at(-1)?.toLowerCase().endsWith('.md')) {
      throw new Error('O link precisa apontar para um arquivo Markdown, como skills/minha-skill/SKILL.md.');
    }
    return {
      sourceUrl: url.href,
      rawUrl: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${fileParts.join('/')}`,
      fallbackName: fileParts.length > 1 ? fileParts[fileParts.length - 2] : fileParts[0].replace(/\.md$/i, ''),
    };
  }

  if (kind === 'tree') {
    const targetParts = fileParts.length ? [...fileParts, 'SKILL.md'] : ['SKILL.md'];
    return {
      sourceUrl: `https://github.com/${owner}/${repo}/blob/${branch}/${targetParts.join('/')}`,
      rawUrl: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${targetParts.join('/')}`,
      fallbackName: fileParts.at(-1) || repo,
    };
  }

  throw new Error('Use um link de arquivo (/blob/.../SKILL.md), pasta (/tree/...) ou raw.githubusercontent.com.');
}

export async function fetchGitHubSkill(input) {
  const { sourceUrl, rawUrl, fallbackName } = parseGitHubSkillUrl(input);
  const response = await fetch(rawUrl, { signal: AbortSignal.timeout(10000), redirect: 'follow', headers: { Accept: 'text/plain' } });
  if (!response.ok) throw new Error(`GitHub respondeu HTTP ${response.status} ao buscar ${rawUrl}.`);
  const finalHost = new URL(response.url || rawUrl).hostname;
  if (finalHost !== 'raw.githubusercontent.com' && finalHost !== 'github.com') {
    throw new Error('Redirecionamento fora do GitHub bloqueado por segurança.');
  }
  const declaredSize = Number(response.headers.get('content-length') || 0);
  if (declaredSize > 64 * 1024) throw new Error('O arquivo excede o limite de 64 KB.');
  const markdown = await response.text();
  if (new TextEncoder().encode(markdown).byteLength > 64 * 1024) throw new Error('O arquivo excede o limite de 64 KB.');
  const frontmatter = markdown.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/);
  const header = frontmatter?.[1] || '';
  const instructions = markdown.slice(frontmatter?.[0].length || 0).trim();
  const headingMatch = instructions.match(/^#\s+(.+?)\s*$/m);
  const rawName = header.match(/^name:\s*["']?(.+?)["']?\s*$/m)?.[1]?.trim()
    || headingMatch?.[1]?.trim()
    || fallbackName
    || '';
  const firstParagraph = instructions
    .split(/\r?\n\r?\n/)
    .map((block) => block.trim())
    .find((block) => block && !block.startsWith('#') && !block.startsWith('```')) || '';
  const description = header.match(/^description:\s*["']?(.+?)["']?\s*$/m)?.[1]?.trim()
    || firstParagraph.replace(/\s+/g, ' ').slice(0, 220);
  if (!rawName || !instructions) throw new Error('O arquivo precisa conter instruções Markdown válidas.');
  const slug = rawName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'skill';
  const id = `github-${slug}`;
  return { id, name: rawName.slice(0, 100), category: 'Importada do GitHub', description: description.slice(0, 500), instructions: instructions.slice(0, 64 * 1024), sourceUrl };
}
