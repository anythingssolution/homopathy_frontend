import { formatPatientRegistration } from '../../utils/patientRegistration';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  History,
  KeyRound,
  Loader2,
  Pencil,
  RefreshCcw,
  Search,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import Pagination from '../Pagination';
import { formatAgeValue } from '../../utils/ageDisplay';
import PatientManagementModals, {
  ThemeSelect,
  formatAuditDate as formatDate,
  usePatientManagementModals,
  type ManagedFamilyMember as FamilyMember,
  type ManagedPatient as Patient,
} from './PatientManagementModals';

export default function ReceptionPatientManagement() {
  const { token } = useAuth();
  const { t, i18n } = useTranslation();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [gender, setGender] = useState('');
  const [hasFamilyOnly, setHasFamilyOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [expandedPatientIds, setExpandedPatientIds] = useState<Set<number>>(new Set());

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
      if (gender) params.set('gender', gender);
      if (hasFamilyOnly) params.set('has_family', '1');

      const response = await fetch(`/api/v1/receptionist/patients?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to fetch patients');
      }

      setPatients(result.data || []);
      setTotal(Number(result.meta?.total || 0));
      setTotalPages(Number(result.meta?.total_pages || 1));
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Unable to fetch patients');
      setPatients([]);
    } finally {
      setIsLoading(false);
    }
  }, [gender, hasFamilyOnly, page, search, token]);

  useEffect(() => {
    const timer = window.setTimeout(fetchPatients, 300);
    return () => window.clearTimeout(timer);
  }, [fetchPatients]);

  useEffect(() => {
    setPage(1);
  }, [search, gender, hasFamilyOnly]);

  useEffect(() => {
    setExpandedPatientIds(new Set());
  }, [page, search, gender, hasFamilyOnly]);

  const toggleFamilyMembers = (patientId: number) => {
    setExpandedPatientIds((current) => {
      const next = new Set(current);
      if (next.has(patientId)) {
        next.delete(patientId);
      } else {
        next.add(patientId);
      }
      return next;
    });
  };

  const {
    openEditPatient,
    openEditFamilyMember,
    openHistory,
    openResetPassword,
    modalProps,
  } = usePatientManagementModals({
    token,
    onUpdated: async () => {
      await fetchPatients();
    },
    onError: setError,
  });

  const genderFilterOptions = [
    { id: '', label: t('reception_patients.all_genders', 'All genders') },
    { id: 'male', label: t('reception_patients.male', 'Male') },
    { id: 'female', label: t('reception_patients.female', 'Female') },
    { id: 'other', label: t('reception_patients.other', 'Other') },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-[#d7ebea] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[#549E9E]">
              {t('reception_patients.eyebrow', 'Reception Desk')}
            </p>
            <h1 className="mt-2 text-3xl font-black text-slate-900">
              {t('reception_patients.title', 'Patient Management')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm font-medium text-slate-500">
              {t(
                'reception_patients.subtitle',
                'Update patient and family member details. Family members share the account contact number.',
              )}
            </p>
          </div>

          <div className="rounded-2xl bg-[#e7f5f4] px-5 py-4 text-center">
            <p className="text-[10px] font-black uppercase tracking-widest text-[#549E9E]">
              {t('reception_patients.total', 'Patients')}
            </p>
            <p className="mt-1 text-3xl font-black text-slate-900">{total}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t(
                'reception_patients.search_placeholder',
                'Search name, mobile number or patient ID',
              )}
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-semibold outline-none focus:border-[#549E9E]"
            />
          </div>

          <ThemeSelect
            value={gender}
            onChange={setGender}
            options={genderFilterOptions}
            className="min-w-[180px]"
            placeholder={t('reception_patients.all_genders', 'All genders')}
          />

          <button
            type="button"
            onClick={() => setHasFamilyOnly((current) => !current)}
            aria-pressed={hasFamilyOnly}
            className={`flex h-12 items-center justify-center gap-2 rounded-2xl border px-5 text-xs font-black uppercase tracking-wider transition ${
              hasFamilyOnly
                ? 'border-sky-300 bg-sky-50 text-sky-700'
                : 'border-slate-200 bg-white text-slate-600 hover:border-sky-200 hover:text-sky-700'
            }`}
          >
            <Users size={16} />
            {t('reception_patients.with_family', 'With Family')}
            {hasFamilyOnly && (
              <span className="rounded-full bg-sky-600 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">
                On
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={fetchPatients}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 px-5 text-xs font-black uppercase tracking-wider text-slate-600 hover:border-[#549E9E] hover:text-[#2d8789]"
          >
            <RefreshCcw size={16} className={isLoading ? 'animate-spin' : ''} />
            {t('reception_patients.refresh', 'Refresh')}
          </button>
        </div>

        {hasFamilyOnly && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-sky-700">
              <Users size={13} />
              Showing patients with family members
              <button
                type="button"
                onClick={() => setHasFamilyOnly(false)}
                className="ml-1 rounded-full p-0.5 text-sky-600 hover:bg-sky-100"
                aria-label="Clear family filter"
              >
                <X size={12} />
              </button>
            </span>
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-bold text-red-700">
          {error}
        </div>
      )}

      <section className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-slate-50">
              <tr className="text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
                <th className="px-6 py-5">Patient</th>
                <th className="px-6 py-5">Mobile</th>
                <th className="px-6 py-5">Gender / Age</th>
                <th className="px-6 py-5">Appointments</th>
                <th className="px-6 py-5">Last Visit</th>
                <th className="px-6 py-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <Loader2 className="mx-auto animate-spin text-[#549E9E]" size={28} />
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-sm font-bold text-slate-400">
                    {t('reception_patients.no_patients', 'No patients found')}
                  </td>
                </tr>
              ) : (
                patients.map((patient) => {
                  const familyMembers = patient.family_members || [];
                  const isExpanded = expandedPatientIds.has(patient.patient_id);

                  return (
                    <React.Fragment key={patient.patient_id}>
                      <tr className="transition hover:bg-[#f7fbfb]">
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#e7f5f4] text-[#2d8789]">
                              <UserRound size={18} />
                            </span>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-black text-slate-900">{patient.full_name}</p>
                                {familyMembers.length > 0 && (
                                  <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-sky-700">
                                    {familyMembers.length} family
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {formatPatientRegistration(patient.patient_uuid)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5 text-sm font-bold text-slate-700">{patient.mobile_no}</td>
                        <td className="px-6 py-5 text-sm font-bold capitalize text-slate-700">
                          {patient.gender} / {formatAgeValue(patient.age, patient.age_display, patient.date_of_birth, i18n.language)}
                        </td>
                        <td className="px-6 py-5 text-sm font-black text-slate-700">
                          {Number(patient.total_appointments || 0)}
                        </td>
                        <td className="px-6 py-5 text-sm font-semibold text-slate-500">
                          {formatDate(patient.last_appointment_date)}
                        </td>
                        <td className="px-6 py-5">
                          <div className="flex flex-nowrap items-center justify-end gap-2 whitespace-nowrap">
                            {familyMembers.length > 0 && (
                              <button
                                type="button"
                                onClick={() => toggleFamilyMembers(patient.patient_id)}
                                aria-expanded={isExpanded}
                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[10px] font-black uppercase tracking-wider transition ${
                                  isExpanded
                                    ? 'border-sky-300 bg-sky-50 text-sky-700'
                                    : 'border-slate-200 text-slate-600 hover:border-sky-200 hover:text-sky-700'
                                }`}
                              >
                                <Users size={14} />
                                Family
                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openHistory(patient)}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-2 text-[10px] font-black uppercase tracking-wider text-slate-600 hover:border-[#549E9E] hover:text-[#2d8789]"
                            >
                              <History size={14} />
                              History
                            </button>
                            <button
                              type="button"
                              onClick={() => openResetPassword(patient)}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-[10px] font-black uppercase tracking-wider text-amber-700 hover:border-amber-300 hover:bg-amber-100"
                            >
                              <KeyRound size={14} />
                              Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditPatient(patient)}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#549E9E] px-2.5 py-2 text-[10px] font-black uppercase tracking-wider text-white hover:bg-[#397f80]"
                            >
                              <Pencil size={14} />
                              Edit
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded &&
                        familyMembers.map((member) => (
                          <tr
                            key={`${patient.patient_id}-fm-${member.family_member_id}`}
                            className="bg-slate-100/90"
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3 border-l-4 border-orange-400 pl-5 sm:pl-8">
                                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-orange-100 text-orange-600">
                                  <Users size={16} />
                                </span>
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-bold text-slate-800">{member.full_name}</p>
                                    <span className="rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-orange-700">
                                      {member.relationship}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[10px] font-black uppercase tracking-wider text-orange-500">
                                    Family of {patient.full_name}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm font-semibold text-slate-600">
                              {patient.mobile_no}
                              <span className="mt-1 block text-[10px] font-black uppercase tracking-wider text-orange-500/80">
                                Shared contact
                              </span>
                            </td>
                            <td className="px-6 py-4 text-sm font-bold capitalize text-slate-700">
                              {member.gender} / {formatAgeValue(member.age, member.age_display, member.date_of_birth, i18n.language)}
                            </td>
                            <td className="px-6 py-4 text-sm font-semibold text-slate-400">—</td>
                            <td className="px-6 py-4 text-sm font-semibold text-slate-400">—</td>
                            <td className="px-6 py-4">
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => openEditFamilyMember(patient, member)}
                                  className="flex items-center gap-2 rounded-xl border border-orange-200 bg-white px-3 py-2 text-[10px] font-black uppercase tracking-wider text-orange-700 hover:bg-orange-50"
                                >
                                  <Pencil size={14} />
                                  Edit
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      </section>

      <PatientManagementModals {...modalProps} />
    </div>
  );
}
