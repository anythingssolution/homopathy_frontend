import { formatPatientRegistration } from '../../utils/patientRegistration';
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  Clock,
  MapPin,
  Stethoscope,
  Tag,
  AlertCircle,
  CheckCircle2,
  XCircle,
  RefreshCcw,
  Search,
  Filter,
  ChevronDown,
  Trash2,
  AlertTriangle,
  FileText,
  Files,
  Eye,
  X,
  Printer,
  Copy,
  Check,
  Ticket
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Pagination from '../Pagination';
import PrescriptionPrint from '../PrescriptionPrint';
import PrescriptionPreviewPaper from '../PrescriptionPreviewPaper';
import AllVisitsPrint from '../AllVisitsPrint';

interface Appointment {
  appointment_id: number;
  auid: string;
  branch_name: string;
  treatment_name: string;
  slot_name: string;
  start_time: string;
  end_time: string;
  token_number: number;
  original_token_number?: number;
  appointment_date: string;
  symptoms: string | null;
  status: string;
  created_at: string;
  prescription?: any;
  // New backend fields (Phase 1)
  display_token_number?: number;
  display_token_display?: string;
  queue_bucket?: string;
  booked_for_type?: string;
  fk_patient_family_member_id?: number | null;
  family_member_relationship?: string | null;
  family_member_full_name?: string | null;
  family_member_age?: number | null;
  family_member_age_display?: string | null;
  family_member_date_of_birth?: string | null;
  family_member_gender?: string | null;
  family_member_description?: string | null;
  patient_full_name?: string;
  primary_patient_full_name?: string;
  primary_patient_age?: number;
  primary_patient_age_display?: string | null;
  primary_patient_date_of_birth?: string | null;
  primary_patient_gender?: string;
  patient_uuid?: string;
  patient_mobile_no?: string;
  patient_address?: string;
  patient_country_name?: string;
  patient_pincode?: string;
  patient_age?: number;
  patient_age_display?: string | null;
  patient_date_of_birth?: string | null;
  patient_gender?: string;
  scheduled_start_time?: string;
  live_estimated_start_at?: string | null;
  live_delay_minutes?: number;
  template_start_time?: string;
  actual_completed_at?: string | null;
}

const extractTime = (dateTimeStr: string) => {
  if (!dateTimeStr) return '';
  const d = new Date(dateTimeStr);
  if (isNaN(d.getTime())) {
    const parts = dateTimeStr.split(/[ T]/);
    const timePart = parts[1] || '';
    return timePart.slice(0, 5);
  }
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
};

const formatTime = (timeStr: string) => {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':');
  const hour = parseInt(h);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  return `${hour % 12 || 12}:${m} ${ampm}`;
};

