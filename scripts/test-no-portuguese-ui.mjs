// Guarda contra textos em português que ainda apareciam na interface em árabe.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const componentsDir = path.join(root, 'src', 'components');
const files = readdirSync(componentsDir).filter((f) => f.endsWith('.tsx'));

const offenders = [];
for (const file of files) {
  const text = readFileSync(path.join(componentsDir, file), 'utf8');
  const dayArray = text.match(/\[[^\]\n]*'Dom'[^\]\n]*\]/);
  if (dayArray) offenders.push(`${file}: array de dias em português -> ${dayArray[0]}`);
  if (/Recebida\s*:/.test(text)) offenders.push(`${file}: rótulo "Recebida:"`);
}
assert.equal(offenders.length, 0, `textos em português encontrados:\n${offenders.join('\n')}`);

const agenda = readFileSync(path.join(componentsDir, 'AgendaModule.tsx'), 'utf8');
assert.ok(agenda.includes("'الأحد'"), 'AgendaModule deve listar os dias em árabe');

const css = readFileSync(path.join(root, 'src', 'styles.css'), 'utf8');
assert.ok(/\.segmentado[\s\S]{0,500}?overflow-x:\s*auto/.test(css), 'as abas devem rolar na horizontal');
assert.ok(css.includes('writing-mode: horizontal-tb'), 'o texto das abas não deve empilhar em coluna');
assert.ok(
  /@media \(min-width: 901px\) \{\s*\.zf-consult \{\s*grid-template-columns: 192px/.test(css),
  'a coluna de 192px da consulta deve valer apenas em telas largas',
);

console.log('✅ Sem textos em português nas telas e abas do celular sem quebra.');
