import { getLocalDateString } from '../../../utils/date';
import { parseIsoDate, type CustomRange } from '../reports-next/lib';

export type WorkTab = 'attention' | 'visits' | 'practice' | 'consultants' | 'morning' | 'evening' | 'daily';

export const dailyBreakdown = (bills: any[], payments: any[]) => {
  const days = new Map<string, any>();
  const dateKey = (value: unknown) => {
    const raw = String(value || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    if (!raw) return '';
    // SQL dates are clinic-local; timestamps with a zone are converted to IST.
    if (!/Z$|[+-]\d{2}:\d{2}$/.test(raw)) return raw.slice(0, 10);
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  };
  const getDay = (date: string) => {
    if (!days.has(date)) days.set(date, { date, consults: 0, consultation: 0, medicine: 0, tests: 0, courier: 0, gross: 0, discount: 0, billed: 0, paid: 0, pending: 0, received: 0, cash: 0, online: 0, recovered: 0 });
    return days.get(date)!;
  };
  for (const visit of groupVisits(bills)) {
    const date = dateKey(visit.appointment_date || visit.created_at);
    if (!date) continue;
    const day = getDay(date);
    day.consults += visit.appointment_id ? 1 : 0;
    day.consultation += visit.consult_total;
    const deliveryTotals = visitDeliveryTotals(visit);
    day.medicine += deliveryTotals.medicine_total;
    day.tests += visit.test_total;
    day.courier += deliveryTotals.courier_total;
    day.billed += visit.grand_total;
    day.paid += visit.grand_paid;
    day.pending += visit.grand_pending;
    for (const bill of visit.bills) {
      day.gross += Number(bill.gross_amount ?? bill.total_amount ?? 0);
      day.discount += Number(bill.discount_amount || 0);
    }
  }
  for (const payment of payments) {
    const date = dateKey(payment.collected_at);
    if (!date) continue;
    const day = getDay(date);
    const amount = Number(payment.amount || 0);
    day.received += amount;
    if (payment.payment_mode === 'CASH') day.cash += amount;
    if (payment.payment_mode === 'ONLINE') day.online += amount;
    if (isOlderDuePayment(payment)) day.recovered += amount;
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
};
export type AgeingFilter = 'all' | 'week' | 'month' | 'older';

export type VisitRow = {
  previous_payment?: any;
  group_key: string;
  appointment_id: number | null;
  is_repeat_medicine: boolean;
  auid?: string;
  appointment_date?: string;
  token_number?: number | string | null;
  display_token_display?: string | null;
  queue_position?: number | string | null;
  start_time?: string | null;
  slot_name?: string | null;
  billing_session?: string | null;
  patient_id?: number;
  patient_full_name?: string;
  patient_mobile_no?: string;
  treatment_name?: string | null;
  branch_name?: string;
  booked_for_type?: string;
  family_member_relationship?: string;
  primary_patient_full_name?: string;
  payment_mode?: string | null;
  cash_amount: number;
  online_amount: number;
  consultation_completed_at?: string | null;
  consultation_started_at?: string | null;
  created_at?: string | null;
  bills: any[];
  grand_total: number;
  grand_paid: number;
  grand_pending: number;
  paid_towards_this_bill: number;
  paid_towards_previous_pending: number;
  consult_total: number;
  medicine_total: number;
  test_total: number;
  courier_total: number;
  overall_payment_status: 'PAID' | 'PARTIAL' | 'UNPAID';
};

export const money = (value: unknown, digits = 0) =>
  `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits })}`;

export const moneyExact = (value: unknown) => money(value, 2);

export const rangeForLocalFilter = (dateFilter: string, custom: CustomRange): CustomRange => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const to = getLocalDateString(today);
  const fromDate = new Date(today);

  if (dateFilter === 'custom') {
    return {
      from: custom.from || to,
      to: custom.to || to,
    };
  }
  if (dateFilter === 'today') return { from: to, to };
  if (dateFilter === '1_week') fromDate.setDate(fromDate.getDate() - 7);
  else if (dateFilter === '1_month') fromDate.setMonth(fromDate.getMonth() - 1);
  else if (dateFilter.endsWith('_months')) {
    const months = parseInt(dateFilter, 10);
    if (!Number.isNaN(months)) fromDate.setMonth(fromDate.getMonth() - months);
  } else if (dateFilter === '1_year' || dateFilter.endsWith('_years')) {
    const years = parseInt(dateFilter, 10);
    if (!Number.isNaN(years)) fromDate.setFullYear(fromDate.getFullYear() - years);
  }

  return { from: getLocalDateString(fromDate), to };
};

export const daysBetween = (value: unknown) => {
  const date = parseIsoDate(value);
  if (!date) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((today.getTime() - date.getTime()) / 86_400_000));
};

