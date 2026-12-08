import { isIndianAddress, postalInput, postalCodeValid } from '../utils/postalCode';
import CountryInput from './CountryInput';
import AddressSuggestionInput from './AddressSuggestionInput';
import { formatPatientRegistration } from '../utils/patientRegistration';
import { bookingBranchStatus, type BookingDateAvailability } from '../utils/bookingWeekdays';
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Clock, User, CheckCircle2, MapPin, ChevronDown, Phone, X, Smartphone, Download, Zap, Users, Lock, Mail, Stethoscope, Eye, EyeOff, Key, MessageSquare, Link2, Activity, ClipboardList, Calendar } from 'lucide-react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useLenisNestedScroll } from '../hooks/useLenisNestedScroll';
import { usePublicSeo } from '../hooks/usePublicSeo';
import { BOOKING_SEO } from '../seo/publicPages';
import { useNotifications } from '../context/NotificationContext';
import { getSocket } from '../services/socket';
import CustomDatePicker from './CustomDatePicker';
import ReCAPTCHA from 'react-google-recaptcha';
import { formatTimeTo12Hour } from '../utils/dateUtils';
import { calculateAgeYearsFromDob, formatAgeValue } from '../utils/ageDisplay';
import ScheduleRuleNotice from './ScheduleRuleNotice';
import ReceptionBookingAddress from './ReceptionBookingAddress';
import FamilyMemberMatchNotice, { type FamilyMemberMatchDetails, type FamilyMemberMatch } from './FamilyMemberMatchNotice';
import StateThemeDropdown from './StateThemeDropdown';
const BookingSourcePrompt = React.lazy(() => import('./BookingSourcePrompt'));
const RECAPTCHA_SITE_KEY = String(import.meta.env.VITE_RECAPTCHA_SITE_KEY || '');

if (!RECAPTCHA_SITE_KEY) {
  console.error(
    "reCAPTCHA VITE_RECAPTCHA_SITE_KEY is not defined. The reCAPTCHA widget will not load correctly."
  );
}

const getLocalDateString = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().split('T')[0];
};

const getLocalTimeString = () => {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
};


