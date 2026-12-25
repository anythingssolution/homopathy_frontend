type Amount = number | string;

type CourierAmounts = {
  medicine_gross: Amount; medicine_discount: Amount;
  courier_gross: Amount; courier_discount: Amount;
};

export const courierRegisterAmounts = (row: CourierAmounts) => {
  const medicineGross = Number(row.medicine_gross) || 0;
  const deliveryGross = Number(row.courier_gross) || 0;
  const medicineNet = Math.max(0, medicineGross - (Number(row.medicine_discount) || 0));
  const deliveryNet = Math.max(0, deliveryGross - (Number(row.courier_discount) || 0));
  const gross = medicineGross + deliveryGross;
  const net = medicineNet + deliveryNet;
  return { gross, discount: gross - net, net };
};

export const summarizeCourierRegister = (rows: (CourierAmounts & { is_pending?: boolean; is_cancelled?: boolean })[]) => {
  const summary = { dispensed: 0, cancelled: 0, pending: 0, net: 0 };
  for (const row of rows) {
    if (row.is_cancelled) summary.cancelled++;
    else if (row.is_pending) summary.pending++;
    else {
      summary.dispensed++;
      summary.net += courierRegisterAmounts(row).net;
    }
  }
  return summary;
};
