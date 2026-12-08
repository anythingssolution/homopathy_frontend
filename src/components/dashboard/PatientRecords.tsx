import { formatPatientRegistration } from '../../utils/patientRegistration';
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  ChevronDown,
  Download,
  FileText,
  History,
  KeyRound,
  Loader2,
  Pencil,
  Printer,
  RefreshCcw,
  Search,
  Trash2,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  User,
  Users,
  X,
} from "lucide-react";
import PatientManagementModals, {
  RecentlyDeletedModal,
  usePatientManagementModals,
  useRecentlyDeletedPatients,
} from "./PatientManagementModals";
import { useAuth } from "../../context/AuthContext";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { goBackOr, readViewState, usePersistViewState } from "../../utils/viewState";
import CustomDatePicker from "../CustomDatePicker";
import Pagination from "../Pagination";
import PrescriptionPrint from "../PrescriptionPrint";
import PrescriptionPreviewPaper from '../PrescriptionPreviewPaper';
import AllVisitsPrint from "../AllVisitsPrint";
import { loadPrescriptionTimeline } from "../../utils/prescriptionTimeline";
import { useTranslation } from "react-i18next";
import DispensingDeliveryInfo from "../DispensingDeliveryInfo";
import { resolveDispensingDelivery } from "../../utils/dispensingDelivery";

const PAGE_SIZE = 20;
const HISTORY_PAGE_SIZE = 12;
const REGISTRY_SORT_FIELDS = ['patient_id', 'full_name', 'mobile_no', 'visits', 'latest_visit'] as const;
type RegistrySortField = typeof REGISTRY_SORT_FIELDS[number];

type PatientRegistryRow = {
  patient_id: number;
  patient_uuid?: string | null;
  full_name?: string | null;
  age?: number | null;
  gender?: string | null;
  mobile_no?: string | null;
  ward_no?: string | null;
  vidhan_sabha?: string | null;
  country_name?: string | null; state_name?: string | null;
  latest_visit_date?: string | null;
  latest_activity_date?: string | null;
  summary?: {
    completed_appointments_count?: number;
    consultations_count?: number;
    prescriptions_count?: number;
    bills_count?: number;
    medicine_pickups_count?: number;
    direct_medicine_count?: number;
    repeat_medicine_count?: number;
    total_records_count?: number;
    family_members_count?: number;
  };
};

type FamilyMember = {
  family_member_id: number;
  full_name: string;
  relationship: string;
  age?: number | null;
  gender?: string | null;
  summary?: Record<string, any>;
};

type TimelineItem = {
  timeline_type: string;
  source_id: number | string;
  event_date?: string | null;
  title?: string | null;
  status?: string | null;
  branch_name?: string | null;
  doctor_full_name?: string | null;
  appointment_id?: number | null;
  consultation_id?: number | null;
  bill_id?: number | null;
  document_id?: number | null;
  document_type?: string | null;
  subject?: {
    subject_type?: string | null;
    patient_uuid?: string | null;
    primary_patient_full_name?: string | null;
    primary_patient_mobile_no?: string | null;
    relationship_label?: string | null;
    display_name?: string | null;
  };
  details?: Record<string, any>;
};

