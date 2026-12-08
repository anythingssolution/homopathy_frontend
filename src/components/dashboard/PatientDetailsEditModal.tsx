import { isIndianAddress, postalInput, postalCodeValid } from '../../utils/postalCode';
import CountryInput from '../CountryInput';
import AddressSuggestionInput from '../AddressSuggestionInput';
import React, { useState, useEffect } from "react";
import { X, Save, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { calculateAgeYearsFromDob } from "../../utils/ageDisplay";
import StateThemeDropdown from "../StateThemeDropdown";

interface PatientDetailsEditModalProps {
  isOpen: boolean;
  patientData: {
    patient_id: number;
    full_name: string;
    age: string | number;
    date_of_birth?: string | null;
    gender: string;
    mobile_no: string;
    area_name: string;
    ward_no: string;
    vidhan_sabha: string;
    state_name: string; country_name: string;
    pincode: string;
    city: string;
  };
  onClose: () => void;
  onSave: (data: {
    full_name: string;
    age: number;
    date_of_birth?: string | null;
    gender: string;
    mobile_no: string;
    area_name: string;
    ward_no: string;
    vidhan_sabha: string;
    state_name: string; country_name: string;
    pincode: string;
    city: string;
  }) => Promise<void>;
}

export default function PatientDetailsEditModal({
  isOpen,
  patientData,
  onClose,
  onSave,
}: PatientDetailsEditModalProps) {
  const { t } = useTranslation();
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [mobileNo, setMobileNo] = useState("");
  const [areaName, setAreaName] = useState("");
  const [extraAddress, setExtraAddress] = useState({ ward_no: "", vidhan_sabha: "", country_name: "", state_name: "" });
  const [pincode, setPincode] = useState("");
  const [city, setCity] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen && patientData) {
      setFullName(patientData.full_name || "");
      setAge(String(patientData.age || ""));
      setDateOfBirth(patientData.date_of_birth ? String(patientData.date_of_birth).slice(0, 10) : "");
      setGender(patientData.gender || "");
      setMobileNo(patientData.mobile_no || "");
      setAreaName(patientData.area_name || "");
      setExtraAddress({ ward_no: patientData.ward_no || "", vidhan_sabha: patientData.vidhan_sabha || "", country_name: patientData.country_name || "", state_name: patientData.state_name || "" });
      setPincode(patientData.pincode || "");
      setCity(patientData.city || "");
      setErrors({});
      setIsSaving(false);
    }
  }, [isOpen, patientData]);

  useEffect(() => {
    if (!isOpen) return;
    window.dispatchEvent(new Event('lenis:stop'));
    return () => {
      window.dispatchEvent(new Event('lenis:start'));
    };
  }, [isOpen]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    const trimmedName = fullName.trim();
    if (!trimmedName || trimmedName.length > 100) {
      newErrors.full_name = "Name must be between 1 and 100 characters";
    }
    const parsedAge = dateOfBirth ? calculateAgeYearsFromDob(dateOfBirth) : Number(age);
    if (parsedAge === null || !Number.isInteger(parsedAge) || parsedAge < 0 || parsedAge > 120 || (!dateOfBirth && parsedAge < 1)) {
      newErrors.age = "Age must be between 1 and 120";
    }
    if (!["male", "female", "other"].includes(gender.toLowerCase())) {
      newErrors.gender = "Please select a valid gender";
    }
    const trimmedMobile = mobileNo.trim();
    if (!/^[0-9]{10,15}$/.test(trimmedMobile)) {
      newErrors.mobile_no = "Mobile must be 10 to 15 digits";
    }
    const trimmedArea = areaName.trim();
    if (!trimmedArea) {
      newErrors.area_name = "Area / Mohalla / Colony is required";
    } else if (trimmedArea.length > 150) {
      newErrors.area_name = "Area / Mohalla / Colony must be at most 150 characters";
    }
    if (pincode.trim() && !postalCodeValid(pincode.trim(), extraAddress.country_name)) {
      newErrors.pincode = isIndianAddress(extraAddress.country_name) ? "Pincode must contain exactly 6 digits" : 'Enter a valid postal code (up to 20 letters, digits, spaces or hyphens).';
    }
    const trimmedCity = city.trim();
    if (!trimmedCity || trimmedCity.length > 100) {
      newErrors.city = "City is required";
    }
    const trimmedState = extraAddress.state_name.trim();
    if (!trimmedState) {
      newErrors.state_name = "State is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setIsSaving(true);
    try {
      await onSave({
        full_name: fullName.trim(),
        age: dateOfBirth ? calculateAgeYearsFromDob(dateOfBirth) ?? Number(age) : Number(age),
        date_of_birth: dateOfBirth || null,
        gender: gender.toLowerCase(),
        mobile_no: mobileNo.trim(),
        area_name: areaName.trim(),
        ward_no: extraAddress.ward_no.trim(),
        vidhan_sabha: extraAddress.vidhan_sabha.trim(),
       country_name: extraAddress.country_name.trim(), state_name: extraAddress.state_name.trim(),
        pincode: pincode.trim(),
        city: city.trim(),
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      data-lenis-prevent
      data-lenis-prevent-wheel
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        data-lenis-prevent
        data-lenis-prevent-wheel
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl mx-4 overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="bg-[#549E9E] px-6 py-4 flex items-center justify-between shrink-0">
          <h3 className="text-white font-black text-sm uppercase tracking-widest">
            {t("patient_edit.title", "Edit Patient Details")}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-white/20 rounded-lg transition-all cursor-pointer"
          >
            <X size={18} className="text-white" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          data-lenis-prevent
          data-lenis-prevent-wheel
          className="p-6 overflow-y-auto space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column: Personal Information */}
            <div className="space-y-4">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#549E9E] border-b border-gray-100 pb-1">
                Personal Information
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5">
                  {t("patient_edit.full_name", "Full Name")} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={`w-full px-4 py-2 border rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E] ${errors.full_name ? "border-red-400" : "border-gray-200"}`}
                  disabled={isSaving}
                />
                {errors.full_name && (
                  <p className="text-red-500 text-xs mt-1">{errors.full_name}</p>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5">
                  {t("patient_edit.mobile", "Mobile Number")} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={mobileNo}
                  maxLength={15}
                  onChange={(e) => setMobileNo(e.target.value.replace(/[^0-9]/g, ""))}
                  className={`w-full px-4 py-2 border rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E] ${errors.mobile_no ? "border-red-400" : "border-gray-200"}`}
                  disabled={isSaving}
                />
                {errors.mobile_no && (
                  <p className="text-red-500 text-xs mt-1">{errors.mobile_no}</p>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5">
                  {t("patient_edit.gender", "Gender")} <span className="text-red-500">*</span>
                </label>
                <select
                  value={gender.toLowerCase()}
                  onChange={(e) => setGender(e.target.value)}
                  className={`w-full px-4 py-2 border rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E] ${errors.gender ? "border-red-400" : "border-gray-200"}`}
                  disabled={isSaving}
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
                {errors.gender && (
                  <p className="text-red-500 text-xs mt-1">{errors.gender}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5">
                    {t("patient_edit.age", "Age")} {!dateOfBirth && <span className="text-red-500">*</span>}
                  </label>
                  <input
                    type="number"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    min={dateOfBirth ? 0 : 1}
                    max={120}
                    className={`w-full px-4 py-2 border rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E] ${errors.age ? "border-red-400" : "border-gray-200"}`}
                    disabled={isSaving}
                  />
                  {errors.age && (
                    <p className="text-red-500 text-xs mt-1">{errors.age}</p>
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => {
                      setDateOfBirth(e.target.value);
                      const calculated = calculateAgeYearsFromDob(e.target.value);
                      if (calculated !== null) setAge(String(calculated));
                    }}
                    className="w-full px-4 py-2 border rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E] border-gray-200"
                    disabled={isSaving}
                  />
                </div>
              </div>
            </div>

            {/* Right Column: Address & Location */}
            <div className="space-y-4">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#549E9E] border-b border-gray-100 pb-1">
                Address & Location
              </div>

              <div className="grid grid-cols-2 gap-3">
                <CountryInput
                  wrapperClassName="block"
                  labelClassName="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5"
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E]"
                  clearState={() => setExtraAddress(current => ({ ...current, state_name: '' }))} value={extraAddress.country_name} disabled={isSaving} onChange={val => setExtraAddress(current => ({ ...current, country_name: val }))} />
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5">
                    State <span className="text-red-500">*</span>
                  </label>
                  <StateThemeDropdown country={extraAddress.country_name}
                    value={extraAddress.state_name}
                    onChange={(val) => {
                      setExtraAddress((current) => ({ ...current, state_name: val }));
                      if (val.trim()) {
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.state_name;
                          return next;
                        });
                      }
                    }}
                    disabled={isSaving}
                    buttonClassName={`w-full px-4 py-2 border rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E] ${errors.state_name ? "border-red-400" : "border-gray-200"}`}
                    placeholder="Select or type state / province"
                    hasError={Boolean(errors.state_name)}
                  />
                  {errors.state_name && <p className="text-red-500 text-xs mt-1">{errors.state_name}</p>}
                </div>
              </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5">
                    City <span className="text-red-500">*</span>
                  </label>
                  <AddressSuggestionInput required addressField={"city"} addressCountry={extraAddress.country_name} addressState={extraAddress.state_name} addressCity={city}
                    type="text"
                    value={city}
                    maxLength={100}
                    onChange={(e) => setCity(e.target.value)}
                    className={`w-full px-4 py-2 border rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E] ${errors.city ? "border-red-400" : "border-gray-200"}`}
                    disabled={isSaving}
                  />
                  {errors.city && <p className="text-red-500 text-xs mt-1">{errors.city}</p>}
                </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5">
                  Area / Mohalla / Colony <span className="text-red-500">*</span>
                </label>
                <AddressSuggestionInput addressField={"area_name"} addressCountry={extraAddress.country_name} addressState={extraAddress.state_name} addressCity={city}
                  type="text"
                  required
                  value={areaName}
                  maxLength={150}
                  onChange={(e) => setAreaName(e.target.value)}
                  className={`w-full px-4 py-2 border rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E] ${errors.area_name ? "border-red-400" : "border-gray-200"}`}
                  disabled={isSaving}
                />
                {errors.area_name && <p className="text-red-500 text-xs mt-1">{errors.area_name}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5">
                    {isIndianAddress(extraAddress.country_name) ? 'Pincode' : 'Postal / ZIP code'} (Optional)
                  </label>
                  <input
                    type="text"
                    inputMode={isIndianAddress(extraAddress.country_name) ? 'numeric' : 'text'}
                    value={pincode}
                    onChange={(e) => setPincode(postalInput(e.target.value, extraAddress.country_name))}
                    className={`w-full px-4 py-2 border rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E] ${errors.pincode ? "border-red-400" : "border-gray-200"}`}
                    disabled={isSaving}
                  />
                  {errors.pincode && <p className="text-red-500 text-xs mt-1">{errors.pincode}</p>}
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5">
                    Ward No. (Optional)
                  </label>
                  <input
                    type="text"
                    value={extraAddress.ward_no}
                    maxLength={50}
                    onChange={(e) => setExtraAddress((current) => ({ ...current, ward_no: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E]"
                    disabled={isSaving}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1.5">
                  Vidhan Sabha (Optional)
                </label>
                <AddressSuggestionInput addressField={"vidhan_sabha"} addressCountry={extraAddress.country_name} addressState={extraAddress.state_name} addressCity={city}
                  type="text"
                  value={extraAddress.vidhan_sabha}
                  maxLength={150}
                  onChange={(e) => setExtraAddress((current) => ({ ...current, vidhan_sabha: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm font-bold text-gray-800 transition-all focus:outline-none focus:ring-4 focus:ring-[#549E9E]/10 focus:border-[#549E9E]"
                  disabled={isSaving}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-5 py-2.5 border border-gray-200 rounded-lg text-sm font-bold text-gray-600 hover:bg-gray-50 transition-all cursor-pointer disabled:opacity-50"
            >
              {t("patient_edit.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 bg-[#549E9E] text-white rounded-lg text-sm font-bold hover:bg-[#478787] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-sm"
            >
              {isSaving ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Save size={16} />
              )}
              {isSaving
                ? t("patient_edit.saving", "Saving...")
                : t("patient_edit.save", "Save Changes")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