const CustomSelect = ({
  label,
  options,
  value,
  onChange,
  icon: Icon,
  noOptionsMessage,
  disabled
}: {
  label: string,
  options: { id: string | number, label: string, description?: string, disabled?: boolean }[],
  value: string | number,
  onChange: (val: any) => void,
  icon: any,
  noOptionsMessage?: string,
  disabled?: boolean
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(opt => opt.id === value);

  useEffect(() => {
    if (disabled) {
      setIsOpen(false);
      return;
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [disabled]);

  return (
    <div className="space-y-2 relative" ref={containerRef}>
      <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{label}</label>
      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`relative ${disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer group'}`}
      >
        <div className={`w-full bg-gray-50 border-none rounded-full py-3 pl-12 pr-12 transition-all outline-none text-[#6A6A50] font-medium flex items-center ${isOpen ? 'ring-2 ring-primary-teal/20 shadow-lg bg-white' : disabled ? '' : 'hover:bg-gray-100/50'}`}>
          <Icon size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${isOpen ? 'text-primary-teal' : 'text-gray-300'}`} />
          <span className="truncate">{selectedOption ? selectedOption.label : label}</span>
          <ChevronDown size={18} className={`absolute right-4 top-1/2 -translate-y-1/2 transition-transform duration-300 text-gray-300 ${isOpen ? 'rotate-180 text-primary-teal' : ''}`} />
        </div>

        <AnimatePresence>
          {isOpen && !disabled && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="absolute top-full left-0 right-0 mt-3 bg-white rounded-[30px] shadow-2xl border border-gray-100 overflow-hidden z-[100] py-2"
            >
              {options.length > 0 ? options.map((opt) => (
                <button
                  type="button"
                  disabled={opt.disabled}
                  aria-disabled={opt.disabled || undefined}
                  key={opt.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (opt.disabled) return;
                    onChange(opt.id);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-8 py-4 text-sm font-bold transition-all flex items-center justify-between group ${opt.disabled ? 'cursor-not-allowed bg-slate-50 text-slate-400' : value === opt.id ? 'bg-primary-teal text-white' : 'text-[#6A6A50] hover:bg-primary-teal/5 hover:text-primary-teal'}`}
                >
                  <div className="flex flex-col items-start gap-0.5">
                    <span className="leading-tight">{opt.label}</span>
                    {opt.description && (
                      <span className={`${opt.disabled ? 'text-xs text-slate-500' : 'text-[9px]'} font-medium leading-snug ${!opt.disabled && value === opt.id ? 'text-white/70' : ''}`}>
                        {opt.description}
                      </span>
                    )}
                  </div>
                  {value === opt.id && !opt.disabled && <CheckCircle2 size={14} className="text-white shrink-0 ml-2" />}
                </button>
              )) : (
                <div className="px-8 py-4 text-[10px] font-bold text-gray-400 italic uppercase tracking-widest text-center">
                  {noOptionsMessage || 'No options available'}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

const SegmentedOTPInput = ({
  length = 6,
  value,
  onChange,
  error
}: {
  length?: number,
  value: string,
  onChange: (val: string) => void,
  error?: string
}) => {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, '');
    if (!val) return;

    const newValue = value.split('');
    // Fill starting from current index
    const digits = val.split('');
    let currentIndex = index;

    for (const digit of digits) {
      if (currentIndex < length) {
        newValue[currentIndex] = digit;
        currentIndex++;
      }
    }

    onChange(newValue.join('').slice(0, length));

    // Move focus to the next empty input or last input
    const nextToFocus = Math.min(currentIndex, length - 1);
    inputRefs.current[nextToFocus]?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!value[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
      } else {
        const newValue = value.split('');
        newValue[index] = '';
        onChange(newValue.join(''));
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('Text').replace(/\D/g, '').slice(0, length);
    if (pastedData) {
      onChange(pastedData);
      // Focus the last digit or the first empty one
      const focusIdx = Math.min(pastedData.length, length - 1);
      inputRefs.current[focusIdx]?.focus();
    }
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="flex justify-center gap-2 lg:gap-3 w-full">
        {Array.from({ length }).map((_, i) => (
          <input
            key={i}
            ref={(el) => { inputRefs.current[i] = el; }}
            type="text"
            inputMode="numeric"
            pattern="\d*"
            autoComplete="one-time-code"
            maxLength={length} // Keep it long to allow pasting multiple digits
            value={value[i] || ''}
            onChange={(e) => handleChange(i, e)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={handlePaste}
            className={`w-10 h-12 lg:w-14 lg:h-16 text-center text-xl lg:text-2xl font-black border-2 transition-all outline-none 
              ${error ? 'border-red-100 bg-red-50/30 text-red-500' : 'bg-gray-50 border-gray-100 focus:border-primary-teal focus:bg-white text-primary-teal'}
              rounded-none shadow-sm`}
          />
        ))}
      </div>
      {error && <p className="text-[10px] text-red-500 font-bold uppercase tracking-widest text-center">{error}</p>}
    </div>
  );
};

const getSafeReturnPath = (from?: { pathname?: string; search?: string } | null) => {
  const pathname = String(from?.pathname || '');
  if (!pathname.startsWith('/') || pathname.startsWith('//') || pathname === '/login') {
    return null;
  }
  return `${pathname}${from?.search || ''}`;
};

const getPostAuthPath = (
  role?: string | null,
  roleCode?: string | null,
  from?: { pathname?: string; search?: string } | null,
) => {
  const rc = String(roleCode || '').toUpperCase();
  const rl = String(role || '').toLowerCase();
  if (rc === 'DOC' || rl === 'doc' || rl === 'doctor') {
    return '/doctor-portal';
  }
  if (rc === 'REC' || rc === 'MED' || ['receptionist', 'medical', 'rec', 'med'].includes(rl)) {
    return '/medical-welcome';
  }
  return getSafeReturnPath(from) || '/dashboard';
};

export default function Booking({ onBookingComplete }: { onBookingComplete?: () => void } = {}) {
  type ReceptionistPatientOption = {
    patient_id: number;
    patient_uuid: string;
    full_name: string;
    age?: number;
    date_of_birth?: string | null;
    age_display?: string | null;
    gender?: string;
    email?: string;
    mobile_no: string;
    address?: string | null;
    area_name?: string | null;
    ward_no?: string | null;
    vidhan_sabha?: string | null;
    state_name?: string | null; country_name?: string | null;
    city?: string | null;
    pincode?: string | null;
    description?: string;
    total_appointments?: number;
    last_appointment_date?: string | null;
  };
  type BookingTokenPlateItem = {
    token_number: number;
    visit_type_code: string;
    visit_type_label: string;
    short_label: string;
    duration_minutes: number;
    estimated_start_at: string;
    estimated_end_at: string;
    color_code: string;
    is_booked: boolean;
    is_selectable: boolean;
    selection_disabled_reason: string | null;
  };
  type BookingTokenPlateData = {
    treatment_name: string;
    selected_visit_type_code: string;
    selected_visit_type_supported: boolean;
    tokens: BookingTokenPlateItem[];
    slot?: {
      id?: number;
      slot_id?: number;
      branch_id?: number;
      slot_name: string;
      start_time?: string;
      end_time?: string;
      default_start_time?: string;
      default_end_time?: string;
      effective_start_time?: string;
      effective_end_time?: string;
      has_time_override?: boolean;
      has_override?: boolean;
      reason?: string | null;
    };
  };
  type OptionalHealthDetails = {
    oxygen_saturation: string;
    blood_pressure: string;
    patient_height: string;
    patient_weight: string;
    occupation: string;
    history_present_illness: string;
    history_past_illness: string;
    family_history: string;
    allergies_history: string;
    gynecological_history: string;
    personal_social_history: string;
    mental_mind_status: string;
  };

  const [phone, setPhone] = useState('');
  const [isLoginView, setIsLoginView] = useState(true);
  const [loginPhone, setLoginPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [showOtpField, setShowOtpField] = useState(false);
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');

  // reCAPTCHA
  const loginCaptchaRef = useRef<ReCAPTCHA>(null);
  const regCaptchaRef = useRef<ReCAPTCHA>(null);
  const [loginCaptchaToken, setLoginCaptchaToken] = useState<string | null>(null);
  const [regCaptchaToken, setRegCaptchaToken] = useState<string | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { login, isAuthenticated, isLoading, token, user, branchScope } = useAuth();
  usePublicSeo({
    enabled: !isAuthenticated && location.pathname !== '/login',
    title: BOOKING_SEO.title,
    description: BOOKING_SEO.description,
    path: BOOKING_SEO.path,
    image: BOOKING_SEO.image,
  });
  const { t, i18n } = useTranslation();
  const { addToast } = useNotifications();

  // Keep /login for auth screens and /booking for the appointment form.
  useEffect(() => {
    if (isLoading) return;
    if (window.location.pathname.startsWith('/cross-role')) return;

    const pathname = location.pathname;
    const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from || null;

    if (!isAuthenticated) {
      if (pathname === '/booking') {
        navigate('/login', { replace: true, state: { from: location } });
      }
      return;
    }

    if (pathname === '/login') {
      navigate(getPostAuthPath(user?.role, user?.role_code, from), { replace: true });
      return;
    }

    const rc = user?.role_code?.toUpperCase();
    const rl = user?.role?.toLowerCase();
    if (rc === 'DOC' || rl === 'doc' || rl === 'doctor') {
      navigate('/doctor-portal', { replace: true });
    } else if (rc === 'MED' || rl === 'med' || rl === 'medical') {
      navigate('/medical-welcome', { replace: true });
    }
  }, [isAuthenticated, isLoading, user, location.pathname, location.search, location.state, navigate, location]);

  const isReceptionist = user?.role_code === 'REC' ||
    user?.role?.toLowerCase() === 'rec' ||
    user?.role?.toLowerCase() === 'receptionist' ||
    window.location.pathname.startsWith('/cross-role/receptionist');
  const isDoctor = user?.role_code === 'DOC' || user?.role?.toLowerCase() === 'doc' || user?.role?.toLowerCase() === 'doctor';

  // Registration Fields
  const [regStep, setRegStep] = useState(1);
  const [regOtp, setRegOtp] = useState('');
  const [showRegOtpField, setShowRegOtpField] = useState(false);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAge, setRegAge] = useState('');
  const [regDateOfBirth, setRegDateOfBirth] = useState('');
  const [regGender, setRegGender] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regWardNo, setRegWardNo] = useState('');
  const [regVidhanSabha, setRegVidhanSabha] = useState('');
  const [regCountry, setRegCountry] = useState('India');
  const [regState, setRegState] = useState('');
  const [regPincode, setRegPincode] = useState('');
  const [regCity, setRegCity] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [otpSessionToken, setOtpSessionToken] = useState('');
  const [registrationToken, setRegistrationToken] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Appointment Booking Fields
  const [appointmentLocation, setAppointmentLocation] = useState<number | ''>('');

  useEffect(() => {
    if (isReceptionist && branchScope?.selected_branch_id) {
      setAppointmentLocation(prev => prev || branchScope.selected_branch_id as number);
    }
  }, [isReceptionist, branchScope?.selected_branch_id]);
  const [treatmentType, setTreatmentType] = useState<number | ''>('');
  const [appointmentDate, setAppointmentDate] = useState(getLocalDateString());
  const [timeSlot, setTimeSlot] = useState<number | ''>('');
  const [symptoms, setSymptoms] = useState('');
  const [isAppointmentSuccess, setIsAppointmentSuccess] = useState(false);
  const [isHealthDetailsOpen, setIsHealthDetailsOpen] = useState(false);
  const [sourceBookingId, setSourceBookingId] = useState<number | null>(null);
  const [healthDetailsTab, setHealthDetailsTab] = useState<'VITALS' | 'HISTORY'>('VITALS');
  const [healthDetails, setHealthDetails] = useState<OptionalHealthDetails>({
    oxygen_saturation: '',
    blood_pressure: '',
    patient_height: '',
    patient_weight: '',
    occupation: '',
    history_present_illness: '',
    history_past_illness: '',
    family_history: '',
    allergies_history: '',
    gynecological_history: '',
    personal_social_history: '',
    mental_mind_status: '',
  });
  const [patientIdSearch, setPatientIdSearch] = useState('');
  const [patientLookupError, setPatientLookupError] = useState('');
  const [patientFullName, setPatientFullName] = useState('');
  const [patientMobileNo, setPatientMobileNo] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientDateOfBirth, setPatientDateOfBirth] = useState('');
  const [patientGender, setPatientGender] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<ReceptionistPatientOption | null>(null);
  const [patientSearchResults, setPatientSearchResults] = useState<ReceptionistPatientOption[]>([]);
  const [isPatientLookupLoading, setIsPatientLookupLoading] = useState(false);
  const [showPatientSuggestions, setShowPatientSuggestions] = useState(false);
  const patientSuggestionsRef = useRef<HTMLDivElement>(null);
  const bindPatientSuggestionsScroll = useLenisNestedScroll();

  const [familyMembers, setFamilyMembers] = useState<any[]>([]);
  const [familyMatch, setFamilyMatch] = useState<FamilyMemberMatchDetails | null>(null);
  const familySaveInFlight = useRef(false);
  const familyAccountRef = useRef<number | undefined>(undefined);
  familyAccountRef.current = selectedPatient?.patient_id;
  const [bookedForType, setBookedForType] = useState<'SELF' | 'FAMILY_MEMBER'>('SELF');
  const [selectedFamilyMemberId, setSelectedFamilyMemberId] = useState<number | ''>('');
  const [selectedParentAppointmentId, setSelectedParentAppointmentId] = useState<number | ''>('');
  const [eligibleFollowUps, setEligibleFollowUps] = useState<any[]>([]);
  const [isEligibleFollowUpsLoading, setIsEligibleFollowUpsLoading] = useState(false);
  const [isAddingFamilyMember, setIsAddingFamilyMember] = useState(false);
  const [isFamilyMemberSaving, setIsFamilyMemberSaving] = useState(false);
  const [newFamilyMember, setNewFamilyMember] = useState({
    full_name: '',
    age: '',
    date_of_birth: '',
    gender: '',
    relationship: '',
    description: '',
  });


  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (patientSuggestionsRef.current && !patientSuggestionsRef.current.contains(event.target as Node)) {
        setShowPatientSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const [formData, setFormData] = useState<{
    branches: any[];
    treatments: any[];
    slots: any[];
    meta: any;
  } | null>(null);
  const [isDataLoading, setIsDataLoading] = useState(false);
  const [isAvailabilityLoading, setIsAvailabilityLoading] = useState(false);
  const [bookingAvailability, setBookingAvailability] = useState<{
    branch_id: number;
    appointment_date: string;
    booking_enabled: boolean;
    reason: string | null;
    source: string | null;
    leave?: {
      leave_id: number;
      leave_date: string;
      leave_reason: string | null;
    } | null;
    slot_time_overrides?: {
      id: number;
      fk_slot_id: number;
      override_start_time: string;
      override_end_time: string;
      default_start_time: string;
      default_end_time: string;
    }[];
  } | null>(null);
  const [dateAvailability, setDateAvailability] = useState<BookingDateAvailability | null>(null);
  const [dateAvailabilityError, setDateAvailabilityError] = useState('');
  const [dateAvailabilityReload, setDateAvailabilityReload] = useState(0);
  const [tokenPlate, setTokenPlate] = useState<BookingTokenPlateItem[]>([]);
  const [tokenPlateMeta, setTokenPlateMeta] = useState<BookingTokenPlateData | null>(null);
  const [selectedTokenNumber, setSelectedTokenNumber] = useState<number | ''>('');
  const [isTokenPlateLoading, setIsTokenPlateLoading] = useState(false);
  const [tokenPlateError, setTokenPlateError] = useState('');
  const [tokenPlateRefreshKey, setTokenPlateRefreshKey] = useState(0);
  const followUpTreatmentIds = formData?.meta?.follow_up_rules?.follow_up_treatment_ids || [];
  const isFollowUpVisitSelected = Boolean(treatmentType && followUpTreatmentIds.includes(Number(treatmentType)));
  const hasEligibleFollowUps = eligibleFollowUps.length > 0;
  const branchBookingStatus = bookingBranchStatus(dateAvailability, appointmentDate, appointmentLocation);
  const slotBookingStatus = branchBookingStatus?.slots.find(slot => Number(slot.slot_id) === Number(timeSlot));
  const scheduleClosed = branchBookingStatus?.booking_enabled === false || slotBookingStatus?.booking_enabled === false;
  const weekdayUnavailable = !isReceptionist && scheduleClosed;
  const dateAvailabilityPending = Boolean(isAuthenticated && dateAvailability?.appointment_date !== appointmentDate);
  const isDoctorUnavailable = !isReceptionist && (bookingAvailability?.booking_enabled === false || scheduleClosed);
  const receptionScheduleException = isReceptionist && (scheduleClosed || bookingAvailability?.booking_enabled === false);
  const receptionScheduleReason = slotBookingStatus?.reason || branchBookingStatus?.reason || bookingAvailability?.reason;
  const selectedTreatment = useMemo(
    () => (formData?.treatments || []).find((item: any) => Number(item.id) === Number(treatmentType)) || null,
    [formData?.treatments, treatmentType]
  );
  const selectedTreatmentVisitType = selectedTreatment?.visit_type_code || null;
  const isPatientSelfBooking = Boolean(
    user
    && !isReceptionist
    && (user.role_code?.toUpperCase() === 'PAT' || user.role?.toLowerCase() === 'patient')
  );
  // Temporarily hide patient-entered health details during booking.
  const showBookingHealthDetails = isPatientSelfBooking && false;
  const completedVitalsCount = [
    healthDetails.oxygen_saturation,
    healthDetails.blood_pressure,
    healthDetails.patient_height,
    healthDetails.patient_weight,
  ].filter((value) => value.trim()).length;
  const completedHistoryCount = [
    healthDetails.occupation,
    healthDetails.history_present_illness,
    healthDetails.history_past_illness,
    healthDetails.family_history,
    healthDetails.allergies_history,
    healthDetails.gynecological_history,
    healthDetails.personal_social_history,
    healthDetails.mental_mind_status,
  ].filter((value) => value.trim()).length;
  const hasOptionalHealthDetails = completedVitalsCount + completedHistoryCount > 0;

  const updateHealthDetail = (field: keyof OptionalHealthDetails, value: string) => {
    setHealthDetails((current) => ({ ...current, [field]: value }));
  };
  const shouldUseTokenPlate = Boolean(
    appointmentLocation
    && treatmentType
    && appointmentDate
    && timeSlot
    && selectedTreatmentVisitType
    && selectedTreatmentVisitType !== 'OTHER'
    && !isDoctorUnavailable
  );
  const todayStr = getLocalDateString();
  const isToday = appointmentDate === todayStr;
  const isPastDate = appointmentDate < todayStr;
  const currentTimeStr = isToday ? getLocalTimeString() : '';

  const patientFollowUpBookingMessage = 'Only doctor-advised follow-up visits can be booked here.';
  const followUpNoOptionsMessage = isEligibleFollowUpsLoading
    ? 'Loading eligible follow-ups...'
    : isReceptionist
      ? 'No eligible follow-up found. Reception can still continue with direct booking.'
      : patientFollowUpBookingMessage;

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !appointmentLocation || !timeSlot || !appointmentDate) return;

    const subscription = {
      branch_id: Number(appointmentLocation),
      slot_id: Number(timeSlot),
      appointment_date: appointmentDate,
    };
    const handleQueueUpdate = (payload: any) => {
      const matchesDate = String(payload?.appointment_date || '').split(/[ T]/)[0] === appointmentDate;
      const matchesSlot = (payload?.groups || []).some(
        (group: any) => Number(group.branch_id) === Number(appointmentLocation)
          && Number(group.slot_id) === Number(timeSlot)
      );
      if (matchesDate && matchesSlot) {
        setTokenPlateRefreshKey((value) => value + 1);
      }
    };

    socket.emit('live-queue.subscribe', subscription);
    socket.on('queue-updated', handleQueueUpdate);

    return () => {
      socket.off('queue-updated', handleQueueUpdate);
      socket.emit('live-queue.unsubscribe', subscription);
    };
  }, [appointmentLocation, timeSlot, appointmentDate]);

  useEffect(() => {
    if (isAuthenticated && user) {
      // Only fetch form data for roles that can book appointments
      const rc = user.role_code?.toUpperCase();
      const rl = user.role?.toLowerCase();
      const isPatientOrReceptionist = rc === 'PAT' || rl === 'patient' || rc === 'REC' || rl === 'rec' || rl === 'receptionist' || isReceptionist;

      if (!isPatientOrReceptionist) return;

      const fetchFormData = async () => {
        setIsDataLoading(true);
        try {
          const isRec = rc === 'REC' || rl === 'rec' || rl === 'receptionist' || isReceptionist;
          const endpoint = isRec ? '/api/v1/receptionist/booking-form-data' : '/api/v1/appointments/form-data';

          const response = await fetch(endpoint, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          });
          const result = await response.json();
          if (result.success) {
            setFormData(result.data);
          }
        } catch (error) {
          console.error('Error fetching appointment form data:', error);
        } finally {
          setIsDataLoading(false);
        }
      };
      fetchFormData();

      if (rc === 'PAT' || rl === 'patient') {
        const fetchFamilyMembers = async () => {
          try {
            const response = await fetch('/api/v1/family-members?include_inactive=0', {
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            });
            const result = await response.json();
            if (result.success && Array.isArray(result.data)) {
              setFamilyMembers(result.data.filter((m: any) => m.is_active === 1));
            }
          } catch (error) {
            console.error('Error fetching patient family members:', error);
          }
        };
        fetchFamilyMembers();
      }
    }
  }, [isAuthenticated, user, token, isReceptionist, appointmentLocation]);

  useEffect(() => {
    if (!formData) return;

    const followUpParentParam = searchParams.get('followup_parent_appointment_id');
    const followUpFamilyMemberParam = searchParams.get('followup_family_member_id');
    const followUpTreatmentId = formData?.meta?.follow_up_rules?.follow_up_treatment_ids?.[0];

    if ((followUpParentParam || followUpFamilyMemberParam) && followUpTreatmentId && !treatmentType) {
      setTreatmentType(followUpTreatmentId);
    }

    if (followUpFamilyMemberParam) {
      const parsedFamilyMemberId = Number(followUpFamilyMemberParam);
      if (Number.isInteger(parsedFamilyMemberId) && parsedFamilyMemberId > 0) {
        setBookedForType('FAMILY_MEMBER');
        setSelectedFamilyMemberId(parsedFamilyMemberId);
      }
    }

    if (followUpParentParam) {
      const parsedParentId = Number(followUpParentParam);
      if (Number.isInteger(parsedParentId) && parsedParentId > 0) {
        setSelectedParentAppointmentId(parsedParentId);
      }
    }
  }, [formData, searchParams]);

  useEffect(() => {
    const refresh = () => setDateAvailabilityReload(value => value + 1);
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    const controller = new AbortController();
    setDateAvailability(null); setDateAvailabilityError('');
    fetch(`/api/v1/public/booking-date-availability?date=${encodeURIComponent(appointmentDate)}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => { const result = await response.json(); if (!response.ok || !result.success) throw new Error(result.message || 'Unable to check booking days.'); return result.data; })
      .then(data => {
        if (controller.signal.aborted) return;
        setDateAvailability(data);
        setErrors(previous => {
          if (previous.appointment !== 'Please wait while booking availability is checked.') return previous;
          const next = { ...previous };
          delete next.appointment;
          return next;
        });
      })
      .catch(err => { if (!controller.signal.aborted) setDateAvailabilityError(err.message || 'Unable to check booking days.'); });
    return () => controller.abort();
  }, [isAuthenticated, appointmentDate, dateAvailabilityReload]);

  useEffect(() => {
    if (dateAvailability?.appointment_date !== appointmentDate) return;
    if (weekdayUnavailable) { setTimeSlot(''); setSelectedTokenNumber(''); }
  }, [appointmentDate, dateAvailability, weekdayUnavailable]);

  useEffect(() => {
    if (!appointmentLocation || !appointmentDate) {
      setBookingAvailability(null);
      setIsAvailabilityLoading(false);
      return;
    }

    const controller = new AbortController();
    const fetchAvailability = async () => {
      setIsAvailabilityLoading(true);
      try {
        const query = new URLSearchParams({
          branch_id: String(appointmentLocation),
          date: appointmentDate,
        });

        const response = await fetch(`/api/v1/public/doctor-booking-availability?${query.toString()}`, {
          signal: controller.signal,
        });
        const result = await response.json();

        if (result.success && result.data) {
          setBookingAvailability(result.data);
          if (!isReceptionist && result.data.booking_enabled === false) {
            setTimeSlot('');
          }
        } else {
          setBookingAvailability(null);
        }
      } catch (error: any) {
        if (error?.name === 'AbortError') {
          return;
        }
        setBookingAvailability(null);
      } finally {
        if (!controller.signal.aborted) setIsAvailabilityLoading(false);
      }
    };

    fetchAvailability();

    return () => controller.abort();
  }, [appointmentLocation, appointmentDate, dateAvailabilityReload, isReceptionist]);

  useEffect(() => {
    if (!appointmentLocation || !treatmentType || !appointmentDate || !timeSlot || isDoctorUnavailable) {
      setTokenPlate([]);
      setTokenPlateMeta(null);
      setSelectedTokenNumber('');
      setTokenPlateError('');
      setIsTokenPlateLoading(false);
      return;
    }

    if (!selectedTreatmentVisitType || selectedTreatmentVisitType === 'OTHER') {
      setTokenPlate([]);
      setTokenPlateMeta(null);
      setSelectedTokenNumber('');
      setTokenPlateError('');
      setIsTokenPlateLoading(false);
      return;
    }

    const controller = new AbortController();
    const fetchTokenPlate = async () => {
      setIsTokenPlateLoading(true);
      setTokenPlateError('');
      try {
        const query = new URLSearchParams({
          branch_id: String(appointmentLocation),
          treatment_id: String(treatmentType),
          slot_id: String(timeSlot),
          appointment_date: appointmentDate,
        });
        const endpoint = isReceptionist
          ? '/api/v1/receptionist/token-plate'
          : '/api/v1/appointments/token-plate';
        const response = await fetch(`${endpoint}?${query.toString()}`, {
          signal: controller.signal,
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        const result = await response.json();

        if (!controller.signal.aborted && result.success && result.data) {
          const tokens = Array.isArray(result.data.tokens) ? result.data.tokens : [];
          setTokenPlate(tokens);
          setTokenPlateMeta(result.data);
          setSelectedTokenNumber((previousValue) =>
            tokens.some((item: BookingTokenPlateItem) => item.token_number === previousValue && item.is_selectable)
              ? previousValue
              : ''
          );
        } else if (!controller.signal.aborted) {
          setTokenPlate([]);
          setTokenPlateMeta(null);
          setSelectedTokenNumber('');
          setTokenPlateError(result.message || 'Failed to load token plate.');
        }
      } catch (error: any) {
        if (error?.name === 'AbortError') {
          return;
        }
        setTokenPlate([]);
        setTokenPlateMeta(null);
        setSelectedTokenNumber('');
        setTokenPlateError('Unable to load token grid right now.');
      } finally {
        if (!controller.signal.aborted) {
          setIsTokenPlateLoading(false);
        }
      }
    };

    fetchTokenPlate();

    return () => controller.abort();
  }, [
    appointmentLocation,
    treatmentType,
    appointmentDate,
    timeSlot,
    isDoctorUnavailable,
    isReceptionist,
    token,
    selectedTreatmentVisitType,
    tokenPlateRefreshKey,
  ]);

  const fetchReceptionistPatientFamilyMembers = async (patientId: number) => {
    try {
      const response = await fetch(`/api/v1/receptionist/patients/${patientId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const result = await response.json();
      if (result.success && result.data) {
        const activeMembers = result.data.family_members?.filter((m: any) => m.is_active === 1) || [];
        setFamilyMembers(activeMembers);
        return activeMembers;
      }
    } catch (error) {
      console.error('Error fetching selected patient family members:', error);
    }

    return [];
  };

  useEffect(() => {
    if (isReceptionist && token && selectedPatient?.patient_id) {
      fetchReceptionistPatientFamilyMembers(selectedPatient.patient_id);
    } else {
      if (isReceptionist) {
        setFamilyMembers([]);
      }
    }
    setBookedForType('SELF');
    setSelectedFamilyMemberId('');
    setIsAddingFamilyMember(false);
    setNewFamilyMember({
      full_name: '',
      age: '',
      date_of_birth: '',
      gender: '',
      relationship: '',
      description: '',
    });
  }, [selectedPatient, isReceptionist, token]);

  const fetchEligibleFollowUps = async () => {
    if (!token || !isFollowUpVisitSelected) {
      setEligibleFollowUps([]);
      setIsEligibleFollowUpsLoading(false);
      return;
    }

    if (isReceptionist && !selectedPatient?.patient_id) {
      setEligibleFollowUps([]);
      setSelectedParentAppointmentId('');
      setIsEligibleFollowUpsLoading(false);
      return;
    }

    if (bookedForType === 'FAMILY_MEMBER' && !selectedFamilyMemberId) {
      setEligibleFollowUps([]);
      setSelectedParentAppointmentId('');
      setIsEligibleFollowUpsLoading(false);
      return;
    }

    setIsEligibleFollowUpsLoading(true);
    try {
      const params = new URLSearchParams();
      if (isReceptionist && selectedPatient?.patient_id) {
        params.set('patient_id', String(selectedPatient.patient_id));
      }
      if (bookedForType === 'FAMILY_MEMBER' && selectedFamilyMemberId) {
        params.set('family_member_id', String(selectedFamilyMemberId));
      } else if (bookedForType === 'SELF') {
        params.set('family_member_id', 'null');
      }

      const response = await fetch(`/api/v1/appointments/eligible-followups?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      const result = await response.json();
      if (result.success) {
        const items = Array.isArray(result.data) ? result.data : [];
        setEligibleFollowUps(items);
        setSelectedParentAppointmentId((prev) => {
          if (prev && items.some((item: any) => Number(item.parent_appointment_id) === Number(prev))) {
            return prev;
          }
          return items[0]?.parent_appointment_id || '';
        });
      } else {
        setEligibleFollowUps([]);
        setSelectedParentAppointmentId('');
      }
    } catch (error) {
      console.error('Error fetching eligible follow-ups:', error);
      setEligibleFollowUps([]);
      setSelectedParentAppointmentId('');
    } finally {
      setIsEligibleFollowUpsLoading(false);
    }
  };

  useEffect(() => {
    fetchEligibleFollowUps();
  }, [token, isFollowUpVisitSelected, bookedForType, selectedFamilyMemberId, selectedPatient?.patient_id]);

  useEffect(() => {
    if (!isFollowUpVisitSelected) {
      setEligibleFollowUps([]);
      setSelectedParentAppointmentId('');
      setIsEligibleFollowUpsLoading(false);
    }
  }, [isFollowUpVisitSelected]);

  useEffect(() => {
    if (!isReceptionist || !token) {
      setIsPatientLookupLoading(false);
      setPatientSearchResults([]);
      setShowPatientSuggestions(false);
      setSelectedPatient(null);
      return;
    }

    const trimmedName = patientFullName.trim();
    const trimmedMobile = patientMobileNo.trim();
    setPatientLookupError('');
    const idSearch = patientIdSearch.trim();
    const searchValue = idSearch || (trimmedMobile.length >= 3 ? trimmedMobile : trimmedName);

    if (selectedPatient) {
      setIsPatientLookupLoading(false);
      setPatientSearchResults([]);
      setShowPatientSuggestions(false);
      return;
    }

    if (searchValue.length < (idSearch ? 1 : 2)) {
      setIsPatientLookupLoading(false);
      setPatientSearchResults([]);
      setShowPatientSuggestions(false);
      return;
    }

    const controller = new AbortController();
    setPatientSearchResults([]);
    setPatientLookupError('');
    setIsPatientLookupLoading(true);
    const timeoutId = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/v1/receptionist/booking-patients?search=${encodeURIComponent(searchValue)}${idSearch ? '&search_by=id' : ''}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Unable to search patients. Please retry.');
        if (!controller.signal.aborted) {
          const patients: ReceptionistPatientOption[] = Array.isArray(result.data) ? result.data : [];
          setPatientSearchResults(patients);
          setShowPatientSuggestions(true);
        }
      } catch (error: any) {
        if (error?.name !== 'AbortError') {
          setPatientSearchResults([]);
          setPatientLookupError('Patient search failed. Please retry before booking.');
          setShowPatientSuggestions(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsPatientLookupLoading(false);
        }
      }
    }, 300);

    return () => {
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, [isReceptionist, token, patientIdSearch, patientFullName, patientMobileNo, selectedPatient]);

  // Validation States
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  // Forgot Password States
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotOtpToken, setForgotOtpToken] = useState('');
  const [forgotResetToken, setForgotResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showForgotSuccess, setShowForgotSuccess] = useState(false);

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};

    if (!regName.trim()) newErrors.name = t('booking.errors.name_req');

    if (!phone) {
      newErrors.phone = t('booking.errors.phone_req');
    } else if (!/^[6-9]\d{9}$/.test(phone)) {
      newErrors.phone = t('booking.errors.phone_inv');
    }

    if (regEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail)) {
      newErrors.email = t('booking.errors.email_inv');
    }

    if (!regAge && !regDateOfBirth) {
      newErrors.age = t('booking.errors.age_req');
    } else if (!regDateOfBirth && (parseInt(regAge) <= 0 || parseInt(regAge) > 120)) {
      newErrors.age = t('booking.errors.age_inv');
    }

    if (!regGender) newErrors.gender = t('booking.errors.gender_req');

    if (!regAddress.trim()) newErrors.address = 'Area / Mohalla / Colony is required';

    if (!regState.trim()) newErrors.state = 'State is required';

    if (regPincode.trim() && !postalCodeValid(regPincode.trim(), regCountry)) {
      newErrors.pincode = isIndianAddress(regCountry) ? 'Pincode must be 6 digits' : 'Enter a valid postal code (up to 20 letters, digits, spaces or hyphens).';
    }

    if (!regCity.trim()) newErrors.city = 'City is required';

    if (!regPassword) {
      newErrors.password = t('booking.errors.pass_req');
    } else if (regPassword.length < 8) {
      newErrors.password = t('booking.errors.pass_min');
    }

    if (!regConfirmPassword) {
      newErrors.confirmPassword = t('booking.errors.confirm_pass_req');
    } else if (regPassword !== regConfirmPassword) {
      newErrors.confirmPassword = t('booking.errors.pass_mismatch');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const isPhoneValid = phone.length === 10 && /^[6-9]\d{9}$/.test(phone);

  const [showSuccess, setShowSuccess] = useState(false);

  const handleRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regStep === 1) {
      if (!showRegOtpField) {
        if (isPhoneValid) {
          setIsSubmitting(true);
          try {
            console.log('--- Requesting OTP ---');
            console.log('URL: /api/v1/auth/register/otp/request');
            console.log('Body:', { mobile_no: phone });

            const response = await fetch('/api/v1/auth/register/otp/request', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ mobile_no: phone, captcha_token: regCaptchaToken }),
            });
            const result = await response.json();
            console.log('Response:', result);

            if (result.success) {
              setOtpSessionToken(result.data.otp_session_token);
              setShowRegOtpField(true);
            } else {
              setErrors({ phone: result.message || 'Failed to send OTP' });
            }
          } catch (error) {
            console.error('Error requesting OTP:', error);
            setErrors({ phone: 'Network error. Please try again.' });
          } finally {
            setIsSubmitting(false);
            regCaptchaRef.current?.reset();
            setRegCaptchaToken(null);
          }
        }
      } else {
        if (regOtp.length === 6) {
          setIsSubmitting(true);
          try {
            console.log('--- Verifying OTP ---');
            console.log('URL: /api/v1/auth/register/otp/verify');
            console.log('Body:', { mobile_no: phone, otp: regOtp, otp_session_token: otpSessionToken });

            const response = await fetch('/api/v1/auth/register/otp/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                mobile_no: phone,
                otp: regOtp,
                otp_session_token: otpSessionToken
              }),
            });
            const result = await response.json();
            console.log('Response:', result);

            if (result.success) {
              setRegistrationToken(result.data.registration_token);
              setRegStep(2);
            } else {
              setErrors({ otp: result.message || 'Invalid OTP' });
            }
          } catch (error) {
            console.error('Error verifying OTP:', error);
            setErrors({ otp: 'Network error. Please try again.' });
          } finally {
            setIsSubmitting(false);
          }
        }
      }
    } else {
      if (validateForm()) {
        setIsSubmitting(true);
        try {
          const payload = {
            full_name: regName,
            age: regDateOfBirth ? calculateAgeYearsFromDob(regDateOfBirth) : parseInt(regAge),
            date_of_birth: regDateOfBirth || null,
            gender: regGender.toLowerCase(),
            email: regEmail || undefined,
            mobile_no: phone,
            password: regPassword,
            address: regAddress || undefined,
            ward_no: regWardNo || undefined,
            vidhan_sabha: regVidhanSabha || undefined,
           country_name: regCountry.trim() || null,
            state_name: regState.trim() || undefined,
            pincode: regPincode || undefined,
            city: regCity || undefined,
            registration_token: registrationToken,
            captcha_token: regCaptchaToken
          };

          console.log('--- Completing Registration ---');
          console.log('URL: /api/v1/auth/register');
          console.log('Body:', payload);

          const response = await fetch('/api/v1/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const result = await response.json();
          console.log('Response:', result);

          if (result.success) {
            const patientData = result.data.patient;
            login({
              id: ['PAT', 'patient'].includes(patientData.role_code || patientData.role || 'patient') ? String(patientData.id) : patientData.uuid,
              uuid: patientData.uuid,
              name: patientData.full_name,
              phone: patientData.mobile_no,
              role: 'patient'
            }, result.data.token, result.data.branch_scope || null);

            const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from || null;
            setShowSuccess(true);
            setTimeout(() => {
              setShowSuccess(false);
              navigate(getPostAuthPath('patient', 'PAT', from), { replace: true });
            }, 2000);
          } else {
            setErrors({ general: result.message || 'Registration failed' });
          }
        } catch (error) {
          console.error('Error completing registration:', error);
          setErrors({ general: 'Network error. Please try again.' });
        } finally {
          setIsSubmitting(false);
        }
      }
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (loginMethod === 'password') {
      if (loginPhone.length === 10 && loginPassword) {
        setIsSubmitting(true);
        try {
          console.log('--- Logging in with Password ---');
          console.log('URL: /api/v1/auth/login');
          console.log('Body:', { mobile_no: loginPhone, password: loginPassword });

          const response = await fetch('/api/v1/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mobile_no: loginPhone,
              password: loginPassword,
              captcha_token: loginCaptchaToken
            }),
          });
          const result = await response.json();
          console.log('Response:', result);

          if (result.success) {
            const patientData = result.data.patient;
            const pwRole = patientData.role;
            const pwRoleCode = patientData.role_code;
            login({
              id: ['PAT', 'patient'].includes(patientData.role_code || patientData.role || 'patient') ? String(patientData.id) : patientData.uuid,
              uuid: patientData.uuid,
              name: patientData.full_name,
              phone: patientData.mobile_no,
              role: pwRole,
              role_code: pwRoleCode,
              has_cross_module_access: patientData.has_cross_module_access !== undefined ? patientData.has_cross_module_access : result.data.has_cross_module_access,
              can_access_reception_module: patientData.can_access_reception_module !== undefined ? patientData.can_access_reception_module : result.data.can_access_reception_module,
              can_access_medical_module: patientData.can_access_medical_module !== undefined ? patientData.can_access_medical_module : result.data.can_access_medical_module
            }, result.data.token, result.data.branch_scope || null);

            const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from || null;
            navigate(getPostAuthPath(pwRole, pwRoleCode, from), { replace: true });
          } else {
            setErrors({ loginPassword: result.message || 'Invalid credentials' });
          }
        } catch (error) {
          console.error('Error logging in with password:', error);
          setErrors({ loginPassword: 'Network error. Please try again.' });
        } finally {
          setIsSubmitting(false);
          loginCaptchaRef.current?.reset();
          setLoginCaptchaToken(null);
        }
      }
    } else {
      // OTP Logic
      if (!showOtpField) {
        if (loginPhone.length === 10) {
          setIsSubmitting(true);
          try {
            console.log('--- Requesting Login OTP ---');
            console.log('URL: /api/v1/auth/login/otp/request');
            console.log('Body:', { mobile_no: loginPhone });

            const response = await fetch('/api/v1/auth/login/otp/request', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ mobile_no: loginPhone, captcha_token: loginCaptchaToken }),
            });
            const contentType = response.headers.get('content-type') || '';
            let result;

            if (contentType.toLowerCase().includes('application/json')) {
              result = await response.json();
            } else {
              const rawResponse = (await response.text()).slice(0, 200);
              throw new Error(`Unexpected non-JSON response: ${response.status} ${rawResponse}`);
            }
            console.log('Response:', result);

            if (result.success) {
              setShowOtpField(true);
            } else {
              setErrors({ loginPhone: result.message || 'Failed to send OTP' });
            }
          } catch (error) {
            console.error('Error requesting login OTP:', error);
            setErrors({ loginPhone: 'Network error. Please try again.' });
          } finally {
            setIsSubmitting(false);
            loginCaptchaRef.current?.reset();
            setLoginCaptchaToken(null);
          }
        }
      } else {
        if (otp.length === 6) {
          setIsSubmitting(true);
          try {
            console.log('--- Verifying Login OTP ---');
            console.log('URL: /api/v1/auth/login/otp/verify');
            console.log('Body:', { mobile_no: loginPhone, otp: otp });

            const response = await fetch('/api/v1/auth/login/otp/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                mobile_no: loginPhone,
                otp: otp
              }),
            });
            const result = await response.json();
            console.log('Response:', result);

            if (result.success) {
              const patientData = result.data.patient;
              const userRole = patientData.role;
              const userRoleCode = patientData.role_code;

              login({
                id: ['PAT', 'patient'].includes(patientData.role_code || patientData.role || 'patient') ? String(patientData.id) : patientData.uuid,
                uuid: patientData.uuid,
                name: patientData.full_name,
                phone: patientData.mobile_no,
                role: userRole,
                role_code: userRoleCode,
                has_cross_module_access: patientData.has_cross_module_access !== undefined ? patientData.has_cross_module_access : result.data.has_cross_module_access,
                can_access_reception_module: patientData.can_access_reception_module !== undefined ? patientData.can_access_reception_module : result.data.can_access_reception_module,
                can_access_medical_module: patientData.can_access_medical_module !== undefined ? patientData.can_access_medical_module : result.data.can_access_medical_module
              }, result.data.token, result.data.branch_scope || null);

              const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from || null;
              navigate(getPostAuthPath(userRole, userRoleCode, from), { replace: true });
            } else {
              setErrors({ loginOtp: result.message || 'Invalid OTP' });
            }
          } catch (error) {
            console.error('Error verifying login OTP:', error);
            setErrors({ loginOtp: 'Network error. Please try again.' });
          } finally {
            setIsSubmitting(false);
          }
        }
      }
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrors({});

    try {
      if (forgotStep === 1) {
        // Request OTP
        const response = await fetch('/api/v1/auth/password/forgot/request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mobile_no: forgotPhone })
        });
        const result = await response.json();
        if (result.success) {
          setForgotOtpToken(result.data.otp_session_token);
          setForgotStep(2);
        } else {
          setErrors({ forgotPhone: result.message || 'Error requesting OTP' });
        }
      } else if (forgotStep === 2) {
        // Verify OTP
        const response = await fetch('/api/v1/auth/password/forgot/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mobile_no: forgotPhone,
            otp: forgotOtp,
            otp_session_token: forgotOtpToken
          })
        });
        const result = await response.json();
        if (result.success) {
          setForgotResetToken(result.data.reset_token);
          setForgotStep(3);
        } else {
          setErrors({ forgotOtp: result.message || 'Invalid OTP' });
        }
      } else if (forgotStep === 3) {
        // Reset Password
        if (newPassword !== confirmNewPassword) {
          setErrors({ confirmNewPassword: t('forgot_password.errors.pass_mismatch') });
          setIsSubmitting(false);
          return;
        }

        const response = await fetch('/api/v1/auth/password/forgot/reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mobile_no: forgotPhone,
            new_password: newPassword,
            reset_token: forgotResetToken
          })
        });
        const result = await response.json();
        if (result.success) {
          setShowForgotSuccess(true);
          setTimeout(() => {
            setShowForgotSuccess(false);
            setIsForgotPassword(false);
            setForgotStep(1);
            // Reset fields
            setForgotPhone('');
            setForgotOtp('');
            setNewPassword('');
            setConfirmNewPassword('');
          }, 3000);
        } else {
          setErrors({ general: result.message || 'Error resetting password' });
        }
      }
    } catch (error) {
      console.error('Forgot password error:', error);
      setErrors({ general: 'Network error. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => { setFamilyMatch(null); }, [newFamilyMember, selectedPatient?.patient_id]);

  const useExistingFamilyMember = async (member: FamilyMemberMatch) => {
    if (!selectedPatient?.patient_id || !Number(member.is_active)) return;
    const patientId = selectedPatient.patient_id;
    const members = await fetchReceptionistPatientFamilyMembers(patientId);
    if (familyAccountRef.current !== patientId) return;
    if (!members.some((item: any) => Number(item.family_member_id) === Number(member.family_member_id))) {
      setErrors({ appointment: 'This member is no longer available. Reload the patient and try again.' });
      return;
    }
    setBookedForType('FAMILY_MEMBER');
    setSelectedFamilyMemberId(member.family_member_id);
    setIsAddingFamilyMember(false);
    setFamilyMatch(null);
    setErrors({});
  };

  const handleCreateFamilyMemberForReceptionist = async (confirmationToken?: string) => {
    if (familySaveInFlight.current) return;
    if (!selectedPatient?.patient_id) {
      setErrors({ appointment: 'Select an existing patient before adding a family member.' });
      return;
    }

    const fullName = newFamilyMember.full_name.trim();
    const relationship = newFamilyMember.relationship.trim();
    const parsedAge = newFamilyMember.date_of_birth ? calculateAgeYearsFromDob(newFamilyMember.date_of_birth) : Number(newFamilyMember.age);
    const gender = newFamilyMember.gender.trim().toLowerCase();

    if (!fullName || !relationship || (!newFamilyMember.age && !newFamilyMember.date_of_birth) || !gender) {
      setErrors({ appointment: 'Family member name, relationship, age or date of birth and gender are required.' });
      return;
    }

    if (parsedAge === null || !Number.isInteger(parsedAge) || parsedAge < 0 || parsedAge > 120 || (!newFamilyMember.date_of_birth && parsedAge < 1)) {
      setErrors({ appointment: 'Family member age must be between 1 and 120.' });
      return;
    }

    if (!['male', 'female', 'other'].includes(gender)) {
      setErrors({ appointment: 'Please select a valid family member gender.' });
      return;
    }

    familySaveInFlight.current = true;
    setIsFamilyMemberSaving(true);
    setErrors({});
    const patientId = selectedPatient.patient_id;

    try {
      const response = await fetch(`/api/v1/receptionist/patients/${selectedPatient.patient_id}/family-members`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          full_name: fullName,
          relationship,
          age: parsedAge,
          date_of_birth: newFamilyMember.date_of_birth || null,
          gender,
          description: newFamilyMember.description.trim() || null,
          duplicate_confirmation_token: confirmationToken,
        }),
      });

      const result = await response.json();
      if (familyAccountRef.current !== patientId) return;
      if (!result.success) {
        if (result.details?.code === 'FAMILY_MEMBER_MATCH') {
          setFamilyMatch(result.details);
          return;
        }
        setErrors({ appointment: result.message || 'Failed to add family member.' });
        return;
      }

      const activeMembers = await fetchReceptionistPatientFamilyMembers(selectedPatient.patient_id);
      if (familyAccountRef.current !== patientId) return;
      const createdMemberId = result.data?.family_member_id;

      setNewFamilyMember({
        full_name: '',
        age: '',
        date_of_birth: '',
        gender: '',
        relationship: '',
        description: '',
      });
      setIsAddingFamilyMember(false);
      setBookedForType('FAMILY_MEMBER');
      setSelectedFamilyMemberId(createdMemberId || activeMembers[0]?.family_member_id || '');
    } catch (error) {
      console.error('Error creating family member:', error);
      setErrors({ appointment: 'Network error adding family member. Please try again.' });
    } finally {
      familySaveInFlight.current = false;
      setIsFamilyMemberSaving(false);
    }
  };

  const [addressValidationRequest, setAddressValidationRequest] = useState(0);

  const finishAppointmentBooking = () => {
    setSourceBookingId(null);
    setIsAppointmentSuccess(false);
    if (onBookingComplete) { onBookingComplete(); return; }
    navigate(isReceptionist
      ? (window.location.pathname.startsWith('/cross-role/receptionist') ? '/cross-role/receptionist' : '/medical-welcome')
      : isDoctor ? '/doctor-portal' : '/my-appointments');
  };

  const handleAppointmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasArea = Boolean(selectedPatient?.area_name?.trim() || selectedPatient?.address?.trim());
    const hasCity = Boolean(selectedPatient?.city?.trim());
    const hasState = Boolean(selectedPatient?.state_name?.trim());
    if (isReceptionist && selectedPatient && (!hasState || !hasArea || !hasCity)) {
      setAddressValidationRequest(value => value + 1);
      const missing = [];
      if (!hasArea) missing.push('Area / Mohalla / Colony');
      if (!hasCity) missing.push('City');
      if (!hasState) missing.push('State');
      setErrors({ appointment: `Please save ${missing.join(', ')} in the patient address before booking.` });
      return;
    }

    const isPatient = user?.role === 'patient' || user?.role_code === 'PAT';
    if (isPatient && (!user?.state_name?.trim() || !user?.city?.trim() || !(user?.area_name?.trim() || user?.address?.trim()))) {
      const missing = [];
      if (!(user?.area_name?.trim() || user?.address?.trim())) missing.push('Area / Mohalla / Colony');
      if (!user?.city?.trim()) missing.push('City');
      if (!user?.state_name?.trim()) missing.push('State');
      setErrors({ appointment: `Please update your profile with ${missing.join(', ')} before booking.` });
      return;
    }

    if (isFamilyMemberSaving || isAddingFamilyMember) {
      setErrors({ appointment: 'Save or cancel the family member form before booking the appointment.' });
      return;
    }
    // Availability has its own live status/error UI; loading must not become a persistent form error.
    if (dateAvailabilityPending || dateAvailabilityError) return;
    if (weekdayUnavailable) { setErrors({ appointment: slotBookingStatus?.reason || branchBookingStatus?.reason || 'Booking is closed for this session.' }); return; }
    if (appointmentLocation && treatmentType && appointmentDate && timeSlot) {
      if (!isReceptionist && bookingAvailability && bookingAvailability.booking_enabled === false) {
        setErrors({ appointment: bookingAvailability.reason || 'Doctor is not available in clinic' });
        return;
      }

      if (isFollowUpVisitSelected) {
        if (!isReceptionist && !hasEligibleFollowUps) {
          setErrors({ appointment: patientFollowUpBookingMessage });
          return;
        }

        if (hasEligibleFollowUps && !selectedParentAppointmentId) {
          setErrors({ appointment: 'Please select the parent visit for this follow-up booking.' });
          return;
        }
      }

      if (shouldUseTokenPlate && !selectedTokenNumber) {
        setErrors({ appointment: 'Please select one token from the booking grid.' });
        return;
      }

      if (shouldUseTokenPlate && selectedTokenNumber) {
        const selectedToken = tokenPlate.find((t) => Number(t.token_number) === Number(selectedTokenNumber));
        if (selectedToken) {
          const isPastOrCurrent = isPastDate || (isToday && currentTimeStr >= selectedToken.estimated_start_at);
          if (isPastOrCurrent) {
            setErrors({ appointment: 'The selected token slot is in the past or currently running and cannot be booked.' });
            return;
          }

        }
      }


      let parsedPatientAge: number | null = null;
      if (isReceptionist) {
        if (patientIdSearch.trim() && !selectedPatient) {
          setErrors({ appointment: 'Select a patient from the ID search results, or choose New Patient.' });
          setShowPatientSuggestions(true);
          return;
        }
        if (isPatientLookupLoading || patientLookupError) {
          setErrors({ appointment: 'Wait for patient search to finish successfully before booking.' });
          return;
        }
        const trimmedPatientName = patientFullName.trim();
        const trimmedPatientMobile = patientMobileNo.trim();
        parsedPatientAge = patientDateOfBirth ? calculateAgeYearsFromDob(patientDateOfBirth) : Number(patientAge);
        const normalizedPatientGender = patientGender.trim().toLowerCase();

        if (!trimmedPatientName || !trimmedPatientMobile) {
          setErrors({ appointment: 'Patient full name and mobile number are required.' });
          return;
        }

        if (!selectedPatient?.patient_id ||
          patientAge !== String(selectedPatient.age ?? '') || patientDateOfBirth !== String(selectedPatient.date_of_birth || '').slice(0, 10) || patientGender !== (selectedPatient.gender || '').toLowerCase()) {
          if ((!patientAge && !patientDateOfBirth) || !patientGender) {
            setErrors({ appointment: 'Patient age/date of birth and gender are required before booking.' });
            return;
          }

          if (parsedPatientAge === null || !Number.isInteger(parsedPatientAge) || parsedPatientAge < 0 || parsedPatientAge > 120 || (!patientDateOfBirth && parsedPatientAge < 1)) {
            setErrors({ appointment: 'Age must be between 1 and 120.' });
            return;
          }

          if (!['male', 'female', 'other'].includes(normalizedPatientGender)) {
            setErrors({ appointment: 'Please select a valid gender.' });
            return;
          }
        }
      }

      setIsSubmitting(true);
      setErrors({});
      try {
        const payload: any = {
          fk_branch_id: appointmentLocation,
          fk_treatment_id: treatmentType,
          appointment_date: appointmentDate,
          fk_slot_id: timeSlot,
          token_number: selectedTokenNumber || undefined,
          symptoms: symptoms.trim() || null
        };

        if (showBookingHealthDetails && hasOptionalHealthDetails) {
          payload.health_details = Object.fromEntries(
            Object.entries(healthDetails)
              .map(([key, value]) => [key, value.trim()])
              .filter(([, value]) => Boolean(value))
          );
        }

        let apiUrl = '/api/v1/appointments';

        if (isReceptionist) {
          apiUrl = '/api/v1/receptionist/book-appointment';
          if (selectedPatient?.patient_id) {
            payload.fk_patient_id = selectedPatient.patient_id;
            const corrections: Record<string, string | number> = {};
            if (patientFullName.trim() !== selectedPatient.full_name) corrections.full_name = patientFullName.trim();
            if (patientMobileNo.trim() !== selectedPatient.mobile_no) corrections.mobile_no = patientMobileNo.trim();
            if (patientAge !== String(selectedPatient.age ?? '')) corrections.age = Number(patientAge);
            if (patientDateOfBirth !== String(selectedPatient.date_of_birth || '').slice(0, 10)) corrections.date_of_birth = patientDateOfBirth || '';
            if (patientGender !== (selectedPatient.gender || '').toLowerCase()) corrections.gender = patientGender.trim().toLowerCase();
            if (Object.keys(corrections).length) payload.patient_updates = corrections;
          } else {
            payload.patient = {
              full_name: patientFullName.trim(),
              mobile_no: patientMobileNo.trim(),
              age: patientDateOfBirth ? parsedPatientAge : Number(patientAge),
              date_of_birth: patientDateOfBirth || null,
              gender: patientGender.trim().toLowerCase(),
            };
          }
        }

        if (bookedForType === 'FAMILY_MEMBER' && selectedFamilyMemberId) {
          payload.booking_for = 'FAMILY_MEMBER';
          payload.fk_patient_family_member_id = selectedFamilyMemberId;
        } else {
          payload.booking_for = 'SELF';
        }

        if (isFollowUpVisitSelected && selectedParentAppointmentId) {
          payload.parent_appointment_id = selectedParentAppointmentId;
        }

        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });

        const result = await response.json();
        if (result.success) {
          addToast(result.message || 'Appointment booked successfully', 'success');
          setIsAppointmentSuccess(true);
          const appointmentId = Number(result.data?.appointment_id);
          const askDiscoverySource = appointmentId > 0;
          setSourceBookingId(askDiscoverySource ? appointmentId : null);
          setBookedForType('SELF');
          setSelectedFamilyMemberId('');
          setHealthDetails({
            oxygen_saturation: '',
            blood_pressure: '',
            patient_height: '',
            patient_weight: '',
            occupation: '',
            history_present_illness: '',
            history_past_illness: '',
            family_history: '',
            allergies_history: '',
            gynecological_history: '',
            personal_social_history: '',
            mental_mind_status: '',
          });
          if (!askDiscoverySource) setTimeout(finishAppointmentBooking, 3000);
        } else {
          setErrors({ appointment: result.message || 'Booking failed' });
        }
      } catch (error) {
        console.error('Error booking appointment:', error);
        setErrors({ appointment: 'Network error. Please try again.' });
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const patientAuthToggle = (
    <div className="flex justify-center mb-8">
      <div className="bg-gray-100 p-1 rounded-full flex gap-1">
        <button
          type="button"
          onClick={() => setIsLoginView(true)}
          className={`px-8 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${isLoginView ? 'bg-primary-teal text-white shadow-lg' : 'text-gray-400 hover:text-primary-teal'}`}
        >
          {t('booking.returning_patient')}
        </button>
        <button
          type="button"
          onClick={() => setIsLoginView(false)}
          className={`px-8 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${!isLoginView ? 'bg-[#F2D06B] text-[#549E9E] shadow-lg' : 'text-gray-400 hover:text-primary-teal'}`}
        >
          {t('booking.new_patient')}
        </button>
      </div>
    </div>
  );

  const startNewPatient = () => {
    setPatientIdSearch('');
    setSelectedPatient(null);
    setPatientFullName('');
    setPatientMobileNo('');
    setPatientAge('');
    setPatientDateOfBirth('');
    setPatientGender('');
    setPatientSearchResults([]);
    setPatientLookupError('');
    setShowPatientSuggestions(false);
    setBookedForType('SELF');
    setSelectedFamilyMemberId('');
    setSelectedParentAppointmentId('');
    setErrors({});
  };
  const getBookingPatientDisplayId = (patient: ReceptionistPatientOption) =>
    patient.patient_uuid || '';

  const selectBookingPatient = (patient: ReceptionistPatientOption) => {
    setSelectedPatient(patient);
    setPatientIdSearch(getBookingPatientDisplayId(patient));
    setPatientFullName(patient.full_name || '');
    setPatientMobileNo(patient.mobile_no || '');
    setPatientAge(patient.age != null ? String(patient.age) : '');
    setPatientDateOfBirth(patient.date_of_birth ? String(patient.date_of_birth).slice(0, 10) : '');
    setPatientGender((patient.gender || '').toLowerCase());
    setPatientSearchResults([]);
    setPatientLookupError('');
    setShowPatientSuggestions(false);
  };
  const patientSuggestions = (
                        <AnimatePresence>
                          {showPatientSuggestions && (isPatientLookupLoading || patientSearchResults.length > 0 || patientIdSearch.trim() || patientFullName.trim() || patientMobileNo.trim()) && !selectedPatient && (
                            <motion.div
                              initial={{ opacity: 0, y: 10, scale: 0.95 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 10, scale: 0.95 }}
                              transition={{ duration: 0.2, ease: "easeOut" }}
                              className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden z-[100]"
                              data-lenis-prevent
                              data-lenis-prevent-wheel
                            >
                              <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200">
                                <p className="text-xs font-semibold text-slate-600">
                                  {isPatientLookupLoading ? 'Searching patients...' : 'Select matching patient'}
                                </p>
                              </div>

                              {patientSearchResults.length > 0 ? (
                                <div
                                  ref={bindPatientSuggestionsScroll}
                                  className="max-h-64 overflow-y-auto overscroll-contain"
                                  data-lenis-prevent
                                  data-lenis-prevent-wheel
                                >
                                  {patientSearchResults.map((patient) => (
                                    <button
                                      key={patient.patient_id}
                                      type="button"
                                      onClick={() => selectBookingPatient(patient)}
                                      className="w-full text-left px-5 py-3 border-b last:border-b-0 border-slate-100 hover:bg-teal-50/60 focus-visible:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600 transition-colors cursor-pointer block"
                                    >
                                      {patient.patient_uuid && (
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] font-extrabold tracking-wide text-teal-800">
                                          <span>{formatPatientRegistration(patient.patient_uuid)}</span>
                                        </div>
                                      )}
                                      <p className="mt-0.5 text-[15px] font-semibold text-slate-900 leading-snug break-words">{patient.full_name}</p>
                                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-700">
                                        {patient.mobile_no && <span className="tabular-nums">{patient.mobile_no}</span>}
                                        {patient.age != null && <span>{patient.mobile_no && <span className="mr-2 text-slate-400" aria-hidden="true">·</span>}{t('booking.age', 'Age')} {formatAgeValue(patient.age, patient.age_display, patient.date_of_birth, i18n.language)}</span>}
                                        {patient.gender && <span className="capitalize">{(patient.mobile_no || patient.age != null) && <span className="mr-2 text-slate-400" aria-hidden="true">·</span>}{patient.gender}</span>}
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              ) : !isPatientLookupLoading && (
                                <div className="px-8 py-4">
                                  <p className="text-[11px] font-bold text-amber-600">
                                    {patientLookupError || (patientIdSearch.trim() ? 'No patient found with this ID. Check the ID or choose New Patient.' : 'No matching existing patient found. Fill age and gender to register a new patient and book.')}
                                  </p>
                                  {patientIdSearch.trim() && !patientLookupError && <button type="button" onClick={startNewPatient} className="mt-3 text-sm font-bold text-teal-800 underline">New Patient</button>}
                                </div>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
  );

  return (
    <div className={`min-h-screen bg-[#FDFDF7] ${isAuthenticated ? 'pt-0' : 'pt-24 lg:pt-28'}`}>
      <div className={`max-w-4xl mx-auto px-6 relative ${isAuthenticated ? 'pb-8' : 'pb-16'}`}>
        <AnimatePresence mode="wait">
          {isAuthenticated ? (
            <motion.div
              key="appointment-form"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-white rounded-[50px] shadow-sm border border-gray-100 p-8 lg:p-12 mb-8"
            >
              <div className="text-center mb-8">
                <h2 className="text-2xl lg:text-3xl font-bold text-[#549E9E] mb-2 tracking-wide">
                  {t('booking.appointment')}
                </h2>
                <p className="text-base text-gray-400 font-medium">{t('booking.schedule_subtitle')}</p>
              </div>

              <form className="space-y-8" onSubmit={handleAppointmentSubmit}>
                <div className="space-y-2 text-sm">
                  <p className="font-semibold text-slate-600">{i18n.language.startsWith('hi') ? 'बुकिंग की उपलब्धता इस तारीख के लिए है: ' : 'Booking availability for: '}{appointmentDate.split('-').reverse().join('/')}<span className="ml-2 font-normal text-slate-500">{i18n.language.startsWith('hi') ? 'तारीख नीचे बदल सकते हैं।' : 'You can change the date below.'}</span></p>
                  {dateAvailabilityError && <div role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">{dateAvailabilityError}<button type="button" onClick={() => setDateAvailabilityReload(value => value + 1)} className="ml-3 font-bold underline">Retry</button></div>}
                  {!isReceptionist && branchBookingStatus?.booking_enabled === false && <p role="status" className="rounded-xl bg-amber-50 p-3 text-amber-800">{branchBookingStatus.reason}</p>}
                </div>

                <div className="grid md:grid-cols-2 gap-8">
                  <CustomSelect
                    label={t('booking.clinic_location')}
                    options={(formData?.branches || [])
                      .map(b => ({
                        id: b.id,
                        label: b.branch_name,
                        description: bookingBranchStatus(dateAvailability, appointmentDate, b.id)?.reason
                          ? `${bookingBranchStatus(dateAvailability, appointmentDate, b.id)?.reason}${isReceptionist ? ' Reception booking is allowed.' : ''}` : b.address,
                        disabled: dateAvailabilityPending || (!isReceptionist && !bookingBranchStatus(dateAvailability, appointmentDate, b.id)?.booking_enabled),
                      }))}
                    value={appointmentLocation}
                    onChange={(val) => {
                      setAppointmentLocation(val);
                      setTimeSlot(''); // Reset slot when branch changes
                    }}
                    icon={MapPin}
                  />
                  <CustomSelect
                    label={t('booking.treatment_type')}
                    options={formData?.treatments.map(t => ({
                      id: t.id,
                      label: t.treatment_name,
                      // The renamed treatment may still carry its old master description.
                      description: t.treatment_name?.trim().toLowerCase() === 'online consultation'
                        && t.description === 'In-depth analysis and long-term planning for persistent health conditions.'
                        ? undefined
                        : t.description
                    })) || []}
                    value={treatmentType}
                    onChange={setTreatmentType}
                    icon={Stethoscope}
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-8">
                  <CustomDatePicker
                    label={t('booking.appointment_date')}
                    value={appointmentDate}
                    onChange={(date) => {
                      if (date && date !== 'all') {
                        setAppointmentDate(date);
                      }
                    }}
                    minDate={getLocalDateString()}
                    allowClear={false}
                  />
                  <CustomSelect
                    label={t('booking.time_slot_label')}
                    options={
                      !appointmentLocation
                        ? []
                        : formData?.slots
                          .filter(s => Number(s.fk_branch_id) === Number(appointmentLocation))
                          .map(s => {
                            const activeOverride = bookingAvailability?.slot_time_overrides?.find(
                              (o: any) => Number(o.fk_slot_id) === Number(s.id)
                            );
                            const plateSlot = tokenPlateMeta?.slot;
                            const plateMatchesSlot =
                              Number(plateSlot?.id || plateSlot?.slot_id) === Number(s.id);
                            const hasOverride =
                              !!activeOverride ||
                              (plateMatchesSlot &&
                                Boolean(plateSlot?.has_time_override || plateSlot?.has_override));

                            const rawStart =
                              activeOverride?.override_start_time ||
                              (plateMatchesSlot &&
                                (plateSlot?.effective_start_time || plateSlot?.start_time)) ||
                              s.start_time;
                            const rawEnd =
                              activeOverride?.override_end_time ||
                              (plateMatchesSlot &&
                                (plateSlot?.effective_end_time || plateSlot?.end_time)) ||
                              s.end_time;

                            // Weekly rules are materialised as overrides by the backend, so the
                            // override / plate timing already reflects them.
                            const startLabel = formatTimeTo12Hour(String(rawStart || ''));
                            const endLabel = formatTimeTo12Hour(String(rawEnd || ''));

                            return {
                              id: s.id,
                              label: `${s.slot_name} (${startLabel} - ${endLabel})`,
                              disabled: dateAvailabilityPending || (!isReceptionist && !branchBookingStatus?.slots.find(slot => Number(slot.slot_id) === Number(s.id))?.booking_enabled),
                              description: branchBookingStatus?.slots.find(slot => Number(slot.slot_id) === Number(s.id))?.reason
                                ? `${branchBookingStatus.slots.find(slot => Number(slot.slot_id) === Number(s.id))?.reason}${isReceptionist ? ' Reception booking is allowed.' : ''}` : undefined,
                            };
                          }) || []
                    }
                    value={timeSlot}
                    onChange={setTimeSlot}
                    icon={Clock}
                    disabled={!appointmentLocation || isDoctorUnavailable || isAvailabilityLoading}
                    noOptionsMessage={!appointmentLocation ? "Select location first" : "No slots available"}
                  />
                </div>

                <ScheduleRuleNotice
                  branchId={appointmentLocation}
                  appointmentDate={appointmentDate}
                  className="bg-amber-50 border-l-4 border-amber-400 p-3 rounded-xl text-amber-800 text-sm"
                />

                {appointmentLocation && appointmentDate && (
                  <div className={`p-4 rounded-[22px] border ${
                    isAvailabilityLoading
                      ? 'bg-amber-50 border-amber-100 text-amber-600'
                      : receptionScheduleException
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : isDoctorUnavailable
                      ? 'bg-red-50 border-red-100 text-red-600'
                      : 'bg-emerald-50 border-emerald-100 text-emerald-600'
                  }`}>
                    <p className="text-[11px] font-black uppercase tracking-widest">
                      {isAvailabilityLoading
                        ? t('booking.checking_doctor_availability', 'Checking doctor availability')
                        : receptionScheduleException
                          ? (i18n.language.startsWith('hi')
                            ? 'इस सत्र में सामान्य बुकिंग बंद है। रिसेप्शन से बुकिंग कर सकते हैं; डॉक्टर की उपलब्धता सुनिश्चित करें।'
                            : 'Booking is normally closed for this session. Reception booking is allowed; please verify doctor availability.')
                        : isDoctorUnavailable
                          ? (branchBookingStatus?.reason || slotBookingStatus?.reason || bookingAvailability?.reason || t('booking.doctor_unavailable', 'Doctor is not available in clinic'))
                          : t('booking.doctor_available', 'Doctor is available for the selected date')}
                    </p>
                    {!isAvailabilityLoading && receptionScheduleException && receptionScheduleReason && (
                      <p className="mt-2 text-sm font-medium normal-case">{receptionScheduleReason}</p>
                    )}
                    {!isAvailabilityLoading && bookingAvailability?.leave?.leave_reason && (
                      <p className="text-sm mt-2 opacity-80">
                        {bookingAvailability.leave.leave_reason}
                      </p>
                    )}
                    {!isAvailabilityLoading &&
                      tokenPlateMeta?.slot?.reason &&
                      (tokenPlateMeta.slot.has_override || tokenPlateMeta.slot.has_time_override) && (
                        <p className="text-sm mt-2 opacity-80">
                          {tokenPlateMeta.slot.reason}
                        </p>
                      )}
                  </div>
                )}

                {appointmentLocation && treatmentType && appointmentDate && timeSlot && !isDoctorUnavailable && selectedTreatmentVisitType && selectedTreatmentVisitType !== 'OTHER' && (
                  <div className="space-y-4 bg-gray-50 border border-gray-100 rounded-[26px] p-5">
                    <div className="flex flex-col gap-1">
                      <p className="text-[10px] font-black uppercase tracking-widest text-primary-teal">
                        Booking Token Grid
                      </p>
                      <p className="text-sm font-medium text-gray-600">
                        Select one token for <span className="font-black text-gray-800">{selectedTreatment?.treatment_name || tokenPlateMeta?.treatment_name || 'selected treatment'}</span>.
                      </p>
                      <p className="text-[11px] font-bold uppercase tracking-widest text-gray-400">
                        Only matching visit-type token cards are selectable.
                      </p>
                      {(tokenPlateMeta?.slot?.effective_start_time ||
                        tokenPlateMeta?.slot?.start_time) && (
                        <p className="text-[11px] font-bold text-gray-500">
                          Session starts at{' '}
                          <span className="font-black text-gray-800">
                            {formatTimeTo12Hour(
                              String(
                                tokenPlateMeta.slot.effective_start_time ||
                                  tokenPlateMeta.slot.start_time ||
                                  '',
                              ),
                            )}
                          </span>
                          {(tokenPlateMeta.slot.effective_end_time ||
                            tokenPlateMeta.slot.end_time) && (
                            <>
                              {' '}
                              –{' '}
                              {formatTimeTo12Hour(
                                String(
                                  tokenPlateMeta.slot.effective_end_time ||
                                    tokenPlateMeta.slot.end_time ||
                                    '',
                                ),
                              )}
                            </>
                          )}
                        </p>
                      )}
                    </div>

                    {isTokenPlateLoading && (
                      <div className="p-4 rounded-[20px] border border-amber-100 bg-amber-50 text-[11px] font-black uppercase tracking-widest text-amber-600 text-center">
                        Loading token grid...
                      </div>
                    )}

                    {!isTokenPlateLoading && tokenPlateError && (
                      <div className="p-4 rounded-[20px] border border-red-100 bg-red-50 text-[11px] font-black uppercase tracking-widest text-red-500 text-center">
                        {tokenPlateError}
                      </div>
                    )}

                    {!isTokenPlateLoading && !tokenPlateError && tokenPlate.length > 0 && (
                      <>
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2">
                          {tokenPlate.map((tokenCard) => {
                            const isPastOrCurrentTimeSlot = isPastDate || (isToday && currentTimeStr >= tokenCard.estimated_start_at);
                            const isSelected = Number(selectedTokenNumber) === Number(tokenCard.token_number);
                            const isDisabled = !tokenCard.is_selectable || isSubmitting || isPastOrCurrentTimeSlot;
                            return (
                              <button
                                key={tokenCard.token_number}
                                type="button"
                                disabled={isDisabled}
                                onClick={() => setSelectedTokenNumber(tokenCard.token_number)}
                                className={`text-center rounded-xl border p-2 transition-all ${
                                  isDisabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer hover:-translate-y-0.5'
                                } ${isSelected ? 'ring-2 ring-offset-2 ring-primary-teal shadow-md' : 'shadow-sm'}`}
                                style={{
                                  borderColor: tokenCard.color_code,
                                  backgroundColor: isSelected ? `${tokenCard.color_code}20` : `${tokenCard.color_code}12`,
                                }}
                              >
                                <div className="text-center">
                                  <span className="text-base font-black text-gray-900">
                                    #{tokenCard.token_number}
                                  </span>
                                </div>
                                <div className="mt-1.5">
                                  <p className="text-[9px] font-extrabold uppercase tracking-wider truncate" style={{ color: tokenCard.color_code }} title={tokenCard.visit_type_label}>
                                    {tokenCard.short_label}
                                  </p>
                                  <p className="mt-0.5 text-xs font-black text-gray-800">
                                    {formatTimeTo12Hour(tokenCard.estimated_start_at)}
                                  </p>
                                  <p className="mt-0.5 text-[9px] font-bold uppercase tracking-widest text-gray-400">
                                    {(tokenCard.is_booked || isPastOrCurrentTimeSlot)
                                      ? 'Booked'
                                      : tokenCard.is_selectable
                                        ? 'Available'
                                        : 'Reserved'}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {selectedTokenNumber ? (
                          <div className="p-4 rounded-[20px] border border-emerald-100 bg-emerald-50 text-center">
                            <p className="text-[11px] font-black uppercase tracking-widest text-emerald-600">
                              Selected token #{selectedTokenNumber}
                            </p>
                          </div>
                        ) : (
                          <div className="p-4 rounded-[20px] border border-gray-100 bg-white text-center">
                            <p className="text-[11px] font-black uppercase tracking-widest text-gray-400">
                              Select one available token card to continue
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {isReceptionist && (
                  <div className="grid md:grid-cols-2 gap-6 mb-2 border-b border-gray-100 pb-4" ref={patientSuggestionsRef}>
                    <div className="md:col-span-2 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <label htmlFor="booking-patient-id" className="text-xs font-bold text-teal-800">Registration No.</label>
                      </div>
                      <div className="relative">
                        <input id="booking-patient-id" type="text" value={patientIdSearch}
                          onChange={e => {
                            setPatientIdSearch(e.target.value);
                            setSelectedPatient(null);
                            setPatientFullName(''); setPatientMobileNo('');
                            setPatientAge(''); setPatientGender('');
                            setPatientSearchResults([]); setPatientLookupError('');
                            setBookedForType('SELF'); setSelectedFamilyMemberId('');
                            setShowPatientSuggestions(true);
                          }}
                          onKeyDown={e => {
                            if (e.key !== 'Enter') return;
                            e.preventDefault();
                            if (selectedPatient || isPatientLookupLoading || patientLookupError) return;
                            const typedId = patientIdSearch.trim().toLowerCase();
                            const matches = typedId ? patientSearchResults.filter(patient =>
                              [patient.patient_uuid].some(value =>
                                String(value ?? '').trim().toLowerCase() === typedId,
                              ),
                            ) : [];
                            if (matches.length === 1) selectBookingPatient(matches[0]);
                            else setShowPatientSuggestions(true);
                          }}
                          onFocus={() => setShowPatientSuggestions(true)}
                          placeholder="Search registration number"
                          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
                        {patientIdSearch.trim() && patientSuggestions}
                      </div>
                      <p className="text-xs text-slate-600">Type an ID, then press Enter for an exact match or select a patient from the list.</p>
                    </div>
                    <div className="space-y-2 relative">
                      <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.patient_full_name', 'Patient Full Name')}</label>
                      <div className="relative">
                        <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                        <input
                          type="text"
                          value={patientFullName}
                          onChange={(e) => {
                            setPatientFullName(e.target.value);
                            if (!selectedPatient) setShowPatientSuggestions(true);
                          }}
                          onFocus={() => setShowPatientSuggestions(true)}
                          required={isReceptionist}
                          placeholder={t('booking.enter_patient_name', 'Enter patient name')}
                          className="w-full bg-gray-50 border-none rounded-full py-3 pl-12 pr-6 outline-none text-gray-700 font-bold focus:ring-2 focus:ring-primary-teal/20 transition-all"
                        />

                        {!patientIdSearch.trim() && patientSuggestions}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.patient_mobile_no', 'Patient Mobile No')}</label>
                      <div className="relative">
                        <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                        <input
                          type="tel"
                          value={patientMobileNo}
                          onChange={(e) => {
                            setPatientMobileNo(e.target.value.replace(/\D/g, ''));
                            if (!selectedPatient) setShowPatientSuggestions(true);
                          }}
                          required={isReceptionist}
                          maxLength={10}
                          placeholder={t('booking.enter_mobile_number', 'Enter mobile number')}
                          className="w-full bg-gray-50 border-none rounded-full py-3 pl-12 pr-6 outline-none text-gray-700 font-bold focus:ring-2 focus:ring-primary-teal/20 transition-all"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.patient_age', 'Patient Age')}</label>
                      <div className="relative">
                        <Users size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                        <input
                          type="number"
                          min={patientDateOfBirth || (selectedPatient?.age === 0 && patientAge === '0') ? '0' : '1'}
                          max="120"
                          value={patientAge}
                          onChange={(e) => {
                            setPatientAge(e.target.value.replace(/\D/g, '').slice(0, 3));
                          }}
                          required={isReceptionist && bookedForType === 'SELF' && !patientDateOfBirth}
                          placeholder={t('booking.enter_age', 'Enter age')}
                          className="w-full bg-gray-50 border-none rounded-full py-3 pl-12 pr-6 outline-none text-gray-700 font-bold focus:ring-2 focus:ring-primary-teal/20 transition-all disabled:opacity-70"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">Date of Birth</label>
                      <div className="relative">
                        <Calendar size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                        <input
                          type="date"
                          max={new Date().toISOString().slice(0, 10)}
                          value={patientDateOfBirth}
                          onChange={(e) => {
                            setPatientDateOfBirth(e.target.value);
                            const calculated = calculateAgeYearsFromDob(e.target.value);
                            if (calculated !== null) setPatientAge(String(calculated));
                          }}
                          className="w-full bg-gray-50 border-none rounded-full py-3 pl-12 pr-6 outline-none text-gray-700 font-bold focus:ring-2 focus:ring-primary-teal/20 transition-all disabled:opacity-70"
                        />
                      </div>
                    </div>
                    <CustomSelect
                      label={t('booking.patient_gender', 'Patient Gender')}
                      options={[
                        { id: 'male', label: t('profile.male', 'Male') },
                        { id: 'female', label: t('profile.female', 'Female') },
                        { id: 'other', label: t('profile.other', 'Other') }
                      ]}
                      value={patientGender}
                      onChange={(val) => {
                        setPatientGender(val);
                      }}
                      icon={Users}
                    />
                    <div className="md:col-span-2">
                      {selectedPatient && (
                        <div className="py-3 px-4 bg-emerald-50/50 border border-emerald-100 rounded-[16px] flex items-center justify-between gap-4">
                          <div>
                            <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-0.5">{t('booking.selected_patient', 'Selected Patient')}</p>
                            <div className="flex flex-wrap items-baseline gap-1.5">
                              <p className="text-sm font-black text-gray-800 uppercase tracking-wide">{patientFullName}</p>
                              <p className="text-[11px] font-bold text-gray-500">
                                • {patientMobileNo}
                                {getBookingPatientDisplayId(selectedPatient) ? ` • ${getBookingPatientDisplayId(selectedPatient)}` : ''}
                                {patientAge ? ` • ${t('booking.age', 'Age')} ${patientAge}` : ''}
                                {patientGender ? ` • ${patientGender}` : ''}
                              </p>
                            </div>
                            <p className="text-xs text-emerald-700 mt-1">{t('booking.patient_corrections_notice', 'Changes to these details will be saved for this patient when the appointment is booked.')}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setPatientIdSearch('');
                              setSelectedPatient(null);
                              setShowPatientSuggestions(true);
                            }}
                            className="shrink-0 text-[10px] px-3 py-1.5 bg-white border border-emerald-200 rounded-full font-black uppercase tracking-widest text-emerald-700 hover:text-white hover:bg-emerald-600 hover:border-emerald-600 transition-all cursor-pointer shadow-sm"
                          >
                            {t('booking.change', 'Change')}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Family Member Selection Toggle */}
                {((!isReceptionist && isAuthenticated) || (isReceptionist && selectedPatient)) && (
                  <div className="bg-gray-50/50 rounded-[30px] p-6 border border-gray-100 mb-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-black text-primary-teal uppercase tracking-widest">{t('booking.booking_for', 'Booking for')}</p>
                        <p className="text-sm text-gray-400 font-medium mt-1">{t('booking.whom_booking_for', 'Whom are you booking this appointment for?')}</p>
                      </div>

                      <div className="flex bg-gray-100 rounded-full p-1 max-w-xs shrink-0 self-start sm:self-center">
                        <button
                          type="button"
                          onClick={() => {
                            setBookedForType('SELF');
                            setSelectedFamilyMemberId('');
                            setIsAddingFamilyMember(false);
                          }}
                          className={`cursor-pointer px-6 py-2 rounded-full font-black text-[10px] uppercase tracking-widest transition-all ${bookedForType === 'SELF'
                            ? 'bg-primary-teal text-white shadow-md'
                            : 'text-gray-400 hover:text-gray-600'
                            }`}
                        >
                          {t('booking.self', 'Self')}
                        </button>
                        <button
                          type="button"
                          disabled={isReceptionist ? !selectedPatient : familyMembers.length === 0}
                          onClick={() => {
                            setBookedForType('FAMILY_MEMBER');
                            if (familyMembers.length > 0) {
                              setSelectedFamilyMemberId(familyMembers[0].family_member_id);
                            }
                          }}
                          className={`cursor-pointer px-6 py-2 rounded-full font-black text-[10px] uppercase tracking-widest transition-all ${(isReceptionist ? !selectedPatient : familyMembers.length === 0)
                            ? 'opacity-40 cursor-not-allowed text-gray-300'
                            : bookedForType === 'FAMILY_MEMBER'
                              ? 'bg-primary-teal text-white shadow-md'
                              : 'text-gray-400 hover:text-gray-600'
                            }`}
                        >
                          {t('booking.family_member', 'Family Member')}
                        </button>
                      </div>
                    </div>

                    {/* Dropdown to select family member */}
                    {bookedForType === 'FAMILY_MEMBER' && familyMembers.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="pt-2 border-t border-gray-100"
                      >
                        <CustomSelect
                          label={t('booking.select_family_member', 'Select Family Member')}
                          options={familyMembers.map((m) => ({
                            id: m.family_member_id,
                            label: `${m.full_name} (${m.relationship})`,
                            description: `Age: ${formatAgeValue(m.age, m.age_display, m.date_of_birth)} • Gender: ${m.gender}`,
                          }))}
                          value={selectedFamilyMemberId}
                          onChange={(val) => setSelectedFamilyMemberId(val as number)}
                          icon={Users}
                        />
                      </motion.div>
                    )}


                    {isReceptionist && selectedPatient && bookedForType === 'FAMILY_MEMBER' && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-gray-100 pt-4">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                          {t('booking.add_dependent_info', 'Add a dependent here if this patient has come with a family member.')}
                        </p>
                        <button
                          type="button"
                          onClick={() => setIsAddingFamilyMember((value) => !value)}
                          className="cursor-pointer shrink-0 px-5 py-2.5 rounded-full bg-white border border-primary-teal/20 text-primary-teal text-[10px] font-black uppercase tracking-widest hover:bg-primary-teal hover:text-white transition-all"
                        >
                          {isAddingFamilyMember ? t('booking.close', 'Close') : t('booking.add_family_member', 'Add Family Member')}
                        </button>
                      </div>
                    )}

                    {isReceptionist && !selectedPatient && (
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest border-t border-gray-100 pt-4">
                        {t('booking.search_select_patient', 'Search and select an existing patient first to enable family-member booking options.')}
                      </p>
                    )}

                    {isReceptionist && selectedPatient && bookedForType === 'FAMILY_MEMBER' && isAddingFamilyMember && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className="grid md:grid-cols-2 gap-4 bg-white rounded-[24px] border border-gray-100 p-5"
                      >
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.family_member_name', 'Family Member Name')}</label>
                          <div className="relative">
                            <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                            <input
                              type="text"
                              value={newFamilyMember.full_name}
                              onChange={(e) => setNewFamilyMember((value) => ({ ...value, full_name: e.target.value }))}
                              placeholder={t('booking.enter_family_member_name', 'Enter family member name')}
                              className="w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 outline-none text-gray-700 font-bold focus:ring-2 focus:ring-primary-teal/20 transition-all"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.relationship', 'Relationship')}</label>
                          <div className="relative">
                            <Users size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                            <input
                              type="text"
                              value={newFamilyMember.relationship}
                              onChange={(e) => setNewFamilyMember((value) => ({ ...value, relationship: e.target.value }))}
                              placeholder={t('booking.relationship_placeholder', 'Father, Mother, Spouse...')}
                              className="w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 outline-none text-gray-700 font-bold focus:ring-2 focus:ring-primary-teal/20 transition-all"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.age', 'Age')}</label>
                          <div className="relative">
                            <Users size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                            <input
                              type="number"
                              min={newFamilyMember.date_of_birth ? '0' : '1'}
                              max="120"
                              value={newFamilyMember.age}
                              onChange={(e) => setNewFamilyMember((value) => ({ ...value, age: e.target.value.replace(/\D/g, '').slice(0, 3) }))}
                              placeholder={t('booking.enter_age', 'Enter age')}
                              className="w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 outline-none text-gray-700 font-bold focus:ring-2 focus:ring-primary-teal/20 transition-all"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">Date of Birth</label>
                          <div className="relative">
                            <Calendar size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                            <input
                              type="date"
                              max={new Date().toISOString().slice(0, 10)}
                              value={newFamilyMember.date_of_birth}
                              onChange={(e) => {
                                const calculated = calculateAgeYearsFromDob(e.target.value);
                                setNewFamilyMember((value) => ({
                                  ...value,
                                  date_of_birth: e.target.value,
                                  age: calculated === null ? value.age : String(calculated),
                                }));
                              }}
                              className="w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 outline-none text-gray-700 font-bold focus:ring-2 focus:ring-primary-teal/20 transition-all"
                            />
                          </div>
                        </div>

                        <CustomSelect
                          label={t('booking.gender', 'Gender')}
                          options={[
                            { id: 'male', label: t('profile.male', 'Male') },
                            { id: 'female', label: t('profile.female', 'Female') },
                            { id: 'other', label: t('profile.other', 'Other') }
                          ]}
                          value={newFamilyMember.gender}
                          onChange={(val) => setNewFamilyMember((value) => ({ ...value, gender: val }))}
                          icon={Users}
                        />

                        <div className="space-y-2 md:col-span-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.notes', 'Notes')}</label>
                          <div className="relative">
                            <MessageSquare size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                            <input
                              type="text"
                              value={newFamilyMember.description}
                              onChange={(e) => setNewFamilyMember((value) => ({ ...value, description: e.target.value }))}
                              placeholder={t('booking.optional_notes', 'Optional health notes')}
                              className="w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 outline-none text-gray-700 font-bold focus:ring-2 focus:ring-primary-teal/20 transition-all"
                            />
                          </div>
                        </div>

                        {familyMatch && <FamilyMemberMatchNotice match={familyMatch} busy={isFamilyMemberSaving}
                          onSelect={(member) => { void useExistingFamilyMember(member); }}
                          onDifferent={() => { void handleCreateFamilyMemberForReceptionist(familyMatch.confirmation_token); }} />}
                        <div className="md:col-span-2 flex flex-col sm:flex-row justify-end gap-3">
                          <button
                            type="button"
                            onClick={() => setIsAddingFamilyMember(false)}
                            className="cursor-pointer px-6 py-3 rounded-full bg-gray-100 text-gray-500 text-[10px] font-black uppercase tracking-widest hover:bg-gray-200 transition-all"
                          >
                            {t('booking.cancel', 'Cancel')}
                          </button>
                          <button
                            type="button"
                            disabled={isFamilyMemberSaving}
                            onClick={() => { void handleCreateFamilyMemberForReceptionist(); }}
                            className="cursor-pointer px-6 py-3 rounded-full bg-primary-teal text-white text-[10px] font-black uppercase tracking-widest hover:bg-primary-teal/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {isFamilyMemberSaving ? t('booking.saving', 'Saving...') : t('booking.save_and_select', 'Save & Select')}
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {!isReceptionist && familyMembers.length === 0 && (
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                        {t('booking.no_family_members', 'No active family members registered. You can add them in your')}{' '}
                        <Link to="/family-members" className="text-primary-teal hover:underline">
                          {t('booking.family_members_page', 'Family Members Page')}
                        </Link>{t('booking.add_them_in', '.')}
                      </p>
                    )}

                    {isReceptionist && bookedForType === 'FAMILY_MEMBER' && familyMembers.length === 0 && (
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                        {t('booking.no_active_family_members_receptionist', 'No active family members registered for this patient account.')}
                      </p>
                    )}
                  </div>
                )}

                {isFollowUpVisitSelected && (
                  <div className="space-y-3 bg-red-50/40 border border-red-100 rounded-[26px] p-5">
                    <CustomSelect
                      label={t('booking.follow_up_parent_visit', 'Parent Visit')}
                      options={eligibleFollowUps.map((item) => ({
                        id: item.parent_appointment_id,
                        label: `${item.parent_auid} • ${item.treatment_name} • ${item.parent_appointment_date}`,
                        description: `${item.branch_name}${item.doctor_name ? ` • ${item.doctor_name}` : ''}${item.family_member_relationship ? ` • ${item.family_member_relationship}` : ''}`,
                      }))}
                      value={selectedParentAppointmentId}
                      onChange={(val) => setSelectedParentAppointmentId(val as number)}
                      icon={Link2}
                      disabled={isEligibleFollowUpsLoading || (!isReceptionist && !hasEligibleFollowUps)}
                      noOptionsMessage={followUpNoOptionsMessage}
                    />

                    {!isEligibleFollowUpsLoading && !hasEligibleFollowUps && (
                      <p className={`text-[11px] uppercase tracking-widest ${isReceptionist ? 'font-bold text-amber-600' : 'font-black text-red-500'}`}>
                        {isReceptionist
                          ? 'No eligible follow-up found. Reception can still continue with direct booking.'
                          : patientFollowUpBookingMessage}
                      </p>
                    )}

                  </div>
                )}

                {isReceptionist && selectedPatient && (
                  <ReceptionBookingAddress validationRequest={addressValidationRequest} key={selectedPatient.patient_id} patient={selectedPatient} token={token} onSaved={(patient) => { setSelectedPatient(current => current?.patient_id === patient.patient_id ? { ...current, ...patient } : current); setErrors(current => { if (!current.appointment?.startsWith('Please save')) return current; const next = { ...current }; delete next.appointment; return next; }); }} />
                )}

                {user && (user.role === 'patient' || user.role_code === 'PAT') && (
                  <div className="bg-gray-50 border border-gray-100 rounded-[26px] p-5">
                    <div className="flex justify-between items-start gap-4">
                      <div className="flex gap-3">
                        <MapPin size={20} className="text-primary-teal shrink-0 mt-1" />
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-primary-teal mb-1">Your Address</p>
                          {user.address ? (
                            <p className="text-sm font-medium text-gray-600">{user.address}</p>
                          ) : (
                            <p className="text-sm font-medium text-gray-400 italic">No address provided</p>
                          )}
                          {(!user.state_name || !user.city || !(user.area_name || user.address)) && (
                            <p className="text-xs text-amber-600 font-semibold mt-1">Area, City, and State are required for appointment booking.</p>
                          )}
                        </div>
                      </div>
                      {(!user.address || !user.state_name || !user.city || !user.area_name) && (
                        <button
                          type="button"
                          onClick={() => navigate('/profile')}
                          className="px-4 py-2 bg-primary-teal/10 text-primary-teal text-[10px] font-black uppercase tracking-widest rounded-full hover:bg-primary-teal/20 transition-colors whitespace-nowrap"
                        >
                          {user.address ? 'Complete Address' : 'Add Address'}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.symptoms_reason', 'Symptoms / Reason (Optional)')}</label>
                  <textarea
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    placeholder={t('booking.symptoms_placeholder', 'Describe your symptoms or reason for visit...')}
                    className="w-full bg-gray-50 border-none rounded-[30px] py-4 px-6 outline-none text-gray-700 font-medium min-h-[120px] focus:ring-2 focus:ring-primary-teal/20 transition-all"
                  />
                </div>

                {showBookingHealthDetails && (
                  <div className="rounded-[30px] border-2 border-primary-teal/20 bg-gradient-to-br from-primary-teal/5 to-sky-50/70 p-5 sm:p-6 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-white text-primary-teal shadow-sm flex items-center justify-center shrink-0">
                          <Activity size={23} />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1.5">
                            <h3 className="text-sm font-black text-gray-800 uppercase tracking-wider">Optional Health Details</h3>
                            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-[9px] font-black uppercase tracking-widest">Optional</span>
                          </div>
                          <p className="text-sm text-gray-500 font-medium leading-relaxed">
                            Consultation se pehle doctor ko taiyar hone mein madad karein. Aap ise skip bhi kar sakte hain.
                          </p>
                          <div className="flex flex-wrap gap-2 mt-3">
                            <span className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider ${completedVitalsCount ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-gray-400'}`}>
                              Vitals {completedVitalsCount}/4
                            </span>
                            <span className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider ${completedHistoryCount ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-gray-400'}`}>
                              History {completedHistoryCount}/8
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsHealthDetailsOpen(true)}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-primary-teal text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-primary-teal/20 hover:bg-[#468686] transition-all whitespace-nowrap"
                      >
                        {hasOptionalHealthDetails ? 'Edit Details' : 'Add Health Details'}
                      </button>
                    </div>
                  </div>
                )}

                {dateAvailabilityPending && !dateAvailabilityError && (
                  <p role="status" aria-live="polite" className="flex items-center justify-center gap-2 rounded-[20px] bg-slate-50 p-4 text-sm font-medium text-slate-600">
                    <Clock size={16} />
                    {i18n.language.startsWith('hi') ? 'बुकिंग की उपलब्धता जाँची जा रही है…' : 'Checking booking availability…'}
                  </p>
                )}

                {errors.appointment && errors.appointment !== 'Please wait while booking availability is checked.' && (
                  <div className="p-4 bg-red-50 border border-red-100 rounded-[20px] text-center">
                    <p className="text-xs font-bold text-red-500 uppercase tracking-widest">{errors.appointment}</p>
                  </div>
                )}

                <motion.button
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  disabled={dateAvailabilityPending || Boolean(dateAvailabilityError) || !appointmentLocation || !treatmentType || !appointmentDate || !timeSlot || isSubmitting || isDataLoading || isAvailabilityLoading || isDoctorUnavailable || isTokenPlateLoading || (shouldUseTokenPlate && !selectedTokenNumber)}
                  className={`w-full py-5 bg-primary-teal text-white rounded-full font-black text-sm uppercase tracking-widest shadow-xl shadow-primary-teal/20 flex items-center justify-center gap-4 mt-8 transition-all ${(dateAvailabilityPending || Boolean(dateAvailabilityError) || !appointmentLocation || !treatmentType || !appointmentDate || !timeSlot || isSubmitting || isDataLoading || isAvailabilityLoading || isDoctorUnavailable || isTokenPlateLoading || (shouldUseTokenPlate && !selectedTokenNumber)) ? 'opacity-40 grayscale cursor-not-allowed' : ''}`}
                >
                  <span>{isSubmitting ? t('booking.processing') : t('booking.confirm_appointment')}</span>
                  {isSubmitting ? (
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    >
                      <Zap size={18} />
                    </motion.div>
                  ) : (
                    <CheckCircle2 size={18} />
                  )}
                </motion.button>
              </form>
            </motion.div>
          ) : isForgotPassword ? (
            <motion.div
              key="forgot-password-form"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="bg-white rounded-[50px] shadow-sm border border-gray-100 p-8 lg:p-12 mb-8"
            >
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-primary-teal/10 rounded-2xl flex items-center justify-center text-primary-teal mx-auto mb-6">
                  <Key size={24} />
                </div>
                <h2 className="text-2xl font-bold text-[#549E9E] mb-2 uppercase tracking-widest">{t('forgot_password.title')}</h2>
                <p className="text-base text-gray-400 font-medium">
                  {forgotStep === 1 ? t('forgot_password.enter_mobile') :
                    forgotStep === 2 ? t('forgot_password.verify_subtitle') :
                      t('forgot_password.new_password_subtitle')}
                </p>
              </div>

              {showForgotSuccess ? (
                <div className="text-center py-8 space-y-6">
                  <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-500 shadow-lg shadow-emerald-100">
                    <CheckCircle2 size={40} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-emerald-600 uppercase tracking-widest mb-2">{t('forgot_password.success_title')}</h3>
                    <p className="text-sm font-bold text-gray-400 uppercase tracking-widest leading-relaxed">{t('forgot_password.success_desc')}</p>
                  </div>
                </div>
              ) : (
                <form className="space-y-6 max-w-md mx-auto" onSubmit={handleForgotPasswordSubmit}>
                  {forgotStep === 1 && (
                    <div className="space-y-2">
                      <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.mobile_number')}</label>
                      <div className="relative">
                        <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                        <input
                          type="tel"
                          placeholder={t('booking.enter_mobile_number')}
                          value={forgotPhone}
                          onChange={(e) => setForgotPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          className={`w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.forgotPhone ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                        />
                      </div>
                      {errors.forgotPhone && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.forgotPhone}</p>}
                    </div>
                  )}

                  {forgotStep === 2 && (
                    <div className="space-y-4">
                      <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4 block text-center">{t('booking.enter_otp')}</label>
                      <SegmentedOTPInput
                        value={forgotOtp}
                        onChange={setForgotOtp}
                        error={errors.forgotOtp}
                      />
                    </div>
                  )}

                  {forgotStep === 3 && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('forgot_password.new_password')}</label>
                        <div className="relative">
                          <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                          <input
                            type="password"
                            placeholder={t('forgot_password.new_password')}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium focus:ring-primary-teal/20"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('forgot_password.confirm_new_password')}</label>
                        <div className="relative">
                          <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                          <input
                            type="password"
                            placeholder={t('forgot_password.confirm_new_password')}
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                            className={`w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.confirmNewPassword ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                          />
                        </div>
                        {errors.confirmNewPassword && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.confirmNewPassword}</p>}
                      </div>
                    </div>
                  )}

                  {errors.general && <p className="text-[10px] text-red-500 font-bold mt-2 text-center uppercase tracking-widest">{errors.general}</p>}

                  <motion.button
                    whileHover={{ scale: 1.02, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={isSubmitting || (forgotStep === 1 && forgotPhone.length < 10) || (forgotStep === 2 && forgotOtp.length < 6) || (forgotStep === 3 && (!newPassword || !confirmNewPassword))}
                    className={`w-full py-5 bg-primary-teal text-white rounded-full font-black text-sm uppercase tracking-widest shadow-xl shadow-primary-teal/20 flex items-center justify-center gap-4 mt-4 transition-all ${isSubmitting ? 'opacity-40 grayscale cursor-not-allowed' : ''}`}
                  >
                    <span>{isSubmitting ? t('booking.processing') : (forgotStep === 1 ? t('forgot_password.btn_request') : forgotStep === 2 ? t('forgot_password.btn_verify') : t('forgot_password.btn_reset'))}</span>
                    <Zap size={18} />
                  </motion.button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(false);
                      setForgotStep(1);
                      setErrors({});
                    }}
                    className="w-full text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-4 hover:text-primary-teal transition-colors"
                  >
                    {t('forgot_password.back_to_login')}
                  </button>
                </form>
              )}
            </motion.div>
          ) : isLoginView ? (
            <motion.div
              key="login-form"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="bg-white rounded-[50px] shadow-sm border border-gray-100 p-8 lg:p-12 mb-8"
            >
              {patientAuthToggle}
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-primary-teal/10 rounded-2xl flex items-center justify-center text-primary-teal mx-auto mb-6">
                  <Lock size={24} />
                </div>
                <h2 className="text-2xl font-bold text-[#549E9E] mb-2 uppercase tracking-widest">{t('common.login')}</h2>
                <p className="text-base text-gray-400 font-medium">{t('booking.login_subtitle')}</p>
              </div>

              <form className="space-y-6 max-w-md mx-auto" onSubmit={handleLoginSubmit}>
                <div className="space-y-2">
                  <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.mobile_number')}</label>
                  <div className="relative">
                    <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                    <input
                      type="tel"
                      placeholder={t('booking.enter_mobile_number')}
                      value={loginPhone}
                      onChange={(e) => {
                        setLoginPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                        if (errors.loginPhone) setErrors(prev => { const n = { ...prev }; delete n.loginPhone; return n; });
                      }}
                      className={`w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.loginPhone ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                      disabled={(loginMethod === 'otp' && showOtpField) || isSubmitting}
                    />
                    {errors.loginPhone && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.loginPhone}</p>}
                    {loginMethod === 'otp' && showOtpField && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowOtpField(false);
                          setErrors(prev => { const n = { ...prev }; delete n.loginOtp; delete n.loginPhone; return n; });
                        }}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold text-primary-teal uppercase tracking-widest hover:underline"
                      >
                        Change
                      </button>
                    )}
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  {loginMethod === 'password' ? (
                    <motion.div
                      key="password-field"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-2"
                    >
                      <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.password')}</label>
                      <div className="relative">
                        <Lock size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${errors.loginPassword ? 'text-red-400' : 'text-gray-300'}`} />
                        <input
                          type={showLoginPassword ? "text" : "password"}
                          placeholder={t('booking.password')}
                          value={loginPassword}
                          onChange={(e) => {
                            setLoginPassword(e.target.value);
                            if (errors.loginPassword) setErrors(prev => { const n = { ...prev }; delete n.loginPassword; return n; });
                          }}
                          className={`w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-12 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.loginPassword ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword(!showLoginPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-primary-teal transition-colors"
                        >
                          {showLoginPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      {errors.loginPassword && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.loginPassword}</p>}
                    </motion.div>
                  ) : (
                    showOtpField && (
                      <motion.div
                        key="otp-field"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="space-y-4"
                      >
                        <div className="flex justify-between items-center px-4">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest">{t('booking.enter_otp')}</label>
                          <button type="button" className="text-[10px] font-bold text-primary-teal/60 hover:text-primary-teal uppercase tracking-widest">{t('booking.resend_otp')}</button>
                        </div>
                        <SegmentedOTPInput
                          value={otp}
                          onChange={(val) => {
                            setOtp(val);
                            if (errors.loginOtp) setErrors(prev => { const n = { ...prev }; delete n.loginOtp; return n; });
                          }}
                          error={errors.loginOtp}
                        />
                      </motion.div>
                    )
                  )}
                </AnimatePresence>

                <div className="flex justify-between items-center px-4">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod(loginMethod === 'password' ? 'otp' : 'password');
                      setShowOtpField(false);
                      setErrors({});
                    }}
                    className="text-[10px] font-bold text-primary-teal uppercase tracking-widest hover:underline flex items-center gap-2"
                  >
                    {loginMethod === 'password' ? (
                      <>
                        <MessageSquare size={12} />
                        <span>{t('booking.login_via_otp')}</span>
                      </>
                    ) : (
                      <>
                        <Key size={12} />
                        <span>{t('booking.login_via_password')}</span>
                      </>
                    )}
                  </button>

                  {loginMethod === 'password' && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(true);
                        setForgotStep(1);
                        setForgotPhone(loginPhone);
                      }}
                      className="text-[10px] font-bold text-gray-400 uppercase tracking-widest hover:text-primary-teal transition-colors"
                    >
                      {t('forgot_password.link')}
                    </button>
                  )}
                </div>

                {/* reCAPTCHA */}
                {!showOtpField && RECAPTCHA_SITE_KEY && (
                  <div className="flex justify-center mt-4">
                    <ReCAPTCHA
                      ref={loginCaptchaRef}
                      sitekey={RECAPTCHA_SITE_KEY}
                      onChange={(token) => setLoginCaptchaToken(token)}
                      onExpired={() => setLoginCaptchaToken(null)}
                      theme="light"
                      size="normal"
                    />
                  </div>
                )}

                <motion.button
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  disabled={loginPhone.length < 10 || (loginMethod === 'password' && !loginPassword) || (!showOtpField && !loginCaptchaToken) || isSubmitting}
                  className={`w-full py-5 bg-primary-teal text-white rounded-full font-black text-sm uppercase tracking-widest shadow-xl shadow-primary-teal/20 flex items-center justify-center gap-4 mt-4 transition-all ${loginPhone.length < 10 || (loginMethod === 'password' && !loginPassword) || (!showOtpField && !loginCaptchaToken) || isSubmitting ? 'opacity-40 grayscale cursor-not-allowed' : ''}`}
                >
                  <span>{isSubmitting ? t('booking.processing') : (loginMethod === 'password' ? t('common.login') : (showOtpField ? t('booking.verify_login') : t('booking.send_otp')))}</span>
                  {isSubmitting ? (
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    >
                      <Zap size={18} />
                    </motion.div>
                  ) : (
                    <Zap size={18} />
                  )}
                </motion.button>

                <p className="text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-6">
                  {t('booking.dont_have_account')} <button type="button" onClick={() => setIsLoginView(false)} className="text-primary-teal">{t('booking.join_new_patient')}</button>
                </p>
              </form>
            </motion.div>
          ) : (
            <motion.div
              key="reg-form"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="bg-white rounded-[50px] shadow-sm border border-gray-100 p-8 lg:p-12"
            >
              {patientAuthToggle}
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-[#549E9E] mb-2 uppercase tracking-widest">
                  {regStep === 1 ? t('booking.mobile_verification') : t('booking.patient_details')}
                </h2>
                <p className="text-base text-gray-400 font-medium">
                  {regStep === 1 ? t('booking.verify_start_reg') : t('booking.tell_about_yourself')}
                </p>
              </div>

              <form className="space-y-8" onSubmit={handleRegistrationSubmit}>
                <AnimatePresence mode="wait">
                  {regStep === 1 ? (
                    <motion.div
                      key="reg-step-1"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-6 max-w-md mx-auto"
                    >
                      <div className="space-y-2">
                        <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.mobile_number')}</label>
                        <div className="relative">
                          <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
                          <input
                            type="tel"
                            placeholder={t('booking.mobile_number')}
                            value={phone}
                            onChange={(e) => {
                              setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                              if (errors.phone) setErrors(prev => { const n = { ...prev }; delete n.phone; return n; });
                            }}
                            className={`w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.phone ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                            disabled={showRegOtpField}
                          />
                          {showRegOtpField && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowRegOtpField(false);
                                setErrors(prev => { const n = { ...prev }; delete n.otp; delete n.phone; return n; });
                              }}
                              className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold text-primary-teal uppercase tracking-widest hover:underline"
                            >
                              {t('booking.change')}
                            </button>
                          )}
                        </div>
                        {errors.phone && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.phone}</p>}
                      </div>

                      {showRegOtpField && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          className="space-y-4"
                        >
                          <div className="flex justify-between items-center px-4">
                            <label className="text-xs font-black text-primary-teal uppercase tracking-widest">{t('booking.enter_otp')}</label>
                            <button type="button" className="text-[10px] font-bold text-primary-teal/60 hover:text-primary-teal uppercase tracking-widest">{t('booking.resend_otp')}</button>
                          </div>
                          <SegmentedOTPInput
                            value={regOtp}
                            onChange={(val) => {
                              setRegOtp(val);
                              if (errors.otp) setErrors(prev => { const n = { ...prev }; delete n.otp; return n; });
                            }}
                            error={errors.otp}
                          />
                        </motion.div>
                      )}

                      {/* reCAPTCHA */}
                      {!showRegOtpField && RECAPTCHA_SITE_KEY && (
                        <div className="flex justify-center mt-4">
                          <ReCAPTCHA
                            ref={regCaptchaRef}
                            sitekey={RECAPTCHA_SITE_KEY}
                            onChange={(token) => setRegCaptchaToken(token)}
                            onExpired={() => setRegCaptchaToken(null)}
                            theme="light"
                            size="normal"
                          />
                        </div>
                      )}

                      <motion.button
                        whileHover={{ scale: 1.02, y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        disabled={!isPhoneValid || (showRegOtpField && regOtp.length < 6) || (!showRegOtpField && !regCaptchaToken) || isSubmitting}
                        className={`w-full py-5 bg-[#F2D06B] text-[#549E9E] rounded-full font-black text-sm uppercase tracking-widest shadow-xl shadow-yellow-200/50 flex items-center justify-center gap-4 mt-8 transition-all ${(!isPhoneValid || (showRegOtpField && regOtp.length < 6) || (!showRegOtpField && !regCaptchaToken) || isSubmitting) ? 'opacity-40 grayscale cursor-not-allowed' : ''}`}
                      >
                        <span>{isSubmitting ? t('booking.processing') : (showRegOtpField ? t('booking.verify_continue') : t('booking.get_otp'))}</span>
                        {isSubmitting ? (
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          >
                            <Zap size={18} />
                          </motion.div>
                        ) : (
                          <Zap size={18} />
                        )}
                      </motion.button>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="reg-step-2"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-8"
                    >
                      <div className="flex items-center gap-4 p-4 bg-primary-teal/5 rounded-[30px] mb-8">
                        <div className="w-10 h-10 bg-primary-teal/10 rounded-full flex items-center justify-center text-primary-teal">
                          <CheckCircle2 size={20} />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{t('booking.verified_number')}</p>
                          <p className="text-sm font-black text-[#549E9E] tracking-widest">+91 {phone}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRegStep(1)}
                          className="ml-auto text-[10px] font-bold text-primary-teal uppercase tracking-widest hover:underline"
                        >
                          {t('booking.change')}
                        </button>
                      </div>

                      {/* Row 1: Name & Email */}
                      <div className="grid md:grid-cols-2 gap-8">
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.full_name')}</label>
                          <div className="relative">
                            <User size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${errors.name ? 'text-red-400' : 'text-gray-300'}`} />
                            <input
                              type="text"
                              placeholder={t('booking.full_name')}
                              value={regName}
                              onChange={(e) => {
                                setRegName(e.target.value);
                                if (errors.name) setErrors(prev => { const n = { ...prev }; delete n.name; return n; });
                              }}
                              className={`w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.name ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                            />
                            {errors.name && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.name}</p>}
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.email')}</label>
                          <div className="relative">
                            <Mail size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${errors.email ? 'text-red-400' : 'text-gray-300'}`} />
                            <input
                              type="email"
                              placeholder="your@email.com"
                              value={regEmail}
                              onChange={(e) => {
                                setRegEmail(e.target.value);
                                if (errors.email) setErrors(prev => { const n = { ...prev }; delete n.email; return n; });
                              }}
                              className={`w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.email ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                            />
                            {errors.email && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.email}</p>}
                          </div>
                        </div>
                      </div>

                      {/* Row 2: Age, DOB & Gender */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.age')}</label>
                          <input
                            type="number"
                            placeholder={t('booking.age')}
                            value={regAge}
                            onChange={(e) => {
                              setRegAge(e.target.value);
                              if (errors.age) setErrors(prev => { const n = { ...prev }; delete n.age; return n; });
                            }}
                            className={`w-full bg-gray-50 border-none rounded-full py-4 px-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.age ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                          />
                          {errors.age && <p className="text-[10px] text-red-500 font-bold mt-2 ml-2 uppercase tracking-widest">{errors.age}</p>}
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">Date of Birth</label>
                          <input
                            type="date"
                            max={new Date().toISOString().slice(0, 10)}
                            value={regDateOfBirth}
                            onChange={(e) => {
                              setRegDateOfBirth(e.target.value);
                              const calculated = calculateAgeYearsFromDob(e.target.value);
                              if (calculated !== null) setRegAge(String(calculated));
                              if (errors.age) setErrors(prev => { const n = { ...prev }; delete n.age; return n; });
                            }}
                            className="w-full bg-gray-50 border-none rounded-full py-4 px-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium focus:ring-primary-teal/20"
                          />
                        </div>
                        <div className="space-y-0">
                          <CustomSelect
                            label={t('booking.gender')}
                            options={[
                              { id: 'Male', label: 'Male' },
                              { id: 'Female', label: 'Female' },
                              { id: 'Other', label: 'Other' }
                            ]}
                            value={regGender}
                            onChange={(val) => {
                              setRegGender(val);
                              if (errors.gender) setErrors(prev => { const n = { ...prev }; delete n.gender; return n; });
                            }}
                            icon={User}
                          />
                          {errors.gender && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.gender}</p>}
                        </div>
                      </div>

                      {/* Address */}
                      <div className="grid md:grid-cols-2 gap-8">
                        <CountryInput
                          wrapperClassName="block space-y-2"
                          labelClassName="block text-xs font-black text-primary-teal uppercase tracking-widest pl-4"
                          className="w-full bg-gray-50 border-none rounded-full py-4 px-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium focus:ring-primary-teal/20"
                          clearState={() => setRegState('')} value={regCountry} disabled={isSubmitting} onChange={val => setRegCountry(val)} />
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">
                            {t('patient_registration.state_name', 'State')} <span className="text-red-500">*</span>
                          </label>
                          <StateThemeDropdown country={regCountry}
                            value={regState}
                            onChange={(val) => {
                              setRegState(val);
                              if (errors.state) setErrors(prev => { const n = { ...prev }; delete n.state; return n; });
                            }}
                            buttonClassName={`w-full bg-gray-50 border-none rounded-full py-4 px-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.state ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                            placeholder={t('patient_registration.select_state', 'Select State')}
                            hasError={Boolean(errors.state)}
                          />
                          {errors.state && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.state}</p>}
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">
                            City <span className="text-red-500">*</span>
                          </label>
                          <AddressSuggestionInput required addressField={"city"} addressCountry={regCountry} addressState={regState} addressCity={regCity}
                            type="text"
                            placeholder="City"
                            value={regCity}
                            onChange={(e) => {
                              setRegCity(e.target.value);
                              if (errors.city) setErrors(prev => { const n = { ...prev }; delete n.city; return n; });
                            }}
                            className={`w-full bg-gray-50 border-none rounded-full py-4 px-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.city ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                          />
                          {errors.city && <p className="text-[10px] text-red-500 font-bold mt-2 ml-2 uppercase tracking-widest">{errors.city}</p>}
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">
                            Area / Mohalla / Colony <span className="text-red-500">*</span>
                          </label>
                          <div className="relative">
                            <MapPin size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${errors.address ? 'text-red-400' : 'text-gray-300'}`} />
                            <AddressSuggestionInput required addressField={"area_name"} addressCountry={regCountry} addressState={regState} addressCity={regCity}
                              type="text"
                              placeholder="Area / Mohalla / Colony"
                              value={regAddress}
                              onChange={(e) => {
                                setRegAddress(e.target.value);
                                if (errors.address) setErrors(prev => { const n = { ...prev }; delete n.address; return n; });
                              }}
                              className={`w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.address ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                            />
                            {errors.address && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.address}</p>}
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">
                            {isIndianAddress(regCountry) ? t('patient_registration.pincode') : t('patient_registration.postal_code')} ({t('common.optional', 'Optional')})
                          </label>
                          <input
                            type="text"
                            inputMode={isIndianAddress(regCountry) ? 'numeric' : 'text'}
                            placeholder={isIndianAddress(regCountry) ? '6 digit pincode' : 'Postal / ZIP code'}
                            value={regPincode}
                            onChange={(e) => {
                              setRegPincode(postalInput(e.target.value, regCountry));
                              if (errors.pincode) setErrors(prev => { const n = { ...prev }; delete n.pincode; return n; });
                            }}
                            className={`w-full bg-gray-50 border-none rounded-full py-4 px-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.pincode ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                          />
                          {errors.pincode && <p className="text-[10px] text-red-500 font-bold mt-2 ml-2 uppercase tracking-widest">{errors.pincode}</p>}
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">Ward No ({t('common.optional', 'Optional')})</label>
                          <input
                            type="text"
                            placeholder="Ward No"
                            value={regWardNo}
                            onChange={(e) => setRegWardNo(e.target.value)}
                            className="w-full bg-gray-50 border-none rounded-full py-4 px-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium focus:ring-primary-teal/20"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">Vidhan Sabha ({t('common.optional', 'Optional')})</label>
                          <AddressSuggestionInput addressField={"vidhan_sabha"} addressCountry={regCountry} addressState={regState} addressCity={regCity}
                            type="text"
                            placeholder="Vidhan Sabha"
                            value={regVidhanSabha}
                            onChange={(e) => setRegVidhanSabha(e.target.value)}
                            className="w-full bg-gray-50 border-none rounded-full py-4 px-6 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium focus:ring-primary-teal/20"
                          />
                        </div>
                      </div>

                      {/* Row 4: Passwords */}
                      <div className="grid md:grid-cols-2 gap-8">
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.password')}</label>
                          <div className="relative">
                            <Lock size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${errors.password ? 'text-red-400' : 'text-gray-300'}`} />
                            <input
                              type={showPassword ? "text" : "password"}
                              placeholder={t('booking.password')}
                              value={regPassword}
                              onChange={(e) => {
                                setRegPassword(e.target.value);
                                if (errors.password) setErrors(prev => { const n = { ...prev }; delete n.password; return n; });
                              }}
                              className={`w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-12 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.password ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-primary-teal transition-colors"
                            >
                              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                            {errors.password && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.password}</p>}
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-primary-teal uppercase tracking-widest pl-4">{t('booking.confirm_password')}</label>
                          <div className="relative">
                            <Lock size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${errors.confirmPassword ? 'text-red-400' : 'text-gray-300'}`} />
                            <input
                              type={showConfirmPassword ? "text" : "password"}
                              placeholder={t('booking.confirm_password')}
                              value={regConfirmPassword}
                              onChange={(e) => {
                                setRegConfirmPassword(e.target.value);
                                if (errors.confirmPassword) setErrors(prev => { const n = { ...prev }; delete n.confirmPassword; return n; });
                              }}
                              className={`w-full bg-gray-50 border-none rounded-full py-4 pl-12 pr-12 focus:ring-2 transition-all outline-none text-[#6A6A50] font-medium ${errors.confirmPassword ? 'ring-2 ring-red-100 bg-red-50/30' : 'focus:ring-primary-teal/20'}`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-primary-teal transition-colors"
                            >
                              {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                            {errors.confirmPassword && <p className="text-[10px] text-red-500 font-bold mt-2 ml-4 uppercase tracking-widest">{errors.confirmPassword}</p>}
                          </div>
                        </div>
                      </div>

                      {errors.general && (
                        <div className="p-4 bg-red-50 border border-red-100 rounded-[20px] text-center">
                          <p className="text-xs font-bold text-red-500 uppercase tracking-widest">{errors.general}</p>
                        </div>
                      )}

                      <motion.button
                        whileHover={{ scale: 1.02, y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full py-5 bg-[#F2D06B] text-[#549E9E] rounded-full font-black text-lg uppercase tracking-widest shadow-xl shadow-yellow-200/50 flex items-center justify-center gap-4 mt-8 transition-all ${isSubmitting ? 'opacity-40 grayscale cursor-not-allowed' : ''}`}
                      >
                        <span>{isSubmitting ? t('booking.processing') : t('booking.register_button')}</span>
                        {isSubmitting ? (
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          >
                            <CheckCircle2 size={24} />
                          </motion.div>
                        ) : (
                          <CheckCircle2 size={24} />
                        )}
                      </motion.button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* App Promotion Section */}
      {!isReceptionist && (
        <div className="bg-[#549E9E]/5 py-24 border-t border-[#549E9E]/10">
          <div className="max-w-6xl mx-auto px-6">
            <div className="bg-white rounded-[60px] shadow-2xl border border-gray-100 overflow-hidden flex flex-col lg:flex-row items-center gap-12 lg:gap-20 p-10 lg:p-20 relative">
              {/* Background Accents */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-primary-teal/5 rounded-full -mr-32 -mt-32 blur-3xl" />
              <div className="absolute bottom-0 left-0 w-64 h-64 bg-yellow-400/5 rounded-full -ml-32 -mb-32 blur-3xl" />

              <div className="flex-1 space-y-8 relative z-10">
                <div className="inline-flex items-center gap-3 px-4 py-2 bg-primary-teal/10 rounded-full text-primary-teal font-black text-[10px] uppercase tracking-widest">
                  <Smartphone size={14} />
                  <span>{t('booking.app_promo.mobile_app_available')}</span>
                </div>

                <h2 className="text-3xl lg:text-5xl font-black text-[#549E9E] tracking-tight leading-tight">
                  {t('booking.app_promo.title_1')}<br />
                  <span className="text-[#F2D06B]">{t('booking.app_promo.title_2')}</span>
                </h2>

                <p className="text-gray-500 font-medium leading-relaxed max-w-xl">
                  {t('booking.app_promo.description')}
                </p>

                <div className="grid sm:grid-cols-2 gap-6 pt-4">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-primary-teal/10 flex items-center justify-center text-primary-teal shrink-0">
                      <Zap size={18} />
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-[#549E9E] uppercase tracking-wide">{t('booking.app_promo.features.booking_title')}</h4>
                      <p className="text-[10px] text-gray-400 font-medium">{t('booking.app_promo.features.booking_desc')}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-[#F2D06B]/10 flex items-center justify-center text-[#F2D06B] shrink-0">
                      <Users size={18} />
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-[#549E9E] uppercase tracking-wide">{t('booking.app_promo.features.queue_title')}</h4>
                      <p className="text-[10px] text-gray-400 font-medium">{t('booking.app_promo.features.queue_desc')}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-500 shrink-0">
                      <Clock size={18} />
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-[#549E9E] uppercase tracking-wide">{t('booking.app_promo.features.save_time_title')}</h4>
                      <p className="text-[10px] text-gray-400 font-medium">{t('booking.app_promo.features.save_time_desc')}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-green-50 flex items-center justify-center text-green-500 shrink-0">
                      <CheckCircle2 size={18} />
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-[#549E9E] uppercase tracking-wide">{t('booking.app_promo.features.records_title')}</h4>
                      <p className="text-[10px] text-gray-400 font-medium">{t('booking.app_promo.features.records_desc')}</p>
                    </div>
                  </div>
                </div>


              </div>

              <div className="lg:w-1/3 flex flex-col items-center gap-6 relative">
                <div className="relative group">
                  {/* Scanner Frame */}
                  <div className="absolute inset-0 border-2 border-primary-teal rounded-3xl opacity-20 group-hover:opacity-40 transition-opacity animate-pulse" />
                  <div className="bg-white p-6 rounded-[40px] shadow-2xl relative z-10 border border-gray-50">
                    <img
                      src="/QR.png"
                      alt="Scan to Download"
                      className="w-48 h-48 lg:w-56 lg:h-56 object-contain"
                    />
                    {/* Scanning Line Animation */}
                    <motion.div
                      animate={{ top: ['10%', '90%'] }}
                      transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                      className="absolute left-[10%] right-[10%] h-0.5 bg-primary-teal shadow-[0_0_15px_rgba(84,158,158,0.8)] z-20"
                    />
                    {/* Status Overlay */}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity bg-white/80 z-30 rounded-[40px]">
                      <span className="text-[10px] font-black text-[#549E9E] uppercase tracking-widest bg-white px-4 py-2 rounded-full shadow-lg border border-gray-100">{t('booking.app_promo.under_development')}</span>
                    </div>
                  </div>
                </div>

                <div className="text-center">
                  <p className="text-[10px] font-black text-orange-400 uppercase tracking-[0.3em] mb-2 animate-pulse">{t('booking.app_promo.coming_soon')}</p>
                  <div className="flex justify-center gap-1">
                    <div className="w-1 h-1 rounded-full bg-[#F2D06B]" />
                    <div className="w-1 h-1 rounded-full bg-primary-teal/30" />
                    <div className="w-1 h-1 rounded-full bg-primary-teal/50" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <AnimatePresence>
        {showBookingHealthDetails && isHealthDetailsOpen && (
          <div className="fixed inset-0 z-[210] flex items-center justify-center p-3 sm:p-5">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsHealthDetailsOpen(false)}
              className="absolute inset-0 bg-gray-900/55 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              className="relative w-full max-w-3xl max-h-[92vh] bg-white rounded-[32px] sm:rounded-[40px] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="bg-gradient-to-r from-primary-teal to-[#438787] p-5 sm:p-7 text-white">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                      <ClipboardList size={24} />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg sm:text-xl font-black uppercase tracking-wider">Health Details</h2>
                        <span className="px-2.5 py-1 rounded-full bg-white/15 text-[9px] font-black uppercase tracking-widest">Optional</span>
                      </div>
                      <p className="text-xs sm:text-sm text-white/80 font-medium mt-1">Jo jankari available ho, sirf wahi bharein.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsHealthDetailsOpen(false)}
                    className="p-2 rounded-full hover:bg-white/15 transition-colors"
                    aria-label="Close health details"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="p-4 sm:p-6 border-b border-gray-100 bg-white">
                <div className="grid grid-cols-2 gap-2 p-1.5 bg-gray-100 rounded-full">
                  {([
                    ['VITALS', `Vitals ${completedVitalsCount}/4`],
                    ['HISTORY', `Health History ${completedHistoryCount}/8`],
                  ] as const).map(([tab, label]) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setHealthDetailsTab(tab)}
                      className={`py-3 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all ${healthDetailsTab === tab ? 'bg-white text-primary-teal shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5 sm:p-7 overflow-y-auto flex-1" style={{ overscrollBehavior: 'contain' }}>
                {healthDetailsTab === 'VITALS' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-primary-teal uppercase tracking-widest pl-3">O2 / SPO2</label>
                      <div className="relative">
                        <input type="number" min="0" max="100" inputMode="numeric" value={healthDetails.oxygen_saturation} onChange={(e) => updateHealthDetail('oxygen_saturation', e.target.value)} placeholder="98" className="w-full bg-gray-50 rounded-[24px] py-4 pl-5 pr-12 outline-none text-gray-700 font-medium focus:ring-2 focus:ring-primary-teal/20" />
                        <span className="absolute right-5 top-1/2 -translate-y-1/2 text-xs font-black text-gray-400">%</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-primary-teal uppercase tracking-widest pl-3">Blood Pressure</label>
                      <input type="text" maxLength={20} value={healthDetails.blood_pressure} onChange={(e) => updateHealthDetail('blood_pressure', e.target.value)} placeholder="120/80" className="w-full bg-gray-50 rounded-[24px] py-4 px-5 outline-none text-gray-700 font-medium focus:ring-2 focus:ring-primary-teal/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-primary-teal uppercase tracking-widest pl-3">Height</label>
                      <input type="text" maxLength={20} value={healthDetails.patient_height} onChange={(e) => updateHealthDetail('patient_height', e.target.value)} placeholder="170 cm or 5'8&quot;" className="w-full bg-gray-50 rounded-[24px] py-4 px-5 outline-none text-gray-700 font-medium focus:ring-2 focus:ring-primary-teal/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-primary-teal uppercase tracking-widest pl-3">Weight</label>
                      <input type="text" maxLength={20} value={healthDetails.patient_weight} onChange={(e) => updateHealthDetail('patient_weight', e.target.value)} placeholder="65 kg" className="w-full bg-gray-50 rounded-[24px] py-4 px-5 outline-none text-gray-700 font-medium focus:ring-2 focus:ring-primary-teal/20" />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {([
                      ['occupation', 'Occupation', 'e.g. Teacher, Business'],
                      ['history_present_illness', 'Current Problem Since When', 'Problem kab se hai aur zaroori details'],
                      ['history_past_illness', 'Previous Major Illness', 'Purani bimari, operation ya treatment'],
                      ['allergies_history', 'Known Allergies', 'Medicine ya food allergy'],
                      ['family_history', 'Family Medical History', 'Family mein chal rahi major diseases'],
                      ['personal_social_history', 'Lifestyle / Habits', 'Sleep, tobacco, alcohol ya doosri habits'],
                      ['mental_mind_status', 'Mental / Emotional Concern', 'Stress, anxiety, mood ya sleep concern'],
                      ['gynecological_history', "Women's Health History", 'Agar applicable ho tabhi bharein'],
                    ] as const).map(([field, label, placeholder]) => (
                      <div key={field} className="space-y-2">
                        <label className="text-[10px] font-black text-primary-teal uppercase tracking-widest pl-3">{label}</label>
                        {field === 'occupation' ? (
                          <input type="text" maxLength={255} value={healthDetails[field]} onChange={(e) => updateHealthDetail(field, e.target.value)} placeholder={placeholder} className="w-full bg-gray-50 rounded-[22px] py-3.5 px-5 outline-none text-gray-700 font-medium focus:ring-2 focus:ring-primary-teal/20" />
                        ) : (
                          <textarea rows={2} maxLength={5000} value={healthDetails[field]} onChange={(e) => updateHealthDetail(field, e.target.value)} placeholder={placeholder} className="w-full bg-gray-50 rounded-[22px] py-3.5 px-5 outline-none text-gray-700 font-medium focus:ring-2 focus:ring-primary-teal/20 resize-none" />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-5 sm:p-6 bg-gray-50 border-t border-gray-100 flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setHealthDetails({
                      oxygen_saturation: '',
                      blood_pressure: '',
                      patient_height: '',
                      patient_weight: '',
                      occupation: '',
                      history_present_illness: '',
                      history_past_illness: '',
                      family_history: '',
                      allergies_history: '',
                      gynecological_history: '',
                      personal_social_history: '',
                      mental_mind_status: '',
                    });
                    setIsHealthDetailsOpen(false);
                  }}
                  className="px-6 py-3.5 rounded-full text-[10px] font-black uppercase tracking-widest text-gray-400 hover:bg-gray-200 transition-colors"
                >
                  {hasOptionalHealthDetails ? 'Clear & Skip' : 'Skip for now'}
                </button>
                <button type="button" onClick={() => setIsHealthDetailsOpen(false)} className="px-7 py-3.5 rounded-full bg-primary-teal text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-primary-teal/20 hover:bg-[#468686] transition-colors">
                  Save & Continue Booking
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Success Modal */}
      {sourceBookingId && isAppointmentSuccess && <React.Suspense fallback={
        <div role="status" className="fixed inset-0 z-[210] flex flex-col items-center justify-center gap-4 bg-white/95 text-teal-700"><p>Appointment confirmed!</p>{!isReceptionist && <button type="button" className="rounded-full border px-5 py-3" onClick={() => { setSourceBookingId(null); setIsAppointmentSuccess(false); navigate('/my-appointments'); }}>View Appointments</button>}</div>
      }><BookingSourcePrompt appointmentId={sourceBookingId} token={token} reception={isReceptionist} apiUrl={isReceptionist ? `/api/v1/receptionist/appointments/${sourceBookingId}/discovery-source` : undefined} onDone={finishAppointmentBooking}/></React.Suspense>}
      <AnimatePresence>
        {(showSuccess || isAppointmentSuccess) && !sourceBookingId && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setShowSuccess(false); setIsAppointmentSuccess(false); }}
              className="absolute inset-0 bg-[#549E9E]/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-[50px] shadow-2xl overflow-hidden p-12 text-center"
            >
              <button
                onClick={() => { setShowSuccess(false); setIsAppointmentSuccess(false); }}
                className="absolute top-6 right-6 p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400"
              >
                <X size={20} />
              </button>

              <div className="w-24 h-24 bg-primary-teal/10 rounded-full flex items-center justify-center mx-auto mb-8">
                <CheckCircle2 size={48} className="text-primary-teal" />
              </div>

              <h3 className="text-2xl font-black text-[#549E9E] uppercase tracking-tight mb-4">
                {isAppointmentSuccess ? t('booking.booking_confirmed') : t('booking.reg_complete')}
              </h3>
              <p className="text-gray-500 font-medium leading-relaxed mb-10">
                {isAppointmentSuccess
                  ? t('booking.booking_success_desc')
                  : t('booking.reg_success_desc')
                }
              </p>

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => { setShowSuccess(false); setIsAppointmentSuccess(false); if (isAppointmentSuccess) finishAppointmentBooking(); }}
                className="w-full py-4 bg-[#549E9E] text-white rounded-full font-black text-xs uppercase tracking-widest shadow-xl shadow-primary-teal/20"
              >
                {isAppointmentSuccess ? t('booking.view_appointments') : t('common.got_it')}
              </motion.button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
