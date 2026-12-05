import assert from 'node:assert/strict';
import { test } from 'node:test';
import { billingSession, BILL_SOURCE_FIELDS, filterVisits, groupVisits, visitSourceAmount, visitDeliveryTotals, withPreviousPayments, consultantTotals, dailyBreakdown, fetchBillPayments, fetchBillRows, mergeConsultants, sessionPaymentTotals } from './lib';

test('daily breakdown separates receipt day from bill day and includes direct medicine without a consultation count', () => {
  const rows = dailyBreakdown([
    { bill_id: 1, appointment_id: 10, appointment_date: '2026-10-01', bill_type: 'CONSULTATION', total_amount: 100, paid_amount: 100, pending_amount: 0 },
    { bill_id: 2, appointment_id: 10, appointment_date: '2026-10-01', bill_type: 'MEDICATION', gross_amount: 600, total_amount: 540, discount_amount: 60, medicine_discount_amount: 40, test_discount_amount: 20, test_amount: 200, courier_amount: 50, paid_amount: 140, pending_amount: 400 },
    { bill_id: 3, appointment_date: '2026-10-02', bill_type: 'MEDICATION', total_amount: 80, paid_amount: 80 },
  ], [
    { collected_at: '2026-10-02 10:00:00', amount: 80, payment_mode: 'CASH' },
    { collected_at: '2026-10-02 11:00:00', amount: 400, payment_mode: 'ONLINE', is_previous_due: 1 },
  ]);
  assert.equal(rows[0].date, '2026-10-02');
  assert.equal(rows[0].consults, 0);
  assert.equal(rows[0].received, 480);
  assert.equal(rows[0].cash, 80);
  assert.equal(rows[0].online, 400);
  assert.equal(rows[0].recovered, 400);
  assert.equal(rows[1].consults, 1);
  assert.equal(rows[1].billed, 640);
  assert.equal(rows[1].consultation + rows[1].medicine + rows[1].tests + rows[1].courier, 640);
  assert.equal(rows[1].gross - rows[1].discount, 640);
  assert.equal(rows[1].received, 0);
});

test('daily breakdown includes payment-only days and converts UTC receipts to clinic date', () => {
  const rows = dailyBreakdown([], [{ collected_at: '2026-10-01T20:00:00.000Z', amount: 12.5, payment_mode: 'CASH', is_previous_due: 1 }]);
  assert.equal(rows[0].date, '2026-10-02');
  assert.equal(rows[0].received, 12.5);
  assert.equal(rows[0].billed, 0);
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

const response = (page: number, totalPages: number) => new Response(JSON.stringify({
  success: true, data: [{ bill_id: page }], meta: { total_pages: totalPages },
}));

test('bill pages retain server order when bounded parallel requests finish out of order', async (t) => {
  const started = Array.from({ length: 6 }, () => deferred<void>());
  const pending = Array.from({ length: 6 }, () => deferred<Response>());
  const calls: number[] = [];
  const controller = new AbortController();
  let active = 0;
  let maxActive = 0;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const page = Number(url.searchParams.get('page'));
    assert.equal(url.pathname, '/api/v1/bills');
    assert.equal(url.searchParams.get('branch_id'), '2');
    assert.equal(url.searchParams.get('from_date'), '2026-09-01');
    assert.equal(url.searchParams.get('billing_scope'), 'branch');
    assert.equal(url.searchParams.get('limit'), '1000');
    assert.equal(init?.signal, controller.signal);
    calls.push(page);
    active += 1;
    maxActive = Math.max(maxActive, active);
    started[page].resolve();
    const result = page === 1 ? response(1, 5) : await pending[page].promise;
    active -= 1;
    return result;
  });
  const result = fetchBillRows('test-token', { branch_id: '2', from_date: '2026-09-01' }, controller.signal);
  await Promise.all([started[2].promise, started[3].promise]);
  assert.deepEqual(calls, [1, 2, 3]);
  pending[3].resolve(response(3, 5));
  await started[4].promise;
  pending[4].resolve(response(4, 5));
  await started[5].promise;
  pending[5].resolve(response(5, 5));
  pending[2].resolve(response(2, 5));
  assert.deepEqual((await result).map((row) => row.bill_id), [1, 2, 3, 4, 5]);
  assert.equal(maxActive, 2);
});

