import { isIndianAddress, postalInput, postalCodeValid } from '../../utils/postalCode';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  KeyRound,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import AddressSuggestionInput from '../AddressSuggestionInput';
import PatientAddressExtraFields from '../PatientAddressExtraFields';
import { calculateAgeYearsFromDob } from '../../utils/ageDisplay';
import { formatPatientRegistration } from '../../utils/patientRegistration';

export const DEFAULT_PATIENT_PASSWORD = 'DTH@2510';

export type ManagedFamilyMember = {
  family_member_id: number;
  fk_primary_patient_id?: number;
  full_name: string;
  age: number;
  date_of_birth?: string | null;
  age_display?: string | null;
  gender: 'male' | 'female' | 'other' | string;
  relationship: string;
  description?: string | null;
  is_active?: number;
  created_at?: string;
  updated_at?: string;
};

export type ManagedPatient = {
  patient_id: number;
  patient_uuid: string;
  full_name: string;
  age: number;
  date_of_birth?: string | null;
  age_display?: string | null;
  gender: 'male' | 'female' | 'other';
  mobile_no: string;
  area_name?: string | null;
  ward_no?: string | null;
  vidhan_sabha?: string | null;
  state_name?: string | null; country_name?: string | null;
  pincode?: string | null;
  city?: string | null;
  total_appointments: number;
  last_appointment_date: string | null;
  updated_at: string;
  active_family_members?: number;
  family_members?: ManagedFamilyMember[];
};

export type AuditEntry = {
  id: number;
  changed_by_name: string | null;
  changed_by_role: string | null;
  changed_fields: string[];
  old_values: Record<string, string | null>;
  new_values: Record<string, string | null>;
  created_at: string;
};

export type EditTarget =
  | { type: 'SELF'; patient: ManagedPatient }
  | { type: 'FAMILY_MEMBER'; patient: ManagedPatient; member: ManagedFamilyMember };

export type DeleteTarget =
  | { type: 'SELF'; patient_id: number; full_name: string; family_members_count?: number }
  | { type: 'FAMILY_MEMBER'; patient_id: number; family_member_id: number; full_name: string; relationship?: string };

export type ThemeSelectOption = {
  id: string;
  label: string;
};

