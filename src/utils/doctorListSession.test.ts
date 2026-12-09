import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDoctorAppointmentsQueryParams,
  buildDoctorDashboardQueryParams,
  canConsultFromSessionList,
  getDoctorAppointmentRowStyle,
  orderDoctorAppointmentsForDisplay,
  resolveDefaultDoctorListSession,
} from './doctorListSession';

const appointment = { fk_slot_id: 1, fk_branch_id: 2, appointment_date: '2026-10-31' };
const active = { slotId: 1, branchId: 2, hasOpenSession: true, today: '2026-10-31' };
test('default current list retains existing consultation entry behaviour', () => {
  assert.equal(canConsultFromSessionList('current', appointment, { ...active, hasOpenSession: false }), true);
});
test('all and explicit session lists allow only the active branch, slot and date', () => {
  for (const scope of ['all', '1', '2']) {
    assert.equal(canConsultFromSessionList(scope, appointment, active), true);
    assert.equal(canConsultFromSessionList(scope, { ...appointment, fk_slot_id: 2 }, active), false);
    assert.equal(canConsultFromSessionList(scope, { ...appointment, fk_branch_id: 1 }, active), false);
    assert.equal(canConsultFromSessionList(scope, { ...appointment, appointment_date: '2026-10-30' }, active), false);
    assert.equal(canConsultFromSessionList(scope, appointment, { ...active, hasOpenSession: false }), false);
    assert.equal(canConsultFromSessionList(scope, appointment, { ...active, slotId: null }), false);
  }
});

test('serialized midnight date uses the local clinic day when checking session actions', () => {
  const serializedDate = new Date(2026, 9, 31).toISOString();
  assert.equal(canConsultFromSessionList('all', { ...appointment, appointment_date: serializedDate }, active), true);
  assert.equal(canConsultFromSessionList('all', { ...appointment, appointment_date: 'invalid' }, active), false);
});

test('buildDoctorAppointmentsQueryParams includes completed visits when All Statuses is active in Current Session', () => {
  const allParams = buildDoctorAppointmentsQueryParams({
    selectedBranchId: 2,
    filterDate: '2026-12-07',
    filterStatus: 'all',
    patientSearch: '',
    listSession: 'current',
  });
  assert.equal(allParams.get('include_consulted'), 'true');
  assert.equal(allParams.get('status'), null);
  assert.equal(allParams.get('session_scope'), null);

  const pendingParams = buildDoctorAppointmentsQueryParams({
    selectedBranchId: 2,
    filterDate: '2026-12-07',
    filterStatus: 'Pending',
    patientSearch: '',
    listSession: 'current',
  });
  assert.equal(pendingParams.get('status'), 'Pending');
  assert.equal(pendingParams.get('include_consulted'), null);

  const allSessionsParams = buildDoctorAppointmentsQueryParams({
    selectedBranchId: 2,
    filterDate: '2026-12-07',
    filterStatus: 'all',
    patientSearch: '',
    listSession: 'all',
  });
  assert.equal(allSessionsParams.get('session_scope'), 'all');
  assert.equal(allSessionsParams.get('include_consulted'), 'true');
  assert.equal(allSessionsParams.get('status'), null);
});

test('orderDoctorAppointmentsForDisplay places active visits above completed visits for All Statuses', () => {
  const rows = [
    { appointment_id: 1, status: 'Confirmed' },
    { appointment_id: 2, status: 'Completed' },
    { appointment_id: 3, status: 'Pending' },
    { appointment_id: 4, status: 'Completed' },
  ];
  assert.deepEqual(
    orderDoctorAppointmentsForDisplay(rows, 'all').map((r) => r.appointment_id),
    [1, 3, 2, 4],
  );
  assert.deepEqual(
    orderDoctorAppointmentsForDisplay(rows, 'Completed').map((r) => r.appointment_id),
    [1, 2, 3, 4],
  );
});