test('payment list retains all entries and avoids extra pages for a single-page response', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    assert.match(String(input), /^\/api\/v1\/bills\/payments\?/);
    calls += 1;
    return new Response(JSON.stringify({ success: true, data: [{ payment_id: 8 }, { payment_id: 9 }], meta: { total_pages: 1 } }));
  });
  assert.deepEqual(await fetchBillPayments('token', {}), [{ payment_id: 8 }, { payment_id: 9 }]);
  assert.equal(calls, 1);
});

test('aborted filter load stops scheduling more pages even if a transport finishes after cancellation', async (t) => {
  const controller = new AbortController();
  const started = deferred<void>();
  const pending = deferred<Response>();
  const calls: number[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const page = Number(new URL(String(input), 'http://localhost').searchParams.get('page'));
    calls.push(page);
    if (page === 1) return response(1, 4);
    if (calls.length === 3) started.resolve();
    return (await pending.promise).clone();
  });
  const result = fetchBillRows('token', {}, controller.signal);
  await started.promise;
  controller.abort();
  pending.resolve(response(2, 4));
  await assert.rejects(result, { name: 'AbortError' });
  assert.deepEqual(calls, [1, 2, 3]);
});

test('a failed later page rejects the complete list rather than showing partial totals', async (t) => {
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const page = Number(new URL(String(input), 'http://localhost').searchParams.get('page'));
    return page === 1 ? response(1, 2) : new Response(JSON.stringify({ success: false, message: 'Page unavailable' }), { status: 500 });
  });
  await assert.rejects(fetchBillRows('token', {}), /Page unavailable/);
});

test('consultant and session counts use unique consultations without changing financial sums', () => {
  // The same consultation can have an unpaid consultation bill and a paid
  // medication bill, so adding the payment-group counts counts it twice.
  const morning = [
    { doctor_id: 1, doctor_name: 'Doctor', payment_mode: 'UNPAID', total_consultations: 2, total_gross_revenue: 100, total_paid_revenue: 0, total_pending_revenue: 100 },
    { doctor_id: 1, doctor_name: 'Doctor', payment_mode: 'CASH', total_consultations: 2, total_gross_revenue: 200, total_paid_revenue: 200, total_pending_revenue: 0 },
  ];
  const evening = [{ ...morning[1], total_consultations: 1, total_gross_revenue: 50, total_paid_revenue: 50 }];
  const consultation_counts = [{ doctor_id: 1, total_consultations: 3, morning_consultations: 2, evening_consultations: 1 }];
  const before = mergeConsultants([...morning, ...evening])[0];
  const after = mergeConsultants([...morning, ...evening], consultation_counts)[0];
  assert.equal(before.total_consultations, 5);
  assert.deepEqual(after, { ...before, total_consultations: 3 });
  assert.equal(mergeConsultants(morning, consultation_counts, 'morning')[0].total_consultations, 2);
  assert.equal(mergeConsultants(evening, consultation_counts, 'evening')[0].total_consultations, 1);
  assert.deepEqual(consultantTotals({ morning, evening, consultation_counts }), {
    ...consultantTotals({ morning, evening }), consults: 3,
  });
});

test('session payment totals split actual cash and online receipts without assigning direct sales to a slot', () => {
  assert.deepEqual(sessionPaymentTotals([
    { slot_name: 'Morning Session', start_time: '09:00:00', payment_mode: 'CASH', amount: 500 },
    { slot_name: 'Morning Session', start_time: '09:00:00', payment_mode: 'ONLINE', amount: 250.25 },
    { slot_name: 'Evening Session', start_time: '17:00:00', payment_mode: 'CASH', amount: 300 },
    { slot_name: null, start_time: null, payment_mode: 'ONLINE', amount: 125 },
  ]), {
    morning: { cash: 500, online: 250.25, total: 750.25 },
    evening: { cash: 300, online: 0, total: 300 },
    no_slot: { cash: 0, online: 125, total: 125 },
  });
});


