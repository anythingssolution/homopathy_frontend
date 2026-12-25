import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { XCircle, X, Truck, PackageCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNotifications } from '../../context/NotificationContext';

type Props = {
  prescription: {
    consultation_id: number;
    workflow_status: string;
    patient?: { full_name?: string };
    pricing?: { delivery_mode?: string | null };
    medication_bill?: { delivery_mode?: string | null };
  };
  token: string | null;
  onCancelled: () => unknown;
  courierRegister?: boolean;
  disabledReason?: string;
};

export default function CancelDispenseAction({ prescription, token, onCancelled, courierRegister = false, disabledReason }: Props) {
  const { t } = useTranslation();
  const { addToast } = useNotifications();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  if (prescription.workflow_status !== 'READY_FOR_MEDICAL') return null;

  const copy = (key: string, fallback: string) => courierRegister ? t(`reports_next.courier_register.${key}`, fallback) : fallback;
  const cancelLabel = copy('cancel_dispense', 'Cancel Dispense');
  const unableToCancel = copy('cancel_error', 'Unable to cancel dispensing');
  const canSubmit = Boolean(token && !disabledReason && !saving && (courierRegister || (mode && reason.trim())));
  const headingId = `cancel-dispense-${prescription.consultation_id}`;
  const actionClass = courierRegister
    ? 'inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[9px] font-black uppercase text-rose-700 hover:border-rose-300 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400'
    : 'inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[10px] font-bold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50';

  const openDialog = () => {
    setReason('');
    setMode(prescription.pricing?.delivery_mode || prescription.medication_bill?.delivery_mode || '');
    setOpen(true);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      const action = courierRegister ? 'cancel-courier' : 'cancel';
      const response = await fetch(`/api/v1/medical/prescriptions/${prescription.consultation_id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(courierRegister ? { reason: reason.trim() } : { delivery_mode: mode, reason: reason.trim() }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || unableToCancel);
      setOpen(false);
      addToast(copy('cancel_success', 'Dispensing cancelled'), 'success');
      await onCancelled();
    } catch (error) {
      addToast(error instanceof Error ? error.message : unableToCancel, 'error');
    } finally {
      setSaving(false);
    }
  };

  return <>
    <button type="button" disabled={Boolean(disabledReason)} title={disabledReason} onClick={openDialog} className={actionClass}>
      <XCircle size={courierRegister ? 12 : 14} className="shrink-0" aria-hidden="true" />{cancelLabel}
    </button>
    {open && createPortal(
      <dialog ref={dialog} onCancel={event => { if (saving) event.preventDefault(); else setOpen(false); }} aria-labelledby={headingId} className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-0 text-gray-800 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm">
        <form onSubmit={submit} className="space-y-4 p-5">
          <div className="-mx-5 -mt-5 flex items-start justify-between gap-3 border-b border-[#549E9E]/15 bg-[#549E9E]/[0.08] p-5">
            <div>
              <h3 id={headingId} className="text-base font-black text-[#287777]">{cancelLabel}</h3>
              <p className="mt-1 text-sm text-gray-600">{prescription.patient?.full_name}</p>
              <p className="mt-1 text-xs text-gray-500">{copy('cancel_prescription_history', 'The original prescription will remain in the patient’s history.')}</p>
            </div>
            <button type="button" disabled={saving} aria-label={copy('cancel_close', 'Close cancellation')} onClick={() => setOpen(false)} className="rounded-full p-1.5 text-gray-400 hover:bg-white hover:text-gray-700"><X size={16} /></button>
          </div>
          {courierRegister ? (
            <p className="flex items-center gap-2 text-sm font-bold"><Truck size={16} className="text-[#549E9E]" />{copy('cancel_courier_delivery', 'Courier delivery')}</p>
          ) : (
            <fieldset disabled={saving}>
              <legend className="mb-2 text-sm font-bold">Delivery mode <span className="text-red-500">*</span></legend>
              <div className="grid grid-cols-2 gap-2">
                {['HAND_DELIVERY', 'COURIER'].map(value => (
                  <label key={value} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${mode === value ? 'border-[#549E9E] bg-[#549E9E]/10' : 'border-gray-200'}`}>
                    {value === 'COURIER' ? <Truck size={16} className="shrink-0 text-[#549E9E]" /> : <PackageCheck size={16} className="shrink-0 text-[#549E9E]" />}
                    <input required type="radio" name="cancel-delivery-mode" value={value} checked={mode === value} onChange={() => setMode(value)} />
                    {value === 'COURIER' ? 'Courier' : 'Hand Delivery'}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <label className="block text-sm font-bold">
            {courierRegister ? copy('cancel_reason_optional', 'Cancellation reason (optional)') : <>Cancellation reason <span className="text-red-500">*</span></>}
            <textarea autoFocus required={!courierRegister} maxLength={1000} disabled={saving} rows={2} value={reason} onChange={event => setReason(event.target.value)} className="mt-2 w-full rounded-lg border border-gray-200 p-3 text-sm font-normal outline-none focus:border-[#549E9E]" placeholder={courierRegister ? undefined : 'Why is this medicine not being dispensed?'} />
          </label>
          <div className="-mx-5 -mb-5 flex flex-wrap justify-end gap-2 border-t border-gray-100 bg-gray-50 px-5 py-4">
            <button type="button" disabled={saving} onClick={() => setOpen(false)} className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-bold">{copy('cancel_keep_pending', 'Keep Pending')}</button>
            <button type="submit" disabled={!canSubmit} className="rounded-lg bg-red-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? copy('cancel_saving', 'Cancelling…') : copy('cancel_confirm', 'Confirm Cancellation')}</button>
          </div>
        </form>
      </dialog>,
      document.body,
    )}
  </>;
}