export const deriveStatus = (paid: number, pending: number, total: number) => {
  if (total > 0 && pending <= 0) return 'PAID' as const;
  if (paid > 0) return 'PARTIAL' as const;
  return 'UNPAID' as const;
};

const dateOrder = (value?: string | null) => {
  if (!value) return 0;
  const date = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
};

const timeOrder = (value?: string | null) => {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return Number(match[1]) * 60 + Number(match[2]);
};

export const groupVisits = (bills: any[]): VisitRow[] => {
  const grouped = new Map<string, VisitRow>();

  bills.forEach((bill) => {
    const appointmentId = Number(bill.appointment_id);
    const groupKey = appointmentId ? `apt-${appointmentId}` : `bill-${bill.bill_id}`;
    const billType = String(bill.bill_type || '').toUpperCase();
    const amount = Number(bill.total_amount || 0);
    const grossAmount = Number(bill.gross_amount ?? bill.total_amount ?? 0);
    const testsGross = Number(bill.test_amount ?? (bill.items || []).filter((item: any) => item.item_type === 'TEST').reduce((sum: number, item: any) => sum + Number(item.amount || 0), 0));
    const courierGross = Number(bill.courier_amount ?? (bill.items || []).filter((item: any) => String(item.item_name).toLowerCase() === 'courier charge').reduce((sum: number, item: any) => sum + Number(item.amount || 0), 0));
    const tests = Math.max(0, testsGross - Number(bill.test_discount_amount || 0));
    const courier = Math.max(0, courierGross - Number(bill.courier_discount_amount || 0));
    const medicine = Math.max(0, grossAmount - testsGross - courierGross - Number(bill.medicine_discount_amount || 0));

    if (!grouped.has(groupKey)) {
      grouped.set(groupKey, {
        group_key: groupKey,
        appointment_id: appointmentId || null,
        is_repeat_medicine: !appointmentId,
        auid: bill.auid || bill.bill_number,
        appointment_date: bill.appointment_date,
        token_number: bill.token_number,
        display_token_display: bill.display_token_display,
        queue_position: appointmentId ? bill.queue_position : null,
        start_time: bill.start_time,
        slot_name: bill.slot_name,
        billing_session: bill.billing_session,
        patient_id: bill.patient_id,
        patient_full_name: bill.patient_full_name,
        patient_mobile_no: bill.patient_mobile_no,
        treatment_name: bill.treatment_name || (!appointmentId ? 'Repeat Medicine' : null),
        branch_name: bill.branch_name,
        booked_for_type: bill.booked_for_type,
        family_member_relationship: bill.family_member_relationship,
        primary_patient_full_name: bill.primary_patient_full_name,
        payment_mode: bill.payment_mode || null,
        cash_amount: 0,
        online_amount: 0,
        consultation_completed_at: appointmentId ? bill.consultation_completed_at || null : null,
        consultation_started_at: appointmentId ? bill.consultation_started_at || null : null,
        created_at: bill.created_at || null,
        bills: [],
        grand_total: 0,
        grand_paid: 0,
        grand_pending: 0,
        paid_towards_this_bill: 0,
        paid_towards_previous_pending: 0,
        consult_total: 0,
        medicine_total: 0,
        test_total: 0,
        courier_total: 0,
        overall_payment_status: 'UNPAID',
      });
    }

    const entry = grouped.get(groupKey)!;
    if (!entry.payment_mode && bill.payment_mode) entry.payment_mode = bill.payment_mode;
    if (appointmentId && !entry.consultation_completed_at && bill.consultation_completed_at) {
      entry.consultation_completed_at = bill.consultation_completed_at;
    }
    entry.bills.push(bill);
    entry.cash_amount += Number(bill.cash_amount || 0);
    entry.online_amount += Number(bill.online_amount || 0);
    entry.grand_total += amount;
    entry.grand_paid += Number(bill.paid_amount || 0);
    entry.grand_pending += Number(bill.pending_amount || 0);
    entry.paid_towards_this_bill += Number(bill.paid_towards_this_bill || 0);
    entry.paid_towards_previous_pending += Number(bill.paid_towards_previous_pending || 0);
    if (billType === 'CONSULTATION') entry.consult_total += amount;
    else {
      entry.test_total += tests;
      entry.courier_total += courier;
      entry.medicine_total += medicine;
    }
  });

  return Array.from(grouped.values())
    .map((entry) => {
      const cash = Number(entry.cash_amount.toFixed(2));
      const online = Number(entry.online_amount.toFixed(2));
      return {
        ...entry,
        grand_total: Number(entry.grand_total.toFixed(2)),
        grand_paid: Number(entry.grand_paid.toFixed(2)),
        grand_pending: Number(entry.grand_pending.toFixed(2)),
        paid_towards_this_bill: Number(entry.paid_towards_this_bill.toFixed(2)),
        paid_towards_previous_pending: Number(entry.paid_towards_previous_pending.toFixed(2)),
        consult_total: Number(entry.consult_total.toFixed(2)),
        medicine_total: Number(entry.medicine_total.toFixed(2)),
        cash_amount: cash,
        online_amount: online,
        payment_mode: cash > 0 && online > 0 ? 'MIXED' : online > 0 ? 'ONLINE' : cash > 0 ? 'CASH' : entry.payment_mode,
        overall_payment_status: entry.bills.every((bill) => bill.payment_status === 'PAID') ? 'PAID' as const : deriveStatus(entry.grand_paid, entry.grand_pending, entry.grand_total),
      };
    })
    .sort((a, b) => {
      // Newest date/session first, then the displayed POS in descending order.
      const dateDiff = dateOrder(b.appointment_date) - dateOrder(a.appointment_date);
      if (dateDiff !== 0) return dateDiff;
      const slotDiff = timeOrder(b.start_time) - timeOrder(a.start_time);
      if (slotDiff !== 0) return slotDiff;
      const position = Number(b.queue_position || 0) - Number(a.queue_position || 0);
      if (position !== 0) return position;
      const completion = dateOrder(b.consultation_completed_at) - dateOrder(a.consultation_completed_at);
      if (completion !== 0) return completion;
      const started = dateOrder(b.consultation_started_at) - dateOrder(a.consultation_started_at);
      if (started !== 0) return started;
      const created = dateOrder(b.created_at) - dateOrder(a.created_at);
      if (created !== 0) return created;
      return Number(b.appointment_id || b.bills[0]?.bill_id || 0) - Number(a.appointment_id || a.bills[0]?.bill_id || 0);
    });
};

