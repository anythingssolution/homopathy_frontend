export type ConsultationPaymentFields = {
  consultation_active_bill_id?: number | null;
  consultation_total_amount?: number | string | null;
  consultation_paid_amount?: number | string | null;
  consultation_pending_amount?: number | string | null;
  consultation_discount_amount?: number | string | null;
  consultation_bill_payment_status?: string | null;
  consultation_bill_settlement_type?: string | null;
  consultation_payment_mode?: string | null;
};
export function consultationPaymentDisplay(row: ConsultationPaymentFields) {
  const value = (input: unknown) => input == null || input === '' ? null : Number.isFinite(Number(input)) ? Number(input) : null;
  const total = value(row.consultation_total_amount);
  const paid = value(row.consultation_paid_amount);
  const pending = value(row.consultation_pending_amount);
  const discount = value(row.consultation_discount_amount) ?? 0;
  if (!row.consultation_active_bill_id || total === null || paid === null || pending === null) return { kind: 'unknown' as const, amount: null, paid: null, discount: 0 };
  if (pending > 0) return { kind: 'due' as const, amount: pending, paid, discount };
  if (total === 0 && discount > 0) return { kind: 'discounted' as const, amount: 0, paid, discount };
  if (total === 0 && row.consultation_bill_settlement_type === 'FOLLOW_UP') return { kind: 'follow_up' as const, amount: 0, paid, discount };
  if (total === 0) return { kind: 'free' as const, amount: 0, paid, discount };
  if (paid >= total && row.consultation_bill_payment_status === 'PAID') return { kind: 'paid' as const, amount: paid, paid, discount };
  return { kind: 'unknown' as const, amount: null, paid, discount };
}
