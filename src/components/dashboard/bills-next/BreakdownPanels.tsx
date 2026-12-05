import Pagination from '../../Pagination';
import useListPagination from './useListPagination';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { money, mergeConsultants, sessionBundle, sessionPaymentTotals, billingSession, paymentSource } from './lib';

type MixBarProps = {
  label: string;
  value: number;
  max: number;
  onClick?: () => void;
  selected?: boolean;
  tone?: 'teal' | 'violet' | 'amber' | 'sky';
};

export const MixBar = ({ label, value, max, tone = 'teal', onClick, selected = false }: MixBarProps) => {
  const colors = {
    teal: 'bg-[#549E9E]',
    violet: 'bg-violet-500',
    amber: 'bg-amber-500',
    sky: 'bg-sky-500',
  };
  const width = Number(value || 0) <= 0 ? 0 : Math.max(4, Math.round((Number(value || 0) / Math.max(max, 1)) * 100));
  const Container = onClick ? 'button' : 'div';
  return (
    <Container type={onClick ? 'button' : undefined} onClick={onClick} aria-pressed={onClick ? selected : undefined} className={`mb-3 last:mb-0 w-full text-left ${onClick ? 'cursor-pointer rounded-lg p-2 -mx-2 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600' : ''} ${selected ? 'bg-teal-50 ring-1 ring-teal-200' : ''}`}>
      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
        <span>{label}</span>
        <span className="font-black text-slate-800">{money(value, onClick ? 2 : 0)}{onClick && <span className="ml-2 text-[#2d8789]" aria-hidden="true">→</span>}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full ${colors[tone]}`} style={{ width: `${width}%` }} />
      </div>
    </Container>
  );
};

const Mini = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl border border-gray-100 bg-white px-3 py-3">
    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</p>
    <p className="mt-1 text-base font-black text-slate-800">{value}</p>
  </div>
);

const ConsultantTable = ({ rows, counts, slot }: { rows: any[]; counts?: any[]; slot?: 'morning' | 'evening' }) => {
  const { t } = useTranslation();
  const list = mergeConsultants(rows, counts, slot).filter((row) => Number(row.doctor_id) > 0);
  const pagination = useListPagination(list);
  if (list.length === 0) {
    return <p className="py-10 text-center text-sm font-semibold text-slate-400">{t('bills_next.no_consultants')}</p>;
  }
  return (
    <div>
    <div className="overflow-x-auto">
      <table className="w-full text-left min-w-[720px]">
        <thead>
          <tr className="bg-slate-50 text-[10px] font-black uppercase tracking-widest text-slate-400">
            <th className="px-4 py-3">{t('bills_next.col_doctor')}</th>
            <th className="px-4 py-3 text-center">{t('bills_next.col_consults')}</th>
            <th className="px-4 py-3 text-right">{t('bills_next.consult')}</th>
            <th className="px-4 py-3 text-right">{t('bills_next.medicine')}</th>
            <th className="px-4 py-3 text-right">{t('bills_next.tests')}</th>
            <th className="px-4 py-3 text-right">{t('bills_next.courier')}</th>
            <th className="px-4 py-3 text-right">{t('bills_next.col_gross')}</th>
            <th className="px-4 py-3 text-right">{t('bills_next.collected')}</th>
            <th className="px-4 py-3 text-right">{t('bills_next.pending')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {pagination.rows.map((row) => (
            <tr key={row.doctor_id || row.doctor_name}>
              <td className="px-4 py-3 text-sm font-black text-slate-800">{row.doctor_name}</td>
              <td className="px-4 py-3 text-center text-sm font-black text-slate-700">{row.total_consultations}</td>
              <td className="px-4 py-3 text-right text-sm font-bold text-slate-700">{money(row.consultation_revenue)}</td>
              <td className="px-4 py-3 text-right text-sm font-bold text-violet-600">{money(row.medication_revenue)}</td>
              <td className="px-4 py-3 text-right text-sm font-bold text-amber-600">{money(row.test_lab_revenue)}</td>
              <td className="px-4 py-3 text-right text-sm font-bold text-sky-600">{money(row.courier_revenue)}</td>
              <td className="px-4 py-3 text-right text-sm font-black text-[#2d8789]">{money(row.total_gross_revenue)}</td>
              <td className="px-4 py-3 text-right text-sm font-black text-emerald-600">{money(row.total_paid_revenue)}</td>
              <td className="px-4 py-3 text-right text-sm font-black text-amber-600">{money(row.total_pending_revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <Pagination {...pagination.controls} />
    </div>
  );
};

export function ConsultantsPanel({ consultant }: { consultant: any }) {
  const { t } = useTranslation();
  const bundle = sessionBundle(consultant);
  return (
    <div className="rounded-2xl border border-gray-100 bg-white overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-50">
        <h3 className="text-sm font-black text-slate-800">{t('bills_next.tab_consultants')}</h3>
        <p className="text-[11px] font-semibold text-slate-400">{t('bills_next.consultants_sub')}</p>
      </div>
      <ConsultantTable rows={[...bundle.morning, ...bundle.evening]} counts={consultant?.consultation_counts} />
    </div>
  );
}

export function SessionPanel({
  slot,
  consultant,
  payments,
}: {
  slot: 'morning' | 'evening';
  consultant: any;
  payments: any[];
}) {
  const { t } = useTranslation();
  const doctors = sessionBundle(consultant)[slot];
  const merged = mergeConsultants(doctors, consultant?.consultation_counts, slot);
  const gross = merged.reduce((sum, row) => sum + Number(row.total_gross_revenue || 0), 0);
  const discount = doctors.reduce((sum, row) => sum + Number(row.total_discount || 0), 0);
  const paid = merged.reduce((sum, row) => sum + Number(row.total_paid_revenue || 0), 0);
  const pending = merged.reduce((sum, row) => sum + Number(row.total_pending_revenue || 0), 0);
  const consults = merged.reduce((sum, row) => sum + Number(row.total_consultations || 0), 0);
  const paymentTotals = sessionPaymentTotals(payments);
  const sessionPayments = paymentTotals[slot];
  const noSlotPayments = paymentTotals.no_slot;
  const noSlotRows = Array.isArray(consultant?.no_slot) ? consultant.no_slot : [];
  const noSlotGroups = [
    { kind: 'repeat', label: t('bills_next.extra.repeat', 'Repeat Medicine') },
    { kind: 'medical_only', label: t('bills_next.extra.medical_only', 'Medical Only / Direct') },
    { kind: 'visit', label: t('bills_next.without_session_visits', 'Other visits without session') },
  ].map(group => {
    const rows = noSlotRows.filter((row: any) => row.medicine_flow === group.kind);
    const receipts = payments.filter(payment => billingSession(payment) === 'no_slot' &&
      (group.kind === 'visit' ? !['repeat', 'medical_only'].includes(paymentSource(payment)) : paymentSource(payment) === group.kind));
    const split = sessionPaymentTotals(receipts).no_slot;
    return { ...group, visible: rows.length > 0 || receipts.length > 0,
      billed: rows.reduce((sum: number, row: any) => sum + Number(row.total_net_revenue || 0), 0),
      paid: rows.reduce((sum: number, row: any) => sum + Number(row.total_paid_revenue || 0), 0),
      pending: rows.reduce((sum: number, row: any) => sum + Number(row.total_pending_revenue || 0), 0),
      ...split };
  }).filter(group => group.kind !== 'visit' || group.visible);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        <Mini label={t('bills_next.col_gross')} value={money(gross)} />
        <Mini label={t('bills_next.discount', 'Discount')} value={money(discount)} />
        <Mini label={t('bills_next.collected')} value={money(paid)} />
        <Mini label={t('bills_next.cash')} value={money(sessionPayments.cash)} />
        <Mini label={t('bills_next.online')} value={money(sessionPayments.online)} />
        <Mini label={t('bills_next.pending')} value={money(pending)} />
        <Mini label={t('bills_next.col_consults')} value={String(consults)} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {(['repeat', 'medical_only'] as const).map(kind => {
          const rows = doctors.filter(row => row.medicine_flow === kind);
          const receipts = payments.filter(payment => billingSession(payment) === slot && paymentSource(payment) === kind);
          const split = sessionPaymentTotals(receipts)[slot];
          const sum = (key: string) => rows.reduce((total, row) => total + Number(row[key] || 0), 0);
          return <div key={kind} className="rounded-xl border border-teal-100 bg-teal-50/40 p-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-black text-teal-800">{t(kind === 'repeat' ? 'bills_next.extra.repeat' : 'bills_next.extra.medical_only')}</p>
              <span className="shrink-0 rounded-full border border-teal-100 bg-white px-2.5 py-1 text-xs font-bold tabular-nums text-teal-800">{t('bills_next.bill_count', { count: sum('total_bills'), defaultValue: '{{count}} bills' })}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-slate-600">
              <span>{t('bills_next.billed', 'Billed')}: {money(sum('total_net_revenue'))}</span>
              <span>{t('bills_next.collected')}: {money(sum('total_paid_revenue'))}</span>
              <span>{t('bills_next.cash')}: {money(split.cash)}</span>
              <span>{t('bills_next.online')}: {money(split.online)}</span>
              <span>{t('bills_next.pending')}: {money(sum('total_pending_revenue'))}</span>
            </div>
            <p className="mt-2 text-[11px] text-teal-700">{t('bills_next.included_in_session_totals', 'Included in session totals above')}</p>
          </div>;
        })}
      </div>
      {(noSlotRows.length > 0 || noSlotPayments.total > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-100 bg-amber-50/70 px-4 py-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-amber-700">{t('bills_next.no_session_medicine', 'Without session — Repeat / Medical Only')}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-amber-700/80">{t('bills_next.no_slot_collections_sub')}</p>
          </div>
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-3">
            {noSlotGroups.map(group => <div key={group.kind} className="rounded-xl border border-amber-100 bg-white/80 p-3">
              <p className="mb-2 text-sm font-black text-slate-800">{group.label}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-bold text-slate-600">
                <span>{t('bills_next.billed', 'Billed')}: {money(group.billed)}</span>
                <span>{t('bills_next.collected')}: {money(group.paid)}</span>
                <span>{t('bills_next.cash')}: {money(group.cash)}</span>
                <span>{t('bills_next.online')}: {money(group.online)}</span>
                <span>{t('bills_next.pending')}: {money(group.pending)}</span>
              </div>
            </div>)}
          </div>
        </div>
      )}
        <div className="rounded-2xl border border-gray-100 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-50">
            <h3 className="text-sm font-black text-slate-800">{t('bills_next.tab_consultants')}</h3>
          </div>
          <ConsultantTable rows={doctors} counts={consultant?.consultation_counts} slot={slot} />
        </div>
    </div>
  );
}
