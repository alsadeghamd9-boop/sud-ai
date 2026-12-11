// ============================================================================
// UI móvel — garante a gaveta de navegação, o botão de menu, a troca de tema no
// celular e a folha A4 ajustada à largura da tela (360–420px).
// ============================================================================

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');
const a4 = fs.readFileSync(path.join(root, 'src/components/ProposalA4Editor.tsx'), 'utf8');
const agenda = fs.readFileSync(path.join(root, 'src/components/AgendaModule.tsx'), 'utf8');
const customers = fs.readFileSync(path.join(root, 'src/components/CustomersModule.tsx'), 'utf8');
const consult = fs.readFileSync(path.join(root, 'src/components/ConsultChat.tsx'), 'utf8');

// Bloco móvel = parte final do CSS, onde ficam as regras de celular.
const mobileCss = css.slice(css.indexOf('MOBILE 360'));

// Arquivos de interface, para caçar texto em português que ainda aparece na tela.
const uiDir = path.join(root, 'src');
const uiFiles = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(tsx|ts)$/.test(entry.name) && !/\.d\.ts$/.test(entry.name)) uiFiles.push(full);
  }
};
walk(uiDir);
// Comentários e o dicionário de tradução ficam de fora: não são texto na tela.
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const ui = uiFiles
  .map((f) => ({ file: path.relative(root, f), text: stripComments(fs.readFileSync(f, 'utf8')) }))
  .filter((f) => !f.file.endsWith('autoTranslate.ts'));

// Texto em português que o usuário via na tela (nomes de dias, valores, abas).
// Texto do servidor (محرك التحقيق): o que o usuário lê também tem de ser árabe.
const engineFiles = [
  'server/consult-intel.mjs',
  'server/consult-chat.mjs',
  'server/consult-brain.mjs',
  'server/consult-method.mjs',
  ...fs
    .readdirSync(path.join(root, 'server/intel'))
    .filter((f) => f.endsWith('.mjs'))
    .map((f) => `server/intel/${f}`),
];
const engine = engineFiles.map((file) => ({
  file,
  text: stripComments(fs.readFileSync(path.join(root, file), 'utf8')),
}));

// Palavras portuguesas que apareciam na tela ou nas respostas do motor.
const PT_ENGINE = /(Nenhum|Nenhuma|nada encontrado|Recebida|Recebido|Receitas|Despesas|\bDom\b|\bSeg\b|\bQua\b|\bQui\b|\bSex\b|\bSáb\b|\bHoje\b|\bOntem\b)/;

