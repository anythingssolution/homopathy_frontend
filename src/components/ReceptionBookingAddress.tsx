import { isIndianAddress, postalInput, postalCodeValid } from '../utils/postalCode';
import CountryInput from './CountryInput';
import AddressSuggestionInput from './AddressSuggestionInput';
import React, { useState, useEffect, useRef } from 'react';
import { MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import StateThemeDropdown from './StateThemeDropdown';

type PatientAddress = { patient_id: number; address?: string | null; area_name?: string | null; ward_no?: string | null; vidhan_sabha?: string | null; state_name?: string | null; country_name?: string | null; city?: string | null; pincode?: string | null };

export default function ReceptionBookingAddress({ patient, token, onSaved, validationRequest = 0 }: { validationRequest?: number; patient: PatientAddress; token: string | null; onSaved: (patient: PatientAddress) => void }) {
  const { i18n } = useTranslation();
  const label = (en: string, hi: string) => i18n.language.startsWith('hi') ? hi : en;
  const address = patient.address || [patient.area_name, patient.pincode, patient.city, patient.state_name, patient.country_name].filter(Boolean).join(', ');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ area_name: patient.area_name || '', ward_no: patient.ward_no || '', vidhan_sabha: patient.vidhan_sabha || '', country_name: patient.country_name || '', state_name: patient.state_name || '', city: patient.city || '', pincode: patient.pincode || '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const addressSection = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const isMissingRequired = !patient.state_name?.trim() || !patient.city?.trim() || !(patient.area_name?.trim() || patient.address?.trim());
    if (!validationRequest || !isMissingRequired) return;
    setEditing(true);
    setError(label('State, Area, and City must be saved before booking.', 'बुकिंग से पहले राज्य, क्षेत्र और शहर सेव करना आवश्यक है।'));
    const frame = requestAnimationFrame(() => {
      addressSection.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [validationRequest]);
  const save = async () => {
    if (!token || saving) return;
    if (!form.area_name.trim() || !form.city.trim()) { setError(label('Area and city are required.', 'क्षेत्र और शहर आवश्यक हैं।')); return; }
    if (!form.state_name.trim()) { setError(label('State is required.', 'राज्य आवश्यक है।')); return; }
    if (form.pincode && !postalCodeValid(form.pincode, form.country_name)) { setError(isIndianAddress(form.country_name) ? label('Pincode must contain 6 digits.', 'पिनकोड 6 अंकों का होना चाहिए।') : 'Enter a valid postal code (up to 20 letters, digits, spaces or hyphens).'); return; }
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/receptionist/patients/${patient.patient_id}`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ area_name: form.area_name.trim(), ward_no: form.ward_no.trim(), vidhan_sabha: form.vidhan_sabha.trim(), country_name: form.country_name.trim() || null, state_name: form.state_name.trim(), city: form.city.trim(), pincode: form.pincode || null }),
      });
      const result = await response.json();
      if (!response.ok || !result.success || !result.data?.patient) throw new Error(result.message || label('Unable to save address.', 'पता सेव नहीं हुआ।'));
      onSaved(result.data.patient);
      setEditing(false);
    } catch (err) { setError(err instanceof Error ? err.message : label('Unable to save address.', 'पता सेव नहीं हुआ।')); }
    finally { setSaving(false); }
  };
  return <div ref={addressSection} className="bg-gray-50 border border-gray-100 rounded-[26px] p-5 space-y-4">
    <div className="flex justify-between items-start gap-4">
      <div className="flex gap-3">
        <MapPin size={20} className="text-primary-teal shrink-0 mt-1" />
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-primary-teal mb-1">{label('Patient account address', 'मरीज के खाते का पता')}</p>
          <p className={`text-sm font-medium ${address ? 'text-gray-600' : 'text-gray-400 italic'}`}>{address || label('No address provided', 'पता दर्ज नहीं है')}</p>
        </div>
      </div>
      {!editing && <button type="button" onClick={() => { setForm({ area_name: patient.area_name || '', ward_no: patient.ward_no || '', vidhan_sabha: patient.vidhan_sabha || '', country_name: patient.country_name || '', state_name: patient.state_name || '', city: patient.city || '', pincode: patient.pincode || '' }); setError(''); setEditing(true); }} className="px-4 py-2 bg-primary-teal/10 text-primary-teal text-[10px] font-black uppercase tracking-widest rounded-full hover:bg-primary-teal/20 whitespace-nowrap">{address ? label('Edit Address', 'पता बदलें') : label('Add Address', 'पता जोड़ें')}</button>}
    </div>
    {editing && <>
      <div className="grid md:grid-cols-3 gap-4">
        <CountryInput
          wrapperClassName="space-y-2 text-xs font-bold text-primary-teal"
          labelClassName="block"
          className="w-full rounded-full bg-white border border-gray-100 py-3 px-4 outline-none focus:ring-2 focus:ring-primary-teal/20 text-gray-700 font-medium"
          clearState={() => setForm(current => ({ ...current, state_name: '' }))} value={form.country_name} disabled={saving} onChange={val => setForm(current => ({ ...current, country_name: val }))} />
            <div className="space-y-2 text-xs font-bold text-primary-teal">
              <span>{label('State', 'राज्य')} <span className="text-red-500">*</span></span>
              <StateThemeDropdown country={form.country_name}
                value={form.state_name}
                onChange={(val) => setForm(current => ({ ...current, state_name: val }))}
                disabled={saving}
                buttonClassName="w-full rounded-full bg-white border border-gray-100 py-3 px-4 outline-none focus:ring-2 focus:ring-primary-teal/20 text-gray-700 font-medium"
                placeholder={label('Select or type state / province', 'राज्य / प्रांत चुनें या लिखें')}
              />
            </div>
        {([['city', label('City', 'शहर')], ['area_name', label('Area / Mohalla / Colony', 'क्षेत्र / मोहल्ला / कॉलोनी')], ['pincode', (isIndianAddress(form.country_name) ? label('Pincode (optional)', 'पिनकोड (वैकल्पिक)') : label('Postal / ZIP code (optional)', 'पोस्टल / ज़िप कोड (वैकल्पिक)'))]] as const).map(([key, title]) => <label key={key} className="space-y-2 text-xs font-bold text-primary-teal">
          <span>{title}{(key === 'area_name' || key === 'city') && <span className="text-red-500"> *</span>}</span>
          <AddressSuggestionInput required={key !== 'pincode'} addressField={key === 'pincode' ? undefined : key} addressCountry={form.country_name} addressState={form.state_name} addressCity={form.city} disabled={saving} value={form[key]} maxLength={key === 'pincode' ? (isIndianAddress(form.country_name) ? 6 : 20) : key === 'city' ? 100 : 150} inputMode={key === 'pincode' && isIndianAddress(form.country_name) ? 'numeric' : 'text'} onChange={event => setForm(current => ({ ...current, [key]: key === 'pincode' ? postalInput(event.target.value, form.country_name) : event.target.value }))} className="w-full rounded-full bg-white border border-gray-100 py-3 px-4 outline-none focus:ring-2 focus:ring-primary-teal/20 text-gray-700 font-medium" />
        </label>)}
        {([['ward_no', label('Ward No. (optional)', 'वार्ड नंबर (वैकल्पिक)')], ['vidhan_sabha', label('Vidhan Sabha (optional)', 'विधानसभा (वैकल्पिक)')]] as const).map(([key, title]) => (
            <label key={key} className="space-y-2 text-xs font-bold text-primary-teal">
              <span>{title}</span>
              <AddressSuggestionInput addressField={key === 'vidhan_sabha' ? key : undefined} addressCountry={form.country_name} addressState={form.state_name} addressCity={form.city} name={key} type="text" disabled={saving} value={form[key]} maxLength={key === 'ward_no' ? 50 : 150}
                onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))}
                className="w-full rounded-full bg-white border border-gray-100 py-3 px-4 outline-none focus:ring-2 focus:ring-primary-teal/20 text-gray-700 font-medium" />
            </label>
        ))}
      </div>
      {error && <p role="alert" className="text-xs font-bold text-red-600">{error}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" disabled={saving} onClick={() => setEditing(false)} className="px-4 py-2 rounded-full text-xs font-bold text-gray-500">{label('Cancel', 'रद्द करें')}</button>
        <button type="button" disabled={saving} onClick={save} className="px-5 py-2 rounded-full bg-primary-teal text-white text-xs font-black disabled:opacity-50">{saving ? label('Saving…', 'सेव हो रहा है…') : label('Save Address', 'पता सेव करें')}</button>
      </div>
    </>}
  </div>;
}