export const sessionRows = (value: any): any[] => {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return [];
  return [...(value.morning || []), ...(value.evening || []), ...(value.no_slot || [])];
};

export const topMedicines = (value: any, limit = 8) => {
  const merged = new Map<string, { name: string; qty: number; gross: number; bills: number }>();
  sessionRows(value).forEach((row) => {
    const name = String(row.medicine_name || '').trim() || '—';
    const current = merged.get(name) || { name, qty: 0, gross: 0, bills: 0 };
    current.qty += Number(row.total_quantity_sold || 0);
    current.gross += Number(row.gross_revenue || 0);
    current.bills += Number(row.total_bills || 0);
    merged.set(name, current);
  });
  return Array.from(merged.values())
    .sort((a, b) => b.gross - a.gross)
    .slice(0, limit);
};

export const sessionBundle = (value: any): { morning: any[]; evening: any[] } => {
  if (Array.isArray(value)) return { morning: value, evening: [] };
  return {
    morning: Array.isArray(value?.morning) ? value.morning : [],
    evening: Array.isArray(value?.evening) ? value.evening : [],
  };
};

type SessionPaymentTotal = { cash: number; online: number; total: number };
type SessionPaymentTotals = {
  morning: SessionPaymentTotal;
  evening: SessionPaymentTotal;
  no_slot: SessionPaymentTotal;
};

const emptySessionPaymentTotal = (): SessionPaymentTotal => ({ cash: 0, online: 0, total: 0 });

