import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLastVisitConsultDraft } from '../src/utils/consultationAutofill';
import { ConsultDraftSyncSession, isDraftForIdentity, resolveConsultDraftOpening } from '../src/utils/consultDraftSync';
import { getConsultDraftPayload, loadConsultDraft, saveConsultDraft, type ConsultDraft } from '../src/utils/consultDraftStorage';

const identity = '10:20:0:1';
const context = `${identity}:0`;
const base = buildLastVisitConsultDraft({ source: {}, consultation: {} });
delete base.lastVisitAutofill;
const snapshot = (diagnosis: string) => ({ ...base, diagnosis });
const local = (pending: boolean, ctx = context): ConsultDraft => ({ version: 1, appointmentId: 10, updatedAt: Date.now(),
  ...snapshot('Local'), sync: { identity, context: ctx, pending, hasSnapshot: true } });

const settle = async () => { await new Promise<void>(resolve => setImmediate(resolve)); };

function setup(t: any) {
  const previousFetch = globalThis.fetch;
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => storage.get(key) || null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  } });
  t.after(() => {
    globalThis.fetch = previousFetch;
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const session = new ConsultDraftSyncSession(1, 10, 'test-token', context, identity);
  t.after(() => session.discard());
  return { session };
}

test('opening chooses the latest server copy when local is clean and keeps actual local edits', () => {
  assert.deepEqual(resolveConsultDraftOpening(local(false), identity, context, true, true, false),
    { matches: true, restoreServer: true, forcePending: false });
  assert.deepEqual(resolveConsultDraftOpening(local(true), identity, context, true, true, false),
    { matches: true, restoreServer: false, forcePending: true });
  assert.deepEqual(resolveConsultDraftOpening(local(false), identity, context, true, true, true),
    { matches: true, restoreServer: false, forcePending: true });
  assert.deepEqual(resolveConsultDraftOpening(null, identity, context, false, false, false),
    { matches: true, restoreServer: false, forcePending: false });
  assert.equal(isDraftForIdentity(local(true), '10:21:0:1', '10:21:0:1:9'), false);
  assert.equal(isDraftForIdentity(local(true), identity, `${identity}:12`), false);
  const legacy = local(true); delete legacy.sync;
  assert.equal(isDraftForIdentity(legacy, identity, context), true);
  assert.equal(isDraftForIdentity(legacy, identity, `${identity}:12`), false);
});

test('blank or restored forms do not write; changes coalesce and flush the complete visible snapshot', async t => {
  const { session } = setup(t);
  const requests: any[] = [];
  globalThis.fetch = async (_, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ success: true, data: { revision: 1 } }));
  };
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1_000_000 });
  session.observe(base, false);
  session.flush();
  assert.equal(requests.length, 0);
  const one = snapshot('First typing');
  session.observe(one, true);
  t.mock.timers.tick(2_000);
  const two = { ...snapshot('Latest typing'), medications: [{ name: '54', amount: '15', doses: { morning: 4, afternoon: 0, night: 4 } }] };
  const meta = session.observe(two, true);
  saveConsultDraft(1, 10, two, meta);
  assert.equal(requests.length, 0);
  t.mock.timers.tick(5_000);
  await settle();
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].payload, two);
  assert.equal(loadConsultDraft(1, 10)?.sync?.pending, false);
  const three = snapshot('After original save');
  session.observe(three, true);
  t.mock.timers.tick(5_000);
  assert.equal(requests.length, 1);
  session.flush();
  await settle();
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[1].payload, three);
});

test('while a save is in flight subsequent edits stay pending and route exit sends the latest copy', async t => {
  const { session } = setup(t);
  const requests: any[] = [];
  let release: ((response: Response) => void) | undefined;
  globalThis.fetch = async (_, init) => {
    requests.push(JSON.parse(String(init?.body)));
    if (requests.length === 1) return new Promise<Response>(resolve => { release = resolve; });
    return new Response(JSON.stringify({ success: true, data: { revision: 2 } }));
  };
  session.observe(base, false);
  const first = snapshot('First');
  saveConsultDraft(1, 10, first, session.observe(first, true));
  session.flush();
  const second = snapshot('Second');
  saveConsultDraft(1, 10, second, session.observe(second, true));
  session.close();
  assert.equal(requests.length, 1);
  release!(new Response(JSON.stringify({ success: true, data: { revision: 1 } })));
  await settle();
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[1].payload, second);
  const persisted = loadConsultDraft(1, 10)!;
  assert.deepEqual(getConsultDraftPayload(persisted), second);
  assert.equal(persisted.sync?.pending, false);
});

test('failed sync keeps local data and retry keeps the original mutation identity', async t => {
  const { session } = setup(t);
  const requests: any[] = [];
  globalThis.fetch = async (_, init) => {
    requests.push(JSON.parse(String(init?.body)));
    throw new Error('offline');
  };
  const typed = snapshot('Offline data');
  session.observe(base, false);
  saveConsultDraft(1, 10, typed, session.observe(typed, true));
  session.flush();
  await settle();
  const persisted = loadConsultDraft(1, 10)!;
  assert.equal(persisted.sync?.pending, true);
  const resumed = new ConsultDraftSyncSession(1, 10, 'test-token', context, identity, true,
    { writerId: persisted.sync!.writerId!, sequence: persisted.sync!.sequence! });
  t.after(() => resumed.discard());
  globalThis.fetch = async (_, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ success: true, data: { revision: 1 } }));
  };
  saveConsultDraft(1, 10, typed, resumed.observe(typed, false, true));
  resumed.flush();
  await settle();
  assert.equal(requests[0].writer_id, requests[1].writer_id);
  assert.equal(requests[0].sequence, requests[1].sequence);
  assert.equal(loadConsultDraft(1, 10)?.sync?.pending, false);
});
