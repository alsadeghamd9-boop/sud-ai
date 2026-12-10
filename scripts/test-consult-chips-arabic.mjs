import assert from 'node:assert/strict';
import test from 'node:test';
process.env.NODE_ENV = 'test';
process.env.ZAPFLOW_TEST_MEMORY = '1';

const { parseOpsCommand } = await import('../server/consult-brain.mjs');
const { consultQuery } = await import('../server/consult.mjs');

// نفس سياق الفتح الذي يبنيه الاستعلام: كيانات + إجراءات متاحة.
const context = {
  entities: { name: 'Korely', fantasy: 'Korely', sites: ['korely.com.br'] },
  actions: [
    { id: 'create_lead', label: 'حوّله إلى عميل محتمل', payload: { name: 'Korely' } },
    { id: 'pipeline', label: 'أضفه إلى المسار', payload: { name: 'Korely' } },
  ],
  matches: [],
  data: {},
};

const cases = [
  ['افتح الملف', (r) => r.type === 'open_ficha'],
  ['حوّله إلى عميل محتمل', (r) => r.type === 'crm' && r.action.id === 'create_lead'],
  ['أضفه إلى المسار', (r) => r.type === 'crm' && r.action.id === 'pipeline'],
  ['انسخ رابط الموقع', (r) => r.type === 'copy' && r.value === 'https://korely.com.br'],
  ['افحص الموقع', (r) => r.type === 'lookup_domain'],
  ['احفظ المعرفة', (r) => r.type === 'save_knowledge'],
];

for (const [chip, ok] of cases) {
  test(`شريحة «${chip}» تذهب إلى النية الصحيحة`, () => {
    const cmd = parseOpsCommand(chip, context);
    assert.ok(cmd, `لا أمر لشريحة «${chip}»`);
    assert.ok(ok(cmd), `نية خاطئة لشريحة «${chip}»: ${JSON.stringify(cmd)}`);
  });
}

test('شريحة فحص النطاق تحمل النطاق الصحيح', () => {
  const cmd = parseOpsCommand('افحص النطاق korely.com.br', context);
  assert.equal(cmd?.type, 'lookup_domain');
  assert.equal(cmd?.domain, 'korely.com.br');
});

// المسار الكامل: الضغط على الشريحة يحافظ على التركيز ولا يسقط في رد عام.
test('الشرائح تصل إلى نيتها من مسار الاستعلام الكامل', async () => {
  const expected = {
    'افتح الملف': 'open_ficha',
    'حوّله إلى عميل محتمل': 'ops_command',
    'أضفه إلى المسار': 'ops_command',
    'انسخ رابط الموقع': 'ops_command',
    'افحص الموقع': 'dossier_domain',
    'احفظ المعرفة': 'ops_command',
  };
  for (const [chip, intent] of Object.entries(expected)) {
    const out = await consultQuery(chip, { ...context, actions: context.actions.map((a) => ({ ...a })) });
    assert.equal(out?.intent, intent, `نية خاطئة من المسار الكامل لشريحة «${chip}»`);
    assert.notEqual(out?.intent, 'soft_refuse', `شريحة «${chip}» طلبت مزود ذكاء اصطناعي`);
  }
});
