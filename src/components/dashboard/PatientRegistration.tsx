import { isIndianAddress, postalInput, postalCodeValid } from '../../utils/postalCode';
import CountryInput from '../CountryInput';
import AddressSuggestionInput from '../AddressSuggestionInput';
import { formatPatientRegistration } from '../../utils/patientRegistration';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ClipboardList,
  Edit2,
  Loader2,
  Plus,
  RefreshCcw,
  Search,
  UserRound,
  X,
  Calendar,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import Pagination from '../Pagination';
import { calculateAgeYearsFromDob, formatAgeValue } from '../../utils/ageDisplay';
import StateThemeDropdown from '../StateThemeDropdown';

type RegisteredPatient = {
  patient_id: number;
  full_name: string;
  patient_uuid: string;
  age: number;
  date_of_birth?: string | null;
  age_display?: string | null;
  gender: string;
  mobile_no: string;
  email: string | null;
  address: string | null;
  area_name: string | null;
  ward_no: string | null;
  vidhan_sabha: string | null;
  state_name: string | null; country_name: string | null;
  pincode: string | null;
  city: string | null;
  description: string | null;
  entered_by_user_id: number;
  entered_by_role: string;
  entered_by_name: string | null;
  created_at: string;
};

type ThemeSelectOption = { id: string; label: string };