export const billingSession = (payment: { slot_name?: unknown; start_time?: unknown; billing_session?: unknown }): 'morning' | 'evening' | 'no_slot' => {
    if (payment?.billing_session === 'morning' || payment?.billing_session === 'evening') return payment.billing_session;
    const slotName = String(payment?.slot_name || '').trim().toLowerCase();
    const startHourMatch = String(payment?.start_time || '').match(/^(\d{1,2}):/);
    const startHour = startHourMatch ? Number(startHourMatch[1]) : null;
    return slotName.includes('morning')
      ? 'morning'
      : slotName.includes('evening') || slotName.includes('afternoon') || slotName.includes('night')
        ? 'evening'
        : startHour === null
          ? 'no_slot'
          : startHour < 12
            ? 'morning'
            : 'evening';
};

export const sessionPaymentTotals = (payments: any[] = []): SessionPaymentTotals => {
  const totals: SessionPaymentTotals = {
    morning: emptySessionPaymentTotal(),
    evening: emptySessionPaymentTotal(),
    no_slot: emptySessionPaymentTotal(),
  };

  payments.forEach((payment) => {
    const session = billingSession(payment);
    const mode = String(payment?.payment_mode || '').trim().toUpperCase();
    const amount = Number(payment?.amount || 0);

    if (!Number.isFinite(amount) || amount <= 0 || !['CASH', 'ONLINE'].includes(mode)) return;
    if (mode === 'CASH') totals[session].cash += amount;
    if (mode === 'ONLINE') totals[session].online += amount;
    totals[session].total += amount;
  });

  (Object.keys(totals) as Array<keyof SessionPaymentTotals>).forEach((key) => {
    totals[key].cash = Number(totals[key].cash.toFixed(2));
    totals[key].online = Number(totals[key].online.toFixed(2));
    totals[key].total = Number(totals[key].total.toFixed(2));
  });

  return totals;
};

const addNum = (row: any, key: string) => Number(row?.[key] || 0);

export const mergeConsultants = (rows: any[], counts?: any[], slot?: 'morning' | 'evening') => {
  const map = new Map<string, any>();
  rows.forEach((row) => {
    const key = String(row.doctor_id || row.doctor_name || 'unknown');
    const current = map.get(key) || {
      doctor_id: row.doctor_id,
      doctor_name: row.doctor_name || 'Unassigned',
      total_consultations: 0,
      consultation_revenue: 0,
      medication_revenue: 0,
      test_lab_revenue: 0,
      courier_revenue: 0,
      total_gross_revenue: 0,
      total_paid_revenue: 0,
      total_pending_revenue: 0,
    };
    current.total_consultations += addNum(row, 'total_consultations');
    current.consultation_revenue += addNum(row, 'consultation_revenue');
    current.medication_revenue += addNum(row, 'medication_revenue');
    current.test_lab_revenue += addNum(row, 'test_lab_revenue');
    current.courier_revenue += addNum(row, 'courier_revenue');
    current.total_gross_revenue += addNum(row, 'total_gross_revenue');
    current.total_paid_revenue += addNum(row, 'total_paid_revenue');
    current.total_pending_revenue += addNum(row, 'total_pending_revenue');
    map.set(key, current);
  });
  const uniqueCounts = new Map((counts || []).map((row) => [String(row.doctor_id ?? 'unassigned'), row]));
  return Array.from(map.values()).map((row) => {
    const count = uniqueCounts.get(String(row.doctor_id ?? 'unassigned'));
    return count ? { ...row, total_consultations: Number(count[slot ? `${slot}_consultations` : 'total_consultations'] || 0) } : row;
  }).sort((a, b) => b.total_gross_revenue - a.total_gross_revenue);
};

export const mergeMedicines = (rows: any[]) => {
  const map = new Map<string, { name: string; qty: number; gross: number; bills: number }>();
  rows.forEach((row) => {
    const name = String(row.medicine_name || '').trim() || '—';
    const current = map.get(name) || { name, qty: 0, gross: 0, bills: 0 };
    current.qty += addNum(row, 'total_quantity_sold');
    current.gross += addNum(row, 'gross_revenue');
    current.bills += addNum(row, 'total_bills');
    map.set(name, current);
  });
  return Array.from(map.values()).sort((a, b) => b.gross - a.gross);
};