test('source drilldowns reconcile with dashboard amounts after discounts across consultation, courier, direct and repeat bills', () => {
  const visits = groupVisits([
    { bill_id: 1, appointment_id: 10, bill_type: 'CONSULTATION', patient_full_name: 'Alpha', total_amount: 90.25, gross_amount: 100, discount_amount: 9.75 },
    { bill_id: 2, appointment_id: 10, bill_type: 'MEDICATION', delivery_mode: 'COURIER', patient_full_name: 'Alpha', gross_amount: 600, total_amount: 540, test_amount: 200, courier_amount: 50, medicine_discount_amount: 40, test_discount_amount: 20 },
    { bill_id: 3, bill_type: 'MEDICATION', patient_full_name: 'Beta', remark: 'Medical Only', gross_amount: 80, total_amount: 80 },
    { bill_id: 4, bill_type: 'MEDICATION', consultation_id: 5, patient_full_name: 'Gamma', gross_amount: 40, total_amount: 30, test_amount: 40, test_discount_amount: 10 },
    { bill_id: 5, appointment_id: 11, bill_type: 'CONSULTATION', patient_full_name: 'Free follow up', total_amount: 0 },
  ]);
  const expected = { source_consult: 90.25, source_medicine: 80, source_tests: 210, source_courier: 360 };
  const projectedVisits = visits.map(row => ({ ...row, ...visitDeliveryTotals(row) }));
  for (const [category, field] of Object.entries(BILL_SOURCE_FIELDS)) {
    const selected = filterVisits(visits, category);
    assert.equal(selected.reduce((sum, row) => sum + Number(visitSourceAmount(row, category)), 0), expected[category]);
    assert.equal(selected.reduce((sum, row) => sum + Number(visitSourceAmount(row, category)), 0), projectedVisits.reduce((sum, row) => sum + row[field], 0));
    assert.ok(selected.every(row => Number(visitSourceAmount(row, category)) > 0));
    assert.deepEqual(selected.map(row => row.group_key), projectedVisits.filter(row => row[field] > 0).map(row => row.group_key));
  }
  assert.equal(filterVisits(visits, 'source_medicine').length, 1);
  assert.equal(filterVisits(visits, 'source_medicine', 'Alpha').length, 0);
  assert.equal(filterVisits(visits, 'source_courier', 'Alpha').length, 1);
  assert.equal(Object.values(expected).reduce((sum, value) => sum + value, 0), visits.reduce((sum, row) => sum + row.grand_total, 0));
  assert.equal(filterVisits(visits, 'source_medicine', 'Beta').length, 1);
  assert.equal(filterVisits(visits, 'source_tests', 'Beta').length, 0);
  assert.equal(filterVisits(visits, 'source_consult').length, 1);
  assert.equal(filterVisits(visits, 'all').length, visits.length);
});

test('day-wise Courier matches session split with discounted medicines plus delivery, keeping tests separate', () => {
  const bills = [
    { bill_id: 1, appointment_id: 20, appointment_date: '2026-10-17', bill_type: 'CONSULTATION', gross_amount: 100, total_amount: 100, paid_amount: 100 },
    { bill_id: 2, appointment_id: 20, appointment_date: '2026-10-17', bill_type: 'MEDICATION', delivery_mode: 'COURIER', gross_amount: 1300, total_amount: 1180, discount_amount: 120, test_amount: 200, courier_amount: 100, medicine_discount_amount: 100, courier_discount_amount: 20, paid_amount: 1000, pending_amount: 180 },
    { bill_id: 3, appointment_id: 20, appointment_date: '2026-10-17', bill_type: 'MEDICATION', delivery_mode: 'HAND_DELIVERY', gross_amount: 300, total_amount: 270, discount_amount: 30, medicine_discount_amount: 30, paid_amount: 270 },
  ];
  const [day] = dailyBreakdown(bills, []);
  assert.equal(day.consultation, 100);
  assert.equal(day.medicine, 270);
  assert.equal(day.tests, 200);
  assert.equal(day.courier, 980);
  assert.equal(day.consultation + day.medicine + day.tests + day.courier, day.billed);
  assert.equal(day.gross - day.discount, day.billed);
  assert.equal(day.paid, 1370);
  assert.equal(day.pending, 180);
  // Visit details and category drilldowns must retain their own medicine/charge breakdown.
  const [visit] = groupVisits(bills);
  const printRow = { ...visit, ...visitDeliveryTotals(visit) };
  assert.equal(printRow.medicine_total, 270);
  assert.equal(printRow.courier_total, 980);
  assert.equal(printRow.consult_total + printRow.medicine_total + printRow.test_total + printRow.courier_total, printRow.grand_total);
  assert.equal(printRow.grand_paid, visit.grand_paid);
  assert.equal(printRow.grand_pending, visit.grand_pending);
  assert.equal(visit.medicine_total, 1170);
  assert.equal(visit.courier_total, 80);
  assert.equal(visitSourceAmount(visit, 'source_courier'), 980);
  assert.equal(visitSourceAmount(visit, 'source_medicine'), 270);
});

