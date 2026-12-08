import { useTranslation } from 'react-i18next';
import AddressSuggestionInput from './AddressSuggestionInput';

export default function CountryInput({ value, onChange, clearState, disabled, className, wrapperClassName, labelClassName }: {
  value: string; onChange: (country: string) => void; clearState: () => void; disabled?: boolean;
  className: string; wrapperClassName?: string; labelClassName?: string;
}) {
  const { t } = useTranslation();
  return <label className={wrapperClassName || "block"}>
    <span className={labelClassName}>{t('patient_registration.country_optional')}</span>
    <AddressSuggestionInput addressField="country_name" value={value} maxLength={100}
      onFocus={event => event.currentTarget.select()} disabled={disabled} className={className}
      onChange={event => {
        const next = event.target.value;
        if (next.trim() && next.trim().toLowerCase() !== value.trim().toLowerCase()) clearState();
        onChange(next);
      }} />
  </label>;
}