const formatDate = (value?: string | null) => {
  if (!value) return "No visit";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatFileSize = (value?: number | string | null) => {
  const size = Number(value || 0);
  if (!size) return "";
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const getTypeBadgeClass = (type: string) => {
  const styles: Record<string, string> = {
    APPOINTMENT: "bg-[#549E9E]/10 text-[#549E9E] border-[#549E9E]/20",
    VISIT: "bg-[#549E9E]/10 text-[#549E9E] border-[#549E9E]/20",
    CONSULTATION: "bg-violet-50 text-violet-600 border-violet-100",
    PRESCRIPTION: "bg-emerald-50 text-emerald-600 border-emerald-100",
    BILL: "bg-amber-50 text-amber-600 border-amber-100",
    DOCUMENT: "bg-sky-50 text-sky-600 border-sky-100",
  };
  return styles[String(type || "").toUpperCase()] || "bg-gray-50 text-gray-600 border-gray-100";
};

const getVisitStatusBadge = (item: TimelineItem, t: any) => {
  if (item.timeline_type === "MEDICINE_PURCHASE") {
    return {
      label: item.details?.is_direct_medicine
        ? t('patient_records.modal.status.direct_medicine', 'Direct medicine')
        : t('patient_records.modal.status.repeat_medicine', 'Repeat medicine'),
      className: "bg-violet-50 text-violet-700 border-violet-200",
    };
  }
  if (!item.consultation_id) {
    return { label: t('patient_records.modal.status.no_consultation', 'No consultation'), className: "bg-red-50 text-red-600 border-red-100" };
  }
  if (Number(item.details?.pending_amount || 0) > 0) {
    return { label: t('patient_records.modal.status.bill_pending', 'Bill pending'), className: "bg-amber-50 text-amber-600 border-amber-100" };
  }
  return { label: t('patient_records.modal.status.completed_visit', 'Completed visit'), className: "bg-emerald-50 text-emerald-600 border-emerald-100" };
};

const getReference = (item: TimelineItem) => {
  if (item.details?.auid) return item.details.auid;
  if (item.details?.bill_number) return item.details.bill_number;
  if (item.appointment_id) return `Appointment #${item.appointment_id}`;
  if (item.consultation_id) return `Consultation #${item.consultation_id}`;
  if (item.document_id) return `Document #${item.document_id}`;
  return `#${item.source_id}`;
};

const getSecondaryDetail = (item: TimelineItem) => {
  if (item.timeline_type === "MEDICINE_PURCHASE") {
    const delivery = resolveDispensingDelivery(item);
    return [
      item.details?.medicine_count ? `${item.details.medicine_count} medicines` : null,
      item.details?.total_amount ? `₹ ${Number(item.details.total_amount).toFixed(2)}` : null,
      delivery.status === 'DISPENSED' ? (delivery.mode === 'COURIER' ? 'Courier' : 'Hand delivery') : 'Delivery not recorded',
    ].filter(Boolean).join(" • ") || "Medicine pickup";
  }
  if (item.timeline_type === "DOCUMENT") {
    return [item.document_type, item.details?.original_filename, formatFileSize(item.details?.file_size)].filter(Boolean).join(" • ");
  }
  if (item.timeline_type === "BILL") {
    return [item.details?.bill_type, item.details?.total_amount ? `₹ ${Number(item.details.total_amount).toFixed(2)}` : null].filter(Boolean).join(" • ");
  }
  if (item.timeline_type === "PRESCRIPTION") {
    return [
      item.details?.medicine_count ? `${item.details.medicine_count} medicines` : null,
      item.details?.test_count ? `${item.details.test_count} tests` : null,
    ].filter(Boolean).join(" • ") || "Saved prescription";
  }
  if (item.timeline_type === "VISIT") {
    const delivery = Number(item.details?.medicine_count || 0) > 0 ? resolveDispensingDelivery(item) : null;
    return [
      item.details?.treatment_name,
      formatDoctorName(item.doctor_full_name),
      item.details?.has_prescription ? "Printable prescription" : null,
      item.details?.bills_count ? `${item.details.bills_count} bill${Number(item.details.bills_count) > 1 ? "s" : ""}` : null,
      delivery ? (delivery.status === 'DISPENSED' ? (delivery.mode === 'COURIER' ? 'Courier' : 'Hand delivery') : 'Not dispensed') : null,
    ].filter(Boolean).join(" • ");
  }
  return [item.details?.treatment_name, item.details?.slot_name].filter(Boolean).join(" • ");
};

const formatDoctorName = (value?: string | null) => {
  const name = String(value || '').trim();
  if (!name) return '';
  return `Dr. ${name.replace(/^dr\.?\s*/i, '').trim()}`;
};

const formatCountLabel = (value: unknown, singular: string, plural: string) => {
  const count = Number(value || 0);
  return `${count} ${count === 1 ? singular : plural}`;
};

export default function PatientRecords() {
  const { t, i18n } = useTranslation();
  const { token, user } = useAuth();
  const normalizedRole = String(user?.role || '').toLowerCase();
  const isDoctor = user?.role_code === 'DOC' || normalizedRole === 'doc' || normalizedRole === 'doctor';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const savedRecordsView = readViewState<{
    patientSearch: string;
    registrationSearch?: string;
    patientPage: number;
    sortBy?: RegistrySortField;
    sortOrder?: 'asc' | 'desc';
    recordBranch?: string;
  }>("patient-records");
  const routedSearch = String(
    searchParams.get("search") || (location.state as { patientSearch?: string } | null)?.patientSearch || "",
  ).trim();
  const routedRegistrationSearch = String(searchParams.get("reg_no") || searchParams.get("registration_no") || "").trim();
  const incomingSearch = routedSearch || savedRecordsView?.patientSearch || "";
  const incomingRegistrationSearch = routedRegistrationSearch || savedRecordsView?.registrationSearch || "";
  const incomingPatientId = String(searchParams.get("patient_id") || (location.state as { patientId?: string | number } | null)?.patientId || "").trim();
  const [patients, setPatients] = useState<PatientRegistryRow[]>([]);
  const [patientSearch, setPatientSearch] = useState(incomingSearch);
  const [registrationSearch, setRegistrationSearch] = useState(incomingRegistrationSearch);
  const [patientPage, setPatientPage] = useState(() => (
    !savedRecordsView?.sortBy || searchParams.get("search") || searchParams.get("reg_no") || searchParams.get("registration_no") || (location.state as { patientSearch?: string } | null)?.patientSearch
      ? 1
      : Number(savedRecordsView?.patientPage || 1)
  ));
  const [sortBy, setSortBy] = useState<RegistrySortField>(() =>
    savedRecordsView?.sortBy && REGISTRY_SORT_FIELDS.includes(savedRecordsView.sortBy) ? savedRecordsView.sortBy : 'patient_id',
  );
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(savedRecordsView?.sortOrder === 'desc' ? 'desc' : 'asc');
  const [recordBranch, setRecordBranch] = useState(savedRecordsView?.recordBranch || 'all');
  const [recordBranches, setRecordBranches] = useState<{ id: number; branch_name: string }[]>([]);
  usePersistViewState("patient-records", { patientSearch, registrationSearch, patientPage, sortBy, sortOrder, recordBranch });
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    fetch('/api/v1/patient-records/branches', { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => response.json()).then(result => { if (result.success && !controller.signal.aborted) setRecordBranches(result.data || []); })
      .catch(error => { if (error.name !== 'AbortError') console.error('Unable to load history branches', error); });
    return () => controller.abort();
  }, [token]);
  const historyRequest = useRef<AbortController | null>(null);
  const detailRequest = useRef<AbortController | null>(null);
  const registryRequest = useRef<AbortController | null>(null);
  const changeRegistrySort = (field: RegistrySortField) => {
    setSortOrder(sortBy === field && sortOrder === 'asc' ? 'desc' : 'asc');
    setSortBy(field);
    setPatientPage(1);
  };
  const [patientTotalPages, setPatientTotalPages] = useState(1);
  const [patientTotal, setPatientTotal] = useState(0);
  const [isRegistryLoading, setIsRegistryLoading] = useState(false);
  const [error, setError] = useState("");

  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<{ scope: "ALL" | "SELF" | "FAMILY_MEMBER"; familyMemberId?: number; label: string }>({
    scope: "ALL",
    label: "All linked records",
  });
  const [historyItems, setHistoryItems] = useState<TimelineItem[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPrintableTotal, setHistoryPrintableTotal] = useState(0);
  const [historyBreakdown, setHistoryBreakdown] = useState({
    clinical_visits: 0,
    medicine_pickups: 0,
    direct_medicine: 0,
    repeat_medicine: 0,
  });
  const [historyType, setHistoryType] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [expandedVisitId, setExpandedVisitId] = useState<number | string | null>(null);
  const [selectedPrescription, setSelectedPrescription] = useState<any | null>(null);
  const [isPrescriptionLoading, setIsPrescriptionLoading] = useState(false);
  const [printAfterPreviewLoad, setPrintAfterPreviewLoad] = useState(false);
  const [prescriptionLang, setPrescriptionLang] = useState<'en' | 'hi'>('en');

  const [selectedAllVisits, setSelectedAllVisits] = useState<{
    patient: any;
    visits: any[];
    previewMode?: 'all' | 'medicine-purchase';
  } | null>(null);
  const [isAllVisitsLoading, setIsAllVisitsLoading] = useState(false);
  const [allVisitsLang, setAllVisitsLang] = useState<'en' | 'hi'>('en');
  const [printAfterAllVisitsLoad, setPrintAfterAllVisitsLoad] = useState(false);
  const openedFromQuery = useRef(false);
  const lastIncomingQuery = useRef("");
  const previewContext = useRef('');
  previewContext.current = JSON.stringify([selectedPatient?.patient?.patient_id, selectedSubject, recordBranch, fromDate, toDate]);

  const fetchPatients = useCallback(async (pageNum = patientPage) => {
    if (!token) return;
    registryRequest.current?.abort();
    const controller = new AbortController();
    registryRequest.current = controller;
    setIsRegistryLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      params.set('branch_id', recordBranch);
      if (patientSearch.trim()) params.set("patient_search", patientSearch.trim());
      if (registrationSearch.trim()) params.set("registration_no", registrationSearch.trim());
      params.set("page", String(pageNum));
      params.set("page_size", String(PAGE_SIZE));
      params.set("sort_by", sortBy);
      params.set("sort_order", sortOrder);

      const response = await fetch(`/api/v1/patient-records/patients?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load patients");
      }

      if (controller.signal.aborted) return;
      setPatients(result.data?.items || []);
      setPatientTotal(result.data?.meta?.total || 0);
      setPatientTotalPages(result.data?.meta?.total_pages || 1);
      setPatientPage(result.data?.meta?.page || pageNum);
    } catch (fetchError: any) {
      if (!controller.signal.aborted) setError(fetchError.message || "Unable to load patients");
    } finally {
      if (!controller.signal.aborted) setIsRegistryLoading(false);
    }
  }, [token, patientSearch, registrationSearch, patientPage, sortBy, sortOrder, recordBranch]);

  const fetchPatientDetail = async (patient: PatientRegistryRow, keepSubject = false) => {
    if (!token) return;
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setError("");
    if (!keepSubject) {
      setSelectedSubject({ scope: "SELF", label: "Self" });
      setHistoryType("");
    }
    setHistoryPage(1);

    try {
      const response = await fetch(`/api/v1/patient-records/patients/${patient.patient_id}?branch_id=${recordBranch}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load patient detail");
      }
      if (!controller.signal.aborted) setSelectedPatient(result.data);
    } catch (detailError: any) {
      if (!controller.signal.aborted) setError(detailError.message || "Unable to load patient detail");
    }
  };

  const {
    recentlyDeletedCount,
    openRecentlyDeleted,
    refreshRecentlyDeleted,
    recentlyDeletedModalProps,
  } = useRecentlyDeletedPatients({
    token,
    enabled: isDoctor,
    onRestored: async (restored) => {
      await fetchPatients(patientPage);
      if (selectedPatient?.patient?.patient_id === restored.patient_id) {
        await fetchPatientDetail({ patient_id: restored.patient_id } as PatientRegistryRow, true);
      }
    },
  });

  const {
    loadingActionKey,
    openEditPatientFromLookup,
    openEditFamilyMemberFromLookup,
    openHistory,
    openResetPassword,
    openDeletePatient,
    openDeleteFamilyMember,
    modalProps: patientManagementModalProps,
  } = usePatientManagementModals({
    token,
    onUpdated: async (updatedPatientId) => {
      await fetchPatients(patientPage);
      if (selectedPatient?.patient?.patient_id === updatedPatientId) {
        await fetchPatientDetail({ patient_id: updatedPatientId } as PatientRegistryRow, true);
      }
    },
    onDeleted: async (deleted) => {
      if (deleted.type === 'SELF') {
        if (selectedPatient?.patient?.patient_id === deleted.patient_id) {
          detailRequest.current?.abort();
          historyRequest.current?.abort();
          setSelectedPatient(null);
        }
      } else if (selectedPatient?.patient?.patient_id === deleted.patient_id) {
        if (
          selectedSubject.scope === 'FAMILY_MEMBER' &&
          selectedSubject.familyMemberId === deleted.family_member_id
        ) {
          setSelectedSubject({ scope: 'SELF', label: t('patient_records.modal.self', 'Self') });
        }
        await fetchPatientDetail({ patient_id: deleted.patient_id } as PatientRegistryRow, true);
      }
      await fetchPatients(patientPage);
      if (isDoctor) {
        await refreshRecentlyDeleted();
      }
    },
    onError: (msg) => {
      if (msg) setError(msg);
    },
  });

  const fetchHistory = useCallback(async (pageNum = historyPage) => {
    if (!token || !selectedPatient?.patient?.patient_id) return;
    historyRequest.current?.abort();
    const controller = new AbortController();
    historyRequest.current = controller;
    setIsHistoryLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      params.set('branch_id', recordBranch);
      if (fromDate) params.set("from_date", fromDate);
      if (toDate) params.set("to_date", toDate);
      if (historyType) params.set("timeline_type", historyType);
      if (selectedSubject.scope === "SELF") params.set("subject_scope", "SELF");
      if (selectedSubject.familyMemberId) params.set("family_member_id", String(selectedSubject.familyMemberId));
      params.set("page", String(pageNum));
      params.set("page_size", String(HISTORY_PAGE_SIZE));

      const response = await fetch(`/api/v1/patient-records/patients/${selectedPatient.patient.patient_id}/visits?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load patient history");
      }

      if (controller.signal.aborted) return;
      setHistoryItems(result.data?.items || []);
      setExpandedVisitId(null);
      setHistoryTotal(result.data?.meta?.total || 0);
      setHistoryPrintableTotal(Number(result.data?.meta?.printable_total || 0));
      setHistoryBreakdown({
        clinical_visits: Number(result.data?.meta?.breakdown?.clinical_visits || 0),
        medicine_pickups: Number(result.data?.meta?.breakdown?.medicine_pickups || 0),
        direct_medicine: Number(result.data?.meta?.breakdown?.direct_medicine || 0),
        repeat_medicine: Number(result.data?.meta?.breakdown?.repeat_medicine || 0),
      });
      setHistoryTotalPages(result.data?.meta?.total_pages || 1);
      setHistoryPage(result.data?.meta?.page || pageNum);
    } catch (historyError: any) {
      if (!controller.signal.aborted) { setError(historyError.message || "Unable to load patient history"); setHistoryItems([]); setHistoryPrintableTotal(0); }
    } finally {
      if (!controller.signal.aborted) setIsHistoryLoading(false);
    }
  }, [token, selectedPatient, selectedSubject, fromDate, toDate, historyType, historyPage, recordBranch]);

  useEffect(() => {
    const timer = setTimeout(() => { void fetchPatients(patientPage); }, 250);
    return () => {
      clearTimeout(timer);
      registryRequest.current?.abort();
    };
  }, [fetchPatients, patientPage]);

  useEffect(() => {
    const nextSearch = String(searchParams.get("search") || "").trim();
    const nextRegistrationSearch = String(searchParams.get("reg_no") || searchParams.get("registration_no") || "").trim();
    const queryKey = `${nextSearch}|${nextRegistrationSearch}|${searchParams.get("patient_id") || ""}`;
    if (!queryKey.replace("|", "") || queryKey === lastIncomingQuery.current) return;
    lastIncomingQuery.current = queryKey;
    openedFromQuery.current = false;
    if (nextSearch) { setPatientSearch(nextSearch); setPatientPage(1); }
    if (nextRegistrationSearch) { setRegistrationSearch(nextRegistrationSearch); setPatientPage(1); }
  }, [searchParams]);

  useEffect(() => {
    if (openedFromQuery.current || isRegistryLoading || selectedPatient) return;
    if (!routedSearch && !routedRegistrationSearch && !incomingPatientId) return;
    const match = incomingPatientId
      ? patients.find((row) => String(row.patient_id) === incomingPatientId)
      : patients.length === 1
        ? patients[0]
        : undefined;
    if (!match) return;
    openedFromQuery.current = true;
    void fetchPatientDetail(match);
  }, [patients, isRegistryLoading, selectedPatient, routedSearch, routedRegistrationSearch, incomingPatientId]);

  useEffect(() => {
    if (selectedPatient) fetchHistory(historyPage);
  }, [selectedPatient, selectedSubject, historyType, fromDate, toDate, historyPage, recordBranch]);

  useEffect(() => {
    setPatientPage(1);
    if (selectedPatient) void fetchPatientDetail(selectedPatient.patient, true);
  }, [recordBranch]);

  useEffect(() => () => {
    historyRequest.current?.abort(); detailRequest.current?.abort(); registryRequest.current?.abort();
  }, []);

  useEffect(() => {
    setHistoryPage(1);
  }, [selectedSubject, historyType, fromDate, toDate, recordBranch]);

  useEffect(() => {
    if (selectedPatient || selectedPrescription || selectedAllVisits) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [selectedPatient, selectedPrescription, selectedAllVisits]);

  const openPrescriptionPreview = async (item: TimelineItem, printAfterLoad = false) => {
    if (!token || !item.consultation_id) return;
    const context = previewContext.current;
    setIsPrescriptionLoading(true);
    setPrintAfterPreviewLoad(printAfterLoad);
    setError("");

    try {
      if (!selectedPatient) return;
      const items = await loadPrescriptionTimeline({ token, patientId: selectedPatient.patient.patient_id,
        familyMemberId: selectedSubject.familyMemberId, subjectScope: selectedSubject.scope === 'SELF' ? 'SELF' : 'ALL', branchId: recordBranch });
      const prescription = items.find(candidate => candidate.record_type === 'CONSULTATION'
        && Number(candidate.consultation_id) === Number(item.consultation_id));
      if (context !== previewContext.current) return;
      if (!prescription) throw new Error('Unable to load prescription');
      setSelectedPrescription({ consultation: prescription.consultation, appointment: prescription.appointment });
    } catch (previewError: any) {
      setPrintAfterPreviewLoad(false);
      setError(previewError.message || "Unable to load prescription");
    } finally {
      setIsPrescriptionLoading(false);
    }
  };

  const openMedicinePurchasePreview = async (item: TimelineItem, printAfterLoad = false) => {
    if (!token || !selectedPatient?.patient?.patient_id) return;
    const context = previewContext.current;
    setIsAllVisitsLoading(true);
    setPrintAfterAllVisitsLoad(printAfterLoad);
    setError("");

    try {
      const printableItems = await loadPrescriptionTimeline({
        token,
        patientId: selectedPatient.patient.patient_id,
        familyMemberId: selectedSubject.familyMemberId,
        subjectScope: selectedSubject.scope === "SELF" ? "SELF" : "ALL",
        fromDate,
        toDate,
        branchId: recordBranch,
      });
      const printableItem = printableItems.find((candidate) => (
        candidate.timeline_type === 'MEDICINE_PURCHASE'
        && Number(candidate.source_id) === Number(item.source_id)
      ));
      if (context !== previewContext.current) return;

      if (!printableItem) {
        throw new Error(t('patient_records.modal.medicine_preview_missing', 'Medicine collection record could not be loaded.'));
      }

      setSelectedAllVisits({
        patient: selectedPatient.patient,
        visits: [printableItem],
        previewMode: 'medicine-purchase',
      });
    } catch (previewError: any) {
      setPrintAfterAllVisitsLoad(false);
      setError(previewError.message || t('patient_records.modal.medicine_preview_failed', 'Unable to load medicine collection record.'));
    } finally {
      setIsAllVisitsLoading(false);
    }
  };

  const openRecordPreview = (item: TimelineItem, printAfterLoad = false) => {
    if (item.timeline_type === 'MEDICINE_PURCHASE') {
      return openMedicinePurchasePreview(item, printAfterLoad);
    }
    return openPrescriptionPreview(item, printAfterLoad);
  };

  const openAllVisitsPreview = async (printAfterLoad = false) => {
    if (!token || !selectedPatient?.patient?.patient_id) return;
    const context = previewContext.current;
    setIsAllVisitsLoading(true);
    setPrintAfterAllVisitsLoad(printAfterLoad);
    setError("");

    try {
      const fetchedVisits = await loadPrescriptionTimeline({
        token,
        patientId: selectedPatient.patient.patient_id,
        familyMemberId: selectedSubject.familyMemberId,
        subjectScope: selectedSubject.scope === "SELF" ? "SELF" : "ALL",
        fromDate,
        toDate,
        branchId: recordBranch,
      });

      if (context !== previewContext.current) return;
      if (fetchedVisits.length === 0) {
        throw new Error("No prescription or medicine collection records found.");
      }

      setSelectedAllVisits({
        patient: selectedPatient.patient,
        visits: fetchedVisits,
        previewMode: 'all',
      });
    } catch (err: any) {
      setPrintAfterAllVisitsLoad(false);
      setError(err.message || "Unable to load all visits preview");
    } finally {
      setIsAllVisitsLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedPrescription || !printAfterPreviewLoad) return;
    const timer = window.setTimeout(() => {
      window.print();
      setPrintAfterPreviewLoad(false);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [selectedPrescription, printAfterPreviewLoad]);

  useEffect(() => {
    if (!selectedAllVisits || !printAfterAllVisitsLoad) return;
    const timer = window.setTimeout(() => {
      window.print();
      setPrintAfterAllVisitsLoad(false);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [selectedAllVisits, printAfterAllVisitsLoad]);

  const registrySummary = useMemo(() => patients.reduce((acc, patient) => ({
    patients: acc.patients + 1,
    prescriptions: acc.prescriptions + Number(patient.summary?.prescriptions_count || 0),
    medicinePickups: acc.medicinePickups + Number(patient.summary?.medicine_pickups_count || 0),
    family: acc.family + Number(patient.summary?.family_members_count || 0),
  }), { patients: 0, prescriptions: 0, medicinePickups: 0, family: 0 }), [patients]);

  const hasPrintableHistory = historyPrintableTotal > 0;
  const branchFilter = (id: string) => <label htmlFor={id} className="block min-w-44 space-y-1.5">
    <span className="block text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.history_branch', 'History branch')}</span>
    <select id={id} value={recordBranch} onChange={event => setRecordBranch(event.target.value)}
      className="h-[42px] w-full rounded-xl border border-gray-200 bg-white px-4 text-xs font-bold text-gray-600 outline-none focus:border-[#549E9E]">
      <option value="all">{t('patient_records.all_branches', 'All branches')}</option>
      {recordBranches.map(branch => <option key={branch.id} value={String(branch.id)}>{branch.branch_name}</option>)}
    </select>
  </label>;

  return (
    <div className="no-print space-y-8 pb-12">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => goBackOr(navigate, "/doctor-portal")}
            className="mb-4 inline-flex min-h-11 items-center gap-2.5 rounded-xl border border-[#256b6d] bg-[#2d7d7f] px-5 py-2.5 text-base font-extrabold text-white shadow-sm transition-colors hover:bg-[#256b6d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d7d7f] focus-visible:ring-offset-2 cursor-pointer"
          >
            <ArrowLeft size={20} strokeWidth={2.5} aria-hidden="true" />
            {t("common.back", "Back")}
          </button>
          <p className="text-xs font-black uppercase tracking-widest text-[#549E9E]">{t('patient_records.category', 'Patient History & Records')}</p>
          <h1 className="text-3xl font-black tracking-tight text-gray-900">{t('patient_records.title', 'Patient Registry')}</h1>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 flex-1 max-w-4xl">
          <div className="bg-slate-50 border border-slate-200/80 p-3.5 sm:p-4 rounded-xl shadow-sm text-center">
            <div className="text-xl sm:text-3xl font-black text-slate-800 mb-0.5">{patientTotal}</div>
            <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{t('patient_records.stats.patients_found', 'Patients found')}</div>
          </div>
          <div className="bg-[#549E9E]/10 border border-[#549E9E]/25 p-3.5 sm:p-4 rounded-xl shadow-sm text-center">
            <div className="text-xl sm:text-3xl font-black text-[#2d8789] mb-0.5">{registrySummary.patients}</div>
            <div className="text-[9px] font-black text-[#549E9E] uppercase tracking-widest">{t('patient_records.stats.this_page', 'This page')}</div>
          </div>
          <div className="bg-amber-50/80 border border-amber-200/80 p-3.5 sm:p-4 rounded-xl shadow-sm text-center">
            <div className="text-xl sm:text-3xl font-black text-amber-800 mb-0.5">{registrySummary.prescriptions}</div>
            <div className="text-[9px] font-black text-amber-600 uppercase tracking-widest">{t('patient_records.stats.doctor_rx_page', 'Doctor Rx (page)')}</div>
          </div>
          <div className="bg-violet-50/80 border border-violet-200/80 p-3.5 sm:p-4 rounded-xl shadow-sm text-center">
            <div className="text-xl sm:text-3xl font-black text-violet-800 mb-0.5">{registrySummary.medicinePickups}</div>
            <div className="text-[9px] font-black text-violet-600 uppercase tracking-widest">{t('patient_records.stats.medicine_pickups_page', 'Medicine pickups (page)')}</div>
          </div>
          <div className="bg-sky-50/80 border border-sky-200/80 p-3.5 sm:p-4 rounded-xl shadow-sm text-center">
            <div className="text-xl sm:text-3xl font-black text-sky-800 mb-0.5">{registrySummary.family}</div>
            <div className="text-[9px] font-black text-sky-600 uppercase tracking-widest">{t('patient_records.stats.family_members_page', 'Family members (page)')}</div>
          </div>
        </div>
      </div>

      <div className="border border-gray-200 bg-white p-6 rounded-xl shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center gap-4">
        {branchFilter('registry-history-branch')}
        <label className="relative group flex-1">
          <span className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('patient_records.search_label', 'Common Search')}</span>
          <Search className="absolute left-5 top-[calc(50%+10px)] -translate-y-1/2 text-gray-300 group-focus-within:text-[#549E9E]" size={22} />
          <input
            value={patientSearch}
            onChange={(event) => { setPatientSearch(event.target.value); setPatientPage(1); }}
            placeholder={t('patient_records.search_placeholder', 'Search patient, mobile, family member, AUID or bill number...')}
            className="w-full border-2 border-gray-50 bg-white py-4 pl-14 pr-6 text-sm font-bold text-gray-600 outline-none transition-all placeholder:text-gray-300 focus:border-[#549E9E]/20 rounded-xl"
          />
        </label>
        <label className="relative group lg:w-64">
          <span className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-slate-400">{t('patient_records.registration_search_label', 'Reg No')}</span>
          <Search className="absolute left-4 top-[calc(50%+10px)] -translate-y-1/2 text-gray-300 group-focus-within:text-[#549E9E]" size={18} />
          <input
            value={registrationSearch}
            onChange={(event) => { setRegistrationSearch(event.target.value); setPatientPage(1); }}
            placeholder={t('patient_records.registration_search_placeholder', 'Search Reg No...')}
            className="w-full border-2 border-gray-50 bg-white py-4 pl-11 pr-4 text-sm font-bold text-gray-600 outline-none transition-all placeholder:text-gray-300 focus:border-[#549E9E]/20 rounded-xl"
          />
        </label>
        <button
          type="button"
          onClick={() => fetchPatients(patientPage)}
          className="inline-flex items-center justify-center gap-3 border-2 border-[#549E9E]/10 bg-[#549E9E]/10 px-6 py-4 text-xs font-black uppercase tracking-widest text-[#549E9E] transition-all hover:bg-[#549E9E] hover:text-white shrink-0 cursor-pointer rounded-xl active:scale-95 lg:mt-5"
        >
          <RefreshCcw size={16} className={isRegistryLoading ? "animate-spin" : ""} />
          {t('patient_records.refresh', 'Refresh')}
        </button>
        {isDoctor && (
          <button
            type="button"
            onClick={openRecentlyDeleted}
            className="inline-flex items-center justify-center gap-2 border-2 border-slate-200 bg-white px-5 py-4 text-xs font-black uppercase tracking-widest text-slate-600 transition-all hover:border-red-200 hover:bg-red-50 hover:text-red-600 shrink-0 cursor-pointer rounded-xl active:scale-95 lg:mt-5"
          >
            <Trash2 size={15} />
            Recently Deleted
            {recentlyDeletedCount > 0 && (
              <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white">
                {recentlyDeletedCount}
              </span>
            )}
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-center justify-between gap-4 border border-red-100 bg-red-50 p-5 text-red-600">
          <div className="flex items-center gap-3">
            <AlertCircle size={20} />
            <p className="text-sm font-bold">{error}</p>
          </div>
          <button onClick={() => fetchPatients(patientPage)} className="text-xs font-black uppercase tracking-widest underline">Retry</button>
        </div>
      )}

      <div className="relative overflow-hidden border border-gray-200 bg-white shadow-sm">
        {isRegistryLoading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60 backdrop-blur-[2px]">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#549E9E]/20 border-t-[#549E9E]" />
          </div>
        )}
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full whitespace-nowrap text-left">
            <thead>
              <tr className="border-b border-teal-100 bg-teal-50/60">
                <th scope="col" aria-sort={sortBy === 'patient_id' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'} className="px-5 py-4 text-[10px] font-bold uppercase tracking-widest text-teal-900">
                  <button type="button" onClick={() => changeRegistrySort('patient_id')} title="Sort by registration number" className="inline-flex items-center gap-1.5 rounded px-1 py-1 -mx-1 uppercase tracking-widest hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
                    {t('patient_records.table.registration_number', 'Registration No.')}
                    {sortBy === 'patient_id' ? (sortOrder === 'asc' ? <ArrowUp size={13} aria-hidden="true" /> : <ArrowDown size={13} aria-hidden="true" />) : <ArrowUpDown size={13} className="text-slate-500" aria-hidden="true" />}
                  </button>
                </th>
                <th scope="col" aria-sort={sortBy === 'full_name' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'} className="px-5 py-4 text-[10px] font-bold uppercase tracking-widest text-teal-900">
                  <button type="button" onClick={() => changeRegistrySort('full_name')} title="Sort by patient name" className="inline-flex items-center gap-1.5 rounded px-1 py-1 -mx-1 uppercase tracking-widest hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
                    {t('patient_records.table.patient', 'Patient')}
                    {sortBy === 'full_name' ? (sortOrder === 'asc' ? <ArrowUp size={13} aria-hidden="true" /> : <ArrowDown size={13} aria-hidden="true" />) : <ArrowUpDown size={13} className="text-slate-500" aria-hidden="true" />}
                  </button>
                </th>
                <th scope="col" aria-sort={sortBy === 'mobile_no' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'} className="px-5 py-4 text-[10px] font-bold uppercase tracking-widest text-teal-900">
                  <button type="button" onClick={() => changeRegistrySort('mobile_no')} title="Sort by mobile number" className="inline-flex items-center gap-1.5 rounded px-1 py-1 -mx-1 uppercase tracking-widest hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
                    {t('patient_records.table.identity', 'Identity')}
                    {sortBy === 'mobile_no' ? (sortOrder === 'asc' ? <ArrowUp size={13} aria-hidden="true" /> : <ArrowDown size={13} aria-hidden="true" />) : <ArrowUpDown size={13} className="text-slate-500" aria-hidden="true" />}
                  </button>
                </th>
                <th scope="col" aria-sort={sortBy === 'visits' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'} className="px-5 py-4 text-[10px] font-bold uppercase tracking-widest text-teal-900">
                  <button type="button" onClick={() => changeRegistrySort('visits')} title="Sort by visit count" className="inline-flex items-center gap-1.5 rounded px-1 py-1 -mx-1 uppercase tracking-widest hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
                    {t('patient_records.table.summary', 'Summary')}
                    {sortBy === 'visits' ? (sortOrder === 'asc' ? <ArrowUp size={13} aria-hidden="true" /> : <ArrowDown size={13} aria-hidden="true" />) : <ArrowUpDown size={13} className="text-slate-500" aria-hidden="true" />}
                  </button>
                </th>
                <th scope="col" aria-sort={sortBy === 'latest_visit' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'} className="px-5 py-4 text-[10px] font-bold uppercase tracking-widest text-teal-900">
                  <button type="button" onClick={() => changeRegistrySort('latest_visit')} title="Sort by latest clinical or medicine activity" className="inline-flex items-center gap-1.5 rounded px-1 py-1 -mx-1 uppercase tracking-widest hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
                    {t('patient_records.table.latest_activity', 'Latest activity')}
                    {sortBy === 'latest_visit' ? (sortOrder === 'asc' ? <ArrowUp size={13} aria-hidden="true" /> : <ArrowDown size={13} aria-hidden="true" />) : <ArrowUpDown size={13} className="text-slate-500" aria-hidden="true" />}
                  </button>
                </th>
                <th className="px-5 py-4 text-center text-[10px] font-bold uppercase tracking-widest text-teal-900">{t('patient_records.table.action', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {patients.length > 0 ? patients.map((patient) => (
                <tr key={patient.patient_id} className="group transition-colors even:bg-slate-50/40 hover:bg-teal-50/70 focus-within:bg-teal-50/70">
                  <td className="border-l-2 border-transparent px-5 py-4 group-hover:border-teal-600 group-focus-within:border-teal-600">
                    {patient.patient_uuid && <p className="text-sm font-extrabold tracking-wide text-teal-800">{formatPatientRegistration(patient.patient_uuid)}</p>}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                        <User size={18} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{patient.full_name}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-sm font-semibold tabular-nums text-slate-800">
                    <p>{patient.mobile_no || "No mobile"}</p>
                    <p className="mt-1 text-xs font-medium text-slate-600">{[patient.age ? `${patient.age}Y` : null, patient.gender].filter(Boolean).join(" • ") || "No demographics"}</p>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                      <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-gray-700">{formatCountLabel(patient.summary?.completed_appointments_count, t('patient_records.badges.clinical_visit', 'clinical visit'), t('patient_records.badges.clinical_visits', 'clinical visits'))}</span>
                      <span title={t('patient_records.badges.doctor_rx_help', 'Consultations with a saved medicine or test')} className="inline-flex items-center rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-emerald-700">{patient.summary?.prescriptions_count || 0} {t('patient_records.badges.doctor_rx', 'Doctor Rx')}</span>
                      <span className="inline-flex items-center rounded-full border border-violet-100 bg-violet-50 px-2.5 py-1 text-violet-700">{formatCountLabel(patient.summary?.medicine_pickups_count, t('patient_records.badges.medicine_pickup', 'medicine pickup'), t('patient_records.badges.medicine_pickups', 'medicine pickups'))}</span>
                      <span className="inline-flex items-center rounded-full border border-sky-100 bg-sky-50 px-2.5 py-1 text-sky-700">{patient.summary?.family_members_count || 0} {t('patient_records.badges.family', 'family')}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-xs font-semibold tabular-nums text-slate-700">{formatDate(patient.latest_activity_date || patient.latest_visit_date)}</td>
                  <td className="px-5 py-4 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <button onClick={() => fetchPatientDetail(patient)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-[11px] font-semibold text-white shadow-sm transition-all hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 cursor-pointer">
                        <FileText size={14} /> {t('patient_records.table.open_record', 'Open Record')}
                      </button>
                      {isDoctor && (
                        <>
                          <button
                            type="button"
                            disabled={loadingActionKey === `edit:${patient.patient_id}`}
                            onClick={() => void openEditPatientFromLookup(patient)}
                            title={t('reception_patients.edit', 'Edit Patient')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#549E9E] px-2.5 py-2 text-[10px] font-black uppercase tracking-wider text-white transition hover:bg-[#397f80] disabled:opacity-60 cursor-pointer"
                          >
                            {loadingActionKey === `edit:${patient.patient_id}` ? <Loader2 size={13} className="animate-spin" /> : <Pencil size={13} />}
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void openHistory({ patient_id: patient.patient_id, full_name: patient.full_name || 'Patient' })}
                            title={t('reception_patients.history', 'Update History')}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] font-black uppercase tracking-wider text-slate-600 transition hover:border-[#549E9E] hover:text-[#2d8789] cursor-pointer"
                          >
                            <History size={13} />
                            History
                          </button>
                          <button
                            type="button"
                            onClick={() => openResetPassword({ patient_id: patient.patient_id, full_name: patient.full_name || 'Patient' })}
                            title={t('reception_patients.reset_password', 'Reset Password')}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[10px] font-black uppercase tracking-wider text-amber-700 transition hover:border-amber-300 hover:bg-amber-100 cursor-pointer"
                          >
                            <KeyRound size={13} />
                            Reset
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeletePatient({
                              patient_id: patient.patient_id,
                              full_name: patient.full_name || 'Patient',
                              family_members_count: Number(patient.summary?.family_members_count || 0),
                            })}
                            title={t('reception_patients.delete_patient', 'Delete Patient')}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[10px] font-black uppercase tracking-wider text-red-600 transition hover:border-red-300 hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 size={13} />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              )) : !isRegistryLoading && (
                <tr>
                  <td colSpan={6} className="px-5 py-20 text-center">
                    <Users size={34} className="mx-auto mb-3 text-gray-200" />
                    <p className="text-xs font-black uppercase tracking-widest text-gray-400">No patients found</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="sm:hidden divide-y divide-gray-100">
          {patients.map((patient) => (
            <div key={patient.patient_id} className="p-4 text-left transition-colors even:bg-slate-50/40 hover:bg-teal-50/70">
              <button type="button" onClick={() => fetchPatientDetail(patient)} className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600">
                <div className="mb-1 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold">
                  {patient.patient_uuid && <span className="text-teal-800">{formatPatientRegistration(patient.patient_uuid)}</span>}
                </div>
                <p className="text-sm font-bold text-slate-900">{patient.full_name}</p>
                <p className="mt-1 text-xs font-medium text-slate-700">{[patient.mobile_no, patient.age ? `${patient.age}Y` : null, patient.gender].filter(Boolean).join(" · ")}</p>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-gray-700">{formatCountLabel(patient.summary?.completed_appointments_count, t('patient_records.badges.clinical_visit', 'clinical visit'), t('patient_records.badges.clinical_visits', 'clinical visits'))}</span>
                  <span title={t('patient_records.badges.doctor_rx_help', 'Consultations with a saved medicine or test')} className="rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-emerald-700">{patient.summary?.prescriptions_count || 0} {t('patient_records.badges.doctor_rx', 'Doctor Rx')}</span>
                  <span className="rounded-full border border-violet-100 bg-violet-50 px-2.5 py-1 text-violet-700">{formatCountLabel(patient.summary?.medicine_pickups_count, t('patient_records.badges.medicine_pickup', 'medicine pickup'), t('patient_records.badges.medicine_pickups', 'medicine pickups'))}</span>
                  <span className="rounded-full border border-sky-100 bg-sky-50 px-2.5 py-1 text-sky-700">{patient.summary?.family_members_count || 0} {t('patient_records.badges.family', 'family')}</span>
                </div>
              </button>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => fetchPatientDetail(patient)} className="inline-flex items-center gap-2 rounded-lg bg-[#549E9E] px-3.5 py-2 text-[11px] font-semibold text-white">
                  <FileText size={14} /> {t('patient_records.table.open_record', 'Open Record')}
                </button>
                {isDoctor && (
                  <>
                    <button
                      type="button"
                      disabled={loadingActionKey === `edit:${patient.patient_id}`}
                      onClick={() => void openEditPatientFromLookup(patient)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-white disabled:opacity-60"
                    >
                      {loadingActionKey === `edit:${patient.patient_id}` ? <Loader2 size={13} className="animate-spin" /> : <Pencil size={13} />}
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void openHistory({ patient_id: patient.patient_id, full_name: patient.full_name || 'Patient' })}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[10px] font-black uppercase tracking-wider text-slate-600"
                    >
                      <History size={13} />
                      History
                    </button>
                    <button
                      type="button"
                      onClick={() => openResetPassword({ patient_id: patient.patient_id, full_name: patient.full_name || 'Patient' })}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-amber-700"
                    >
                      <KeyRound size={13} />
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeletePatient({
                        patient_id: patient.patient_id,
                        full_name: patient.full_name || 'Patient',
                        family_members_count: Number(patient.summary?.family_members_count || 0),
                      })}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-red-600"
                    >
                      <Trash2 size={13} />
                      Delete
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
        <Pagination currentPage={patientPage} totalPages={patientTotalPages} onPageChange={setPatientPage} />
      </div>

      {selectedPatient && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-gray-900/60 backdrop-blur-md p-4 no-print">
          <div className="flex h-[92vh] w-full max-w-7xl flex-col overflow-hidden bg-white shadow-2xl">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-gray-200 p-5">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#549E9E]">{t('patient_records.modal.primary_patient', 'Primary patient')}</p>
                <h2 className="text-2xl font-black text-gray-900">{selectedPatient.patient.full_name}</h2>
                <p className="mt-1 text-xs font-bold text-gray-500">
                  {selectedPatient.patient.patient_uuid} • {selectedPatient.patient.mobile_no || "No mobile"} • {selectedSubject.scope === "ALL" ? t('patient_records.modal.all_linked_visits', 'All linked records') : selectedSubject.scope === "SELF" ? t('patient_records.modal.self', 'Self') : selectedSubject.label}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {isDoctor && (
                  <>
                    <button
                      type="button"
                      disabled={loadingActionKey === `edit:${selectedPatient.patient.patient_id}`}
                      onClick={() => void openEditPatientFromLookup(selectedPatient.patient)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#549E9E] px-3.5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-sm transition hover:bg-[#397f80] disabled:opacity-60 cursor-pointer"
                    >
                      {loadingActionKey === `edit:${selectedPatient.patient.patient_id}` ? <Loader2 size={14} className="animate-spin" /> : <Pencil size={14} />}
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void openHistory({ patient_id: selectedPatient.patient.patient_id, full_name: selectedPatient.patient.full_name || 'Patient' })}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-black uppercase tracking-wider text-slate-600 transition hover:border-[#549E9E] hover:text-[#2d8789] cursor-pointer"
                    >
                      <History size={14} />
                      History
                    </button>
                    <button
                      type="button"
                      onClick={() => openResetPassword({ patient_id: selectedPatient.patient.patient_id, full_name: selectedPatient.patient.full_name || 'Patient' })}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-black uppercase tracking-wider text-amber-700 transition hover:border-amber-300 hover:bg-amber-100 cursor-pointer"
                    >
                      <KeyRound size={14} />
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeletePatient({
                        patient_id: selectedPatient.patient.patient_id,
                        full_name: selectedPatient.patient.full_name || 'Patient',
                        family_members_count: Array.isArray(selectedPatient.family_members) ? selectedPatient.family_members.length : 0,
                      })}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-black uppercase tracking-wider text-red-600 transition hover:border-red-300 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={isAllVisitsLoading || isHistoryLoading || !hasPrintableHistory}
                  onClick={() => openAllVisitsPreview(false)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-black uppercase tracking-widest text-white shadow-sm transition-all hover:bg-emerald-700 disabled:bg-gray-300 active:scale-95 cursor-pointer"
                >
                  <FileText size={16} /> {isAllVisitsLoading ? "Loading..." : "View All Visits"}
                </button>
                <button
                  type="button"
                  disabled={isAllVisitsLoading || isHistoryLoading || !hasPrintableHistory}
                  onClick={() => openAllVisitsPreview(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-600/30 bg-emerald-50 px-4 py-2.5 text-xs font-black uppercase tracking-widest text-emerald-700 shadow-sm transition-all hover:bg-emerald-100 disabled:bg-gray-100 active:scale-95 cursor-pointer"
                >
                  <Printer size={16} /> Print All
                </button>
                <button aria-label={t('patient_records.modal.close', 'Close patient record')} onClick={() => {
                  detailRequest.current?.abort(); historyRequest.current?.abort(); setSelectedPatient(null);
                }} className="rounded-full bg-gray-100 p-2 text-gray-500 hover:bg-red-50 hover:text-red-500">
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-5" data-lenis-prevent>
              <section className="mb-4 border-b border-gray-100 pb-4">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.record_scope', 'Record scope')}</p>
                  <span className="text-[10px] font-medium text-gray-400">Select one record holder</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setSelectedSubject({ scope: "ALL", label: t('patient_records.modal.all_linked_visits', 'All linked records') })}
                    className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-[10px] font-black uppercase tracking-wide transition-all ${selectedSubject.scope === "ALL" ? "border-[#549E9E] bg-[#549E9E] text-white shadow-sm" : "border-gray-200 bg-white text-gray-600 hover:border-[#549E9E]/40 hover:text-[#549E9E]"}`}
                  >
                    <Users size={15} /> {t('patient_records.modal.primary_plus_family', 'Primary + family')}
                  </button>
                  <button
                    onClick={() => setSelectedSubject({ scope: "SELF", label: t('patient_records.modal.self', 'Self') })}
                    className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-left transition-all ${selectedSubject.scope === "SELF" ? "border-[#549E9E] bg-[#549E9E] text-white shadow-sm" : "border-gray-200 bg-white text-gray-600 hover:border-[#549E9E]/40"}`}
                  >
                    <User size={15} className="shrink-0" />
                    <span className="font-black text-[10px] uppercase tracking-wide">{selectedPatient.patient.full_name}</span>
                    <span className={`text-[10px] ${selectedSubject.scope === "SELF" ? "text-white/80" : "text-gray-400"}`}>Self · {selectedPatient.self?.summary?.completed_appointments_count || 0} visits · {selectedPatient.self?.summary?.prescriptions_count || 0} Rx</span>
                  </button>
                </div>

                {selectedPatient.family_members.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-violet-500">Family members</p>
                    <div className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
                      {selectedPatient.family_members.map((member: FamilyMember) => {
                        const isSelected = selectedSubject.scope === "FAMILY_MEMBER" && selectedSubject.familyMemberId === member.family_member_id;
                        const summary = member.summary || {};
                        const isFamilyEditLoading = loadingActionKey === `edit-family:${selectedPatient.patient.patient_id}:${member.family_member_id}`;
                        return (
                          <div key={member.family_member_id} className="flex min-h-12 items-stretch gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedSubject({ scope: "FAMILY_MEMBER", familyMemberId: member.family_member_id, label: `${member.full_name} (${member.relationship})` })}
                              className={`flex flex-1 min-w-0 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-all ${isSelected ? "border-violet-600 bg-violet-600 text-white shadow-sm" : "border-violet-100 bg-violet-50/40 text-slate-700 hover:border-violet-300 hover:bg-violet-50"}`}
                            >
                              <span className="min-w-0">
                                <span className="block truncate text-[11px] font-black uppercase tracking-wide">{member.full_name}</span>
                                <span className={`mt-0.5 block truncate text-[10px] font-medium ${isSelected ? "text-white/80" : "text-violet-600"}`}>{[member.relationship, member.age ? `${member.age}Y` : null, member.gender].filter(Boolean).join(' · ')}</span>
                              </span>
                              <span className={`shrink-0 whitespace-nowrap text-[10px] font-bold ${isSelected ? "text-white" : "text-slate-500"}`}>{summary.completed_appointments_count || 0} visits <span className={isSelected ? "text-white/50" : "text-slate-300"}>·</span> {summary.prescriptions_count || 0} Rx <span className={isSelected ? "text-white/50" : "text-slate-300"}>·</span> {summary.medicine_pickups_count || 0} pickups</span>
                            </button>
                            {isDoctor && (
                              <>
                                <button
                                  type="button"
                                  disabled={isFamilyEditLoading}
                                  onClick={() => void openEditFamilyMemberFromLookup(selectedPatient.patient, {
                                    family_member_id: member.family_member_id,
                                    full_name: member.full_name,
                                    relationship: member.relationship,
                                    age: Number(member.age || 0),
                                    gender: member.gender || 'other',
                                  })}
                                  title={`Edit ${member.full_name}`}
                                  aria-label={`Edit ${member.full_name}`}
                                  className="inline-flex shrink-0 items-center justify-center rounded-lg border border-orange-200 bg-white px-2.5 text-orange-700 transition hover:bg-orange-50 disabled:opacity-60 cursor-pointer"
                                >
                                  {isFamilyEditLoading ? <Loader2 size={13} className="animate-spin" /> : <Pencil size={13} />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDeleteFamilyMember({
                                    patient_id: selectedPatient.patient.patient_id,
                                    family_member_id: member.family_member_id,
                                    full_name: member.full_name,
                                    relationship: member.relationship,
                                  })}
                                  title={`Delete ${member.full_name}`}
                                  aria-label={`Delete ${member.full_name}`}
                                  className="inline-flex shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 px-2.5 text-red-600 transition hover:bg-red-100 cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              </section>

              <div className="mb-5 grid gap-4 md:grid-cols-3 xl:grid-cols-5 items-end">
                {branchFilter('patient-history-branch')}
                <div className="space-y-1.5 w-full">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{t('patient_records.modal.visit_type_label', 'Visit Type')}</label>
                  <select value={historyType} onChange={(event) => setHistoryType(event.target.value)} className="w-full border border-gray-200 bg-white px-4 py-3 text-xs font-bold text-gray-600 outline-none transition-all hover:border-[#549E9E]/50 focus:border-[#549E9E] rounded-xl h-[42px]">
                    <option value="">{t('patient_records.modal.history_types.all_records', 'All records')}</option>
                    <option value="APPOINTMENT">{t('patient_records.modal.history_types.all_completed', 'All completed visits')}</option>
                    <option value="CONSULTATION">{t('patient_records.modal.history_types.consultations', 'Consultation visits')}</option>
                    <option value="PRESCRIPTION">{t('patient_records.modal.history_types.prescriptions', 'Printable prescription visits')}</option>
                    <option value="MEDICINE_PURCHASE">{t('patient_records.modal.history_types.medicine_pickups', 'Direct / repeat medicine')}</option>
                    <option value="BILL">{t('patient_records.modal.history_types.bills', 'Visits with bills')}</option>
                    <option value="DOCUMENT">{t('patient_records.modal.history_types.documents', 'Visits with documents')}</option>
                  </select>
                </div>
                <CustomDatePicker label={t('patient_records.modal.from_date', 'From Date')} value={fromDate} onChange={setFromDate} placeholder={t('patient_records.modal.all_dates', 'All Dates')} />
                <CustomDatePicker label={t('patient_records.modal.to_date', 'To Date')} value={toDate} onChange={setToDate} placeholder={t('patient_records.modal.all_dates', 'All Dates')} />
                <div className="w-full">
                  <button onClick={() => fetchHistory(1)} className="w-full bg-[#549E9E] hover:bg-[#438787] text-white py-3 px-5 rounded-xl text-xs font-black uppercase tracking-widest transition-all h-[42px] cursor-pointer shadow-sm active:scale-[0.98]">
                    {t('patient_records.modal.apply', 'Apply')}
                  </button>
                </div>
              </div>

              <div className="relative overflow-hidden border border-gray-200">
                {isHistoryLoading && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60">
                    <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#549E9E]/20 border-t-[#549E9E]" />
                  </div>
                )}
                <div className="divide-y divide-gray-100">
                  {historyItems.length > 0 ? historyItems.map((item) => {
                    const visitId = `${item.timeline_type}-${item.source_id}`;
                    const isExpanded = expandedVisitId === visitId;
                    const statusBadge = getVisitStatusBadge(item, t);
                    return (
                      <div key={`${item.timeline_type}-${item.source_id}`} className="bg-white">
                        <div
                          className="grid cursor-pointer gap-3 px-4 py-3 transition-colors hover:bg-[#549E9E]/[0.02] lg:grid-cols-[132px_minmax(190px,1fr)_minmax(170px,0.9fr)_minmax(250px,1.15fr)_220px]"
                          onClick={() => setExpandedVisitId(isExpanded ? null : visitId)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              setExpandedVisitId(isExpanded ? null : visitId);
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          aria-expanded={isExpanded}
                        >
                          <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.table.date', 'Date')}</p>
                            <p className="mt-1 text-xs font-black text-gray-800">{formatDate(item.event_date)}</p>
                            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-gray-400">{getReference(item)}</p>
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.table.treatment', 'Treatment')}</p>
                            <p className="mt-1 whitespace-normal text-sm font-black text-[#2d8789]">{item.details?.treatment_name || "Treatment not recorded"}</p>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{item.details?.slot_name || "Slot not recorded"}</p>
                            <p className="mt-1 whitespace-normal text-xs font-semibold text-[#2d8789]">{item.branch_name || t('patient_records.modal.details.branch_not_recorded', 'Branch not recorded')}</p>
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.table.doctor_status', 'Doctor / Status')}</p>
                            <p className="mt-1 text-xs font-black text-gray-700">{item.timeline_type === 'MEDICINE_PURCHASE'
                              ? (!item.details?.is_direct_medicine && item.doctor_full_name ? `${t('patient_records.modal.source_doctor', 'Source doctor')}: ${formatDoctorName(item.doctor_full_name)}` : t('patient_records.modal.medical_counter', 'Medical counter'))
                              : (formatDoctorName(item.doctor_full_name) || t('patient_records.modal.doctor_not_recorded', 'Doctor not recorded'))}</p>
                            <span className={`mt-1 inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-widest ${statusBadge.className}`}>{statusBadge.label}</span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.table.patient', 'Patient')}</p>
                            <p className="mt-1 text-sm font-black text-gray-800">{item.subject?.display_name || "Patient not recorded"}</p>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{item.subject?.relationship_label || t('patient_records.modal.self', 'Self')}</p>
                            <p className="mt-1 whitespace-normal text-xs font-bold text-gray-500">{getSecondaryDetail(item) || statusBadge.label}</p>
                          </div>
                          <div className="flex items-center justify-start gap-2 lg:justify-end" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
                            {(item.timeline_type === 'MEDICINE_PURCHASE' || (item.details?.has_prescription && item.consultation_id)) ? (
                              <>
                                <button disabled={isPrescriptionLoading || isAllVisitsLoading} onClick={() => openRecordPreview(item)} className="inline-flex items-center gap-2 rounded-lg bg-[#549E9E] px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white hover:bg-[#438787] disabled:bg-gray-300">
                                  <FileText size={14} /> {t('patient_records.modal.action.view', 'View')}
                                </button>
                                <button disabled={isPrescriptionLoading || isAllVisitsLoading} onClick={() => openRecordPreview(item, true)} className="inline-flex items-center gap-2 rounded-lg border border-[#549E9E]/30 bg-white px-3 py-2 text-[10px] font-black uppercase tracking-widest text-[#549E9E] hover:bg-[#549E9E]/10 disabled:border-gray-200 disabled:text-gray-300">
                                  <Printer size={14} /> {t('patient_records.modal.action.print', 'Print')}
                                </button>
                              </>
                            ) : (
                              <span className={`inline-flex rounded-full border px-3 py-2 text-[10px] font-black uppercase tracking-widest ${statusBadge.className}`}>
                                {statusBadge.label}
                              </span>
                            )}
                            <button onClick={() => setExpandedVisitId(isExpanded ? null : visitId)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-400 hover:border-[#549E9E] hover:text-[#549E9E]" title={isExpanded ? "Hide details" : "Show details"}>
                              <ChevronDown size={16} className={`transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                            </button>
                          </div>
                        </div>
                        {isExpanded && (
                          <div className="border-t border-gray-100 bg-gray-50/70 px-4 py-3">
                            {item.timeline_type === 'MEDICINE_PURCHASE' ? (
                              <div className="grid gap-3 text-xs font-bold text-gray-600 md:grid-cols-3">
                                <div>
                                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.details.medicines_collected', 'Medicines collected')}</p>
                                  <p className="mt-1 text-gray-800">{item.details?.medicine_summary || t('patient_records.modal.details.no_medicine_names', 'Medicine names not recorded')}</p>
                                  <p>{item.details?.medicine_count || 0} {t('patient_records.modal.details.items', 'items')}</p>
                                </div>
                                <div>
                                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.details.bill', 'Bill')}</p>
                                  <p className="mt-1 text-gray-800">{item.details?.bill_number || `Bill #${item.bill_id}`}</p>
                                  <p>{item.details?.total_amount ? `₹ ${Number(item.details.total_amount).toFixed(2)} total` : t('patient_records.modal.details.amount_not_recorded', 'Amount not recorded')}</p>
                                  {item.details?.payment_status && <p>{item.details.payment_status}</p>}
                                </div>
                                <div>
                                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.details.collection', 'Collection')}</p>
                                  <p className="mt-1">{formatDateTime(item.event_date)}</p>
                                  <div className="mt-2"><DispensingDeliveryInfo sources={[item]} lang={i18n.language?.startsWith('hi') ? 'hi' : 'en'} compact /></div>
                                  <p>{item.branch_name || item.details?.branch_name || t('patient_records.modal.details.branch_not_recorded', 'Branch not recorded')}</p>
                                </div>
                              </div>
                            ) : (
                            <div className="grid gap-3 text-xs font-bold text-gray-600 md:grid-cols-4">
                              <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.details.consultation', 'Consultation')}</p>
                                <p className="mt-1 text-gray-800">{item.consultation_id ? `Consultation #${item.consultation_id}` : "Consultation data missing"}</p>
                                <p>{item.details?.consultation_status || "Status not recorded"}</p>
                              </div>
                              <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.details.prescription', 'Prescription')}</p>
                                <p className="mt-1">{item.consultation_id ? "Printable consultation prescription available" : "No consultation to print"}</p>
                                <p>{[item.details?.medicine_count ? `${item.details.medicine_count} medicines` : null, item.details?.test_count ? `${item.details.test_count} tests` : null].filter(Boolean).join(" • ") || "No medicines/tests recorded"}</p>
                              </div>
                              <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.details.bill', 'Bill')}</p>
                                <p className="mt-1">{item.details?.bills_count ? `${item.details.bills_count} bill${Number(item.details.bills_count) > 1 ? "s" : ""}` : "No active bill"}</p>
                                <p>{item.details?.total_amount ? `₹ ${Number(item.details.total_amount).toFixed(2)} total` : "Amount not recorded"}</p>
                                {item.details?.payment_status && <p>{item.details.payment_status}</p>}
                              </div>
                              <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('patient_records.modal.details.documents', 'Documents')}</p>
                                <p className="mt-1">{item.details?.documents_count ? `${item.details.documents_count} linked document${Number(item.details.documents_count) > 1 ? "s" : ""}` : "No linked documents"}</p>
                                {item.details?.document_types && <p>{item.details.document_types}</p>}
                                {Number(item.details?.medicine_count || 0) > 0 && <div className="mt-2"><DispensingDeliveryInfo sources={[item]} lang={i18n.language?.startsWith('hi') ? 'hi' : 'en'} compact /></div>}
                              </div>
                            </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }) : !isHistoryLoading && (
                    <div className="px-5 py-16 text-center">
                      <FileText size={34} className="mx-auto mb-3 text-gray-200" />
                      <p className="text-sm font-bold text-gray-500">{t('patient_records.no_previous_history', 'No previous records found for these filters.')}</p>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 px-5 py-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                    {historyTotal} {t('patient_records.modal.total_records_count', 'total records')}
                    {historyType === '' && ` • ${formatCountLabel(historyBreakdown.clinical_visits, t('patient_records.badges.clinical_visit', 'clinical visit'), t('patient_records.badges.clinical_visits', 'clinical visits'))} • ${formatCountLabel(historyBreakdown.medicine_pickups, t('patient_records.badges.medicine_pickup', 'medicine pickup'), t('patient_records.badges.medicine_pickups', 'medicine pickups'))}`}
                  </p>
                </div>
                <Pagination currentPage={historyPage} totalPages={historyTotalPages} onPageChange={setHistoryPage} />
              </div>
            </div>
          </div>
        </div>, document.body)}

      {selectedPrescription && createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-gray-900/80 p-4 backdrop-blur-md no-print">
          <div className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-gray-100 shadow-2xl min-w-0 min-h-0">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 md:px-6 py-3 md:py-4 flex-wrap gap-3">
              <div>
                <h3 className="text-sm font-black uppercase tracking-widest text-gray-800">{t('patient_records.modal.prescription_preview', 'Prescription Preview')}</h3>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{t('patient_records.modal.saved_prescription_sub', 'Saved doctor consultation prescription')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 md:gap-3">
                {/* Language Toggle Options */}
                <div className="flex items-center bg-gray-100 p-1 rounded-xl border border-gray-200 gap-1">
                  <button
                    type="button"
                    onClick={() => setPrescriptionLang('en')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold tracking-wider transition-all cursor-pointer ${
                      prescriptionLang === 'en'
                        ? 'bg-[#549E9E] text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/50'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrescriptionLang('hi')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold tracking-wider transition-all cursor-pointer ${
                      prescriptionLang === 'hi'
                        ? 'bg-[#549E9E] text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/50'
                    }`}
                  >
                    हिंदी (Hindi)
                  </button>
                </div>

                <button onClick={() => window.print()} className="flex items-center gap-2 rounded-xl bg-[#549E9E] px-6 py-2.5 text-xs font-black uppercase tracking-widest text-white hover:bg-[#458b8b]">
                  <Download size={16} /> {t('patient_records.modal.action.print', 'Print')}
                </button>
                <button onClick={() => {
                  setSelectedPrescription(null);
                  setPrintAfterPreviewLoad(false);
                }} className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-400 hover:bg-red-50 hover:text-red-500">
                  <X size={20} />
                </button>
              </div>
            </div>
            <PrescriptionPreviewPaper>
              <PrescriptionPrint consultation={selectedPrescription.consultation} appointment={selectedPrescription.appointment} lang={prescriptionLang} />
            </PrescriptionPreviewPaper>
          </div>
        </div>, document.body)}

      {(selectedPrescription || selectedAllVisits) && createPortal(
        <div className="print-only">
          {selectedAllVisits ? (
            <AllVisitsPrint patient={selectedAllVisits.patient} visits={selectedAllVisits.visits} lang={allVisitsLang} />
          ) : (
            selectedPrescription && <PrescriptionPrint consultation={selectedPrescription.consultation} appointment={selectedPrescription.appointment} lang={prescriptionLang} />
          )}
        </div>,
        document.body
      )}

      {selectedAllVisits && createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-gray-900/80 p-4 backdrop-blur-md no-print">
          <div className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-gray-100 shadow-2xl min-w-0 min-h-0">
            <div className="flex shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 md:px-6 py-3 md:py-4 flex-wrap gap-3">
              <div>
                <h3 className="text-sm font-black uppercase tracking-widest text-gray-800">
                  {selectedAllVisits.previewMode === 'medicine-purchase'
                    ? t('patient_records.modal.medicine_preview_title', 'Medicine Collection Preview')
                    : t('patient_records.modal.all_visits_preview_title', 'All Visits & Prescriptions Preview')}
                </h3>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                  {selectedAllVisits.previewMode === 'medicine-purchase'
                    ? t('patient_records.modal.medicine_preview_subtitle', 'Direct or repeat medicine record for {{name}}', { name: selectedAllVisits.patient.full_name })
                    : t('patient_records.modal.all_visits_preview_subtitle', 'Complete visit history for {{name}}', { name: selectedAllVisits.patient.full_name })}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 md:gap-3">
                {/* Language Toggle */}
                <div className="flex items-center bg-gray-100 p-1 rounded-xl border border-gray-200 gap-1">
                  <button
                    type="button"
                    onClick={() => setAllVisitsLang('en')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold tracking-wider transition-all cursor-pointer ${
                      allVisitsLang === 'en'
                        ? 'bg-[#549E9E] text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/50'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllVisitsLang('hi')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold tracking-wider transition-all cursor-pointer ${
                      allVisitsLang === 'hi'
                        ? 'bg-[#549E9E] text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/50'
                    }`}
                  >
                    हिंदी (Hindi)
                  </button>
                </div>

                <button onClick={() => window.print()} className="flex items-center gap-2 rounded-xl bg-[#549E9E] px-6 py-2.5 text-xs font-black uppercase tracking-widest text-white hover:bg-[#458b8b]">
                  <Download size={16} /> {selectedAllVisits.previewMode === 'medicine-purchase' ? t('patient_records.modal.action.print', 'Print') : t('patient_records.modal.print_all', 'Print All')}
                </button>
                <button onClick={() => {
                  setSelectedAllVisits(null);
                  setPrintAfterAllVisitsLoad(false);
                }} className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-400 hover:bg-red-50 hover:text-red-500">
                  <X size={20} />
                </button>
              </div>
            </div>
            <PrescriptionPreviewPaper>
              <AllVisitsPrint patient={selectedAllVisits.patient} visits={selectedAllVisits.visits} lang={allVisitsLang} />
            </PrescriptionPreviewPaper>
          </div>
        </div>, document.body)}

      <PatientManagementModals {...patientManagementModalProps} />
      {isDoctor && <RecentlyDeletedModal {...recentlyDeletedModalProps} />}
    </div>
  );
}
