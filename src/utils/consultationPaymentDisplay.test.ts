import test from 'node:test';
import assert from 'node:assert/strict';
import { consultationPaymentDisplay as display } from './consultationPaymentDisplay';
const bill = { consultation_active_bill_id: 1, consultation_total_amount: 200, consultation_paid_amount: 200, consultation_pending_amount: 0, consultation_bill_payment_status: 'PAID' };
test('paid and discounted paid fees retain actual collected amount', () => {
 assert.equal(display(bill).kind, 'paid');
 assert.deepEqual(display({...bill,consultation_total_amount:150,consultation_paid_amount:150,consultation_discount_amount:50}),{kind:'paid',amount:150,paid:150,discount:50});
});
test('outstanding fee is due and cannot appear green even with older paid status', () => {
 assert.equal(display({...bill,consultation_pending_amount:200,consultation_paid_amount:0}).kind,'due');
 assert.deepEqual(display({...bill,consultation_pending_amount:100,consultation_paid_amount:100}),{kind:'due',amount:100,paid:100,discount:0});
});
test('zero fee distinguishes follow-up, full discount, and other no-fee bills', () => {
 const zero={...bill,consultation_total_amount:0,consultation_paid_amount:0};
 assert.equal(display({...zero,consultation_bill_settlement_type:'FOLLOW_UP'}).kind,'follow_up');
 assert.equal(display({...zero,consultation_discount_amount:200}).kind,'discounted');
 assert.equal(display(zero).kind,'free');
});
test('missing or incomplete bill data never implies a paid or free consultation', () => {
 assert.equal(display({}).kind,'unknown');
 assert.equal(display({...bill,consultation_active_bill_id:null}).kind,'unknown');
 assert.equal(display({...bill,consultation_pending_amount:null}).kind,'unknown');
 assert.equal(display({...bill,consultation_total_amount:'bad'}).kind,'unknown');
});
