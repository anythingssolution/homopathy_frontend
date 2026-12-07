import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  RecentlyDeletedModal,
  fetchEditablePatientByLookup,
  formatFieldName,
  formatRemainingWindow,
} from './PatientManagementModals';

test('fetchEditablePatientByLookup prefers exact registration ID search and matches exact patient_id', async () => {
  const previousFetch = globalThis.fetch;
  const requestedUrls: string[] = [];

  globalThis.fetch = async (url) => {
    requestedUrls.push(String(url));
    return new Response(
      JSON.stringify({
        success: true,
        data: [
          {
            patient_id: 99,
            patient_uuid: 'DTH_1001',
            full_name: 'Other Patient',
            age: 35,
            gender: 'male',
            mobile_no: '9999999999',
            area_name: 'Civil Lines',
            city: 'Raipur',
            state_name: 'Chhattisgarh',
            total_appointments: 1,
            last_appointment_date: null,
            updated_at: '2026-12-01T10:00:00Z',
          },
          {
            patient_id: 102,
            patient_uuid: 'DTH_100',
            full_name: 'Target Patient',
            age: 28,
            gender: 'female',
            mobile_no: '9876543210',
            area_name: 'Devendra Nagar',
            city: 'Raipur',
            state_name: 'Chhattisgarh',
            pincode: '492001',
            total_appointments: 4,
            last_appointment_date: '2026-12-05',
            updated_at: '2026-12-05T10:00:00Z',
          },
        ],
      }),
      { status: 200 },
    );
  };

  try {
    const matched = await fetchEditablePatientByLookup('test-token', {
      patient_id: 102,
      patient_uuid: 'DTH_100',
      mobile_no: '9876543210',
      full_name: 'Target Patient',
    });

    assert.equal(requestedUrls.length, 1);
    const params = new URL(requestedUrls[0], 'http://localhost').searchParams;
    assert.equal(params.get('search'), 'DTH_100');
    assert.equal(params.get('search_by'), 'id');
    assert.equal(matched.patient_id, 102);
    assert.equal(matched.area_name, 'Devendra Nagar');
    assert.equal(matched.pincode, '492001');
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('fetchEditablePatientByLookup falls back to mobile_no when patient_uuid lookup misses and rejects missing record', async () => {
  const previousFetch = globalThis.fetch;
  const requestedUrls: string[] = [];

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    requestedUrls.push(urlStr);
    const params = new URL(urlStr, 'http://localhost').searchParams;
    if (params.get('search_by') === 'id') {
      return new Response(JSON.stringify({ success: true, data: [] }), { status: 200 });
    }
    if (params.get('search') === '9876543210') {
      return new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              patient_id: 205,
              patient_uuid: '',
              full_name: 'Mobile Fallback',
              age: 40,
              gender: 'male',
              mobile_no: '9876543210',
              area_name: 'Purani Basti',
              city: 'Raipur',
              state_name: 'Chhattisgarh',
              total_appointments: 0,
              last_appointment_date: null,
              updated_at: '2026-12-01T10:00:00Z',
            },
          ],
        }),
        { status: 200 },
      );
    }
    return new Response(JSON.stringify({ success: true, data: [] }), { status: 200 });
  };

  try {
    const matched = await fetchEditablePatientByLookup('test-token', {
      patient_id: 205,
      patient_uuid: 'TEMP_1',
      mobile_no: '9876543210',
    });
    assert.equal(requestedUrls.length, 2);
    assert.equal(matched.patient_id, 205);
    assert.equal(matched.area_name, 'Purani Basti');

    await assert.rejects(
      fetchEditablePatientByLookup('test-token', {
        patient_id: 999999,
        mobile_no: '0000000000',
      }),
      /Unable to locate editable details/,
    );
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('formatFieldName formats primary and family member audit fields cleanly', () => {
  assert.equal(formatFieldName('area_name'), 'Area Name');
  assert.equal(formatFieldName('family_member.relationship'), 'Relationship');
});

test('formatRemainingWindow and RecentlyDeletedModal show clean restore state without error alerts', () => {
  assert.equal(formatRemainingWindow(23 * 60 + 15), '23h 15m left');
  assert.equal(formatRemainingWindow(22 * 60), '22h left');
  assert.equal(formatRemainingWindow(45), '45m left');

  const html = renderToStaticMarkup(
    React.createElement(RecentlyDeletedModal, {
      isOpen: true,
      onClose: () => {},
      isLoading: false,
      restoringKey: null,
      search: '',
      setSearch: () => {},
      inlineNotice: '',
      onRestore: async () => {},
      onRefresh: async () => {},
      items: [
        {
          entity_type: 'PATIENT',
          patient_id: 10,
          family_member_id: null,
          patient_uuid: 'DTH_10',
          full_name: 'Rahul Sharma',
          mobile_no: '9876543210',
          gender: 'male',
          age: 34,
          relationship: null,
          primary_patient_name: null,
          deleted_at: '2026-12-07T10:00:00Z',
          minutes_remaining: 22 * 60,
          linked_family_members_count: 2,
          active_family_members_count: null,
          can_restore: true,
          restore_block_reason: null,
        },
        {
          entity_type: 'FAMILY_MEMBER',
          patient_id: 20,
          family_member_id: 201,
          patient_uuid: 'DTH_20',
          full_name: 'Neha Verma',
          mobile_no: '9123456789',
          gender: 'female',
          age: 28,
          relationship: 'Spouse',
          primary_patient_name: 'Amit Verma',
          deleted_at: '2026-12-07T11:30:00Z',
          minutes_remaining: 45,
          linked_family_members_count: 0,
          active_family_members_count: 5,
          can_restore: false,
          restore_block_reason: 'Remove 1 active family member (5/5) to restore',
        },
      ],
    }),
  );

  assert.match(html, /Rahul Sharma/);
  assert.match(html, /\+2 family/);
  assert.match(html, /22h left/);
  assert.match(html, />Restore</);
  assert.match(html, /Neha Verma/);
  assert.match(html, /45m left/);
  assert.match(html, /5\/5 Active/);
  assert.match(html, /Remove 1 active family member \(5\/5\) to restore/);
});