export const consultantTotals = (value: any) => {
  const bundle = sessionBundle(value);
  const rows = [...bundle.morning, ...bundle.evening];
  const sum = (key: string) => rows.reduce((total, row) => total + Number(row?.[key] || 0), 0);
  return {
    consults: Array.isArray(value?.consultation_counts)
      ? value.consultation_counts.reduce((total: number, row: any) => total + Number(row.total_consultations || 0), 0)
      : sum('total_consultations'),
    consultation: sum('consultation_revenue'),
    medicine: sum('medication_revenue'),
    tests: sum('test_lab_revenue'),
    courier: sum('courier_revenue'),
    gross: sum('total_gross_revenue'),
    paid: sum('total_paid_revenue'),
    pending: sum('total_pending_revenue'),
    morningGross: bundle.morning.reduce((total, row) => total + Number(row.total_gross_revenue || 0), 0),
    eveningGross: bundle.evening.reduce((total, row) => total + Number(row.total_gross_revenue || 0), 0),
  };
};

async function fetchAllPages(token: string, path: string, query: Record<string, string>, signal?: AbortSignal) {
  const fetchPage = async (page: number) => {
    const params = new URLSearchParams({ ...query, billing_scope: 'branch', limit: '1000', page: String(page) });
    const response = await fetch(`${path}?${params}`, { headers: { Authorization: `Bearer ${token}` }, signal });
    const result = await response.json();
    signal?.throwIfAborted();
    if (!response.ok || !result.success) throw new Error(result.message || 'Failed to fetch billing data');
    return result;
  };
  const first = await fetchPage(1);
  const totalPages = Math.max(1, Number(first.meta?.total_pages || 1));
  const pages: any[][] = new Array(totalPages);
  pages[0] = Array.isArray(first.data) ? first.data : [];
  let nextPage = 2;
  // Bound parallel reads to avoid flooding the database while preserving server page order.
  await Promise.all(Array.from({ length: Math.min(2, totalPages - 1) }, async () => {
    while (nextPage <= totalPages) {
      signal?.throwIfAborted();
      const page = nextPage++;
      const result = await fetchPage(page);
      pages[page - 1] = Array.isArray(result.data) ? result.data : [];
    }
  }));
  return pages.flat();
}

export const fetchBillRows = (token: string, query: Record<string, string>, signal?: AbortSignal) =>
  fetchAllPages(token, '/api/v1/bills', query, signal);

export const fetchBillPayments = (token: string, query: Record<string, string>, signal?: AbortSignal) =>
  fetchAllPages(token, '/api/v1/bills/payments', query, signal);

export const billCategory = (bill: any) => {
  if (bill.bill_type === 'CONSULTATION') return bill.payment_settlement_type === 'FOLLOW_UP' ? 'follow_up' : 'consultation';
  if (bill.delivery_mode === 'COURIER') return 'courier';
  if (!bill.appointment_id) return !bill.consultation_id || String(bill.remark || '').includes('Medical Only') ? 'medical_only' : 'repeat';
  return 'medication';
};

// Use the originating bill, not the receipt remark, to identify the medicine flow.
export const paymentSource = (payment: any) => {
  if (payment.bill_type === 'CONSULTATION') return 'consultation';
  if (payment.appointment_id) return 'token_medicine';
  if (!payment.consultation_id || String(payment.bill_remark || '').includes('Medical Only')) return 'medical_only';
  return 'repeat';
};

const clinicDateKey = (value: unknown) => {
  if (!value) return '';
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  // MySQL date-only values are serialized as UTC instants; compare clinic dates.
  if (!/[zZ]$|[+-]\d{2}:?\d{2}$/.test(text)) return text.slice(0, 10);
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  return ['year', 'month', 'day'].map((kind) => parts.find((part) => part.type === kind)?.value).join('-');
};

export const isOlderDuePayment = (payment: any) => {
  if (payment.is_previous_due != null) return Number(payment.is_previous_due) === 1;
  if (payment.allocation_kind === 'PREVIOUS') return true;
  const billDate = clinicDateKey(payment.original_bill_date);
  const receivedDate = clinicDateKey(payment.collected_at);
  return Boolean(billDate && receivedDate && billDate < receivedDate);
};