const PT_VISIBLE = [
  ["nomes de dias da semana", /'(Dom|Seg|Ter|Qua|Qui|Sex|Sáb)'(?![\w])/],
  ['valores "Recebida/Recebido"', /Recebid[ao]\b/],
  ['rótulos "Receita/Despesas"', /'(Receitas?|Despesas?)'|>Receita\b/],
  ['rótulos "Campanhas/Contratos"', /`?Campanhas\b|>Contratos\b|'Contratos'/],
  ['rótulos "Hoje/Ontem"', /'(Hoje|Ontem)'/],
  ['rótulos "Moeda"', /'Moeda'/],
];

const checks = [
  ['botão de menu no topo', /className="topbar-menu-btn"/.test(app)],
  ['gaveta com estado mobile-open', /sidebar-wrap \$\{mobileMenuOpen \? 'mobile-open' : ''\}/.test(app)],
  ['camada escura atrás da gaveta', /className="sidebar-backdrop"/.test(app)],
  ['fecha a gaveta ao trocar de tela', /setMobileMenuOpen\(false\);\s*\}, \[tab\]\)/.test(app)],
  ['Esc fecha a gaveta', /event\.key === 'Escape'/.test(app)],
  ['botões داكن/فاتح dentro da gaveta', /className="sb-mobile-theme"/.test(app) && /sb-mobile-theme-btn/.test(app)],
  ['tema salvo e reaplicado', /localStorage\.setItem\('zapflow-theme', theme\)/.test(app)],
  ['tema lido ao abrir o app', /localStorage\.getItem\('zapflow-theme'\)/.test(app)],
  ['menu escondido no desktop', /\.topbar-menu-btn,[\s\S]{0,80}?\.sidebar-backdrop \{\s*display: none;/.test(css)],
  ['gaveta fora da tela por padrão', /transform: translateX\(105%\)/.test(mobileCss)],
  ['gaveta aberta', /\.sidebar-wrap\.mobile-open \{\s*transform: translateX\(0\)/.test(mobileCss)],
  ['menu vertical dentro da gaveta', /flex-direction: column !important;/.test(mobileCss)],
  ['toque confortável no menu', /min-height: 46px/.test(mobileCss)],
  ['topo fixo no celular', /position: sticky !important/.test(mobileCss)],
  ['sem rolagem lateral da página', /overflow-x: clip/.test(mobileCss)],
  ['tabelas rolam dentro do cartão', /\.trk-table-wrap \{[\s\S]*?overflow-x: auto/.test(mobileCss)],
  ['kanban desliza por coluna', /grid-auto-columns: minmax\(232px, 82vw\)/.test(mobileCss)],
  ['título do topo cabe ao lado dos botões', /extra,\s*\.moldura-acoes > \.btn \{\s*display: none !important/.test(mobileCss)],
  ['sair acessível na gaveta no celular estreito', /className="sb-mobile-logout"/.test(app) && /\.topbar-logout \{\s*display: none !important/.test(mobileCss)],
  ['A4 reduzido para caber', /available \/ A4_LARGURA_PX/.test(a4)],
  ['A4 reajusta ao girar a tela', /window\.addEventListener\('resize', fit\)/.test(a4)],
  ['agenda usa dias da semana em árabe', /\['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'\]/.test(agenda)],
  ['título da semana mostra números dos dias', /weekDays\[0\]\.day\}–\{weekDays\[6\]\.day\}/.test(agenda)],
  ['eixo de dias da semana não quebra em duas linhas', /\.semana-cab \{[\s\S]{0,80}?white-space: nowrap/.test(mobileCss)],
  ['abas secundárias com texto em uma linha', /\.segmentado button \{[\s\S]{0,220}?white-space: nowrap !important/.test(mobileCss)],
  ['abas secundárias deslizam na horizontal', /\.segmentado \{[\s\S]{0,320}?overflow-x: auto !important/.test(mobileCss)],
  ['barra de ferramentas não corta o botão da direita', /\.trk-toolbar-right \.btn \{[\s\S]{0,80}?flex: 1 1 auto/.test(mobileCss)],
  ['Consulta ocupa uma coluna só no celular', /\.zf-consult,[\s\S]{0,120}?grid-template-columns: minmax\(0, 1fr\) !important/.test(mobileCss)],
  ['caixa de pergunta da Consulta ocupa a largura toda', /\.zf-composer-input \{[\s\S]{0,80}?width: 100% !important/.test(mobileCss)],
  ['caixa de pergunta tem altura de toque', /\.zf-composer-input \{[\s\S]{0,120}?min-height: 46px !important/.test(mobileCss)],
  ['atalhos da Consulta em uma linha, com rolagem', /\.zf-composer-pills \{[\s\S]{0,160}?flex-wrap: nowrap !important/.test(mobileCss)],
  ['contador de novos clientes sem "+" sobrando', !/\+\{stats\.new30\}/.test(customers)],
  ['saudação da Consulta em árabe natural', /كيف <em>أساعدك<\/em> اليوم؟/.test(consult) && !/كيف يمكن لـ sud-ai/.test(consult)],
  [
    'nenhum texto em português no motor de investigação do servidor',
    (() => {
      const hits = engine.filter((f) => PT_ENGINE.test(f.text)).map((f) => f.file);
      if (hits.length) console.log(`   ↳ texto português no servidor: ${hits.join(', ')}`);
      return hits.length === 0;
    })(),
  ],
  [
    'nenhum texto em português visível na interface',
    PT_VISIBLE.map(([label, re]) => {
      const hits = ui.filter((f) => re.test(f.text)).map((f) => f.file);
      if (hits.length) console.log(`   ↳ ${label}: ${hits.join(', ')}`);
      return hits.length === 0;
    }).every(Boolean),
  ],
];

let failed = 0;
for (const [label, pass] of checks) {
  if (pass) {
    console.log(`✅ ${label}`);
  } else {
    console.log(`❌ ${label}`);
    failed += 1;
  }
}

assert.equal(failed, 0, `${failed} verificação(ões) de UI móvel falharam`);
console.log('✅ UI móvel: menu em gaveta, tema acessível e telas sem rolagem lateral.');
console.log('✅ Motor de investigação: respostas do servidor sem texto português.');
