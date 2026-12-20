import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function makeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(String(k), String(v)),
    removeItem: (k) => m.delete(String(k)),
    clear: () => m.clear(),
    entries: () => Array.from(m.entries()),
  };
}

async function loadModules() {
  globalThis.localStorage = makeStorage();
  globalThis.sessionStorage = makeStorage();

  const authSrc = fs
    .readFileSync(path.join(__dirname, '../src/services/authService.js'), 'utf8')
    .replace(
      "import { awsConfig, isCognitoConfigured } from '../config';",
      'const awsConfig = { region: "", userPoolId: "", clientId: "" }; const isCognitoConfigured = false;'
    );

  const storageSrc = fs
    .readFileSync(path.join(__dirname, '../src/services/storageService.js'), 'utf8')
    .replace(
      "import { awsConfig, isApiConfigured, isCognitoConfigured } from '../config';",
      'const awsConfig = { apiBaseUrl: "" }; const isApiConfigured = false; const isCognitoConfigured = false;'
    )
    .replace(
      "import { getValidIdToken } from './authService';",
      'const getValidIdToken = async () => null;'
    );

  const authMod = await import(
    'data:text/javascript;base64,' + Buffer.from(authSrc).toString('base64')
  );
  const storeMod = await import(
    'data:text/javascript;base64,' + Buffer.from(storageSrc).toString('base64')
  );
  return { authMod, storeMod };
}

test('Guest mode never persists guides or conversations', async () => {
  const { storeMod } = await loadModules();
  assert.deepEqual(await storeMod.loadSavedGuides(null), []);
  assert.deepEqual(await storeMod.loadConversations(null), []);
  assert.equal(await storeMod.loadProfile(null), null);
  await assert.rejects(() => storeMod.saveGuideForUser(null, 'rail-delay'));
  await assert.rejects(() =>
    storeMod.saveConversation(null, { title: 'Guest chat', messages: [] })
  );
  assert.equal(globalThis.localStorage.entries().length, 0);
});

test('Auth never stores passwords and isolates User A from User B', async () => {
  const { authMod, storeMod } = await loadModules();

  const { user: alice } = await authMod.signUp({
    name: 'Alice Winter',
    email: 'alice@example.com',
    password: 'AliceSecretPassword99!',
  });
  await storeMod.saveGuideForUser(alice.id, 'rail-delay');
  await storeMod.saveGuideForUser(alice.id, 'snow-ice-roads');
  await storeMod.saveConversation(alice.id, {
    conversationId: 'chat_a1',
    title: 'Icy road driving',
    messages: [{ role: 'user', text: 'How do I avoid black ice?' }],
  });
  await storeMod.saveProfile(alice.id, { name: 'Alice Winter', homeRegion: 'Shimla' });

  const dumpAfterAlice = JSON.stringify([
    ...globalThis.localStorage.entries(),
    ...globalThis.sessionStorage.entries(),
  ]);
  assert.equal(dumpAfterAlice.includes('AliceSecretPassword99!'), false);

  await authMod.signOut();
  assert.equal(await authMod.restoreSession(), null);

  const bob = await authMod.signIn({
    email: 'bob@example.com',
    password: 'BobSecretPassword88!',
  });
  assert.notEqual(alice.id, bob.id);
  assert.deepEqual(await storeMod.loadSavedGuides(bob.id), []);
  assert.deepEqual(await storeMod.loadConversations(bob.id), []);
  assert.equal((await storeMod.loadProfile(bob.id)).homeRegion, '');

  // Bob saves & clears only his own account data
  await storeMod.saveGuideForUser(bob.id, 'online-refund');
  await storeMod.clearLocalAccountData(bob.id);
  assert.deepEqual(await storeMod.loadSavedGuides(bob.id), []);

  // Alice's data stays intact
  assert.deepEqual(await storeMod.loadSavedGuides(alice.id), ['rail-delay', 'snow-ice-roads']);
  assert.equal((await storeMod.loadConversations(alice.id)).length, 1);
  assert.equal((await storeMod.loadProfile(alice.id)).homeRegion, 'Shimla');
});

test('Admin guide management validates HTTPS source URLs', async () => {
  const { storeMod } = await loadModules();
  await assert.rejects(() =>
    storeMod.saveAdminGuide(
      {
        id: 'bad',
        title: 'Bad Guide',
        category: 'Winter Travel',
        summary: 'Test',
        source: 'http://insecure.example.com',
      },
      []
    )
  );
  const updated = await storeMod.saveAdminGuide(
    {
      id: 'good-guide',
      title: 'Good Guide',
      category: 'Winter Travel',
      summary: 'Verified summary',
      details: ['Step one'],
      source: 'https://ndma.gov.in/',
    },
    []
  );
  assert.equal(updated.length, 1);
  const afterDelete = await storeMod.deleteAdminGuide('good-guide', updated);
  assert.equal(afterDelete.length, 0);
});

test('Expanded guide dataset covers all requested travel and consumer topics', async () => {
  const data = await import('../src/data.js');
  const ids = new Set(data.guidance.map((g) => g.id));
  for (const required of [
    'winter-clothing',
    'cold-weather-safety',
    'packing-checklist',
    'road-precautions',
    'snow-ice-roads',
    'emergency-prep',
    'travel-planning',
    'rail-delay',
    'lost-items',
    'fog-safety',
    'consumer-rights',
    'online-refund',
    'refunds-cancellations',
    'defective-product',
    'complaint-filing',
    'grievance-resources',
  ]) {
    assert.ok(ids.has(required), `Missing required guide: ${required}`);
  }
  assert.ok(data.guidance.every((g) => g.source.startsWith('https://')));
  const cats = data.buildCategories(data.guidance);
  assert.equal(
    cats.reduce((acc, c) => acc + c.count, 0),
    data.guidance.length
  );
});
