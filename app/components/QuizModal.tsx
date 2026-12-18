'use client';

import { Check, FileText, GraduationCap, X } from 'lucide-react';
import { useState } from 'react';
import { parseQuiz, QUIZ_PROMPT, quizRequest, shuffleOptions, type QuizQuestion } from '@/lib/quiz';
import type { ChatResponse } from '../types';

interface QuizModalProps {
  onClose: () => void;
  chatModel: string;
  documentIds: string[] | undefined; // undefined searches every document
  scope: string; // For example "all documents"
}

const LETTERS = ['A', 'B', 'C', 'D'];

export default function QuizModal({ onClose, chatModel, documentIds, scope }: QuizModalProps) {
  const [topic, setTopic] = useState('');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answered = Object.keys(picks).length;
  const score = questions.filter((q, i) => picks[i] === q.answer).length;

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/backend/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: quizRequest(topic),
          settings: { chat_model: chatModel, top_k: 10, min_score: 0.2, system_prompt: QUIZ_PROMPT },
          document_ids: documentIds,
        }),
      });
      if (!res.ok) throw new Error('The quiz could not be created. Please try again.');
      const data: ChatResponse = await res.json();
      const quiz = parseQuiz(data.answer, data.sources).map((q) => shuffleOptions(q));
      if (quiz.length === 0) {
        throw new Error('Your documents don’t have enough on this topic. Try another one.');
      }
      setQuestions(quiz);
      setPicks({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The quiz could not be created.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quiz-title"
        className="relative bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-columbia-600" />
            <h2 id="quiz-title" className="text-lg font-semibold text-slate-800">Quiz me</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close quiz"
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <form onSubmit={start}>
            <label htmlFor="quiz-topic" className="block text-sm font-medium text-slate-700 mb-2">
              What do you want to practice?
            </label>
            <div className="flex gap-3">
              <input
                id="quiz-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="A topic, or leave empty for the whole course"
                disabled={loading}
                className="flex-1 min-w-0 px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-columbia-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2.5 bg-columbia-600 text-white rounded-lg hover:bg-columbia-700 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {loading ? 'Writing…' : questions.length > 0 ? 'New quiz' : 'Start quiz'}
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Questions are written from {scope}. Each answer shows the passage it came from, so you can check it.
            </p>
          </form>

          {error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {questions.map((q, i) => {
            const pick = picks[i];
            const done = pick !== undefined;
            return (
              <div key={`${i}-${q.question}`} className="border border-slate-200 rounded-xl p-4">
                <p className="font-medium text-slate-800 mb-3">
                  {i + 1}. {q.question}
                </p>
                <div className="space-y-2">
                  {q.options.map((option, j) => {
                    const right = done && j === q.answer;
                    const wrong = done && j === pick && j !== q.answer;
                    return (
                      <button
                        key={option}
                        onClick={() => setPicks((prev) => ({ ...prev, [i]: j }))}
                        disabled={done}
                        className={`w-full flex items-start gap-3 text-left text-sm px-3 py-2 rounded-lg border transition-colors ${
                          right
                            ? 'border-green-500 bg-green-50 text-green-900'
                            : wrong
                              ? 'border-red-400 bg-red-50 text-red-900'
                              : done
                                ? 'border-slate-200 text-slate-500'
                                : 'border-slate-200 text-slate-700 hover:border-columbia-400 hover:bg-columbia-50'
                        }`}
                      >
                        <span className="font-semibold">{LETTERS[j]}</span>
                        <span className="flex-1">{option}</span>
                        {right && <Check className="w-4 h-4 flex-shrink-0" aria-label="Correct answer" />}
                        {wrong && <X className="w-4 h-4 flex-shrink-0" aria-label="Your answer, incorrect" />}
                      </button>
                    );
                  })}
                </div>
                {done && (
                  <div className="mt-3 text-sm text-slate-600">
                    <p>
                      <strong>{pick === q.answer ? 'Correct.' : 'Not quite.'}</strong> {q.explanation}
                    </p>
                    <p className="mt-2 pl-3 border-l-2 border-columbia-300 text-xs italic">
                      &ldquo;{q.quote}&rdquo;
                    </p>
                    <p className="flex items-center gap-1.5 mt-1 text-xs text-columbia-700">
                      <FileText className="w-3.5 h-3.5 flex-shrink-0" /> {q.source}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {questions.length > 0 && (
          <div
            aria-live="polite"
            className="px-6 py-3 border-t border-slate-200 bg-slate-50 text-sm font-medium text-slate-700"
          >
            Score: {score} of {questions.length}
            {answered < questions.length && ` · ${questions.length - answered} to go`}
          </div>
        )}
      </div>
    </div>
  );
}