const ThemeSelect = ({
  value,
  options,
  onChange,
  className = '',
  placeholder,
}: {
  value: string;
  options: ThemeSelectOption[];
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
}) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const selectPlaceholder = placeholder || t('patient_registration.select');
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
        className={`flex h-11 w-full items-center justify-between gap-3 rounded-2xl border bg-white px-4 text-left text-sm font-bold outline-none transition ${
          isOpen
            ? 'border-[#549E9E] ring-2 ring-[#549E9E]/15 text-slate-800'
            : 'border-slate-200 text-slate-700 hover:border-[#549E9E]'
        }`}
      >
        <span className="truncate">{selected?.label || selectPlaceholder}</span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-[#549E9E] transition-transform ${isOpen ? 'rotate-180' : ''}`}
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
                {isSelected && <Check size={14} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const formatDateTime = (value: string | null, locale: string) => {
  if (!value) return '—';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
};

const genderLabel = (gender: string, translate: (key: string) => string) => {
  const key = String(gender || '').toLowerCase();
  if (key === 'male') return translate('patient_registration.male');
  if (key === 'female') return translate('patient_registration.female');
  if (key === 'other') return translate('patient_registration.other');
  return gender;
};

const roleLabel = (role: string, translate: (key: string) => string) => {
  const key = String(role || '').toLowerCase();
  if (key === 'doc' || key === 'doctor') return translate('patient_registration.role_doctor');
  if (key === 'rec' || key === 'receptionist') return translate('patient_registration.role_receptionist');
  return role || translate('patient_registration.staff');
};

const emptyForm = {
  full_name: '',
  patient_uuid: '',
  age: '',
  date_of_birth: '',
  gender: 'other',
  mobile_no: '',
  email: '',
  address: '',
  ward_no: '',
  vidhan_sabha: '',
 country_name: 'India', state_name: '',
  pincode: '',
  city: '',
  description: '',
};

export default function PatientRegistration() {
  const { token } = useAuth();
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language?.startsWith('hi') ? 'hi-IN' : 'en-IN';
  const [patients, setPatients] = useState<RegisteredPatient[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingPatient, setEditingPatient] = useState<RegisteredPatient | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const genderOptions = [
    { id: 'male', label: t('patient_registration.male', 'Male') },
    { id: 'female', label: t('patient_registration.female', 'Female') },
    { id: 'other', label: t('patient_registration.other', 'Other') },
  ];

  const fetchPatients = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError('');

    try {
      const params = new URLSearchParams({
        page: String(page),
        page_size: '20',
      });
      if (search.trim()) params.set('search', search.trim());

      const response = await fetch(`/api/v1/patient-registration?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || t('patient_registration.error_fetch'));
      }

      setPatients(result.data || []);
      setTotal(Number(result.meta?.total || 0));
      setTotalPages(Number(result.meta?.total_pages || 1));
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : t('patient_registration.error_fetch'));
      setPatients([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, search, token, t]);

  useEffect(() => {
    const timer = window.setTimeout(fetchPatients, 300);
    return () => window.clearTimeout(timer);
  }, [fetchPatients]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const openForm = () => {
    setForm(emptyForm);
    setEditingPatient(null);
    setFormError('');
    setSuccess('');
    setIsFormOpen(true);
  };

  const openEditForm = (patient: RegisteredPatient) => {
    setForm({
      full_name: patient.full_name || '',
      patient_uuid: patient.patient_uuid || '',
      age: patient.age ? String(patient.age) : '',
      date_of_birth: patient.date_of_birth ? String(patient.date_of_birth).slice(0, 10) : '',
      gender: patient.gender || 'other',
      mobile_no: patient.mobile_no || '',
      email: patient.email || '',
      address: patient.area_name || patient.address || '',
      ward_no: patient.ward_no || '',
      vidhan_sabha: patient.vidhan_sabha || '',
     country_name: patient.country_name || '', state_name: patient.state_name || '',
      pincode: patient.pincode || '',
      city: patient.city || '',
      description: patient.description || '',
    });
    setEditingPatient(patient);
    setFormError('');
    setSuccess('');
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingPatient(null);
    setFormError('');
  };

  const savePatient = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;

    const age = form.date_of_birth ? calculateAgeYearsFromDob(form.date_of_birth) : Number(form.age);
    if (!form.full_name.trim()) {
      setFormError(t('patient_registration.error_name'));
      return;
    }
    if (age === null || !Number.isInteger(age) || age < 0 || age > 120 || (!form.date_of_birth && age < 1)) {
      setFormError(t('patient_registration.error_age'));
      return;
    }
    if (!/^[6-9]\d{9}$/.test(form.mobile_no)) {
      setFormError(t('patient_registration.error_mobile'));
      return;
    }
    if (!form.address.trim()) {
      setFormError(t('patient_registration.error_area', 'Area / Mohalla / Colony is required'));
      return;
    }
    if (!form.city.trim()) {
      setFormError(t('patient_registration.error_city', 'City is required'));
      return;
    }
    if (!form.state_name.trim()) {
      setFormError(t('patient_registration.error_state', 'State is required'));
      return;
    }
    if (form.pincode.trim() && !postalCodeValid(form.pincode.trim(), form.country_name)) {
      setFormError(isIndianAddress(form.country_name) ? t('patient_registration.error_pincode') : 'Enter a valid postal code (up to 20 letters, digits, spaces or hyphens).');
      return;
    }

    setIsSaving(true);
    setFormError('');
    setSuccess('');

    try {
      const response = await fetch(editingPatient ? `/api/v1/patient-registration/${editingPatient.patient_id}` : '/api/v1/patient-registration', {
        method: editingPatient ? 'PUT' : 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          full_name: form.full_name.trim(),
          patient_uuid: form.patient_uuid.replace(/\s+/g, '').toUpperCase() || null,
          age,
          date_of_birth: form.date_of_birth || null,
          gender: form.gender,
          mobile_no: form.mobile_no,
          email: form.email.trim() || null,
          address: form.address.trim() || null,
          ward_no: form.ward_no.trim() || null,
          vidhan_sabha: form.vidhan_sabha.trim() || null,
         country_name: form.country_name.trim() || null, state_name: form.state_name.trim(),
          pincode: form.pincode.trim() || null,
          city: form.city.trim() || null,
          description: form.description.trim() || null,
        }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || t('patient_registration.error_save'));
      }

      setSuccess(editingPatient ? t('patient_registration.success_update') : t('patient_registration.success_create'));
      setIsFormOpen(false);
      setForm(emptyForm);
      setEditingPatient(null);
      setFormError('');
      await fetchPatients();
    } catch (saveError) {
      setFormError(
        saveError instanceof Error ? saveError.message : t('patient_registration.error_save'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-[#d7ebea] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[#549E9E]">
              {t('patient_registration.eyebrow', 'Patient Registration')}
            </p>
            <h1 className="mt-2 text-3xl font-black text-slate-900">
              {t('patient_registration.title', 'Patients')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm font-medium text-slate-500">
              {t(
                'patient_registration.subtitle',
                'Manage patient registration details. Mobile numbers must be unique across the system.',
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl bg-[#e7f5f4] px-5 py-4 text-center">
              <p className="text-[10px] font-black uppercase tracking-widest text-[#549E9E]">
                {t('patient_registration.total', 'Records')}
              </p>
              <p className="mt-1 text-3xl font-black text-slate-900">{total}</p>
            </div>
            <button
              type="button"
              onClick={openForm}
              className="flex h-12 items-center gap-2 rounded-2xl bg-[#549E9E] px-5 text-xs font-black uppercase tracking-wider text-white hover:bg-[#397f80]"
            >
              <Plus size={16} />
              {t('patient_registration.add', 'Add Patient')}
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t(
                'patient_registration.search_placeholder',
                'Search name, patient ID, mobile or email',
              )}
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-semibold outline-none focus:border-[#549E9E]"
            />
          </div>
          <button
            type="button"
            onClick={fetchPatients}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 px-5 text-xs font-black uppercase tracking-wider text-slate-600 hover:border-[#549E9E] hover:text-[#2d8789]"
          >
            <RefreshCcw size={16} className={isLoading ? 'animate-spin' : ''} />
            {t('patient_registration.refresh')}
          </button>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-bold text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-bold text-emerald-700">
          {success}
        </div>
      )}

      <section className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-slate-50">
              <tr className="text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
                <th className="px-6 py-5">{t('patient_registration.col_patient')}</th>
                <th className="px-6 py-5">{t('patient_registration.col_patient_id')}</th>
                <th className="px-6 py-5">{t('patient_registration.col_mobile')}</th>
                <th className="px-6 py-5">{t('patient_registration.col_gender_age')}</th>
                <th className="px-6 py-5">{t('patient_registration.col_entered_by')}</th>
                <th className="px-6 py-5">{t('patient_registration.col_entered_at')}</th>
                <th className="px-6 py-5 text-center">{t('patient_registration.col_action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center">
                    <Loader2 className="mx-auto animate-spin text-[#549E9E]" size={28} />
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-sm font-bold text-slate-400">
                    {t('patient_registration.empty')}
                  </td>
                </tr>
              ) : (
                patients.map((patient) => (
                  <tr key={patient.patient_id} className="transition hover:bg-[#f7fbfb]">
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#e7f5f4] text-[#2d8789]">
                          <UserRound size={18} />
                        </span>
                        <div>
                          <p className="font-black text-slate-900">{patient.full_name}</p>
                          {(patient.email || patient.address) && (
                            <p className="mt-1 max-w-xs truncate text-xs font-semibold text-slate-400">
                              {patient.email || patient.address}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-5 text-sm font-bold text-slate-700">
                      {formatPatientRegistration(patient.patient_uuid)}
                    </td>
                    <td className="px-6 py-5 text-sm font-bold text-slate-700">{patient.mobile_no}</td>
                    <td className="px-6 py-5 text-sm font-bold text-slate-700">
                      {genderLabel(patient.gender, t)} / {formatAgeValue(patient.age, patient.age_display, patient.date_of_birth, i18n.language)}
                    </td>
                    <td className="px-6 py-5">
                      <p className="text-sm font-bold text-slate-800">
                        {patient.entered_by_name || t('patient_registration.staff')}
                      </p>
                      <p className="mt-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                        {roleLabel(patient.entered_by_role, t)}
                      </p>
                    </td>
                    <td className="px-6 py-5 text-sm font-semibold text-slate-500">
                      {formatDateTime(patient.created_at, dateLocale)}
                    </td>
                    <td className="px-6 py-5 text-center">
                      <button
                        type="button"
                        onClick={() => openEditForm(patient)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 transition hover:bg-blue-100"
                        title={t('patient_registration.edit_tooltip')}
                      >
                        <Edit2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      </section>

      {isFormOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:p-4">
          <form
            onSubmit={savePatient}
            className="flex w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-white/20 bg-white shadow-2xl"
          >
            <div className="shrink-0 border-b border-slate-100 px-5 py-4 sm:px-7 sm:py-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#549E9E]">
                    {t('patient_registration.form_eyebrow')}
                  </p>
                  <h2 className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">
                    {editingPatient ? t('patient_registration.edit_title') : t('patient_registration.add')}
                  </h2>
                  <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">
                    {editingPatient
                      ? t('patient_registration.form_edit_subtitle')
                      : t('patient_registration.form_add_subtitle')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-xl bg-slate-100 p-2 text-slate-500"
                >
                  <X size={18} />
                </button>
              </div>

              {formError && (
                <div className="mt-4 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
            </div>

            <div className="grid gap-3 px-5 py-4 sm:grid-cols-6 sm:gap-4 sm:px-7 sm:py-5">
              <label className="block sm:col-span-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {t('patient_registration.full_name')} <span className="text-red-500">*</span>
                </span>
                <input
                  required
                  maxLength={100}
                  value={form.full_name}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, full_name: event.target.value }))
                  }
                  className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                />
              </label>

              <label className="block sm:col-span-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {t('patient_registration.patient_id').replace('*', '').trim()}
                </span>
                <input
                  maxLength={50}
                  disabled={!editingPatient?.patient_uuid}
                  value={form.patient_uuid}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      patient_uuid: event.target.value.replace(/\s+/g, '').toUpperCase().slice(0, 36),
                    }))
                  }
                  className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold uppercase outline-none focus:border-[#549E9E]"
                  placeholder={!editingPatient?.patient_uuid ? 'Assigned at first check-in' : t('patient_registration.patient_id_placeholder')}
                />
              </label>

              <label className="block sm:col-span-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {t('patient_registration.mobile')} <span className="text-red-500">*</span>
                </span>
                <input
                  required
                  inputMode="numeric"
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  title={t('patient_registration.mobile_title')}
                  value={form.mobile_no}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      mobile_no: event.target.value.replace(/\D/g, '').slice(0, 10),
                    }))
                  }
                  className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                  placeholder={t('patient_registration.mobile_placeholder')}
                />
              </label>

              <label className="block sm:col-span-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {t('patient_registration.age')} {!form.date_of_birth && <span className="text-red-500">*</span>}
                </span>
                <input
                  required
                  inputMode="numeric"
                  min={form.date_of_birth ? 0 : 1}
                  max={120}
                  value={form.age}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      age: event.target.value.replace(/\D/g, '').slice(0, 3),
                    }))
                  }
                  className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                />
              </label>

              <label className="block sm:col-span-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Date of Birth
                </span>
                <div className="relative">
                  <Calendar size={15} className="absolute left-4 top-[17px] text-slate-300" />
                  <input
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                    value={form.date_of_birth}
                    onChange={(event) => {
                      const calculated = calculateAgeYearsFromDob(event.target.value);
                      setForm((current) => ({
                        ...current,
                        date_of_birth: event.target.value,
                        age: calculated === null ? current.age : String(calculated),
                      }));
                    }}
                    className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 pl-10 pr-4 font-bold outline-none focus:border-[#549E9E]"
                  />
                </div>
              </label>

              <label className="block sm:col-span-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {t('patient_registration.gender')} <span className="text-red-500">*</span>
                </span>
                <div className="mt-1.5">
                  <ThemeSelect
                    value={form.gender}
                    onChange={(gender) => setForm((current) => ({ ...current, gender }))}
                    options={genderOptions}
                  />
                </div>
              </label>

              <label className="block sm:col-span-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {t('patient_registration.email')}
                </span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, email: event.target.value }))
                  }
                  className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                />
              </label>

              <CountryInput
                wrapperClassName="block sm:col-span-2"
                labelClassName="text-[10px] font-black uppercase tracking-widest text-slate-500"
                className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                clearState={() => setForm(current => ({ ...current, state_name: '' }))} value={form.country_name} disabled={isSaving} onChange={val => setForm(current => ({ ...current, country_name: val }))} />
              <div className="block sm:col-span-2">
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                  {t('patient_registration.state_name', 'State')} <span className="text-red-500">*</span>
                </label>
                <StateThemeDropdown country={form.country_name}
                  value={form.state_name}
                  onChange={(val) => setForm((current) => ({ ...current, state_name: val }))}
                  buttonClassName="h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E] bg-white"
                  placeholder={t('patient_registration.select_state', 'Select State')}
                />
              </div>
              <label className="block sm:col-span-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {t('patient_registration.city')} <span className="text-red-500">*</span>
                </span>
                <AddressSuggestionInput required addressField={"city"} addressCountry={form.country_name} addressState={form.state_name} addressCity={form.city}
                  value={form.city}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, city: event.target.value }))
                  }
                  className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                />
              </label>
              <label className="block sm:col-span-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {t('patient_registration.area')} <span className="text-red-500">*</span>
                </span>
                <AddressSuggestionInput addressField={"area_name"} addressCountry={form.country_name} addressState={form.state_name} addressCity={form.city}
                  required
                  value={form.address}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, address: event.target.value }))
                  }
                  className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {isIndianAddress(form.country_name) ? t('patient_registration.pincode') : t('patient_registration.postal_code')} ({t('common.optional', 'Optional')})
                </span>
                <input
                  inputMode={isIndianAddress(form.country_name) ? 'numeric' : 'text'}
                  pattern={isIndianAddress(form.country_name) ? '[0-9]{6}' : undefined}
                  maxLength={isIndianAddress(form.country_name) ? 6 : 20}
                  value={form.pincode}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      pincode: postalInput(event.target.value, form.country_name),
                    }))
                  }
                  className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                />
              </label>
              <label className="block sm:col-span-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {t('patient_registration.ward')} ({t('common.optional', 'Optional')})
                </span>
                <input
                  value={form.ward_no}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, ward_no: event.target.value }))
                  }
                  className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {t('patient_registration.vidhan_sabha')} ({t('common.optional', 'Optional')})
                </span>
                <AddressSuggestionInput addressField={"vidhan_sabha"} addressCountry={form.country_name} addressState={form.state_name} addressCity={form.city}
                  value={form.vidhan_sabha}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, vidhan_sabha: event.target.value }))
                  }
                  className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                />
              </label>

              <label className="block sm:col-span-6">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  {t('patient_registration.notes')}
                </span>
                <input
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, description: event.target.value }))
                  }
                  className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 px-4 font-bold outline-none focus:border-[#549E9E]"
                  placeholder={t('patient_registration.notes_placeholder')}
                />
              </label>
            </div>

            <div className="flex shrink-0 flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <p className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                <ClipboardList size={14} />
                {editingPatient ? t('patient_registration.footer_edit') : t('patient_registration.footer_add')}
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-2xl border border-slate-200 px-5 py-3 text-xs font-black uppercase tracking-wider text-slate-600"
                >
                  {t('patient_registration.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex min-w-36 items-center justify-center gap-2 rounded-2xl bg-[#549E9E] px-5 py-3 text-xs font-black uppercase tracking-wider text-white disabled:opacity-60"
                >
                  {isSaving && <Loader2 size={15} className="animate-spin" />}
                  {editingPatient ? t('patient_registration.update') : t('patient_registration.save')}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
