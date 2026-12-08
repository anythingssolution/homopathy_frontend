import CountryInput from './CountryInput';
import AddressSuggestionInput from './AddressSuggestionInput';
import React from 'react';
import { useTranslation } from 'react-i18next';
import StateThemeDropdown from './StateThemeDropdown';

export type PatientAddressExtraField = 'country_name' | 'ward_no' | 'vidhan_sabha' | 'state_name';

export default function PatientAddressExtraFields({
  children,
  values,
  onChange,
  disabled,
  inputClassName,
  labelClassName = 'block text-[10px] font-black uppercase tracking-widest text-gray-500',
  errors,
}: {
  children: React.ReactNode;
  values: Record<PatientAddressExtraField, string>;
  onChange: (field: PatientAddressExtraField, value: string) => void;
  disabled?: boolean;
  inputClassName: string;
  labelClassName?: string;
  errors?: Record<string, string>;
}) {
  const { t } = useTranslation();

  return (
    <>
      <CountryInput clearState={() => onChange('state_name', '')} value={values.country_name} disabled={disabled} className={inputClassName} labelClassName={labelClassName} onChange={val => onChange('country_name', val)} />
      <div>
        <label className={labelClassName}>
          {t('patient_registration.state_name')} <span className="text-red-500">*</span>
        </label>
        <StateThemeDropdown country={values.country_name} value={values.state_name}
          onChange={value => onChange('state_name', value)} disabled={disabled}
          buttonClassName={inputClassName} placeholder={t('patient_registration.select_state')}
          hasError={Boolean(errors?.state_name)} />
        {errors?.state_name && <p className="mt-1 text-xs text-red-500">{errors.state_name}</p>}
      </div>
      {children}
      {(['ward_no', 'vidhan_sabha'] as const).map(field => (
        <div key={field}>
          <label className={labelClassName}>
            {t(field === 'ward_no' ? 'patient_registration.ward' : 'patient_registration.vidhan_sabha')} ({t('common.optional')})
          </label>
          <AddressSuggestionInput addressField={field === 'vidhan_sabha' ? field : undefined}
            addressCountry={values.country_name} addressState={values.state_name}
            value={values[field]} maxLength={field === 'ward_no' ? 50 : 150} disabled={disabled}
            onChange={event => onChange(field, event.target.value)} className={inputClassName} />
        </div>
      ))}
    </>
  );
}
