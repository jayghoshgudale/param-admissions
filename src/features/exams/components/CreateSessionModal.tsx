import React, { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { Passage, ExamType, ProgrammingTestCase } from '../types';

interface CreateSessionModalProps {
  passages: Passage[];
  onClose: () => void;
  onSuccess: () => void;
}

const PROGRAMMING_LANGUAGES = [
  {
    id: 100,
    name: 'Python 3.12',
    monaco: 'python',
    starter: `import sys

def main():
    lines = sys.stdin.read().splitlines()
    if not lines:
        return
    # Calculate sum of two numbers
    num1 = int(lines[0])
    num2 = int(lines[1])
    print(num1 + num2)

if __name__ == '__main__':
    main()`,
  },
  {
    id: 102,
    name: 'JavaScript (Node.js 22)',
    monaco: 'javascript',
    starter: `const fs = require('fs');

function main() {
    const input = fs.readFileSync(0, 'utf-8').trim().split('\\n');
    if (input.length < 2) return;
    const a = parseInt(input[0], 10);
    const b = parseInt(input[1], 10);
    console.log(a + b);
}

main();`,
  },
  {
    id: 105,
    name: 'C++ (GCC 14)',
    monaco: 'cpp',
    starter: `#include <iostream>
using namespace std;

int main() {
    int a, b;
    if (cin >> a >> b) {
        cout << (a + b) << endl;
    }
    return 0;
}`,
  },
  {
    id: 103,
    name: 'C (GCC 14)',
    monaco: 'c',
    starter: `#include <stdio.h>

int main() {
    int a, b;
    if (scanf("%d %d", &a, &b) == 2) {
        printf("%d\\n", a + b);
    }
    return 0;
}`,
  },
  {
    id: 91,
    name: 'Java (JDK 17)',
    monaco: 'java',
    starter: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        if (scanner.hasNextInt()) {
            int a = scanner.nextInt();
            int b = scanner.nextInt();
            System.out.println(a + b);
        }
    }
}`,
  },
];

export const CreateSessionModal: React.FC<CreateSessionModalProps> = ({ passages, onClose, onSuccess }) => {
  const [examType, setExamType] = useState<ExamType>('typing');

  // Common Fields
  const [title, setTitle] = useState('Typing Speed & Accuracy Evaluation');
  const [sessionCode, setSessionCode] = useState<string>('');
  const [batchId, setBatchId] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<number>(15);
  const [passingScore, setPassingScore] = useState<number>(70);

  // Typing Specific Fields
  const [passageId, setPassageId] = useState<string>(passages.length > 0 ? passages[0].id : '');
  const [targetWpm, setTargetWpm] = useState<number>(30);
  const [targetAccuracy, setTargetAccuracy] = useState<number>(90);

  // Programming Specific Fields
  const [selectedLangId, setSelectedLangId] = useState<number>(100);
  const [problemStatement, setProblemStatement] = useState<string>(
    '### Problem Statement\nWrite a program that takes two integers from standard input (each on a separate line or separated by space) and outputs their sum.\n\n### Input Format\nLine 1: Integer A\nLine 2: Integer B\n\n### Output Format\nSingle integer representing A + B.'
  );
  const [starterCode, setStarterCode] = useState<string>(PROGRAMMING_LANGUAGES[0].starter);
  const [testCases, setTestCases] = useState<ProgrammingTestCase[]>([
    { id: '1', input: '3\n5', expected_output: '8' },
    { id: '2', input: '10\n20', expected_output: '30' },
    { id: '3', input: '-5\n15', expected_output: '10' },
  ]);

  const [batches, setBatches] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchBatches();
    generateSessionCode(examType);
  }, []);

  const generateSessionCode = (type: ExamType) => {
    const prefix = type === 'typing' ? 'TYPE' : 'PROG';
    setSessionCode(`${prefix}-${Math.floor(100000 + Math.random() * 900000)}`);
  };

  const handleTypeChange = (type: ExamType) => {
    setExamType(type);
    generateSessionCode(type);
    if (type === 'programming' && title === 'Typing Speed & Accuracy Evaluation') {
      setTitle('Python Data Structures & Logic Evaluation');
    } else if (type === 'typing' && title === 'Python Data Structures & Logic Evaluation') {
      setTitle('Typing Speed & Accuracy Evaluation');
    }
  };

  const handleLanguageChange = (langId: number) => {
    setSelectedLangId(langId);
    const selected = PROGRAMMING_LANGUAGES.find((l) => l.id === langId);
    if (selected) {
      setStarterCode(selected.starter);
    }
  };

  const fetchBatches = async () => {
    try {
      const { data, error: bErr } = await supabase
        .from('batches')
        .select('id, timing, courses(name)');
      if (bErr) throw bErr;
      const formatted = (data || []).map((b: any) => ({
        id: b.id,
        name: `${b.courses?.name || 'Batch'} (${b.timing})`,
      }));
      setBatches(formatted);
    } catch (err) {
      console.error('Error fetching batches:', err);
    }
  };

  const handleAddTestCase = () => {
    setTestCases([
      ...testCases,
      { id: Date.now().toString(), input: '', expected_output: '' },
    ]);
  };

  const handleRemoveTestCase = (id: string) => {
    setTestCases(testCases.filter((tc) => tc.id !== id));
  };

  const handleTestCaseChange = (id: string, field: 'input' | 'expected_output', value: string) => {
    setTestCases(
      testCases.map((tc) => (tc.id === id ? { ...tc, [field]: value } : tc))
    );
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a session title.');
      return;
    }

    if (examType === 'typing' && !passageId) {
      setError('Please select a passage from the passage bank.');
      return;
    }

    if (examType === 'programming') {
      if (!problemStatement.trim()) {
        setError('Please enter a problem statement.');
        return;
      }
      if (testCases.length === 0) {
        setError('Please provide at least 1 test case for grading.');
        return;
      }
      for (let i = 0; i < testCases.length; i++) {
        if (testCases[i].expected_output.trim() === '') {
          setError(`Test Case ${i + 1} requires an expected output.`);
          return;
        }
      }
    }

    setLoading(true);
    setError(null);

    try {
      const selectedPassage = passages.find((p) => p.id === passageId);
      const selectedLangObj = PROGRAMMING_LANGUAGES.find((l) => l.id === selectedLangId);

      const templateTitle =
        examType === 'typing'
          ? `${title} (${selectedPassage?.language === 'mr' ? 'Marathi' : 'English'} ${targetWpm} WPM)`
          : `${title} (${selectedLangObj?.name || 'Programming'})`;

      const templateDesc =
        examType === 'typing'
          ? `Typing evaluation test with target speed ${targetWpm} WPM and duration ${durationMinutes} mins`
          : `Programming code execution test with ${testCases.length} automated test cases`;

      const publicConfig =
        examType === 'typing'
          ? {
              passage_id: passageId,
              target_wpm: targetWpm,
              target_accuracy: targetAccuracy,
              language: selectedPassage?.language || 'en',
            }
          : {
              language_id: selectedLangId,
              language_name: selectedLangObj?.name || 'Python 3.12',
              problem_statement: problemStatement,
              starter_code: starterCode,
              sample_test_cases: testCases.length > 1 ? testCases.slice(0, 1) : [],
              total_test_cases: testCases.length,
            };

      const { data: rpcData, error: rpcErr } = await supabase.rpc('create_exam_session_atomic', {
        p_title: templateTitle,
        p_type: examType,
        p_description: templateDesc,
        p_duration_minutes: durationMinutes,
        p_passing_score: examType === 'typing' ? targetWpm : passingScore,
        p_public_config: publicConfig,
        p_private_test_cases: examType === 'programming' ? testCases : null,
        p_session_code: sessionCode.trim().toUpperCase(),
        p_batch_id: batchId || null,
      });

      if (rpcErr) throw rpcErr;
      if (!rpcData?.success) {
        throw new Error(rpcData?.message || 'Could not create exam session.');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Error creating exam session:', err);
      setError(err.message || 'Failed to create exam session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl max-w-2xl w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-200 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-outline-variant pb-3 shrink-0">
          <div>
            <h3 className="font-title-md text-title-md font-bold text-on-surface">Schedule Exam Session</h3>
            <p className="font-body-sm text-body-sm text-secondary">Configure exam type, rules, and proctor access.</p>
          </div>
          <button onClick={onClose} className="text-secondary hover:text-on-surface transition-colors cursor-pointer">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-md bg-error-container text-on-error-container border border-error-container flex items-center justify-between text-body-sm shrink-0">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="hover:opacity-75 cursor-pointer">
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        )}

        {/* Scrollable Form Body */}
        <form onSubmit={handleCreateSession} className="space-y-4 overflow-y-auto pr-1 flex-1">
          {/* Exam Type Switcher */}
          <div>
            <label className="block font-label-caps text-label-caps text-secondary mb-1.5 font-semibold">
              Select Exam Category
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleTypeChange('typing')}
                className={`p-3 rounded-lg border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  examType === 'typing'
                    ? 'border-primary bg-primary-container/20 text-primary font-bold'
                    : 'border-outline-variant hover:bg-surface-container-low text-secondary'
                }`}
              >
                <span className="material-symbols-outlined text-[24px]">keyboard</span>
                <div>
                  <div className="text-sm font-semibold">Typing Speed Exam</div>
                  <div className="text-xs text-secondary font-normal">WPM &amp; accuracy evaluation</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleTypeChange('programming')}
                className={`p-3 rounded-lg border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  examType === 'programming'
                    ? 'border-primary bg-primary-container/20 text-primary font-bold'
                    : 'border-outline-variant hover:bg-surface-container-low text-secondary'
                }`}
              >
                <span className="material-symbols-outlined text-[24px]">code</span>
                <div>
                  <div className="text-sm font-semibold">Programming Exam</div>
                  <div className="text-xs text-secondary font-normal">Judge0 automated test case grading</div>
                </div>
              </button>
            </div>
          </div>

          {/* Session Title */}
          <div>
            <label className="block font-label-caps text-label-caps text-secondary mb-1 font-semibold">Session Title</label>
            <input
              type="text"
              placeholder={examType === 'typing' ? 'e.g. Batch A Typing 30 WPM Assessment' : 'e.g. Python Functions & Loops Test'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3.5 py-2 text-on-surface font-body-md focus:outline-none focus:border-primary"
              required
            />
          </div>

          {/* Session Code & Target Batch */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-label-caps text-label-caps text-secondary mb-1 font-semibold">Session Code</label>
              <input
                type="text"
                value={sessionCode}
                onChange={(e) => setSessionCode(e.target.value.toUpperCase())}
                className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3.5 py-2 text-primary font-mono text-sm font-bold uppercase focus:outline-none focus:border-primary"
                required
              />
            </div>

            <div>
              <label className="block font-label-caps text-label-caps text-secondary mb-1 font-semibold">Target Batch (Optional)</label>
              <select
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3 py-2 text-on-surface font-body-sm focus:outline-none focus:border-primary"
              >
                <option value="">-- All Batches / Open Access --</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Duration & Passing Score */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-label-caps text-label-caps text-secondary mb-1 font-semibold">Duration (Minutes)</label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3 py-2 text-on-surface font-body-sm focus:outline-none focus:border-primary"
              >
                <option value={10}>10 Minutes</option>
                <option value={15}>15 Minutes</option>
                <option value={30}>30 Minutes</option>
                <option value={45}>45 Minutes</option>
                <option value={60}>60 Minutes</option>
              </select>
            </div>

            <div>
              <label className="block font-label-caps text-label-caps text-secondary mb-1 font-semibold">
                {examType === 'typing' ? 'Target WPM' : 'Passing Score (%)'}
              </label>
              {examType === 'typing' ? (
                <select
                  value={targetWpm}
                  onChange={(e) => setTargetWpm(Number(e.target.value))}
                  className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3 py-2 text-on-surface font-body-sm focus:outline-none focus:border-primary"
                >
                  <option value={30}>30 WPM (Basic)</option>
                  <option value={40}>40 WPM (Intermediate)</option>
                  <option value={60}>60 WPM (Advanced)</option>
                </select>
              ) : (
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={passingScore}
                  onChange={(e) => setPassingScore(Number(e.target.value))}
                  className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3.5 py-2 text-on-surface font-body-sm focus:outline-none focus:border-primary"
                />
              )}
            </div>
          </div>

          {/* Typing Specific Controls */}
          {examType === 'typing' && (
            <div className="space-y-3 pt-2 border-t border-outline-variant/60">
              <div>
                <label className="block font-label-caps text-label-caps text-secondary mb-1 font-semibold">
                  Select Reference Passage
                </label>
                {passages.length === 0 ? (
                  <p className="text-body-sm text-error bg-error-container/20 p-2.5 rounded border border-error/20">
                    No passages available in bank. Please add or load passages first!
                  </p>
                ) : (
                  <select
                    value={passageId}
                    onChange={(e) => setPassageId(e.target.value)}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3 py-2 text-on-surface font-body-sm focus:outline-none focus:border-primary"
                    required
                  >
                    {passages.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.language.toUpperCase()}] {p.title} ({p.difficulty})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block font-label-caps text-label-caps text-secondary mb-1 font-semibold">
                  Target Accuracy %
                </label>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={targetAccuracy}
                  onChange={(e) => setTargetAccuracy(Number(e.target.value))}
                  className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3.5 py-2 text-on-surface font-body-sm focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          )}

          {/* Programming Specific Controls */}
          {examType === 'programming' && (
            <div className="space-y-4 pt-3 border-t border-outline-variant/60">
              {/* Programming Language */}
              <div>
                <label className="block font-label-caps text-label-caps text-secondary mb-1 font-semibold">
                  Programming Language (Judge0 Sandbox)
                </label>
                <select
                  value={selectedLangId}
                  onChange={(e) => handleLanguageChange(Number(e.target.value))}
                  className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3 py-2 text-on-surface font-body-sm focus:outline-none focus:border-primary font-medium"
                >
                  {PROGRAMMING_LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Problem Statement */}
              <div>
                <label className="block font-label-caps text-label-caps text-secondary mb-1 font-semibold">
                  Problem Description &amp; Requirements
                </label>
                <textarea
                  rows={4}
                  value={problemStatement}
                  onChange={(e) => setProblemStatement(e.target.value)}
                  placeholder="Describe the problem, input format, and output format..."
                  className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3.5 py-2 text-on-surface font-mono text-xs focus:outline-none focus:border-primary resize-y"
                  required
                />
              </div>

              {/* Starter Code */}
              <div>
                <label className="block font-label-caps text-label-caps text-secondary mb-1 font-semibold">
                  Boilerplate Starter Code (Provided to Student)
                </label>
                <textarea
                  rows={4}
                  value={starterCode}
                  onChange={(e) => setStarterCode(e.target.value)}
                  className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3.5 py-2 text-on-surface font-mono text-xs focus:outline-none focus:border-primary resize-y"
                />
              </div>

              {/* Automated Test Cases */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block font-label-caps text-label-caps text-secondary font-semibold">
                    Server-Side Test Cases ({testCases.length})
                  </label>
                  <button
                    type="button"
                    onClick={handleAddTestCase}
                    className="text-xs text-primary font-bold hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">add_circle</span>
                    <span>Add Test Case</span>
                  </button>
                </div>

                <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
                  {testCases.map((tc, idx) => (
                    <div
                      key={tc.id}
                      className="p-3 bg-surface-container-low border border-outline-variant rounded-md space-y-2 relative group"
                    >
                      <div className="flex items-center justify-between text-xs text-secondary font-semibold">
                        <span>Test Case #{idx + 1}</span>
                        {testCases.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTestCase(tc.id)}
                            className="text-error hover:opacity-75 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-secondary uppercase font-semibold mb-0.5">Input (stdin)</label>
                          <textarea
                            rows={2}
                            value={tc.input}
                            onChange={(e) => handleTestCaseChange(tc.id, 'input', e.target.value)}
                            placeholder="e.g. 3\n5"
                            className="w-full bg-surface-container-lowest border border-outline-variant rounded px-2.5 py-1.5 text-on-surface font-mono text-xs focus:outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-secondary uppercase font-semibold mb-0.5">Expected Output (stdout)</label>
                          <textarea
                            rows={2}
                            value={tc.expected_output}
                            onChange={(e) => handleTestCaseChange(tc.id, 'expected_output', e.target.value)}
                            placeholder="e.g. 8"
                            className="w-full bg-surface-container-lowest border border-outline-variant rounded px-2.5 py-1.5 text-on-surface font-mono text-xs focus:outline-none focus:border-primary"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Footer Submit */}
          <div className="flex justify-end gap-3 pt-4 border-t border-outline-variant shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-outline-variant text-secondary hover:text-on-surface rounded-DEFAULT font-title-sm text-title-sm transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || (examType === 'typing' && passages.length === 0)}
              className="px-5 py-2 bg-primary text-on-primary rounded-DEFAULT font-title-sm text-title-sm font-bold hover:bg-primary/90 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Scheduling...' : 'Start Session Now'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

