import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { formatRepeatSameShortText, getRepeatSamePrintBlocks } from './prescriptionFormat';
import PrescriptionPrint from '../components/PrescriptionPrint';
import AllVisitsPrint from '../components/AllVisitsPrint';

test('formatRepeatSameShortText formats month splits and single selections without labels', () => {
  assert.equal(
    formatRepeatSameShortText({ isSame: true, isRepeat: true, sameMonths: 1, repeatMonths: 2 }),
    '1mS 2mR',
  );
  assert.equal(
    formatRepeatSameShortText({ isSame: true, isRepeat: false, sameMonths: 3, repeatMonths: 0 }),
    '3mS',
  );
  assert.equal(
    formatRepeatSameShortText({ isSame: false, isRepeat: true, sameMonths: 0, repeatMonths: 2 }),
    '2mR',
  );
});

test('formatRepeatSameShortText formats day toggles as dS/dR and keeps English code in Hindi', () => {
  assert.equal(
    formatRepeatSameShortText({ isSame: true, isRepeat: false, durationDays: 15 }),
    '15dS',
  );
  assert.equal(
    formatRepeatSameShortText({ isSame: false, isRepeat: true, durationDays: 30 }),
    '30dR',
  );
  assert.equal(
    formatRepeatSameShortText({ isSame: true, isRepeat: true, sameMonths: 1, repeatMonths: 2, isHi: true }),
    '1mS 2mR',
  );
  assert.equal(
    formatRepeatSameShortText({ isSame: true, isRepeat: false, durationDays: 0 }),
    'S',
  );
  assert.equal(
    formatRepeatSameShortText({ isSame: false, isRepeat: false, sameMonths: 0, repeatMonths: 0, durationDays: 15 }),
    '',
  );
  assert.deepEqual(
    getRepeatSamePrintBlocks({ isSame: true, isRepeat: true, sameMonths: 1, repeatMonths: 2 }),
    [
      { key: 'same', label: '', value: '1mS' },
      { key: 'repeat', label: '', value: '2mR' },
    ],
  );
});

test('PrescriptionPrint renders compact 1mS 2mR code without SAME/REPEAT labels in English and Hindi', () => {
  const consultation = {
    is_same: 1,
    is_repeat: 1,
    same_months: 1,
    repeat_months: 2,
    medication_duration_days: 90,
    symptoms: 'Cold',
    medications: [],
  };
  const appointment = {
    appointment_date: '2026-11-28',
    patient_full_name: 'Test Patient',
  };

  for (const lang of ['en', 'hi'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(PrescriptionPrint, { consultation, appointment, lang }),
    );
    assert.match(html, />1mS 2mR</);
    assert.doesNotMatch(html, />SAME</);
    assert.doesNotMatch(html, />REPEAT</);
    assert.doesNotMatch(html, />समान</);
    assert.doesNotMatch(html, />दोहराएँ</);
  }
});

test('AllVisitsPrint renders compact day/month codes without SAME/REPEAT labels', () => {
  const html = renderToStaticMarkup(
    React.createElement(AllVisitsPrint, {
      patient: { patient_uuid: 'DTH_1', full_name: 'Test Patient' },
      visits: [
        {
          record_type: 'CONSULTATION',
          source_id: 101,
          event_at: '2026-11-28T10:00:00Z',
          consultation: {
            is_repeat: 1,
            repeat_months: 0,
            same_months: 0,
            medication_duration_days: 30,
            symptoms: 'Fever',
            medications: [],
          },
        },
      ],
      lang: 'hi',
    }),
  );

  assert.match(html, />30dR</);
  assert.doesNotMatch(html, />दोहराएँ</);
  assert.doesNotMatch(html, />REPEAT</);
});