export const ThemeSelect = ({
  value,
  options,
  onChange,
  className = '',
  placeholder = 'Select',
}: {
  value: string;
  options: ThemeSelectOption[];
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.id === value);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className={`flex h-12 w-full items-center justify-between gap-3 rounded-2xl border bg-white px-4 text-left text-sm font-bold outline-none transition ${
          isOpen
            ? 'border-[#549E9E] ring-2 ring-[#549E9E]/15 text-slate-800'
            : 'border-slate-200 text-slate-700 hover:border-[#549E9E]'
        }`}
      >
        <span className="truncate">{selected?.label || placeholder}</span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-[#549E9E] transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-[80] mt-2 overflow-hidden rounded-2xl border border-slate-100 bg-white py-2 shadow-xl">
          {options.map((option) => {
            const isSelected = option.id === value;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  onChange(option.id);
                  setIsOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-bold transition ${
                  isSelected
                    ? 'bg-[#549E9E] text-white'
                    : 'text-slate-600 hover:bg-[#e7f5f4] hover:text-[#2d8789]'
                }`}
              >
                <span>{option.label}</span>
                {isSelected && <Check size={14} className="shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const formatAuditDate = (value: string | null, includeTime = false) => {
  if (!value) return '—';

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeTime
      ? {
          hour: '2-digit',
          minute: '2-digit',
        }
      : {}),
  }).format(new Date(value));
};

export const formatFieldName = (field: string) =>
  field
    .replace(/^family_member\./, '')
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

export type PatientLookupInput = {
  patient_id: number;
  patient_uuid?: string | null;
  mobile_no?: string | null;
  full_name?: string | null;
};

/**
 * Fetches full editable fields (area_name, city, pincode, state_name, family_members)
 * from the shared patient-management endpoint without requiring extra backend endpoints.
 */
export async function fetchEditablePatientByLookup(
  token: string,
  lookup: PatientLookupInput,
): Promise<ManagedPatient> {
  const attempts: Array<{ search: string; searchById?: boolean }> = [];
  if (lookup.patient_uuid?.trim()) {
    attempts.push({ search: lookup.patient_uuid.trim(), searchById: true });
  }
  if (lookup.mobile_no?.trim()) {
    attempts.push({ search: lookup.mobile_no.trim() });
  }
  if (lookup.full_name?.trim()) {
    attempts.push({ search: lookup.full_name.trim() });
  }

  for (const attempt of attempts) {
    const params = new URLSearchParams({
      search: attempt.search,
      page: '1',
      page_size: '100',
    });
    if (attempt.searchById) {
      params.set('search_by', 'id');
    }

    const response = await fetch(`/api/v1/receptionist/patients?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Unable to load editable patient details');
    }

    const rows: ManagedPatient[] = Array.isArray(result.data) ? result.data : [];
    const matched = rows.find((item) => Number(item.patient_id) === Number(lookup.patient_id));
    if (matched) {
      return matched;
    }
  }

  throw new Error('Unable to locate editable details for this patient');
}

const genderEditOptions: ThemeSelectOption[] = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
  { id: 'other', label: 'Other' },
];

type EditFormState = {
  full_name: string;
  mobile_no: string;
  gender: string;
  age: string;
  date_of_birth: string;
  relationship: string;
  patient_uuid: string;
  area_name: string;
  ward_no: string;
  vidhan_sabha: string;
  state_name: string; country_name: string;
  pincode: string;
  city: string;
};

const EMPTY_EDIT_FORM: EditFormState = {
  full_name: '',
  mobile_no: '',
  gender: 'other',
  age: '',
  date_of_birth: '',
  relationship: '',
  patient_uuid: '',
  area_name: '',
  ward_no: '',
  vidhan_sabha: '',
  country_name: '', state_name: '',
  pincode: '',
  city: '',
};

export function usePatientManagementModals({
  token,
  onUpdated,
  onDeleted,
  onError,
}: {
  token: string | null;
  onUpdated?: (patientId: number) => void | Promise<void>;
  onDeleted?: (target: DeleteTarget) => void | Promise<void>;
  onError?: (message: string) => void;
}) {
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [editForm, setEditForm] = useState<EditFormState>(EMPTY_EDIT_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [historyPatient, setHistoryPatient] = useState<{ patient_id: number; full_name: string } | null>(null);
  const [history, setHistory] = useState<AuditEntry[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [resetTarget, setResetTarget] = useState<{ patient_id: number; full_name: string } | null>(null);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [loadingActionKey, setLoadingActionKey] = useState<string | null>(null);

  const reportError = (message: string) => {
    setModalError(message);
    onError?.(message);
  };

  const openEditPatient = (patient: ManagedPatient) => {
    setEditTarget({ type: 'SELF', patient });
    setEditForm({
      full_name: patient.full_name || '',
      mobile_no: patient.mobile_no || '',
      gender: patient.gender || 'other',
      age: String(patient.age || ''),
      date_of_birth: patient.date_of_birth ? String(patient.date_of_birth).slice(0, 10) : '',
      relationship: '',
      patient_uuid: patient.patient_uuid || '',
      area_name: patient.area_name || '',
      ward_no: patient.ward_no || '',
      vidhan_sabha: patient.vidhan_sabha || '',
      country_name: patient.country_name || '', state_name: patient.state_name || '',
      pincode: patient.pincode || '',
      city: patient.city || '',
    });
    setModalError('');
    onError?.('');
  };

  const openEditFamilyMember = (patient: ManagedPatient, member: ManagedFamilyMember) => {
    setEditTarget({ type: 'FAMILY_MEMBER', patient, member });
    setEditForm({
      full_name: member.full_name || '',
      mobile_no: patient.mobile_no || '',
      gender: String(member.gender || 'other').toLowerCase(),
      age: String(member.age || ''),
      date_of_birth: member.date_of_birth ? String(member.date_of_birth).slice(0, 10) : '',
      relationship: member.relationship || '',
      patient_uuid: '',
      area_name: '',
      ward_no: '',
      vidhan_sabha: '',
      country_name: '', state_name: '',
      pincode: '',
      city: '',
    });
    setModalError('');
    onError?.('');
  };

  const openEditPatientFromLookup = async (lookup: PatientLookupInput) => {
    if (!token) return;
    const key = `edit:${lookup.patient_id}`;
    setLoadingActionKey(key);
    setModalError('');
    onError?.('');
    try {
      const fullPatient = await fetchEditablePatientByLookup(token, lookup);
      openEditPatient(fullPatient);
    } catch (lookupError) {
      reportError(lookupError instanceof Error ? lookupError.message : 'Unable to load patient details');
    } finally {
      setLoadingActionKey(null);
    }
  };

  const openEditFamilyMemberFromLookup = async (
    lookup: PatientLookupInput,
    memberFallback: ManagedFamilyMember,
  ) => {
    if (!token) return;
    const key = `edit-family:${lookup.patient_id}:${memberFallback.family_member_id}`;
    setLoadingActionKey(key);
    setModalError('');
    onError?.('');
    try {
      const fullPatient = await fetchEditablePatientByLookup(token, lookup);
      const matchedMember =
        fullPatient.family_members?.find(
          (item) => Number(item.family_member_id) === Number(memberFallback.family_member_id),
        ) || memberFallback;
      openEditFamilyMember(fullPatient, matchedMember);
    } catch (lookupError) {
      reportError(lookupError instanceof Error ? lookupError.message : 'Unable to load family member details');
    } finally {
      setLoadingActionKey(null);
    }
  };

  const savePatient = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editTarget || !token) return;

    setIsSaving(true);
    setModalError('');
    onError?.('');

    try {
      const isFamily = editTarget.type === 'FAMILY_MEMBER';
      const parsedAge = editForm.date_of_birth
        ? calculateAgeYearsFromDob(editForm.date_of_birth)
        : Number(editForm.age);
      if (
        parsedAge === null ||
        !Number.isInteger(parsedAge) ||
        parsedAge < 0 ||
        parsedAge > 120 ||
        (!editForm.date_of_birth && parsedAge < 1)
      ) {
        throw new Error('Age must be between 1 and 120');
      }
      const payload: Record<string, string | number | null> = {
        full_name: editForm.full_name.trim(),
        gender: editForm.gender,
        age: parsedAge,
        date_of_birth: editForm.date_of_birth || null,
      };

      if (isFamily) {
        if (!editForm.relationship.trim()) {
          throw new Error('Relationship is required for family members');
        }

        payload.family_member_id = editTarget.member.family_member_id;
        payload.relationship = editForm.relationship.trim();
      } else {
        if (!editForm.area_name.trim()) {
          throw new Error('Area / Mohalla / Colony is required');
        }
        if (editForm.pincode.trim() && !postalCodeValid(editForm.pincode.trim(), editForm.country_name)) {
          throw new Error(isIndianAddress(editForm.country_name) ? 'Pincode must contain exactly 6 digits' : 'Enter a valid postal code (up to 20 letters, digits, spaces or hyphens).');
        }
        if (!editForm.city.trim()) {
          throw new Error('City is required');
        }
        if (!editForm.state_name.trim()) {
          throw new Error('State is required');
        }
        payload.mobile_no = editForm.mobile_no;
        payload.patient_uuid = editForm.patient_uuid.replace(/\s+/g, '').toUpperCase();
        payload.area_name = editForm.area_name.trim();
        payload.ward_no = editForm.ward_no.trim() || null;
        payload.vidhan_sabha = editForm.vidhan_sabha.trim() || null;
        payload.country_name = editForm.country_name.trim() || null;
        payload.state_name = editForm.state_name.trim();
        payload.pincode = editForm.pincode.trim() || null;
        payload.city = editForm.city.trim();
      }

      const targetPatientId = editTarget.patient.patient_id;
      const response = await fetch(`/api/v1/receptionist/patients/${targetPatientId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            (isFamily ? 'Unable to update family member' : 'Unable to update patient'),
        );
      }

      setEditTarget(null);
      await onUpdated?.(targetPatientId);
    } catch (saveError) {
      reportError(saveError instanceof Error ? saveError.message : 'Unable to update patient');
    } finally {
      setIsSaving(false);
    }
  };

  const openHistory = async (patient: { patient_id: number; full_name: string }) => {
    if (!token) return;

    setHistoryPatient(patient);
    setHistory([]);
    setIsHistoryLoading(true);
    setModalError('');
    onError?.('');

    try {
      const response = await fetch(
        `/api/v1/receptionist/patients/${patient.patient_id}/update-history`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to fetch update history');
      }

      setHistory(result.data || []);
    } catch (historyError) {
      reportError(
        historyError instanceof Error ? historyError.message : 'Unable to fetch update history',
      );
    } finally {
      setIsHistoryLoading(false);
    }
  };

  const openResetPassword = (patient: { patient_id: number; full_name: string }) => {
    setResetTarget(patient);
    setModalError('');
    onError?.('');
  };

  const resetPassword = async () => {
    if (!resetTarget || !token) return;

    setIsResettingPassword(true);
    setModalError('');
    onError?.('');

    try {
      const targetPatientId = resetTarget.patient_id;
      const response = await fetch(
        `/api/v1/receptionist/patients/${targetPatientId}/reset-password`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to reset patient password');
      }

      setResetTarget(null);
      await onUpdated?.(targetPatientId);
    } catch (resetError) {
      reportError(
        resetError instanceof Error ? resetError.message : 'Unable to reset patient password',
      );
    } finally {
      setIsResettingPassword(false);
    }
  };

  const openDeletePatient = (target: {
    patient_id: number;
    full_name: string;
    family_members_count?: number;
  }) => {
    setDeleteTarget({
      type: 'SELF',
      patient_id: target.patient_id,
      full_name: target.full_name,
      family_members_count: target.family_members_count,
    });
    setModalError('');
    onError?.('');
  };

  const openDeleteFamilyMember = (target: {
    patient_id: number;
    family_member_id: number;
    full_name: string;
    relationship?: string;
  }) => {
    setDeleteTarget({
      type: 'FAMILY_MEMBER',
      patient_id: target.patient_id,
      family_member_id: target.family_member_id,
      full_name: target.full_name,
      relationship: target.relationship,
    });
    setModalError('');
    onError?.('');
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !token) return;

    setIsDeleting(true);
    setModalError('');
    onError?.('');

    try {
      const targetSnapshot = deleteTarget;
      const url =
        targetSnapshot.type === 'FAMILY_MEMBER'
          ? `/api/v1/receptionist/patients/${targetSnapshot.patient_id}/family-members/${targetSnapshot.family_member_id}`
          : `/api/v1/receptionist/patients/${targetSnapshot.patient_id}`;

      const response = await fetch(url, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            (targetSnapshot.type === 'FAMILY_MEMBER'
              ? 'Unable to delete family member'
              : 'Unable to delete patient'),
        );
      }

      setDeleteTarget(null);
      if (onDeleted) {
        await onDeleted(targetSnapshot);
      } else {
        await onUpdated?.(targetSnapshot.patient_id);
      }
    } catch (deleteError) {
      reportError(
        deleteError instanceof Error ? deleteError.message : 'Unable to deactivate record',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    loadingActionKey,
    openEditPatient,
    openEditPatientFromLookup,
    openEditFamilyMember,
    openEditFamilyMemberFromLookup,
    openHistory,
    openResetPassword,
    openDeletePatient,
    openDeleteFamilyMember,
    modalProps: {
      editTarget,
      setEditTarget,
      editForm,
      setEditForm,
      isSaving,
      savePatient,
      historyPatient,
      setHistoryPatient,
      history,
      isHistoryLoading,
      resetTarget,
      setResetTarget,
      isResettingPassword,
      resetPassword,
      deleteTarget,
      setDeleteTarget,
      isDeleting,
      confirmDelete,
      modalError,
    },
  };
}

type ModalProps = ReturnType<typeof usePatientManagementModals>['modalProps'];

export default function PatientManagementModals({
  editTarget,
  setEditTarget,
  editForm,
  setEditForm,
  isSaving,
  savePatient,
  historyPatient,
  setHistoryPatient,
  history,
  isHistoryLoading,
  resetTarget,
  setResetTarget,
  isResettingPassword,
  resetPassword,
  deleteTarget,
  setDeleteTarget,
  isDeleting,
  confirmDelete,
  modalError,
}: ModalProps) {
  const isEditingFamily = editTarget?.type === 'FAMILY_MEMBER';

  const content = (
    <>
      {deleteTarget && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm no-print">
          <div className="w-full max-w-lg rounded-[28px] border border-white/20 bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                <AlertTriangle size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-red-600">
                  {deleteTarget.type === 'FAMILY_MEMBER' ? 'Delete Family Member' : 'Delete Patient'}
                </p>
                <h2 className="mt-2 text-2xl font-black text-slate-900">
                  Delete {deleteTarget.full_name}?
                </h2>
                <p className="mt-2 text-sm font-semibold text-slate-500">
                  {deleteTarget.type === 'FAMILY_MEMBER'
                    ? `Are you sure you want to remove ${deleteTarget.full_name}${deleteTarget.relationship ? ` (${deleteTarget.relationship})` : ''} from this account?`
                    : deleteTarget.family_members_count
                      ? `Are you sure you want to delete ${deleteTarget.full_name}? Linked family members (${deleteTarget.family_members_count}) under this account will also be removed.`
                      : `Are you sure you want to delete ${deleteTarget.full_name}?`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="rounded-xl bg-slate-100 p-2 text-slate-500 disabled:opacity-60"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
                {modalError}
              </div>
            )}

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="h-12 rounded-2xl border border-slate-200 text-xs font-black uppercase tracking-wider text-slate-600 hover:border-slate-300 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                disabled={isDeleting}
                className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-red-600 text-xs font-black uppercase tracking-wider text-white shadow-lg shadow-red-200/60 hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                {deleteTarget.type === 'FAMILY_MEMBER' ? 'Delete Member' : 'Delete Patient'}
              </button>
            </div>
          </div>
        </div>
      )}
      {resetTarget && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm no-print">
          <div className="w-full max-w-lg rounded-[28px] border border-white/20 bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                <KeyRound size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-amber-600">
                  Password Reset
                </p>
                <h2 className="mt-2 text-2xl font-black text-slate-900">
                  Reset patient password?
                </h2>
                <p className="mt-2 text-sm font-semibold text-slate-500">
                  {resetTarget.full_name} will be able to login with the default password below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-xl bg-slate-100 p-2 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
                {modalError}
              </div>
            )}

            <div className="mt-6 rounded-2xl border border-amber-100 bg-amber-50/70 p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-700">
                Default Password
              </p>
              <p className="mt-1 font-mono text-2xl font-black tracking-wide text-slate-900">
                {DEFAULT_PATIENT_PASSWORD}
              </p>
              <p className="mt-2 text-xs font-semibold text-amber-800/80">
                Share this only with the verified patient on call.
              </p>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                disabled={isResettingPassword}
                className="h-12 rounded-2xl border border-slate-200 text-xs font-black uppercase tracking-wider text-slate-600 hover:border-slate-300 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void resetPassword()}
                disabled={isResettingPassword}
                className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-amber-500 text-xs font-black uppercase tracking-wider text-white shadow-lg shadow-amber-200/60 hover:bg-amber-600 disabled:opacity-60"
              >
                {isResettingPassword ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
                Reset Password
              </button>
            </div>
          </div>
        </div>
      )}

      {editTarget && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm no-print">
          <form
            onSubmit={savePatient}
            data-lenis-prevent
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[28px] border border-white/20 bg-white p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#549E9E]">
                  {isEditingFamily
                    ? editTarget.member.relationship
                    : editTarget.patient.patient_uuid}
                </p>
                <h2 className="mt-2 text-2xl font-black text-slate-900">
                  {isEditingFamily ? 'Edit Family Member' : 'Edit Patient'}
                </h2>
                {isEditingFamily && (
                  <p className="mt-1 text-sm font-medium text-slate-500">
                    Account: {editTarget.patient.full_name}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-xl bg-slate-100 p-2 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
                {modalError}
              </div>
            )}

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Full Name <span className="text-red-500">*</span>
                </span>
                <input
                  required
                  maxLength={100}
                  value={editForm.full_name}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, full_name: event.target.value }))
                  }
                  className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                />
              </label>

              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Mobile Number {!isEditingFamily && <span className="text-red-500">*</span>}
                </span>
                <input
                  required={!isEditingFamily}
                  disabled={isEditingFamily}
                  inputMode="numeric"
                  pattern="[0-9]{10,15}"
                  value={editForm.mobile_no}
                  onChange={(event) =>
                    setEditForm((current) => ({
                      ...current,
                      mobile_no: event.target.value.replace(/\D/g, '').slice(0, 15),
                    }))
                  }
                  className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
                />
                {isEditingFamily && (
                  <span className="mt-2 block text-xs font-semibold text-slate-400">
                    Shared with the primary patient account and cannot be changed here.
                  </span>
                )}
              </label>

              {!isEditingFamily && (
                <label className="block">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                    Registration No.
                  </span>
                  <input
                    maxLength={36}
                    readOnly={!editTarget?.patient.patient_uuid}
                    placeholder={
                      editTarget?.patient.patient_uuid ? 'e.g. DTH_1210' : 'Assigned at first check-in'
                    }
                    value={editForm.patient_uuid}
                    onChange={(event) =>
                      setEditForm((current) => ({
                        ...current,
                        patient_uuid: event.target.value.replace(/\s+/g, '').toUpperCase(),
                      }))
                    }
                    className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 font-bold uppercase outline-none focus:border-[#549E9E]"
                  />
                  <span className="mt-2 block text-xs font-semibold text-slate-400">
                    {editTarget?.patient.patient_uuid
                      ? 'Use the patient’s DTH registration number.'
                      : 'Registration number will be assigned at first check-in.'}
                  </span>
                </label>
              )}

              {!isEditingFamily && (
                <PatientAddressExtraFields
                  values={editForm}
                  disabled={isSaving}
                  onChange={(field, value) =>
                    setEditForm((current) => ({ ...current, [field]: value }))
                  }
                  labelClassName="block text-[10px] font-black uppercase tracking-widest text-slate-500"
                  inputClassName="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                >
                <label className="block">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                    City <span className="text-red-500">*</span>
                  </span>
                  <AddressSuggestionInput
                    addressField="city"
                    addressCountry={editForm.country_name} addressState={editForm.state_name}
                    addressCity={editForm.city}
                    required
                    maxLength={100}
                    value={editForm.city}
                    onChange={(event) =>
                      setEditForm((current) => ({ ...current, city: event.target.value }))
                    }
                    className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                    Area / Mohalla / Colony <span className="text-red-500">*</span>
                  </span>
                  <AddressSuggestionInput
                    addressField="area_name"
                    addressCountry={editForm.country_name} addressState={editForm.state_name}
                    addressCity={editForm.city}
                    required
                    maxLength={150}
                    value={editForm.area_name}
                    onChange={(event) =>
                      setEditForm((current) => ({ ...current, area_name: event.target.value }))
                    }
                    className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                    {isIndianAddress(editForm.country_name) ? 'Pincode' : 'Postal / ZIP code'} (Optional)
                  </span>
                  <input
                    inputMode={isIndianAddress(editForm.country_name) ? 'numeric' : 'text'}
                    pattern={isIndianAddress(editForm.country_name) ? '[0-9]{6}' : undefined}
                    value={editForm.pincode}
                    onChange={(event) =>
                      setEditForm((current) => ({
                        ...current,
                        pincode: postalInput(event.target.value, editForm.country_name),
                      }))
                    }
                    className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                  />
                </label>
                </PatientAddressExtraFields>
              )}

              {isEditingFamily && (
                <label className="block">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                    Relationship <span className="text-red-500">*</span>
                  </span>
                  <input
                    required
                    maxLength={50}
                    value={editForm.relationship}
                    onChange={(event) =>
                      setEditForm((current) => ({
                        ...current,
                        relationship: event.target.value,
                      }))
                    }
                    className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                  />
                </label>
              )}

              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Age {!editForm.date_of_birth && <span className="text-red-500">*</span>}
                </span>
                <input
                  required
                  inputMode="numeric"
                  min={editForm.date_of_birth ? 0 : 1}
                  max={120}
                  value={editForm.age}
                  onChange={(event) =>
                    setEditForm((current) => ({
                      ...current,
                      age: event.target.value.replace(/\D/g, '').slice(0, 3),
                    }))
                  }
                  className="mt-2 h-12 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                />
              </label>

              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Date of Birth
                </span>
                <div className="relative">
                  <Calendar size={16} className="absolute left-4 top-[26px] text-slate-300" />
                  <input
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                    value={editForm.date_of_birth}
                    onChange={(event) => {
                      const calculated = calculateAgeYearsFromDob(event.target.value);
                      setEditForm((current) => ({
                        ...current,
                        date_of_birth: event.target.value,
                        age: calculated === null ? current.age : String(calculated),
                      }));
                    }}
                    className="mt-2 h-12 w-full rounded-2xl border border-slate-200 pl-10 pr-4 font-bold outline-none focus:border-[#549E9E]"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Gender <span className="text-red-500">*</span>
                </span>
                <div className="mt-2">
                  <ThemeSelect
                    value={editForm.gender}
                    onChange={(nextGender) =>
                      setEditForm((current) => ({ ...current, gender: nextGender }))
                    }
                    options={genderEditOptions}
                  />
                </div>
              </label>
            </div>

            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-2xl border border-slate-200 px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex min-w-36 items-center justify-center gap-2 rounded-2xl bg-[#549E9E] px-5 py-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-60"
              >
                {isSaving && <Loader2 size={15} className="animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {historyPatient && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm no-print">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-[28px] bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-6 sm:p-8">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#549E9E]">
                  Audit History
                </p>
                <h2 className="mt-2 text-2xl font-black text-slate-900">{historyPatient.full_name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setHistoryPatient(null)}
                className="rounded-xl bg-slate-100 p-2 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="mx-6 mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700 sm:mx-8">
                {modalError}
              </div>
            )}

            <div className="max-h-[65vh] space-y-4 overflow-y-auto p-6 sm:p-8" data-lenis-prevent>
              {isHistoryLoading ? (
                <Loader2 className="mx-auto animate-spin text-[#549E9E]" size={28} />
              ) : history.length === 0 ? (
                <p className="py-10 text-center text-sm font-bold text-slate-400">
                  No update history found
                </p>
              ) : (
                history.map((entry) => (
                  <article key={entry.id} className="rounded-2xl border border-slate-200 p-5">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm font-black text-slate-800">
                        {entry.changed_by_name || 'System'}{' '}
                        <span className="text-xs text-slate-400">({entry.changed_by_role || 'N/A'})</span>
                      </p>
                      <p className="text-xs font-bold text-slate-400">
                        {formatAuditDate(entry.created_at, true)}
                      </p>
                    </div>

                    <div className="mt-4 space-y-2">
                      {entry.changed_fields.map((field) => (
                        <div
                          key={field}
                          className="grid gap-1 rounded-xl bg-slate-50 px-4 py-3 text-sm sm:grid-cols-[140px_1fr]"
                        >
                          <span className="font-black text-slate-500">{formatFieldName(field)}</span>
                          <span className="font-semibold text-slate-700">
                            <span className="text-red-500 line-through">
                              {entry.old_values[field.replace(/^family_member\./, '')] ||
                                entry.old_values[field] ||
                                '—'}
                            </span>
                            <span className="mx-2 text-slate-300">→</span>
                            <span className="text-emerald-700">
                              {entry.new_values[field.replace(/^family_member\./, '')] ||
                                entry.new_values[field] ||
                                '—'}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (typeof document === 'undefined') {
    return content;
  }

  return createPortal(content, document.body);
}

export type RecentlyDeletedRecord = {
  entity_type: 'PATIENT' | 'FAMILY_MEMBER';
  patient_id: number;
  family_member_id: number | null;
  patient_uuid: string;
  full_name: string;
  mobile_no: string;
  gender: string | null;
  age: number | null;
  relationship: string | null;
  primary_patient_name: string | null;
  deleted_at: string;
  minutes_remaining: number;
  linked_family_members_count: number;
  active_family_members_count: number | null;
  can_restore: boolean;
  restore_block_reason: string | null;
};

export const formatRemainingWindow = (minutes: number): string => {
  const safe = Math.max(0, Number(minutes) || 0);
  if (safe >= 60) {
    const hours = Math.floor(safe / 60);
    const remMins = safe % 60;
    return remMins > 0 ? `${hours}h ${remMins}m left` : `${hours}h left`;
  }
  return `${Math.max(1, safe)}m left`;
};

export function useRecentlyDeletedPatients({
  token,
  enabled,
  onRestored,
}: {
  token: string | null;
  enabled: boolean;
  onRestored?: (item: RecentlyDeletedRecord) => void | Promise<void>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<RecentlyDeletedRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [restoringKey, setRestoringKey] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [inlineNotice, setInlineNotice] = useState('');

  const refresh = useCallback(async () => {
    if (!token || !enabled) {
      setItems([]);
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/v1/receptionist/patients/recently-deleted', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (response.ok && result.success) {
        setItems(Array.isArray(result.data) ? result.data : []);
      }
    } catch {
      // Keep UI quiet on transient background refresh failures
    } finally {
      setIsLoading(false);
    }
  }, [token, enabled]);

  useEffect(() => {
    if (enabled && token) {
      void refresh();
    }
  }, [enabled, token, refresh]);

  const openModal = () => {
    setInlineNotice('');
    setSearch('');
    setIsOpen(true);
    void refresh();
  };

  const restoreItem = async (item: RecentlyDeletedRecord) => {
    if (!token || !item.can_restore) return;
    const key =
      item.entity_type === 'FAMILY_MEMBER'
        ? `FM:${item.patient_id}:${item.family_member_id}`
        : `PAT:${item.patient_id}`;
    setRestoringKey(key);
    setInlineNotice('');

    try {
      const url =
        item.entity_type === 'FAMILY_MEMBER'
          ? `/api/v1/receptionist/patients/${item.patient_id}/family-members/${item.family_member_id}/restore`
          : `/api/v1/receptionist/patients/${item.patient_id}/restore`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        setInlineNotice(result.message || 'Unable to restore record right now');
        await refresh();
        return;
      }

      await refresh();
      await onRestored?.(item);
    } catch {
      setInlineNotice('Unable to restore record right now');
    } finally {
      setRestoringKey(null);
    }
  };

  return {
    recentlyDeletedCount: items.length,
    openRecentlyDeleted: openModal,
    refreshRecentlyDeleted: refresh,
    recentlyDeletedModalProps: {
      isOpen,
      onClose: () => setIsOpen(false),
      items,
      isLoading,
      restoringKey,
      search,
      setSearch,
      inlineNotice,
      onRestore: restoreItem,
      onRefresh: refresh,
    },
  };
}

type RecentlyDeletedModalProps = ReturnType<
  typeof useRecentlyDeletedPatients
>['recentlyDeletedModalProps'];

export function RecentlyDeletedModal({
  isOpen,
  onClose,
  items,
  isLoading,
  restoringKey,
  search,
  setSearch,
  inlineNotice,
  onRestore,
}: RecentlyDeletedModalProps) {
  const [pendingRestoreItem, setPendingRestoreItem] = useState<RecentlyDeletedRecord | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setPendingRestoreItem(null);
    }
  }, [isOpen]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) =>
      [item.full_name, item.mobile_no, item.patient_uuid, item.primary_patient_name, item.relationship]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [items, search]);

  if (!isOpen) return null;

  const confirmModal = pendingRestoreItem ? (
    <div className="fixed inset-0 z-[10060] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm no-print">
      <div className="w-full max-w-md rounded-[28px] border border-white/20 bg-white p-6 shadow-2xl sm:p-7">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <RotateCcw size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black uppercase tracking-[0.24em] text-emerald-600">
              Confirm Restore
            </p>
            <h3 className="mt-1.5 text-xl font-black text-slate-900">
              Restore {pendingRestoreItem.full_name}?
            </h3>
            <p className="mt-2 text-sm font-semibold text-slate-500">
              {pendingRestoreItem.entity_type === 'FAMILY_MEMBER'
                ? `Are you sure you want to restore ${pendingRestoreItem.full_name}${pendingRestoreItem.relationship ? ` (${pendingRestoreItem.relationship})` : ''} to ${pendingRestoreItem.primary_patient_name || 'this'} account?`
                : pendingRestoreItem.linked_family_members_count > 0
                  ? `Are you sure you want to restore ${pendingRestoreItem.full_name} and ${pendingRestoreItem.linked_family_members_count} linked family member${pendingRestoreItem.linked_family_members_count > 1 ? 's' : ''}?`
                  : `Are you sure you want to restore ${pendingRestoreItem.full_name}?`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPendingRestoreItem(null)}
            disabled={Boolean(restoringKey)}
            className="rounded-xl bg-slate-100 p-2 text-slate-500 disabled:opacity-60"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setPendingRestoreItem(null)}
            disabled={Boolean(restoringKey)}
            className="h-11 rounded-2xl border border-slate-200 text-xs font-black uppercase tracking-wider text-slate-600 hover:border-slate-300 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={Boolean(restoringKey)}
            onClick={() => {
              const target = pendingRestoreItem;
              setPendingRestoreItem(null);
              void onRestore(target);
            }}
            className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-xs font-black uppercase tracking-wider text-white shadow-lg shadow-emerald-200/60 hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
          >
            <RotateCcw size={15} />
            Yes, Restore
          </button>
        </div>
      </div>
    </div>
  ) : null;

  const modal = (
    <>
    <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm no-print">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 p-6 sm:p-7">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#549E9E]">
              Last 24 Hours
            </p>
            <h2 className="mt-1.5 text-2xl font-black text-slate-900">Recently Deleted</h2>
            <p className="mt-1 text-xs font-semibold text-slate-400">
              Restore patients or family members within 24 hours of deletion.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recently deleted"
            className="rounded-xl bg-slate-100 p-2 text-slate-500 hover:bg-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        <div className="border-b border-slate-100 px-6 py-3 sm:px-7">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, mobile or Reg No..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-xs font-bold text-slate-700 outline-none focus:border-[#549E9E] focus:bg-white"
            />
          </div>
          {inlineNotice && (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
              {inlineNotice}
            </p>
          )}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-6 sm:p-7" data-lenis-prevent>
          {isLoading && items.length === 0 ? (
            <div className="py-12 text-center">
              <Loader2 className="mx-auto animate-spin text-[#549E9E]" size={26} />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-12 text-center">
              <Trash2 size={30} className="mx-auto mb-2 text-slate-200" />
              <p className="text-sm font-bold text-slate-400">
                {search.trim()
                  ? 'No matching deleted records found'
                  : 'No deleted records in the last 24 hours'}
              </p>
            </div>
          ) : (
            filteredItems.map((item) => {
              const itemKey =
                item.entity_type === 'FAMILY_MEMBER'
                  ? `FM:${item.patient_id}:${item.family_member_id}`
                  : `PAT:${item.patient_id}`;
              const isRestoring = restoringKey === itemKey;
              const isFamily = item.entity_type === 'FAMILY_MEMBER';

              return (
                <div
                  key={itemKey}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-[#549E9E]/40 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-black text-slate-900">{item.full_name}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                          isFamily
                            ? 'bg-orange-50 text-orange-700 border border-orange-200'
                            : 'bg-[#e7f5f4] text-[#2d8789] border border-[#549E9E]/20'
                        }`}
                      >
                        {isFamily ? `Family · ${item.relationship || 'Member'}` : 'Patient'}
                      </span>
                      {!isFamily && item.linked_family_members_count > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-sky-700">
                          <Users size={10} />+{item.linked_family_members_count} family
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-slate-500">
                      {isFamily
                        ? `Account: ${item.primary_patient_name || 'Patient'} · ${item.mobile_no || 'No mobile'}`
                        : [
                            item.patient_uuid ? formatPatientRegistration(item.patient_uuid) : null,
                            item.mobile_no || null,
                            item.age ? `${item.age}Y` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black tracking-wide ${
                          item.minutes_remaining < 180
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        <Clock size={11} />
                        {formatRemainingWindow(item.minutes_remaining)}
                      </span>
                      {!item.can_restore && item.restore_block_reason && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {item.restore_block_reason}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    {item.can_restore ? (
                      <button
                        type="button"
                        disabled={Boolean(restoringKey)}
                        onClick={() => setPendingRestoreItem(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-[10px] font-black uppercase tracking-wider text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                      >
                        {isRestoring ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <RotateCcw size={13} />
                        )}
                        Restore
                      </button>
                    ) : (
                      <span className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
                        5/5 Active
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
    {confirmModal}
    </>
  );

  if (typeof document === 'undefined') {
    return modal;
  }

  return createPortal(modal, document.body);
}
