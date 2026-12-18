import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuiz, quizRequest, shuffleOptions } from './quiz.ts';

const passages = [
  { filename: 'Other.pdf', text: 'Nothing to see here.' },
  {
    filename: 'Session 4.pdf',
    text: '71.72%\nAccuracy of digital-twin\npredictions (17 tasks)\n~50%\nof true experimental effects\nreplicated {x}',
  },
];
const reply = {
  quote: '71.72% Accuracy of digital-twin predictions (17 tasks).',
  question: 'How accurate were the twins?',
  options: ['~50%', '87.67%', '71.72%', '62.9% {b} "quoted"'],
  answer: 2,
  explanation: 'It was 71.72%.',
};
const question = { ...reply, source: 'Session 4.pdf' };

test('reads questions, even inside a code block, and finds the source itself', () => {
  const text = 'Here you go:\n```json\n' + JSON.stringify([reply, reply]) + '\n```';
  assert.deepEqual(parseQuiz(text, passages), [question, question]);
});

test('keeps the complete questions when the reply is cut off', () => {
  assert.equal(parseQuiz(JSON.stringify([reply, reply]).slice(0, -30), passages).length, 1);
});

test('drops questions that cannot be answered', () => {
  const bad = [
    { ...reply, answer: 4 },
    { ...reply, answer: '2' },
    { ...reply, options: ['A', 'B'] },
    { ...reply, options: ['71.72%', '71.72%', '71.72%', 'C'] },
    { ...reply, question: ' ' },
  ];
  assert.deepEqual(parseQuiz(JSON.stringify(bad), passages), []);
});

test('drops an answer its quote does not back, such as the wrong figure from a slide', () => {
  assert.deepEqual(parseQuiz(JSON.stringify([{ ...reply, answer: 0 }]), passages), []);
  const title = { ...reply, options: ['Gender', 'Hobby', 'Hometown', 'Age'], answer: 0 };
  assert.deepEqual(parseQuiz(JSON.stringify([title]), passages), []);
});

test('drops a quote that is not in the documents, or is missing', () => {
  const invented = { ...reply, quote: '71.72% accuracy across all human surveys' };
  assert.deepEqual(parseQuiz(JSON.stringify([invented]), passages), []);
  assert.deepEqual(parseQuiz(JSON.stringify([{ ...reply, quote: undefined }]), passages), []);
  assert.deepEqual(parseQuiz(JSON.stringify([reply]), []), []);
});

test('an empty or unreadable reply gives no questions', () => {
  assert.deepEqual(parseQuiz('[]', passages), []);
  assert.deepEqual(parseQuiz('Sorry, I cannot do that.', passages), []);
});

test('a blank topic asks for a quiz on the whole course', () => {
  assert.match(quizRequest('  '), /key concepts/);
  assert.match(quizRequest(' network effects '), /about: network effects$/);
});

test('shuffling moves the options but keeps the right answer right', () => {
  const positions = new Set<number>();
  for (let i = 0; i < 200; i++) {
    const mixed = shuffleOptions(question);
    assert.equal(mixed.options[mixed.answer], '71.72%');
    assert.deepEqual([...mixed.options].sort(), [...question.options].sort());
    positions.add(mixed.answer);
  }
  assert.equal(positions.size, 4);
});
