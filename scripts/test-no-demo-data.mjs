import assert from 'node:assert/strict';
import { startTestServer } from './lib/servidor-de-teste.mjs';

const { api, stop } = await startTestServer();
try {
  const bootstrap = await api('/api/bootstrap');
  assert.equal(bootstrap.status, 200);
  assert.deepEqual(bootstrap.json.contacts, []);
  assert.deepEqual(bootstrap.json.products, []);
  assert.deepEqual(bootstrap.json.orders, []);
  assert.deepEqual(bootstrap.json.suppliers, []);
  assert.deepEqual(bootstrap.json.expenses, []);
  console.log('✅ Inicialização começa sem clientes, produtos, pedidos, fornecedores ou despesas de demonstração.');
} finally {
  stop();
}
