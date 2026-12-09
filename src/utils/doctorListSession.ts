import { getLocalDateString } from './date';

export type DoctorSessionSlotWindow = {
  slot_id: number;
  slot_name?: string | null;
  effective_start_time?: string | null;
  effective_end_time?: string | null;
  default_start_time?: string | null;
  default_end_time?: string | null;
};

function parseTimeToMinutes(value?: string | null): number | null {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isFinite(hours)
    || !Number.isFinite(minutes)
    || hours < 0
    || hours > 23
    || minutes < 0
    || minutes > 59
  ) {
    return null;
  }
  return (hours * 60) + minutes;
}

/** Picks the active or time-appropriate session instead of falling back to All Sessions on today/future dates. */
export function resolveDefaultDoctorListSession({
  slots,
  activeSlotId = null,
  filterDate,
  todayDate = getLocalDateString(),
  nowMinutes,
}: {
  slots: DoctorSessionSlotWindow[];
  activeSlotId?: number | null;
  filterDate: string;
  todayDate?: string;
  nowMinutes?: number;
}): string {
  if (!Array.isArray(slots) || slots.length === 0) {
    return 'all';
  }
  if (!filterDate || filterDate === 'all' || filterDate < todayDate) {
    return 'all';
  }

  const ordered = [...slots].sort((left, right) => {
    const leftStart = parseTimeToMinutes(left.effective_start_time || left.default_start_time) ?? Number.MAX_SAFE_INTEGER;
    const rightStart = parseTimeToMinutes(right.effective_start_time || right.default_start_time) ?? Number.MAX_SAFE_INTEGER;
    if (leftStart !== rightStart) return leftStart - rightStart;
    return Number(left.slot_id) - Number(right.slot_id);
  });

  if (filterDate > todayDate) {
    return String(ordered[0].slot_id);
  }

  if (activeSlotId && ordered.some((slot) => Number(slot.slot_id) === Number(activeSlotId))) {
    return String(activeSlotId);
  }

  const currentMinutes = typeof nowMinutes === 'number'
    ? nowMinutes
    : (() => {
        const now = new Date();
        return (now.getHours() * 60) + now.getMinutes();
      })();

  const runningSlot = ordered.find((slot) => {
    const start = parseTimeToMinutes(slot.effective_start_time || slot.default_start_time);
    const end = parseTimeToMinutes(slot.effective_end_time || slot.default_end_time);
    return start !== null && end !== null && currentMinutes >= start && currentMinutes <= end;
  });
  if (runningSlot) {
    return String(runningSlot.slot_id);
  }

  let mostRecentEndedSlot: DoctorSessionSlotWindow | null = null;
  let mostRecentEndMinutes = -1;
  for (const slot of ordered) {
    const end = parseTimeToMinutes(slot.effective_end_time || slot.default_end_time);
    if (end !== null && end < currentMinutes && end >= mostRecentEndMinutes) {
      mostRecentEndMinutes = end;
      mostRecentEndedSlot = slot;
    }
  }
  if (mostRecentEndedSlot) {
    return String(mostRecentEndedSlot.slot_id);
  }

  return String(ordered[0].slot_id);
}

export function buildDoctorAppointmentsQueryParams({
  selectedBranchId,
  filterDate,
  filterStatus,
  patientSearch,
  listSession,
}: {
  selectedBranchId: number | null;
  filterDate: string;
  filterStatus: string;
  patientSearch: string;
  listSession: string;
}): URLSearchParams {
  const params = new URLSearchParams();
  if (selectedBranchId) params.append('branch_id', String(selectedBranchId));
  if (filterDate && filterDate !== 'all') params.append('appointment_date', filterDate);
  if (filterStatus && filterStatus !== 'all') {
    params.append('status', filterStatus);
  } else {
    params.append('include_consulted', 'true');
  }
  if (patientSearch.trim()) params.append('patient_search', patientSearch.trim());
  if (listSession !== 'current') {
    params.append('session_scope', listSession === 'all' ? 'all' : 'slot');
    if (listSession !== 'all') params.append('slot_id', listSession);
  }
  return params;
}

export function buildDoctorDashboardQueryParams({
  selectedBranchId,
  filterDate,
  listSession,
}: {
  selectedBranchId: number | null;
  filterDate: string;
  listSession: string;
}): URLSearchParams {
  const params = new URLSearchParams();
  if (filterDate && filterDate !== 'all') params.append('date', filterDate);
  if (selectedBranchId) params.append('branch_id', String(selectedBranchId));
  if (listSession === 'all') {
    params.append('session_scope', 'all');
  } else if (/^\d+$/.test(String(listSession || '').trim())) {
    params.append('session_scope', 'slot');
    params.append('slot_id', String(listSession).trim());
  }
  params.append('summary_only', 'true');
  return params;
}

export function orderDoctorAppointmentsForDisplay<T extends { status?: string }>(
  appointments: T[],
  filterStatus: string,
): T[] {
  if (filterStatus !== 'all') {
    return appointments;
  }

  const active: T[] = [];
  const completed: T[] = [];
  for (const item of appointments) {
    if (String(item.status || '').toLowerCase() === 'completed') {
      completed.push(item);
    } else {
      active.push(item);
    }
  }
  return [...active, ...completed];
}

export function getDoctorAppointmentRowStyle(appointment: {
  status?: string | null;
  queue_bucket?: string | null;
}): { rowClass: string; borderClass: string } {
  const status = String(appointment.status || '').trim().toLowerCase();
  const bucket = String(appointment.queue_bucket || '').trim().toUpperCase();

  if (status === 'completed') {
    return {
      rowClass: 'bg-blue-50 hover:bg-blue-100/60',
      borderClass: 'border-l-4 border-l-blue-500',
    };
  }
  if (status === 'cancelled') {
    return {
      rowClass: 'bg-red-50 hover:bg-red-100/60 opacity-85',
      borderClass: 'border-l-4 border-l-red-400',
    };
  }
  if (['IN_PROGRESS', 'READY', 'CALLED'].includes(bucket)) {
    return {
      rowClass: 'bg-[#549E9E]/10 hover:bg-[#549E9E]/15',
      borderClass: 'border-l-4 border-l-[#2d8789]',
    };
  }
  if (status === 'confirmed') {
    return {
      rowClass: 'bg-emerald-50 hover:bg-emerald-100/60',
      borderClass: 'border-l-4 border-l-emerald-500',
    };
  }
  if (status === 'pending') {
    return {
      rowClass: 'bg-amber-50/90 hover:bg-amber-100/60',
      borderClass: 'border-l-4 border-l-amber-500',
    };
  }
  return {
    rowClass: 'hover:bg-[#549E9E]/[0.03]',
    borderClass: 'border-l-4 border-l-transparent',
  };
}

// List selection never grants permission to consult in another session.
export function canConsultFromSessionList(
  listScope: string,
  appointment: { fk_slot_id: number; fk_branch_id: number; appointment_date: string },
  active: { slotId: number | null; branchId: number | null; hasOpenSession: boolean; today: string },
): boolean {
  if (listScope === 'current') return true;
  const rawDate = String(appointment.appointment_date);
  const parsedDate = new Date(rawDate);
  const appointmentDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : Number.isNaN(parsedDate.getTime()) ? '' : getLocalDateString(parsedDate);
  return active.hasOpenSession
    && Boolean(active.slotId && active.branchId)
    && Number(appointment.fk_slot_id) === active.slotId
    && Number(appointment.fk_branch_id) === active.branchId
    && appointmentDate === active.today;
}
