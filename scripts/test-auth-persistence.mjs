import assert from 'node:assert/strict';
import { startTestServer } from './lib/servidor-de-teste.mjs';

const { api, stop } = await startTestServer();
try {
  const credentials = {
    name: 'Usuária Persistente',
    email: 'persistente@teste.local',
    password: 'SenhaForte123',
  };
  const registration = await api('/api/auth/register', { method: 'POST', body: credentials });
  assert.equal(registration.status, 201);
  assert.equal(registration.json.user.name, credentials.name);

  const profile = await api('/api/bootstrap');
  assert.equal(profile.json.systemConfig.operatorName, credentials.name);

  await api('/api/auth/logout', { method: 'POST' });
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: credentials.email, password: credentials.password },
  });
  assert.equal(login.status, 200);
  assert.equal(login.json.user.name, credentials.name);
  assert.equal((await api('/api/bootstrap')).json.systemConfig.operatorName, credentials.name);

  console.log('✅ Conta registrada pode entrar novamente e mantém o nome no perfil.');
} finally {
  stop();
}
