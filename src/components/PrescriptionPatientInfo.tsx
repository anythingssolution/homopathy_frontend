import { formatPatientRegistration } from '../utils/patientRegistration';
import React from 'react';

interface PrescriptionPatientInfoProps {
  patientId?: string | null;
  name?: string | null;
  age?: string | number | null;
  ageDisplay?: string | null;
  gender?: string | null;
  date: string;
  contactNumber?: string | null;
  postalCode?: string | null;
  country?: string | null;
  address?: string | null;
  isHi?: boolean;
}

export default function PrescriptionPatientInfo({
  patientId,
  name,
  age,
  ageDisplay,
  gender,
  date,
  contactNumber,
  country,
  postalCode,
  address,
  isHi = false,
}: PrescriptionPatientInfoProps) {
  // Legacy saved addresses place the PIN before the city. Reorder only the
  // standalone PIN segment for printing, preserving all other address text.
  const addressParts = (address || '').split(',').map(part => part.trim()).filter(Boolean);
  const pinParts = addressParts.filter(part => /^[1-9]\d{5}$/.test(part));
  const displayAddress = country && postalCode
    ? [...addressParts.filter(part => part !== postalCode && part !== country), postalCode, country].join(', ')
    : country ? address : [...addressParts.filter(part => !/^[1-9]\d{5}$/.test(part)), ...pinParts].join(', ');
  return (
    <div className="w-full mb-4 px-1 mt-1 font-bold text-gray-800 text-[10px]">
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[#cc3333]">
        <span className="text-[11px] font-black uppercase tracking-wider">
          {isHi ? 'रजिस्ट्रेशन नं. :' : 'Reg. No. :'}
        </span>
        <span className="font-mono text-[14px] font-black tracking-wide leading-tight">
          {formatPatientRegistration(patientId, isHi ? 'hi' : 'en')}
        </span>
      </div>

      <div className="mt-2 w-1/2 pr-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline gap-1.5">
            <span className="shrink-0 text-gray-500">{isHi ? 'नाम :' : 'Name :'}</span>
            <span className="font-black uppercase tracking-wide text-[#1a2b4c]">{name || 'N/A'}</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span>
              <span className="text-gray-500">{isHi ? 'उम्र :' : 'Age :'}</span>{' '}
              <span className="text-[#1a2b4c]">{ageDisplay || (age ? `${age}${isHi ? ' वर्ष' : ' Y'}` : 'N/A')}</span>
            </span>
            <span>
              <span className="text-gray-500">{isHi ? 'लिंग :' : 'Gender :'}</span>{' '}
              <span className="capitalize text-[#1a2b4c]">{gender || 'N/A'}</span>
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="shrink-0 text-gray-500">{isHi ? 'दिनांक :' : 'Date :'}</span>
            <span className="text-[#1a2b4c]">{date}</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="shrink-0 text-gray-500">{isHi ? 'संपर्क नंबर :' : 'Contact Number :'}</span>
            <span className="font-black tracking-wide text-[#1a2b4c]">{contactNumber || 'N/A'}</span>
          </div>
          {displayAddress && (
            <div className="flex items-baseline gap-1.5">
              <span className="shrink-0 text-gray-500">{isHi ? 'पता :' : 'Address :'}</span>
              <span className="min-w-0 break-words uppercase text-[#1a2b4c]">{displayAddress}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
