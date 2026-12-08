export const isIndianAddress = (country: string) => country.normalize('NFKC').trim().toLowerCase() === 'india';
export const postalCodeValid = (value: string, country: string) => !value.trim() ||
  (isIndianAddress(country) ? /^\d{6}$/ : /^[\p{L}\p{N}][\p{L}\p{N} -]{0,19}$/u).test(value.trim());
export const postalInput = (value: string, country: string) =>
  isIndianAddress(country) ? value.replace(/\D/g, '').slice(0, 6) : value.slice(0, 20);
