// Firestore rules check for the health paths, run against the emulator. Not part of `npm test` (needs Java and the emulator).
// Run from a folder that has @firebase/rules-unit-testing installed (it is not a repo dependency, to keep the lockfile unchanged):
//   RULES=firebase/qa-firestore.rules node tests/rules/health.rules.mjs   (inside `firebase emulators:exec --only firestore`)
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
const env = await initializeTestEnvironment({ projectId: 'demo-health', firestore: { host, port: Number(port), rules: readFileSync(process.env.RULES, 'utf8') } });
const alice = env.authenticatedContext('alice').firestore();
const bob = env.authenticatedContext('bob').firestore();
const anon = env.unauthenticatedContext().firestore();
const report = { date: '2026-01-01', markers: [{ key: 'ferritin', value: 1 }], createdAt: 1 };
const p = (db, uid = 'alice') => doc(db, 'users', uid, 'healthPeople', 'me', 'reports', 'r1');
let failed = 0;
const check = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, e.message); } };

await check('owner can write and read a report', async () => { await assertSucceeds(setDoc(p(alice), report)); await assertSucceeds(getDoc(p(alice))); });
await check('another user cannot read it', () => assertFails(getDoc(p(bob))));
await check('another user cannot write into it', () => assertFails(setDoc(p(bob), report)));
await check('another user cannot delete it', () => assertFails(deleteDoc(p(bob))));
await check('signed-out cannot read', () => assertFails(getDoc(p(anon))));
await check('owner can read and write consent, others cannot', async () => {
  await assertSucceeds(setDoc(doc(alice, 'users', 'alice', 'healthMeta', 'consent'), { version: 1 }));
  await assertFails(getDoc(doc(bob, 'users', 'alice', 'healthMeta', 'consent')));
});
await check('owner can delete a report', () => assertSucceeds(deleteDoc(p(alice))));
const sp = (db, uid = 'alice') => doc(db, 'users', uid, 'healthSupplements', 's1');
const supp = { name: 'Vitamin D', nutrient: 'vitaminD', dose: { amount: 60000, unit: 'IU' }, schedule: { type: 'weekly', days: [1] }, taken: {}, createdAt: 1 };
await check('owner can write and read a supplement', async () => { await assertSucceeds(setDoc(sp(alice), supp)); await assertSucceeds(getDoc(sp(alice))); });
await check('another user cannot read, write or delete it', async () => { await assertFails(getDoc(sp(bob))); await assertFails(setDoc(sp(bob), supp)); await assertFails(deleteDoc(sp(bob))); });
await check('signed-out cannot read a supplement', () => assertFails(getDoc(sp(anon))));
await check('owner can delete a supplement', () => assertSucceeds(deleteDoc(sp(alice))));
await env.cleanup();
process.exit(failed ? 1 : 0);
