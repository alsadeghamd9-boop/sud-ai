import assert from 'node:assert/strict';
import { startTestServer } from './lib/servidor-de-teste.mjs';

const { api, stop } = await startTestServer();
try {
  await api('/api/auth/logout', { method: 'POST' });
  const setupLogout = await api('/api/auth/status');
  assert.equal(setupLogout.json.initialized, true);
  assert.equal(setupLogout.json.authenticated, false);

  const setupLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: '  ADMIN@TESTE.LOCAL ', password: 'SenhaForte123' },
  });
  assert.equal(setupLogin.status, 200);
  assert.equal(setupLogin.json.user.email, 'admin@teste.local');

  const credentials = {
    name: 'Usuária Persistente',
    email: '  Persistente@Teste.Local  ',
    password: 'SenhaForte123',
  };
  const registration = await api('/api/auth/register', { method: 'POST', body: credentials });
  assert.equal(registration.status, 201);
  assert.equal(registration.json.user.name, credentials.name);
  assert.equal(registration.json.user.email, 'persistente@teste.local');

  const profile = await api('/api/bootstrap');
  assert.equal(profile.json.systemConfig.operatorName, credentials.name);
  assert.equal(profile.json.systemConfig.operatorEmail, 'persistente@teste.local');

  await api('/api/auth/logout', { method: 'POST' });
  const loggedOut = await api('/api/auth/status');
  assert.equal(loggedOut.json.initialized, true);
  assert.equal(loggedOut.json.authenticated, false);

  const wrongPassword = await api('/api/auth/login', {
    method: 'POST',
    body: { email: ' PERSISTENTE@TESTE.LOCAL ', password: 'SenhaErrada123' },
  });
  assert.equal(wrongPassword.status, 401);

  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: ' PERSISTENTE@TESTE.LOCAL ', password: credentials.password },
  });
  assert.equal(login.status, 200);
  assert.equal(login.json.user.name, credentials.name);
  assert.equal(login.json.user.email, 'persistente@teste.local');
  assert.equal((await api('/api/bootstrap')).json.systemConfig.operatorName, credentials.name);

  console.log('✅ Conta registrada pode entrar novamente e mantém o nome no perfil.');
} finally {
  stop();
}
