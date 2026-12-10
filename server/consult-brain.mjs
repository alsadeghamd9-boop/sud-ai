/**
 * Cérebro da Consulta: leitura operacional, follow-ups, comandos em PT
 * e continuidade de assunto — sem despejar catálogo.
 */


function fold(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

function lines(...parts) {
  return parts.filter((p) => p != null && String(p).trim() !== '').join('\n');
}

function pickAction(actions, id) {
  return (actions || []).find((a) => a.id === id) || null;
}

/** Uma linha de leitura pro operador — só com o que veio das fontes. */
export function buildInsight(out = {}) {
  const e = out.entities || {};
  const c = out.data?.company || {};
  const matches = out.matches || [];
  const bits = [];

  if (e.kind === 'company') {
    if (e.situation) bits.push(e.situation);
    if (e.city || e.uf) bits.push([e.city, e.uf].filter(Boolean).join('/'));
    if (c.porte) bits.push(c.porte);
    if (!(e.phones || []).length) bits.push('لا هاتف عام');
    else bits.push('tem telefone');
    if ((e.sites || []).length) bits.push(`site ${e.sites[0]}`);
    if (matches.length) bits.push(`موجود في القاعدة (${matches[0].name})`);
    else bits.push('fora da base');
  } else if (e.kind === 'domain') {
    bits.push(e.name || 'نطاق');
    if ((e.emails || []).length) bits.push('e-mail no registro');
    if (matches.length) bits.push('موجود في القاعدة');
    else bits.push('fora da base');
  } else if (e.kind === 'process') {
    if (e.tribunal) bits.push(e.tribunal);
    if (e.classe) bits.push(e.classe);
    if (matches.length) bits.push(`ligado a ${matches[0].name}`);
    else bits.push('بلا ربط في القاعدة');
  }

  return bits.filter(Boolean).slice(0, 5).join(' · ');
}

/** Próximas perguntas naturais — nunca chips de API. */
export function buildFollowUps(out = {}) {
  const e = out.entities || {};
  const c = out.data?.company || {};
  const matches = out.matches || [];
  const asks = [];

  if (e.kind === 'company') {
    if ((c.socios || []).length) asks.push('من هم الشركاء؟');
    if ((e.phones || []).length || (e.emails || []).length) asks.push('أعطني الهاتف');
    else if ((e.sites || []).length) asks.push(`افحص النطاق ${e.sites[0]}`);
    if (e.address || e.cep) asks.push('أعطني العنوان');
    if (matches.length) asks.push('هل هو في القاعدة؟');
    else asks.push('حوّله إلى عميل محتمل');
    if ((e.sites || []).length && !asks.some((a) => /النطاق/.test(a))) {
      asks.push(`افحص الموقع ${e.sites[0]}`);
    }
    if (c.capital) asks.push('ما رأس المال؟');
  } else if (e.kind === 'domain') {
    asks.push('أعطني البريد');
    asks.push(matches.length ? 'هل هو في القاعدة؟' : 'حوّله إلى عميل محتمل');
    if (e.name) asks.push(`افحص النطاق ${e.name}`);
  } else if (e.kind === 'process') {
    asks.push(matches.length ? 'من العميل المرتبط؟' : 'هل هو في القاعدة؟');
    asks.push('ما المحكمة؟');
  }

  // unique, max 3
  const seen = new Set();
  return asks.filter((a) => {
    const k = fold(a);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, 3);
}

export function decorateOpsResult(out) {
  if (!out || !out.entities) return out;
  const insight = buildInsight(out);
  const followUps = buildFollowUps(out);
  return {
    ...out,
    insight,
    followUps,
    suggestions: followUps,
  };
}

/**
 * Comandos em linguagem natural com foco aberto.
 * Retorna null se não for comando.
 */
export function parseOpsCommand(question, context = {}) {
  const l = fold(question).trim();
  if (!l || !context?.entities) return null;
  const entities = context.entities;
  const actions = context.actions || [];
  const name = entities.fantasy || entities.name || 'isso';

  // salvar conhecimento aprendido na Consulta
  if (
    /\b(salva(r)?\s+(o\s+)?conhecimento|salva(r)?\s+(isso|essa\s+ficha|esse\s+dado)|aprende(r)?\s+(isso|essa)|guarda(r)?\s+(no\s+)?conhecimento|memoriza(r)?)\b/.test(
      l
    ) ||
    /(احفظ|سجّل|سجل)\s+(المعرفة|المعلومة|هذا|هذه)/.test(l)
  ) {
    return { type: 'save_knowledge' };
  }

  // criar lead
  if (
    /\b(cria(r)?(\s+um)?\s+lead|vira\s+lead|transforma(r)?\s+em\s+lead|gera\s+lead|salva\s+(como\s+)?lead|quero\s+(um\s+)?lead)\b/.test(
      l
    ) ||
    /(انشئ|حوله|حولها|اجعل)\s*(الى\s+)?(عميل|عميلا)\s*(محتمل|محتملا)?/.test(l)
  ) {
    const action = pickAction(actions, 'create_lead');
    if (action) return { type: 'crm', action, confirm: `تم إنشاء عميل محتمل لـ ${name}.` };
  }

  // esteira / pipeline
  if (
    /\b(esteira|pipeline|qualifica(r|do)?|coloca(r)?\s+na\s+esteira|manda\s+pro\s+funil|pro\s+funil)\b/.test(l) ||
    /(اضفه|اضفها|ضعه|ضعها)\s*(الى|في|على)?\s*(المسار|مسار|القمع)/.test(l)
  ) {
    const action = pickAction(actions, 'pipeline');
    if (action) return { type: 'crm', action, confirm: `${name} في المسار.` };
  }

  // vincular
  if (/\b(vincula(r)?|liga(r)?\s+(ao|no|na)\s+cliente|amarra(r)?)\b/.test(l)) {
    const action = pickAction(actions, 'link_customer');
    const matches = context.matches || [];
    if (action && matches.length) {
      return {
        type: 'crm',
        action: {
          ...action,
          payload: { ...action.payload, contactId: matches[0].id },
        },
        confirm: `ربط مع ${matches[0].name}.`,
      };
    }
    if (!matches.length) {
      return {
        type: 'say',
        title: 'الربط',
        answer: lines(
          `${name} لا يطابق أي سجل في القاعدة بعد.`,
          'أنشئ العميل المحتمل أو ابحث عن العميل في صفحة العملاء.'
        ),
      };
    }
  }

  // copiar
  if (/\b(copia(r)?|me\s+passa|passa\s+o|manda\s+o)\b/.test(l) || /(انسخ|انقل|اعطني)\s*(رابط)?\s*(الموقع|الرابط|النطاق)?/.test(l)) {
    if ((/\b(email|e-mail)\b/.test(l) || /(البريد|الايميل|الإيميل)/.test(l)) && entities.emails?.[0]) {
      return {
        type: 'copy',
        value: entities.emails[0],
        title: 'البريد الإلكتروني',
        answer: entities.emails[0],
      };
    }
    if ((/\b(telefone|fone|whatsapp|wpp|celular)\b/.test(l) || /(الهاتف|الجوال|واتساب)/.test(l)) && entities.phones?.[0]) {
      return {
        type: 'copy',
        value: entities.phones[0],
        wa: `https://wa.me/55${String(entities.phones[0]).replace(/^55/, '')}`,
        title: 'الهاتف',
        answer: entities.phones[0],
      };
    }
    if ((/\b(site|dominio|domínio|url)\b/.test(l) || /(الموقع|الرابط|النطاق)/.test(l)) && entities.sites?.[0]) {
      const site = entities.sites[0].startsWith('http')
        ? entities.sites[0]
        : `https://${entities.sites[0]}`;
      return { type: 'copy', value: site, title: 'الموقع', answer: site };
    }
    if ((/\b(cnpj|documento)\b/.test(l) || /(السجل التجاري|الرقم الضريبي)/.test(l)) && entities.cnpj) {
      return { type: 'copy', value: entities.cnpj, title: 'السجل التجاري', answer: entities.cnpj };
    }
    if ((/\b(endereco|endereço)\b/.test(l) || /(العنوان)/.test(l)) && entities.address) {
      return { type: 'copy', value: entities.address, title: 'العنوان', answer: entities.address };
    }
    if ((/\b(processo)\b/.test(l) || /(القضية)/.test(l)) && entities.processNumber) {
      return {
        type: 'copy',
        value: entities.processDisplay || entities.processNumber,
        title: 'رقم القضية',
        answer: entities.processDisplay || entities.processNumber,
      };
    }
  }

  // abrir ficha / dossiê do foco (dela/dele/dessa/deste ou sem complemento)
  if (
    (/\b(abre|abrir|mostra|mostrar|exibe|exibir|traz|puxa)\b/.test(l) || /(افتح|اعرض|أظهر|اظهر)/.test(l)) &&
    (/\b(ficha|dossi[eê]|board|painel|prontuario|prontuário)\b/.test(l) || /(الملف|البطاقة|اللوحة)/.test(l)) &&
    !/\b(cnpj|cep|processo|dominio|domínio)\b/.test(l)
  ) {
    return {
      type: 'open_ficha',
      title: `الملف · ${name}`,
      answer: lines(
        `ملف **${name}** مفتوح في اللوحة.`,
        'عميل محتمل، المسار، نسخ الموقع — أو اسأل عما ينقص.'
      ),
    };
  }

  // abrir whatsapp
  if (/\b(abre|abrir|chama|chamar|manda zap|whatsapp)\b/.test(l) && entities.phones?.[0]) {
    const phone = entities.phones[0];
    return {
      type: 'copy',
      value: phone,
      wa: `https://wa.me/55${String(phone).replace(/^55/, '')}`,
      title: 'WhatsApp',
      answer: lines(`WhatsApp: ${phone}`, 'افتحه من زر اللوحة أو الصقه في التطبيق.'),
    };
  }

  // aprofundar domínio a partir do foco empresa
  if (
    (/\b(consulta(r)?\s+(o\s+)?(site|dominio|domínio)|olha(r)?\s+(o\s+)?(site|dominio|domínio)|whois|dns|ssl)\b/.test(
      l
    ) || /(افحص|افتح|استعلم|استعلام)\s*(عن)?\s*(الموقع|النطاق|الدومين)/.test(l)) &&
    entities.sites?.[0]
  ) {
    const host = fold(l).match(/([a-z0-9-]+\.(?:com\.)?br|[a-z0-9-]+\.[a-z]{2,})/);
    return {
      type: 'lookup_domain',
      domain: host?.[1] || entities.sites[0],
    };
  }

  // CEP do foco
  if (/\b(consulta(r)?\s+(o\s+)?cep|geo|coordenadas)\b/.test(l) && entities.cep) {
    return { type: 'lookup_cep', cep: entities.cep };
  }

  return null;
}

export function runOpsCommand(cmd) {
  if (!cmd) return null;
  if (cmd.type === 'say') {
    return {
      ok: true,
      title: cmd.title || 'استشارة',
      answer: cmd.answer,
      intent: 'ops_command',
      suggestions: [],
    };
  }
  if (cmd.type === 'copy') {
    return {
      ok: true,
      title: cmd.title || 'تم النسخ',
      answer: cmd.answer,
      intent: 'ops_command',
      copyValue: cmd.value,
      wa: cmd.wa || undefined,
      suggestions: [],
    };
  }
  if (cmd.type === 'crm' && cmd.action) {
    return {
      ok:true,title:'تأكيد الإجراء',answer:'راجع التغيير قبل تطبيقه في CRM.',
      intent:'ops_command',pendingAction:{needsConfirmation:true,action:cmd.action.id,payload:cmd.action.payload || {},message:cmd.action.label},suggestions:[]
    };
  }
  return null;
}

/** Continuação conversacional com foco aberto — além do answerFromOpsContext básico. */
export function answerBrainFollowup(question, context = {}) {
  const entities = context.entities || {};
  const company = context.data?.company || {};
  const matches = Array.isArray(context.matches) ? context.matches : [];
  if (!entities || (!entities.cnpj && !entities.sites?.length && !entities.processNumber && !entities.name)) {
    return null;
  }

  const l = fold(question);
  const name = entities.fantasy || entities.name || 'هذه العملية';

  const pack = (title, answer, extra = {}) => ({
    ok: true,
    title,
    answer,
    intent: 'ops_context',
    entities,
    data: context.data,
    matches,
    actions: context.actions || [],
    followUps: buildFollowUps({ entities, data: context.data, matches }),
    sources: [{ name: 'سياق العملية المفتوحة', note: 'ok' }],
    ...extra,
  });

  // “me dá tudo / completo / de novo”
  if (/\b(tudo|completo|de novo|repete|resumo|me fala|conta\s+(mais|td|tudo)|o que (e|é)|status)\b/.test(l)) {
    return pack(
      `ملخص · ${name}`,
      lines(
        name,
        entities.cnpj ? `السجل التجاري ${entities.cnpj}` : null,
        entities.situation ? `الحالة: ${entities.situation}` : null,
        company.porte ? `الحجم: ${company.porte}` : null,
        company.abertura ? `التأسيس: ${company.abertura}` : null,
        company.capital ? `رأس المال: ${company.capital}` : null,
        entities.cnae ? `النشاط: ${entities.cnae}` : null,
        entities.address || [entities.city, entities.uf].filter(Boolean).join(' / ') || null,
        (entities.phones || [])[0] ? `هاتف: ${entities.phones[0]}` : null,
        (entities.emails || [])[0] ? `البريد: ${entities.emails[0]}` : null,
        (entities.sites || [])[0] ? `الموقع: ${entities.sites[0]}` : null,
        matches.length ? `في القاعدة: ${matches.map((m) => m.name).join(', ')}` : 'خارج القاعدة',
        buildInsight({ entities, data: context.data, matches })
      )
    );
  }

  if (/\b(capital|patrimonio|patrimônio)\b/.test(l) || /(راس المال|رأس المال)/.test(l)) {
    return pack(
      `رأس المال · ${name}`,
      company.capital ? `رأس المال: ${company.capital}` : 'رأس المال لم يظهر في المصادر.'
    );
  }

  if (/\b(situacao|situação|ativa|baixada|inapta|suspensa)\b/.test(l)) {
    return pack(
      `الحالة · ${name}`,
      entities.situation
        ? `${name} حالته ${entities.situation}.`
        : 'الحالة السجلاتية لم تظهر في المصادر.'
    );
  }

  if (/\b(idade|quando abriu|abertura|fundada|fundacao|fundação)\b/.test(l)) {
    return pack(
      `التأسيس · ${name}`,
      company.abertura ? `التأسيس: ${company.abertura}` : 'تاريخ التأسيس لم يظهر.'
    );
  }

  if (/\b(risco|vale a pena|confiavel|confiável|seria(a)?)\b/.test(l)) {
    const notes = [];
    if (entities.situation) {
      const sit = fold(entities.situation);
      if (/ativa|ativa regular|isenta/.test(sit)) notes.push(`الحالة العامة: ${entities.situation}.`);
      else notes.push(`تنبيه: الحالة ${entities.situation}.`);
    }
    if (company.porte) notes.push(`الحجم: ${company.porte}.`);
    if (company.abertura) notes.push(`مفتوحة منذ ${company.abertura}.`);
    if (!(ePhones(entities).length)) notes.push('لا هاتف عام في المصادر.');
    notes.push('هذه قراءة لبيانات عامة وليست تدقيقاً شاملاً.');
    return pack(`قراءة · ${name}`, lines(...notes));
  }

  if (/\b(secundari|outras atividades|cnaes?\s+secund)\b/.test(l)) {
    const list = company.secundarias || [];
    if (!list.length) return pack(`الأنشطة · ${name}`, 'لا أنشطة ثانوية في المصادر.');
    return pack(
      `الأنشطة · ${name}`,
      lines(...list.slice(0, 8).map((s) => `· ${s}`))
    );
  }

  if (/\b(natureza|juridica|jurídica)\b/.test(l)) {
    return pack(
      `الشكل القانوني · ${name}`,
      company.natureza || 'الشكل القانوني لم يظهر.'
    );
  }

  if ((/\b(tribunal|classe|orgao|órgão)\b/.test(l) || /(المحكمة|محكمة)/.test(l)) && entities.kind === 'process') {
    return pack(
      `القضية · ${name}`,
      lines(
        entities.processDisplay || entities.processNumber,
        entities.tribunal ? `المحكمة: ${entities.tribunal}` : null,
        entities.classe ? `الفئة: ${entities.classe}` : null
      )
    );
  }

  if (/\b(proximo|próximo|e agora|o que (eu )?fa[cç]o|sugere|sugest)\b/.test(l)) {
    const insight = buildInsight({ entities, data: context.data, matches });
    const moves = [];
    if (!matches.length) moves.push('أنشئ عميلًا محتملًا أو أضفه إلى المسار');
    else moves.push(`اربط بـ ${matches[0].name}`);
    if ((entities.phones || [])[0]) moves.push('افتح WhatsApp للرقم العام');
    if ((entities.sites || [])[0]) moves.push(`استعلم عن النطاق ${entities.sites[0]}`);
    if (!(entities.phones || []).length && (entities.sites || []).length) {
      moves.push('Buscar contato no site');
    }
    return pack(
      `التالي · ${name}`,
      lines(insight, '', ...moves.map((m, i) => `${i + 1}. ${m}`))
    );
  }

  // site / domínio do foco — resposta direta, sem reabrir board
  if (/\b(site|dominio|domínio|url|link|www)\b/.test(l) && (entities.sites || [])[0]) {
    const site = entities.sites[0];
    const url = site.startsWith('http') ? site : `https://${site}`;
    return {
      ok: true,
      title: `الموقع · ${name}`,
      answer: lines(`موقع **${name}**: \`${site}\``, url),
      intent: 'site_answer',
      entities,
      data: context.data,
      matches,
      actions: context.actions || [],
      copyValue: url,
      followUps: ['انسخ رابط الموقع', 'افحص الموقع', 'حوّله إلى عميل محتمل'],
      sources: [{ name: 'تركيز مفتوح', note: 'الموقع' }],
    };
  }

  // lero / confusão / interjeição — NÃO recicla a ficha
  if (
    /^(osh|oxe|oxi|uei|ue|ué|ha+|hã+|hum+|hmm+|aff+|mds|nossa|serio|sério|kk+|haha+|rsrs+|wtf|what|hein|oi|eai|e aí|e ai|ok|certo|blz|beleza|ta|tá|uhum+|ahn+|aham+)\??!?\.?$/.test(
      l
    )
  ) {
    return {
      ok: true,
      title: name,
      answer: lines(
        `ما زلنا في **${name}**.`,
        'أرسل سؤالاً حقيقياً: الموقع، الشركاء، عميل محتمل، المسار…'
      ),
      intent: 'chat_react',
      entities,
      data: context.data,
      matches,
      actions: context.actions || [],
      followUps: buildFollowUps({ entities, data: context.data, matches }),
      sources: [],
    };
  }

  // pronomes / deixis curta
  if (/^(ela|ele|dessa|desse|da empresa|do site|disso)\??$/.test(l)) {
    return {
      ok: true,
      title: `عن · ${name}`,
      answer: lines(
        `ما زلنا في **${name}**.`,
        buildInsight({ entities, data: context.data, matches }),
        'يمكنك طلب الموقع أو الشركاء أو جهة الاتصال أو العميل المحتمل أو المسار.'
      ),
      intent: 'chat_react',
      entities,
      data: context.data,
      matches,
      actions: context.actions || [],
      followUps: buildFollowUps({ entities, data: context.data, matches }),
      sources: [],
    };
  }

  return null;
}

function ePhones(entities) {
  return entities.phones || [];
}