// Filter the globally sorted visits before pagination; retain their original POS.
export const BILL_SOURCE_FIELDS = {
  source_consult: 'consult_total',
  source_medicine: 'medicine_total',
  source_tests: 'test_total',
  source_courier: 'courier_total',
} as const;

export const visitSourceAmount = (row: VisitRow, category: string): number | null => {
  const field = BILL_SOURCE_FIELDS[category as keyof typeof BILL_SOURCE_FIELDS];
  if (field === 'medicine_total' || field === 'courier_total') return visitDeliveryTotals(row)[field];
  return field ? Number(row[field] || 0) : null;
};

export const filterVisits = (visits: VisitRow[], category: string, search = '') => {
  const q = search.toLowerCase().trim();
  return visits.filter((row) =>
    (visitSourceAmount(row, category) !== null ? Number(visitSourceAmount(row, category)) > 0 : category === 'all' || row.bills.some((bill) => {
      const kind = billCategory(bill);
      if (category === 'consultation' && kind === 'follow_up') {
        return isVisibleFreeFollowUpVisit(row);
      }
      return kind === category;
    })) &&
    (category !== 'follow_up' || isVisibleFreeFollowUpVisit(row)) &&
    (!q || [row.patient_full_name, row.patient_mobile_no, row.auid, row.treatment_name]
      .join(' ').toLowerCase().includes(q)),
  );
};

// Match session reports without changing the item-category totals used in visit details.
export const visitDeliveryTotals = (visit: VisitRow) => {
  const courierMedicine = groupVisits(visit.bills.filter((bill) =>
    String(bill.bill_type).toUpperCase() === 'MEDICATION'
    && String(bill.delivery_mode || '').toUpperCase() === 'COURIER',
  )).reduce((sum, row) => sum + row.medicine_total, 0);
  return {
    medicine_total: visit.medicine_total - courierMedicine,
    courier_total: visit.courier_total + courierMedicine,
  };
};

export const withPreviousPayments = (visits: VisitRow[], payments: any[]): VisitRow[] => {
  const result = visits.map(row => ({ ...row, paid_towards_previous_pending: 0 }));
  const stamp = (value: unknown) => new Date(String(value || '')).getTime() || 0;
  const receipts: VisitRow[] = payments.map(payment => ({
    group_key: `previous-payment-${payment.payment_id}`, previous_payment: payment,
    appointment_id: null, is_repeat_medicine: false, bills: [],
    patient_id: payment.patient_id, patient_full_name: payment.patient_full_name,
    patient_mobile_no: payment.patient_mobile_no, auid: payment.bill_number,
    appointment_date: clinicDateKey(payment.collected_at), created_at: payment.collected_at,
    grand_total: 0, grand_paid: 0, grand_pending: 0, paid_towards_this_bill: 0,
    paid_towards_previous_pending: Number(payment.amount || 0),
    consult_total: 0, medicine_total: 0, test_total: 0, courier_total: 0,
    start_time: payment.start_time, slot_name: payment.slot_name, billing_session: payment.billing_session,
    cash_amount: String(payment.payment_mode).toUpperCase() === 'CASH' ? Number(payment.amount || 0) : 0,
    online_amount: String(payment.payment_mode).toUpperCase() === 'ONLINE' ? Number(payment.amount || 0) : 0, overall_payment_status: 'PAID',
  }));
  // Insert receipt events between visits without changing the established POS order.
  for (const receipt of receipts.sort((a,b) => stamp(b.created_at)-stamp(a.created_at))) {
    const index = result.findIndex(row => stamp(row.previous_payment ? row.created_at : row.consultation_completed_at || row.created_at || row.appointment_date) < stamp(receipt.created_at));
    if (index < 0) result.push(receipt); else result.splice(index,0,receipt);
  }
  return result;
};

const isVisibleFreeFollowUpVisit = (visit: VisitRow) => {
  if (!visit.appointment_id) return true;
  const consultationBills = visit.bills.filter((bill) => bill.bill_type === 'CONSULTATION');
  if (consultationBills.length === 0 || visit.consult_total > 0) return true;
  return visit.bills.some((bill) => bill.appointment_status === 'Completed' || Boolean(bill.actual_completed_at));
};
