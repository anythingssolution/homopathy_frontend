import AddressSuggestionInput from './AddressSuggestionInput';
import React from 'react';
import { useTranslation } from 'react-i18next';
import StateThemeDropdown from './StateThemeDropdown';

export type PatientAddressExtraField = 'ward_no' | 'vidhan_sabha' | 'state_name';

export default function PatientAddressExtraFields({
  values,
  onChange,
  disabled,
  inputClassName,
  labelClassName = 'block text-[10px] font-black uppercase tracking-widest text-gray-500',
  errors,
}: {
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
      {(['ward_no', 'vidhan_sabha', 'state_name'] as const).map((field) => {
        const isState = field === 'state_name';
        const labelText = t(
          `patient_registration.${field === 'ward_no' ? 'ward' : field}`,
          field === 'ward_no'
            ? 'Ward No.'
            : field === 'state_name'
            ? 'State'
            : 'Vidhan Sabha',
        );

        return (
          <div key={field}>
            <label className={labelClassName}>
              <span>{labelText}</span>
              {isState && <span className="text-red-500"> *</span>}
            </label>
            {isState ? (
              <div className="relative">
                <StateThemeDropdown
                  value={values.state_name}
                  onChange={(val) => onChange('state_name', val)}
                  disabled={disabled}
                  buttonClassName={inputClassName}
                  placeholder={t('patient_registration.select_state', 'Select State')}
                  hasError={Boolean(errors?.state_name)}
                />
                {errors?.state_name && (
                  <p className="text-red-500 text-xs mt-1 normal-case font-normal">{errors.state_name}</p>
                )}
              </div>
            ) : (
              <AddressSuggestionInput addressField={field === 'vidhan_sabha' ? 'vidhan_sabha' : undefined} addressState={values.state_name} addressCity={''}
                type="text"
                value={values[field]}
                maxLength={field === 'ward_no' ? 50 : 150}
                disabled={disabled}
                onChange={(event) => onChange(field, event.target.value)}
                className={inputClassName}
              />
            )}
          </div>
        );
      })}
    </>
  );
}
