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

// Bloco móvel = parte final do CSS, onde ficam as regras de celular.
const mobileCss = css.slice(css.indexOf('MOBILE 360'));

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