test('courier source includes medicine even when delivery is free', () => {
  const visits = groupVisits([{ bill_id: 70, bill_type: 'MEDICATION', delivery_mode: 'COURIER', gross_amount: 500, total_amount: 450, medicine_discount_amount: 50, courier_amount: 0 }]);
  assert.equal(visitSourceAmount(visits[0], 'source_courier'), 450);
  assert.equal(filterVisits(visits, 'source_courier').length, 1);
  assert.equal(filterVisits(visits, 'source_medicine').length, 0);
});

test('print delivery totals keep old-due receipt rows separate from current billing', () => {
  const [receipt] = withPreviousPayments([], [{ payment_id: 1, amount: 400, collected_at: '2026-10-17', bill_number: 'OLD-1' }]);
  const printRow = { ...receipt, ...visitDeliveryTotals(receipt) };
  assert.equal(printRow.medicine_total, 0);
  assert.equal(printRow.courier_total, 0);
  assert.equal(printRow.grand_total, 0);
  assert.equal(printRow.paid_towards_previous_pending, 400);
});

test('day-wise Courier includes direct/repeat courier bills and excludes fully discounted medicine amounts', () => {
  const rows = dailyBreakdown([
    { bill_id: 10, appointment_date: '2026-10-17', bill_type: 'MEDICATION', delivery_mode: 'COURIER', gross_amount: 600, total_amount: 550, discount_amount: 50, medicine_discount_amount: 50, courier_amount: 100 },
    { bill_id: 11, appointment_date: '2026-10-16', bill_type: 'MEDICATION', delivery_mode: 'COURIER', gross_amount: 150, total_amount: 50, discount_amount: 100, medicine_discount_amount: 100, courier_amount: 50 },
  ], []);
  assert.equal(rows[0].medicine, 0);
  assert.equal(rows[0].courier, 550);
  assert.equal(rows[0].consults, 0);
  assert.equal(rows[1].medicine, 0);
  assert.equal(rows[1].courier, 50);
});


test('visit session follows slot name even after timing shifts and preserves unslotted entries', () => {
 assert.equal(billingSession({slot_name:'Morning Session',start_time:'16:00:00'}),'morning');
 assert.equal(billingSession({slot_name:'Evening Session',start_time:'10:00:00'}),'evening');
 assert.equal(billingSession({start_time:'11:00:00'}),'morning');
 assert.equal(billingSession({}),'no_slot');
});
test('old due receipt splits cash online without adding to current bill collection', () => {
 const rows=withPreviousPayments([],[{payment_id:991,amount:150,payment_mode:'CASH',slot_name:'Morning Session'},{payment_id:992,amount:250,payment_mode:'ONLINE'}]);
 assert.equal(rows.reduce((n,r)=>n+r.cash_amount,0),150);
 assert.equal(rows.reduce((n,r)=>n+r.online_amount,0),250);
 assert.equal(rows.reduce((n,r)=>n+r.grand_paid,0),0);
 assert.equal(billingSession(rows.find(r=>r.previous_payment.payment_id===991)!), 'morning');
});


test('server allocation takes precedence for repeat bill and receipt session filtering', () => {
 assert.equal(billingSession({billing_session:'evening',slot_name:'Morning Session'}),'evening');
 assert.equal(billingSession({billing_session:'morning'}),'morning');
 const rows=groupVisits([{bill_id:555,appointment_id:null,consultation_id:99,billing_session:'evening',total_amount:100,paid_amount:100}]);
 assert.equal(billingSession(rows[0]),'evening');
 const receipt=withPreviousPayments([],[{payment_id:556,billing_session:'morning',amount:100,payment_mode:'ONLINE'}])[0];
 assert.equal(billingSession(receipt),'morning');
});