const StatusBadge = ({ status }: { status: string }) => {
  const { t } = useTranslation();
  const getStatusStyles = () => {
    switch (status.toLowerCase()) {
      case 'confirmed':
        return 'bg-emerald-50 text-emerald-600 border-emerald-100';
      case 'pending':
        return 'bg-amber-50 text-amber-600 border-amber-100';
      case 'cancelled':
        return 'bg-red-50 text-red-600 border-red-100';
      case 'completed':
        return 'bg-blue-50 text-blue-600 border-blue-100';
      default:
        return 'bg-gray-50 text-gray-600 border-gray-100';
    }
  };

  const getStatusIcon = () => {
    switch (status.toLowerCase()) {
      case 'confirmed': return <CheckCircle2 size={12} />;
      case 'pending': return <Clock size={12} />;
      case 'cancelled': return <XCircle size={12} />;
      case 'completed': return <CheckCircle2 size={12} />;
      default: return <AlertCircle size={12} />;
    }
  };

  const getStatusLabel = () => {
    switch (status.toLowerCase()) {
      case 'pending': return t('my_appointments.status.pending');
      case 'confirmed': return t('my_appointments.status.confirmed');
      case 'cancelled': return t('my_appointments.status.cancelled');
      case 'completed': return t('my_appointments.status.completed');
      default: return status;
    }
  };

  return (
    <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest ${getStatusStyles()}`}>
      {getStatusIcon()}
      {getStatusLabel()}
    </div>
  );
};

const CustomSelect = ({
  label,
  options,
  value,
  onChange,
  icon: Icon
}: {
  label: string,
  options: { id: string | number, label: string }[],
  value: string | number,
  onChange: (val: any) => void,
  icon: any
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(opt => opt.id === value);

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
    <div className="space-y-1.5 relative" ref={containerRef}>
      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{label}</label>
      <div
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full bg-gray-50 border border-gray-100 rounded-none py-2.5 px-4 text-xs font-bold text-gray-600 outline-none transition-all cursor-pointer flex items-center justify-between ${isOpen ? 'border-primary-teal bg-white ring-2 ring-primary-teal/5' : 'hover:border-gray-200'}`}
      >
        <div className="flex items-center gap-2 truncate">
          <Icon size={14} className={isOpen ? 'text-primary-teal' : 'text-gray-400'} />
          <span className="truncate">{selectedOption ? selectedOption.label : label}</span>
        </div>
        <ChevronDown size={14} className={`transition-transform duration-300 text-gray-400 ${isOpen ? 'rotate-180 text-primary-teal' : ''}`} />
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 shadow-xl z-[100] max-h-60 overflow-y-auto"
          >
            {options.map((opt) => (
              <div
                key={opt.id}
                onClick={() => {
                  onChange(opt.id);
                  setIsOpen(false);
                }}
                className={`px-4 py-3 text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${value === opt.id ? 'bg-primary-teal text-white' : 'text-gray-600 hover:bg-primary-teal/5 hover:text-primary-teal'}`}
              >
                {opt.label}
                {value === opt.id && <CheckCircle2 size={12} />}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function MyAppointments({ prescriptionsOnly = false }: { prescriptionsOnly?: boolean }) {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const listView = !prescriptionsOnly && ['upcoming', 'completed'].includes(searchParams.get('view') || '') ? searchParams.get('view')! : 'all';
  const isHi = i18n.language.startsWith('hi');
  const viewLabel = listView === 'upcoming' ? (isHi ? 'आगामी अपॉइंटमेंट' : 'Upcoming Appointments') : (isHi ? 'पूर्ण हो चुकी मुलाकातें' : 'Completed Visits');
  const { token, user } = useAuth();
  const registrationNo = (appointment: Appointment) => appointment.patient_uuid?.trim() || user?.uuid?.trim() || "";
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBranch, setFilterBranch] = useState('all');
  const [filterTreatment, setFilterTreatment] = useState('all');
  const [filterDate, setFilterDate] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [appointmentToCancel, setAppointmentToCancel] = useState<number | null>(null);
  const [selectedPrescription, setSelectedPrescription] = useState<any | null>(null);
  const [allPrescriptionPreview, setAllPrescriptionPreview] = useState<{ patient: any; visits: any[] } | null>(null);
  const [allPrescriptionLoadingFor, setAllPrescriptionLoadingFor] = useState<number | null>(null);
  const [prescriptionLang, setPrescriptionLang] = useState<'en' | 'hi'>('en');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filterOptions, setFilterOptions] = useState<{
    branches: string[];
    treatments: string[];
    dates: string[];
  }>({ branches: [], treatments: [], dates: [] });
  const pageSize = 8;

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (appointmentToCancel || selectedPrescription || allPrescriptionPreview) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [appointmentToCancel, selectedPrescription, allPrescriptionPreview]);

  const fetchAppointments = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(currentPage),
        page_size: String(pageSize),
      });
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (filterBranch !== 'all') params.set('branch_name', filterBranch);
      if (filterTreatment !== 'all') params.set('treatment_name', filterTreatment);
      if (filterDate !== 'all') params.set('appointment_date', filterDate);
      if (prescriptionsOnly) params.set('prescriptions_only', 'true');
      if (listView !== 'all') params.set('view', listView);

      const response = await fetch(`/api/v1/appointments/my?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const result = await response.json();
      if (result.success) {
        setAppointments(result.data || []);
        setTotalPages(Number(result.meta?.total_pages || 1));
        setFilterOptions({
          branches: result.meta?.filter_options?.branches || [],
          treatments: result.meta?.filter_options?.treatments || [],
          dates: result.meta?.filter_options?.dates || [],
        });
      } else {
        setError(result.message || 'Failed to fetch appointments');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const delay = searchQuery.trim() ? 400 : 0;
    const timer = window.setTimeout(() => {
      void fetchAppointments();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [token, currentPage, searchQuery, filterBranch, filterTreatment, filterDate, prescriptionsOnly, listView]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterBranch, filterTreatment, filterDate, listView]);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(text);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCancel = async (id: number) => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/v1/appointments/${id}/cancel`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ cancel_reason: 'Cancelled by patient' })
      });
      const result = await response.json();
      if (result.success) {
        fetchAppointments();
        setAppointmentToCancel(null);
      } else {
        alert(result.message || 'Failed to cancel appointment');
        setIsLoading(false);
      }
    } catch (err) {
      alert('Network error. Please try again.');
      setIsLoading(false);
    }
  };

  const openAllPrescriptions = async () => {
    if (!token) return;
    setAllPrescriptionLoadingFor(0);

    try {
      const loadPage = async (page: number) => {
        const params = new URLSearchParams({
          page: String(page),
          page_size: '100',
          prescriptions_only: 'true',
        });
        const response = await fetch(`/api/v1/appointments/my?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || 'Unable to load all prescriptions');
        }
        return result;
      };

      const firstPage = await loadPage(1);
      const totalPages = Math.max(1, Number(firstPage.meta?.total_pages || 1));
      const remainingPages = totalPages > 1
        ? await Promise.all(Array.from({ length: totalPages - 1 }, (_, index) => loadPage(index + 2)))
        : [];
      const allAppointments = [firstPage, ...remainingPages].flatMap((result) => result.data || []);
      const subjectAppointments = allAppointments.filter((appointment: Appointment) => appointment.prescription);

      if (subjectAppointments.length === 0) {
        throw new Error('No prescriptions found for this patient.');
      }

      const accountAppointment = subjectAppointments.find((appointment: Appointment) => appointment.booked_for_type !== 'FAMILY_MEMBER')
        || subjectAppointments[0];

      setAllPrescriptionPreview({
        patient: {
          patient_uuid: accountAppointment.patient_uuid,
          full_name: accountAppointment.primary_patient_full_name || accountAppointment.patient_full_name,
          age: accountAppointment.primary_patient_age || accountAppointment.patient_age,
          age_display: accountAppointment.primary_patient_age_display || accountAppointment.patient_age_display,
          date_of_birth: accountAppointment.primary_patient_date_of_birth || accountAppointment.patient_date_of_birth,
          gender: accountAppointment.primary_patient_gender || accountAppointment.patient_gender,
          mobile_no: accountAppointment.patient_mobile_no,
          country_name: accountAppointment.patient_country_name,
          pincode: accountAppointment.patient_pincode,
          address: accountAppointment.patient_address,
        },
        visits: subjectAppointments.map((appointment: Appointment) => ({
          ...appointment,
          consultation_id: appointment.prescription?.consultation_id,
          event_at: appointment.actual_completed_at || appointment.prescription?.created_at || appointment.appointment_date,
          event_date: appointment.appointment_date,
          consultation: appointment.prescription,
          appointment,
          details: { ...appointment, ...appointment.prescription },
        })),
      });
    } catch (previewError: any) {
      window.alert(previewError.message || 'Unable to load all prescriptions');
    } finally {
      setAllPrescriptionLoadingFor(null);
    }
  };

  const uniqueBranches = filterOptions.branches;
  const uniqueTreatments = filterOptions.treatments;
  const uniqueDates = filterOptions.dates;

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
        >
          <RefreshCcw className="text-primary-teal w-10 h-10" />
        </motion.div>
        <p className="text-xs font-black text-gray-400 uppercase tracking-[0.2em]">{t('my_appointments.loading')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-100 p-8 rounded-[40px] text-center max-w-lg mx-auto">
        <AlertCircle className="text-red-400 mx-auto mb-4" size={40} />
        <h3 className="text-lg font-black text-red-600 uppercase tracking-widest mb-2">Error Occurred</h3>
        <p className="text-sm font-medium text-red-500 mb-6">{error}</p>
        <button
          onClick={fetchAppointments}
          className="bg-red-600 text-white px-8 py-3 rounded-full font-black text-xs uppercase tracking-widest shadow-lg shadow-red-200"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-widest text-gray-800">
            {prescriptionsOnly ? 'My Prescriptions' : 'My Appointments'}
          </h1>
          <p className="mt-1 text-sm font-medium text-gray-400">
            {prescriptionsOnly
              ? 'Doctor ki saved prescriptions ko view ya print karein.'
              : 'Appointments manage karein aur apni prescriptions dekhein.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void openAllPrescriptions()}
          disabled={allPrescriptionLoadingFor !== null}
          className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#397f80] bg-[#549E9E] px-6 py-3 text-[11px] font-black uppercase tracking-widest text-white shadow-lg shadow-[#549E9E]/20 transition-all hover:-translate-y-0.5 hover:bg-[#397f80] hover:shadow-xl disabled:cursor-wait disabled:opacity-60 sm:w-auto"
        >
          {allPrescriptionLoadingFor !== null
            ? <RefreshCcw size={17} className="animate-spin" />
            : <Files size={17} />}
          View / Print All Prescriptions
        </button>
      </div>
      {listView !== 'all' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#549E9E]/20 bg-[#549E9E]/10 px-4 py-3">
          <span className="font-bold text-[#246e70]">{viewLabel}</span>
          <Link to="/my-appointments" className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-[#246e70] hover:underline">{isHi ? 'सभी अपॉइंटमेंट देखें' : 'All Appointments'}</Link>
        </div>
      )}
      {/* Search & Filter Header */}
      <div className="bg-white p-6 border border-gray-200 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="relative group w-full md:w-96">
            <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-primary-teal transition-colors" size={18} />
            <input
              type="text"
              placeholder={t('my_appointments.search_placeholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border-2 border-gray-50 rounded-none py-5 pl-16 pr-8 text-sm font-bold text-gray-600 outline-none focus:border-primary-teal/20 focus:bg-white transition-all placeholder:text-gray-300"
            />
          </div>
          <button
            onClick={fetchAppointments}
            className="bg-primary-teal/10 text-primary-teal px-8 py-5 text-xs font-black uppercase tracking-widest hover:bg-primary-teal hover:text-white transition-all flex items-center gap-3 border-2 border-primary-teal/5"
          >
            <RefreshCcw size={16} className={isLoading ? 'animate-spin' : ''} />
            {t('my_appointments.refresh')}
          </button>
        </div>

        {/* Multi-Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-gray-100">
          <CustomSelect
            label={t('my_appointments.filters.location')}
            icon={MapPin}
            value={filterBranch}
            onChange={setFilterBranch}
            options={[
              { id: 'all', label: t('my_appointments.filters.all_locations') },
              ...uniqueBranches.map(b => ({ id: b, label: b }))
            ]}
          />
          <CustomSelect
            label={t('my_appointments.filters.treatment')}
            icon={Stethoscope}
            value={filterTreatment}
            onChange={setFilterTreatment}
            options={[
              { id: 'all', label: t('my_appointments.filters.all_treatments') },
              ...uniqueTreatments.map(t => ({ id: t, label: t }))
            ]}
          />
          <CustomSelect
            label={t('my_appointments.filters.date')}
            icon={Calendar}
            value={filterDate}
            onChange={setFilterDate}
            options={[
              { id: 'all', label: t('my_appointments.filters.all_dates') },
              ...uniqueDates.map(d => ({
                id: d,
                label: new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
              }))
            ]}
          />
        </div>
      </div>

      <AnimatePresence mode="popLayout">
        {appointments.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white shadow-sm border border-gray-100 p-16 text-center"
          >
            <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-8">
              <Stethoscope className="text-gray-200" size={48} />
            </div>
            <h3 className="text-2xl font-black text-gray-800 uppercase tracking-widest mb-4">
              {prescriptionsOnly ? 'No prescriptions found' : listView === 'upcoming' ? (isHi ? 'कोई आगामी अपॉइंटमेंट नहीं' : 'No upcoming appointments') : t('my_appointments.no_data')}
            </h3>
            <p className="text-sm font-medium text-gray-400 uppercase tracking-widest">
              {prescriptionsOnly ? 'Completed consultation ke baad prescription yahan dikhegi.' : listView === 'upcoming' ? (isHi ? 'नई अपॉइंटमेंट बुक कर सकते हैं।' : 'You can book a new appointment below.') : t('my_appointments.no_data_sub')}
            </p>
            {listView === 'upcoming' && <Link to="/book-appointment" className="mt-5 inline-flex rounded-xl bg-[#549E9E] px-5 py-3 font-bold text-white">{isHi ? 'अपॉइंटमेंट बुक करें' : 'Book Appointment'}</Link>}
          </motion.div>
        ) : (
          <div className="bg-white border border-gray-200 shadow-sm overflow-hidden rounded-xl sm:rounded-none">
            {/* === MOBILE CARD VIEW === */}
            <div className="sm:hidden divide-y divide-gray-100">
              {appointments.map((app, idx) => (
                <div key={app.appointment_id} className="p-4 hover:bg-gray-50/50 transition-colors">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col items-center justify-center shrink-0 w-12 h-12 bg-gray-50 rounded-lg">
                        <span className="text-lg font-black text-primary-teal">
                          #{app.display_token_display || app.original_token_number || app.token_number || '-'}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-black text-[#2d8789] uppercase tracking-wide truncate max-w-[150px]">
                          {app.treatment_name}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs font-bold text-[#246e70] tracking-wide bg-[#549E9E]/10 px-2 py-1 rounded-md">{t('my_appointments.table.reg_no')}: {formatPatientRegistration(registrationNo(app))}</span>
                          <button type="button" disabled={!registrationNo(app)} aria-label={t('my_appointments.copy_reg_no')} onClick={(e) => { e.stopPropagation(); handleCopy(registrationNo(app)); }} className="text-gray-400 p-1 disabled:opacity-30">
                            {copiedId === registrationNo(app) ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                          </button>
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-black text-gray-300">{(idx + 1).toString().padStart(2, '0')}</span>
                  </div>

                  <div className="flex flex-col gap-1 mb-3 mt-2">
                    {app.booked_for_type === 'FAMILY_MEMBER' ? (
                      <span className="inline-block px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-600 border border-purple-100 text-[8px] font-black uppercase tracking-widest w-max">
                        For: {app.family_member_full_name} ({app.family_member_relationship})
                      </span>
                    ) : (
                      <span className="inline-block px-1.5 py-0.5 rounded-md bg-gray-50 text-gray-400 border border-gray-100 text-[8px] font-black uppercase tracking-widest w-max">
                        For: Self
                      </span>
                    )}
                    {app.symptoms && (
                      <p className="text-[10px] text-gray-400 italic font-medium mt-1">"{app.symptoms}"</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 mt-2 pt-2 border-t border-gray-50">
                    <div className="flex flex-wrap items-center justify-between text-[10px] font-bold text-gray-500 gap-2">
                      <div className="flex items-center gap-1.5">
                        <Calendar size={12} className="text-primary-teal" />
                        {new Date(app.appointment_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock size={12} className="text-gray-400" />
                        {app.slot_name} ({formatTime(app.template_start_time || app.scheduled_start_time || app.start_time)})
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between text-[10px] font-bold text-gray-500 gap-2">
                      <div className="flex items-center gap-1.5">
                        <MapPin size={12} className="text-[#E6C682]" />
                        {app.branch_name.replace(' Branch', '')}
                      </div>
                      <StatusBadge status={app.status} />
                    </div>

                    {app.live_estimated_start_at && (
                      <div className="flex items-center justify-between bg-amber-50 p-2 rounded border border-amber-100 mt-1">
                        <span className="text-[9px] font-black text-amber-600 uppercase tracking-wider">
                          Delay: {app.live_delay_minutes || 0} min
                        </span>
                        <span className="text-[10px] font-extrabold text-amber-700">
                          ETA: {formatTime(extractTime(app.live_estimated_start_at))}
                        </span>
                      </div>
                    )}
                    {app.queue_bucket && (
                      <span className={`inline-flex items-center w-fit px-2 py-1 mt-1 rounded-md border text-[8px] font-black uppercase tracking-widest ${app.queue_bucket === 'IN_PROGRESS' ? 'bg-primary-teal/10 text-primary-teal border-primary-teal/20' :
                          app.queue_bucket === 'READY' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                            app.queue_bucket === 'CALLED' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                              'bg-gray-50 text-gray-500 border-gray-100'
                        }`}>
                        Queue: {app.queue_bucket.replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="mt-4 pt-3 border-t border-gray-50 flex gap-2">
                    {app.status.toLowerCase() !== 'cancelled' && app.status.toLowerCase() !== 'completed' && (
                      <button
                        onClick={() => setAppointmentToCancel(app.appointment_id)}
                        className="flex-1 cursor-pointer py-2.5 rounded-xl bg-red-50 text-red-400 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all border border-red-100/50 gap-2 text-[10px] font-black uppercase tracking-widest"
                      >
                        <Trash2 size={14} /> Cancel
                      </button>
                    )}
                    {app.status.toLowerCase() === 'completed' && app.prescription && (
                      <>
                        <button
                          onClick={() => setSelectedPrescription(app)}
                          className="flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#549E9E] bg-[#549E9E] px-3 py-2.5 text-[10px] font-black uppercase tracking-widest text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#438787] hover:shadow-md"
                        >
                          <Eye size={14} /> View
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* === DESKTOP TABLE VIEW === */}
            <div className="hidden sm:block w-full overflow-x-auto overscroll-x-contain">
              <table className={`w-full text-left border-collapse ${prescriptionsOnly ? 'min-w-[860px]' : 'min-w-[900px]'}`}>
                <thead>
                  <tr className="bg-gray-50/50 text-nowrap">
                    <th className={`${prescriptionsOnly ? 'w-12 px-3 py-4' : 'px-6 py-6'} text-left text-xs font-black text-gray-800 uppercase tracking-widest`}>{t('my_appointments.table.sno')}</th>
                    <th className={`${prescriptionsOnly ? 'w-16 px-2 py-4' : 'px-6 py-6'} text-left text-xs font-black text-gray-800 uppercase tracking-widest`}>{t('my_appointments.table.token')}</th>
                    <th className={`${prescriptionsOnly ? 'w-[155px] px-3 py-4' : 'px-6 py-6'} text-left text-xs font-black text-gray-800 uppercase tracking-widest text-nowrap`}>{t('my_appointments.table.reg_no')}</th>
                    <th className={`${prescriptionsOnly ? 'w-[180px] px-3 py-4' : 'px-6 py-6'} text-left text-xs font-black text-gray-800 uppercase tracking-widest`}>{t('my_appointments.table.treatment')}</th>
                    <th className={`${prescriptionsOnly ? 'w-[170px] px-3 py-4' : 'px-6 py-6'} text-left text-xs font-black text-gray-800 uppercase tracking-widest`}>{t('my_appointments.table.date_time')}</th>
                    <th className={`${prescriptionsOnly ? 'w-[130px] px-3 py-4' : 'px-6 py-6'} text-left text-xs font-black text-gray-800 uppercase tracking-widest`}>{t('my_appointments.table.location')}</th>
                    {!prescriptionsOnly && (
                      <th className="w-[130px] px-3 py-6 text-left text-xs font-black text-gray-800 uppercase tracking-widest">{t('my_appointments.table.status')}</th>
                    )}
                    <th className={`${prescriptionsOnly ? 'w-[110px] px-3 py-4' : 'w-[110px] px-3 py-6'} text-left text-xs font-black text-gray-800 uppercase tracking-widest`}>{t('my_appointments.table.action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {appointments.map((app, idx) => (
                    <motion.tr
                      key={app.appointment_id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="hover:bg-primary-teal/[0.02] transition-colors group"
                    >
                      {/* S.No. */}
                      <td className={prescriptionsOnly ? 'px-3 py-4' : 'px-6 py-5'}>
                        <span className="text-xs font-black text-gray-300">{(idx + 1).toString().padStart(2, '0')}</span>
                      </td>

                      {/* Token */}
                      <td className={prescriptionsOnly ? 'px-2 py-4' : 'px-6 py-5'}>
                        <div className="w-12 h-12 flex items-center justify-center text-gray-800 font-black text-base relative group/token">
                          <Ticket size={40} className="absolute text-red-500/20 -rotate-12 transition-transform group-hover/token:rotate-0" fill="currentColor" />
                          <span className="relative z-10">{app.display_token_display || app.original_token_number || app.token_number}</span>
                        </div>
                      </td>

                      {/* Patient registration number */}
                      <td className={prescriptionsOnly ? 'px-3 py-4' : 'px-6 py-5'}>
                        <div className="flex items-center gap-2 group/registration">
                          <span className="text-sm font-bold text-[#246e70] tracking-wide bg-[#549E9E]/10 px-3 py-1.5 rounded-lg whitespace-nowrap">
                            {formatPatientRegistration(registrationNo(app))}
                          </span>
                          <button
                            type="button"
                            disabled={!registrationNo(app)}
                            aria-label={t('my_appointments.copy_reg_no')}
                            onClick={() => handleCopy(registrationNo(app))}
                            className={`p-1.5 rounded-md transition-all cursor-pointer ${copiedId === registrationNo(app) ? 'bg-emerald-50 text-emerald-500' : 'bg-gray-50 text-gray-400 hover:bg-gray-200'}`}
                            title={t('my_appointments.copy_reg_no')}
                          >
                            {copiedId === registrationNo(app) ? <Check size={12} /> : <Copy size={12} />}
                          </button>
                        </div>
                      </td>

                      {/* Treatment */}
                      <td className={prescriptionsOnly ? 'px-3 py-4' : 'px-6 py-5'}>
                        <div className="max-w-[180px]">
                          <p className="text-sm font-black text-[#2d8789] uppercase tracking-wide truncate">{app.treatment_name}</p>
                          {app.booked_for_type === 'FAMILY_MEMBER' ? (
                            <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-purple-50 text-purple-600 border border-purple-100 text-[8px] font-black uppercase tracking-widest">
                              For: {app.family_member_full_name} ({app.family_member_relationship})
                            </span>
                          ) : (
                            <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-gray-50 text-gray-400 border border-gray-100 text-[8px] font-black uppercase tracking-widest">
                              For: Self
                            </span>
                          )}
                          {app.symptoms && (
                            <p className="text-[10px] text-gray-400 italic truncate font-medium mt-1">"{app.symptoms}"</p>
                          )}
                        </div>
                      </td>

                      {/* Date & Time */}
                      <td className={`${prescriptionsOnly ? 'px-3 py-4' : 'px-6 py-5'} whitespace-nowrap`}>
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 text-gray-800 font-black text-xs">
                            <Calendar size={13} className="text-primary-teal" />
                            {new Date(app.appointment_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                          </div>
                          <div className="flex items-center gap-2 text-gray-400 text-[10px] font-bold uppercase tracking-widest">
                            <Clock size={13} />
                            {app.slot_name} ({formatTime(app.template_start_time || app.scheduled_start_time || app.start_time)})
                          </div>
                          {app.live_estimated_start_at && (
                            <div className="flex flex-col gap-0.5 mt-1">
                              <span className="text-[9px] font-black text-amber-600 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded w-fit uppercase tracking-wider">
                                Delay: {app.live_delay_minutes || 0} min
                              </span>
                              <span className="text-[10px] font-extrabold text-amber-700">
                                ETA: {formatTime(extractTime(app.live_estimated_start_at))}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Location */}
                      <td className={prescriptionsOnly ? 'px-3 py-4' : 'px-6 py-5'}>
                        <div className="flex items-center gap-2 text-gray-600 font-black text-[10px] uppercase tracking-widest whitespace-nowrap">
                          <MapPin size={13} className="text-[#E6C682]" />
                          {app.branch_name.replace(' Branch', '')}
                        </div>
                      </td>

                      {/* Status is redundant in the prescription-only list because every row is completed. */}
                      {!prescriptionsOnly && (
                        <td className="w-[130px] px-3 py-5">
                          <div className="flex flex-col gap-1.5">
                            <StatusBadge status={app.status} />
                            {app.queue_bucket && (
                              <span className={`inline-flex items-center w-fit px-2 py-0.5 rounded-md border text-[8px] font-black uppercase tracking-widest ${app.queue_bucket === 'IN_PROGRESS' ? 'bg-primary-teal/10 text-primary-teal border-primary-teal/20' :
                                  app.queue_bucket === 'READY' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                    app.queue_bucket === 'CALLED' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                                      'bg-gray-50 text-gray-500 border-gray-100'
                                }`}>
                                Queue: {app.queue_bucket.replace(/_/g, ' ')}
                              </span>
                            )}
                          </div>
                        </td>
                      )}

                      {/* Action */}
                      <td className={`${prescriptionsOnly ? 'w-[110px] px-3 py-4' : 'w-[110px] px-3 py-5'} text-left`}>
                        <div className="flex items-center justify-start gap-1.5">
                          {app.status.toLowerCase() !== 'cancelled' && app.status.toLowerCase() !== 'completed' && (
                            <button
                              onClick={() => setAppointmentToCancel(app.appointment_id)}
                              className="cursor-pointer w-9 h-9 rounded-xl bg-red-50 text-red-400 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all border border-red-100/50"
                              title="Cancel Appointment"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                          {app.status.toLowerCase() === 'completed' && app.prescription && (
                            <>
                              <button
                                onClick={() => setSelectedPrescription(app)}
                                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-[#549E9E] bg-[#549E9E] px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#438787] hover:shadow-md"
                              >
                                <Eye size={14} /> View
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
          </div>
        )}
      </AnimatePresence>

      {/* Custom Cancellation Modal */}
      <AnimatePresence>
        {appointmentToCancel && (
          <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAppointmentToCancel(null)}
              className="absolute inset-0 bg-black/20 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white w-full max-w-md shadow-2xl overflow-hidden border border-gray-100"
            >
              <div className="p-8 text-center">
                <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
                  <AlertTriangle size={36} className="text-red-500" />
                </div>
                <h3 className="text-xl font-black text-gray-800 uppercase tracking-widest mb-2">{t('my_appointments.cancel_modal.title')}</h3>
                <p className="text-sm font-medium text-gray-400 leading-relaxed px-4">
                  {t('my_appointments.cancel_modal.description')}
                </p>
              </div>

              <div className="flex border-t border-gray-100">
                <button
                  onClick={() => setAppointmentToCancel(null)}
                  className="cursor-pointer flex-1 px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 hover:bg-gray-50 transition-all border-r border-gray-100"
                >
                  {t('my_appointments.cancel_modal.keep')}
                </button>
                <button
                  onClick={() => handleCancel(appointmentToCancel)}
                  className="cursor-pointer flex-1 px-6 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-red-500 hover:bg-red-50 transition-all"
                >
                  {t('my_appointments.cancel_modal.confirm')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Prescription preview uses the same centralized layout as doctor, reception and medical. */}
      {selectedPrescription?.prescription && createPortal(
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="no-print fixed inset-0 z-[9999] flex items-center justify-center bg-gray-900/55 p-3 backdrop-blur-sm md:p-6"
            onClick={() => setSelectedPrescription(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 12 }}
              onClick={(event) => event.stopPropagation()}
              className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-white px-4 py-3 md:px-6">
                <div>
                  <h2 className="text-lg font-black uppercase tracking-widest text-gray-800">Prescription</h2>
                  <p className="text-xs font-bold text-gray-400">
                    {selectedPrescription.patient_full_name || 'Patient'} · {selectedPrescription.auid || ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <div className="flex rounded-xl bg-gray-100 p-1">
                    <button
                      type="button"
                      onClick={() => setPrescriptionLang('en')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all ${prescriptionLang === 'en' ? 'bg-[#549E9E] text-white shadow-sm' : 'text-gray-600 hover:bg-white'}`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrescriptionLang('hi')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all ${prescriptionLang === 'hi' ? 'bg-[#549E9E] text-white shadow-sm' : 'text-gray-600 hover:bg-white'}`}
                    >
                      हिंदी
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#549E9E] px-4 py-2.5 text-xs font-black uppercase tracking-widest text-white transition-colors hover:bg-[#458b8b]"
                  >
                    <Printer size={16} /> Print
                  </button>
                  <button
                    type="button"
                    aria-label="Close prescription"
                    onClick={() => setSelectedPrescription(null)}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              <PrescriptionPreviewPaper>
                  <PrescriptionPrint
                    consultation={selectedPrescription.prescription}
                    appointment={selectedPrescription}
                    lang={prescriptionLang}
                  />
              </PrescriptionPreviewPaper>
            </motion.div>
          </motion.div>
        </AnimatePresence>,
        document.body,
      )}

      {selectedPrescription?.prescription && createPortal(
        <div className="print-only">
          <PrescriptionPrint
            consultation={selectedPrescription.prescription}
            appointment={selectedPrescription}
            lang={prescriptionLang}
          />
        </div>,
        document.body,
      )}

      {allPrescriptionPreview && createPortal(
        <div
          className="no-print fixed inset-0 z-[9999] flex items-center justify-center bg-gray-900/55 p-3 backdrop-blur-sm md:p-6"
          onClick={() => setAllPrescriptionPreview(null)}
        >
          <div
            className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-white px-4 py-3 md:px-6">
              <div>
                <h2 className="text-lg font-black uppercase tracking-widest text-gray-800">All Prescriptions</h2>
                <p className="text-xs font-bold text-gray-400">
                  {allPrescriptionPreview.patient.full_name || 'Patient'} · {allPrescriptionPreview.visits.length} records
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <div className="flex rounded-xl bg-gray-100 p-1">
                  <button
                    type="button"
                    onClick={() => setPrescriptionLang('en')}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all ${prescriptionLang === 'en' ? 'bg-[#549E9E] text-white shadow-sm' : 'text-gray-600 hover:bg-white'}`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrescriptionLang('hi')}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all ${prescriptionLang === 'hi' ? 'bg-[#549E9E] text-white shadow-sm' : 'text-gray-600 hover:bg-white'}`}
                  >
                    हिंदी
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#549E9E] px-4 py-2.5 text-xs font-black uppercase tracking-widest text-white transition-colors hover:bg-[#458b8b]"
                >
                  <Printer size={16} /> Print All
                </button>
                <button
                  type="button"
                  aria-label="Close all prescriptions"
                  onClick={() => setAllPrescriptionPreview(null)}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
                >
                  <X size={20} />
                </button>
              </div>
            </div>
            <PrescriptionPreviewPaper>
                <AllVisitsPrint
                  patient={allPrescriptionPreview.patient}
                  visits={allPrescriptionPreview.visits}
                  lang={prescriptionLang}
                />
            </PrescriptionPreviewPaper>
          </div>
        </div>,
        document.body,
      )}

      {allPrescriptionPreview && createPortal(
        <div className="print-only">
          <AllVisitsPrint
            patient={allPrescriptionPreview.patient}
            visits={allPrescriptionPreview.visits}
            lang={prescriptionLang}
          />
        </div>,
        document.body,
      )}
    </div>
  );
}
