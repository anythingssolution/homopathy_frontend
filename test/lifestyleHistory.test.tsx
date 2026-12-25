import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import LifestyleHistoryFields, { lifestyleQuestions, parseLifestyleHistory, hasLifestyleHistory } from '../src/components/dashboard/history/LifestyleHistoryFields';

const render = (value: ReturnType<typeof parseLifestyleHistory>, disabled = false) => renderToStaticMarkup(
  <LifestyleHistoryFields value={value} onChange={() => {}} disabled={disabled} familyNotes="" onFamilyNotesChange={() => {}} />,
);

test('the agreed answers appear within the existing nine questions', () => {
  assert.equal(lifestyleQuestions.length, 9);
  assert.deepEqual(lifestyleQuestions[0].choices.map(option => option[1]), ['Good', 'Average', 'Bad']);
  assert.deepEqual(lifestyleQuestions[1].choices.map(option => option[1]), ['Good', 'Average', 'Bad']);
  assert.deepEqual(lifestyleQuestions[2].choices.map(option => option[1]), ['Angry', 'Calm', 'Irritable', 'Emotional']);
  const html = render(parseLifestyleHistory(null));
  assert.match(html, /Sleep Quality/);
  assert.match(html, />2\. Appetite</);
  assert.match(html, />3\. Nature</);
  assert.doesNotMatch(html, /What is causing stress\?/);
  assert.doesNotMatch(html, /What do you overthink about\?/);
});

test('old drafts and completed records map into the agreed options without losing history', () => {
  const old = parseLifestyleHistory({ sleep_disturbed: 'YES', appetite_disturbed: 'NO', irritable_nature: 'YES',
    thirst: 'LARGE', stress: 'YES', family_history: 'YES', father_details: 'Existing family note' });
  assert.equal(old.sleep_disturbed, 'BAD');
  assert.equal(old.appetite_disturbed, 'GOOD');
  assert.equal(old.irritable_nature, 'IRRITABLE');
  assert.equal(old.thirst, 'LARGE');
  assert.equal(old.stress_details, '');
  assert.equal(old.father_details, 'Existing family note');
  assert.equal(parseLifestyleHistory({ irritable_nature: 'NO' }).irritable_nature, 'CALM');
  assert.equal(parseLifestyleHistory({ sleep_disturbed: 'AVERAGE' }).sleep_disturbed, 'AVERAGE');
  assert.equal(hasLifestyleHistory(old), true);
  assert.deepEqual(parseLifestyleHistory(JSON.stringify(old)), old);
});

test('stress and overthinking text restores only when its corresponding answer is Yes', () => {
  const data = parseLifestyleHistory({ stress: 'YES', stress_details: 'Work pressure', overthinking: 'YES', overthinking_details: 'Family concerns' });
  const html = render(data);
  assert.match(html, /What is causing stress\?/);
  assert.match(html, /What do you overthink about\?/);
  assert.match(html, /Work pressure/);
  assert.match(html, /Family concerns/);
  const readOnly = render(data, true);
  assert.match(readOnly, /<textarea[^>]+disabled=""/);
  const noStress = parseLifestyleHistory({ ...data, stress: 'NO' });
  assert.equal(noStress.stress_details, '');
  assert.equal(noStress.overthinking_details, 'Family concerns');
  assert.doesNotMatch(render(noStress), /What is causing stress\?/);
  assert.match(render(noStress), /What do you overthink about\?/);
  const cleared = parseLifestyleHistory({ ...data, overthinking: null });
  assert.equal(cleared.overthinking_details, '');
  assert.doesNotMatch(render(cleared), /What do you overthink about\?/);
});
