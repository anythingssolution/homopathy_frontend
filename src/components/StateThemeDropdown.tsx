import AddressSuggestionInput from './AddressSuggestionInput';

export interface StateThemeDropdownProps {
  country: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
  placeholder?: string;
  hasError?: boolean;
  id?: string;
}

export default function StateThemeDropdown({country,value,onChange,disabled,buttonClassName,className,placeholder,hasError,id}: StateThemeDropdownProps) {
  return <AddressSuggestionInput required id={id} addressField="state_name" addressCountry={country}
    aria-label={placeholder || 'State / Province'} aria-invalid={hasError} value={value} disabled={disabled}
    className={buttonClassName || className} maxLength={100} placeholder={placeholder}
    onChange={event => onChange(event.target.value)} />;
}