test('getDoctorAppointmentRowStyle returns balanced mid-tone row and border classes by status and queue', () => {
  const completed = getDoctorAppointmentRowStyle({ status: 'Completed', queue_bucket: 'NOT_ARRIVED' });
  assert.match(completed.rowClass, /\bbg-blue-50\b/);
  assert.match(completed.borderClass, /border-l-blue-500/);

  const pending = getDoctorAppointmentRowStyle({ status: 'Pending', queue_bucket: 'NOT_ARRIVED' });
  assert.match(pending.rowClass, /bg-amber-50\/90/);
  assert.match(pending.borderClass, /border-l-amber-500/);

  const ready = getDoctorAppointmentRowStyle({ status: 'Confirmed', queue_bucket: 'READY' });
  assert.match(ready.rowClass, /bg-\[#549E9E\]\/10/);
  assert.match(ready.borderClass, /border-l-\[#2d8789\]/);

  const confirmed = getDoctorAppointmentRowStyle({ status: 'Confirmed', queue_bucket: 'WAITING' });
  assert.match(confirmed.rowClass, /\bbg-emerald-50\b/);
  assert.match(confirmed.borderClass, /border-l-emerald-500/);
});

test('resolveDefaultDoctorListSession selects active, live, or most recently ended slot for today', () => {
  const slots = [
    { slot_id: 2, slot_name: 'Evening Session', effective_start_time: '17:00:00', effective_end_time: '21:00:00' },
    { slot_id: 1, slot_name: 'Morning Session', effective_start_time: '09:00:00', effective_end_time: '13:00:00' },
  ];
  const today = '2026-12-07';

  // Active open session overrides clock time
  assert.equal(
    resolveDefaultDoctorListSession({ slots, activeSlotId: 1, filterDate: today, todayDate: today, nowMinutes: 23 * 60 + 30 }),
    '1',
  );
  // Before morning starts -> Morning
  assert.equal(
    resolveDefaultDoctorListSession({ slots, activeSlotId: null, filterDate: today, todayDate: today, nowMinutes: 7 * 60 + 30 }),
    '1',
  );
  // During morning or afternoon break -> Morning
  assert.equal(
    resolveDefaultDoctorListSession({ slots, activeSlotId: null, filterDate: today, todayDate: today, nowMinutes: 11 * 60 }),
    '1',
  );
  assert.equal(
    resolveDefaultDoctorListSession({ slots, activeSlotId: null, filterDate: today, todayDate: today, nowMinutes: 15 * 60 }),
    '1',
  );
  // During evening or late night after evening ends -> Evening
  assert.equal(
    resolveDefaultDoctorListSession({ slots, activeSlotId: null, filterDate: today, todayDate: today, nowMinutes: 19 * 60 }),
    '2',
  );
  assert.equal(
    resolveDefaultDoctorListSession({ slots, activeSlotId: null, filterDate: today, todayDate: today, nowMinutes: 23 * 60 + 32 }),
    '2',
  );
  // Past date -> all, future date -> earliest slot
  assert.equal(
    resolveDefaultDoctorListSession({ slots, activeSlotId: null, filterDate: '2026-12-06', todayDate: today, nowMinutes: 20 * 60 }),
    'all',
  );
  assert.equal(
    resolveDefaultDoctorListSession({ slots, activeSlotId: null, filterDate: '2026-12-08', todayDate: today, nowMinutes: 20 * 60 }),
    '1',
  );
});

test('buildDoctorDashboardQueryParams aligns summary cards with selected listSession', () => {
  const slotParams = buildDoctorDashboardQueryParams({
    selectedBranchId: 2,
    filterDate: '2026-12-09',
    listSession: '2',
  });
  assert.equal(slotParams.get('date'), '2026-12-09');
  assert.equal(slotParams.get('branch_id'), '2');
  assert.equal(slotParams.get('session_scope'), 'slot');
  assert.equal(slotParams.get('slot_id'), '2');
  assert.equal(slotParams.get('summary_only'), 'true');

  const allParams = buildDoctorDashboardQueryParams({
    selectedBranchId: 2,
    filterDate: '2026-12-09',
    listSession: 'all',
  });
  assert.equal(allParams.get('session_scope'), 'all');
  assert.equal(allParams.get('slot_id'), null);
  assert.equal(allParams.get('summary_only'), 'true');
});
