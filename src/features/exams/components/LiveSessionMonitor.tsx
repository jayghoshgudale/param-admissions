import React, { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { ExamSession, ExamParticipant } from '../types';

interface LiveSessionMonitorProps {
  session: ExamSession;
  onBack: () => void;
  onRefresh: () => void;
}

export const LiveSessionMonitor: React.FC<LiveSessionMonitorProps> = ({ session, onBack, onRefresh }) => {
  const [participants, setParticipants] = useState<ExamParticipant[]>([]);
  const [loading, setLoading] = useState(true);
  const [passageText, setPassageText] = useState<string>('');
  const targetWpm = session.exam_templates?.config?.target_wpm || 30;
  const targetAccuracy = session.exam_templates?.config?.target_accuracy || 90;
  const [realtimeStatus, setRealtimeStatus] = useState<string>('Connecting...');

  useEffect(() => {
    fetchParticipantsAndPassage();

    // Subscribe to Realtime postgres_changes on exam_participants for this session
    const channel = supabase
      .channel(`admin-session-${session.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'exams',
          table: 'exam_participants',
          filter: `session_id=eq.${session.id}`,
        },
        (payload) => {
          console.log('Realtime participant event on admin monitor:', payload);
          fetchParticipantsAndPassage();
        }
      )
      .subscribe((status) => {
        setRealtimeStatus(status === 'SUBSCRIBED' ? 'LIVE SYNC ACTIVE' : status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session.id]);

  const fetchParticipantsAndPassage = async () => {
    try {
      // 1. Fetch participants
      const { data: partData, error: partErr } = await supabase
        .schema('exams')
        .from('exam_participants')
        .select('*')
        .eq('session_id', session.id)
        .order('created_at', { ascending: true });

      if (partErr) throw partErr;

      let mergedParticipants = partData || [];
      const studentIds = Array.from(new Set(mergedParticipants.map((p) => p.student_id).filter(Boolean)));

      if (studentIds.length > 0) {
        const { data: studentData } = await supabase
          .from('students')
          .select('id, full_name, admission_no')
          .in('id', studentIds);

        const studentMap = new Map((studentData || []).map((s) => [s.id, s]));
        mergedParticipants = mergedParticipants.map((p) => ({
          ...p,
          students: p.student_id ? studentMap.get(p.student_id) || null : null,
        }));
      }

      setParticipants(mergedParticipants);

      // 2. Fetch passage text if config has passage_id
      const passageId = session.exam_templates?.config?.passage_id;
      if (passageId) {
        const { data: passageData } = await supabase
          .from('passages')
          .select('content')
          .eq('id', passageId)
          .single();

        if (passageData) {
          setPassageText(passageData.content);
        }
      }
    } catch (err) {
      console.error('Error loading session participants:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleEndSession = async () => {
    if (!window.confirm('Are you sure you want to end this exam session? All active students will be locked out.')) return;
    try {
      const { error } = await supabase
        .schema('exams')
        .from('exam_sessions')
        .update({
          status: 'completed',
          actual_end: new Date().toISOString(),
        })
        .eq('id', session.id);

      if (error) throw error;
      onRefresh();
      onBack();
    } catch (err: any) {
      console.error('Error ending session:', err);
      alert(`Failed to end session: ${err.message}`);
    }
  };

  const [selectedCodeStudent, setSelectedCodeStudent] = useState<ExamParticipant | null>(null);

  const isProgramming = session.exam_templates?.type === 'programming';
  const tmplConfig = session.exam_templates?.config || {};

  const getPassFailBadge = (p: ExamParticipant) => {
    if (p.status !== 'submitted') {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20 uppercase">
          In Progress
        </span>
      );
    }

    if (isProgramming) {
      const score = p.score ?? 0;
      const passScore = session.exam_templates?.passing_score || 70;
      const passed = score >= passScore;
      const passedCount = p.submission_data?.test_results?.filter((t) => t.passed)?.length || 0;
      const totalCount = p.submission_data?.test_results?.length || tmplConfig?.total_test_cases || tmplConfig?.test_cases?.length || 0;

      return passed ? (
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 uppercase">
          PASSED ({score}% - {passedCount}/{totalCount} Tests)
        </span>
      ) : (
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20 uppercase">
          FAILED ({score}% - {passedCount}/{totalCount} Tests)
        </span>
      );
    }

    const wpm = p.wpm || 0;
    const accuracy = p.accuracy || 0;
    const passed = wpm >= targetWpm && accuracy >= targetAccuracy;

    return passed ? (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 uppercase">
        PASSED ({wpm} WPM)
      </span>
    ) : (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20 uppercase">
        NEEDS IMPROVEMENT
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Session Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-surface-container-lowest p-5 rounded-xl border border-outline-variant shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 rounded-lg bg-surface-container-low hover:bg-surface-container-high text-secondary hover:text-on-surface transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded bg-primary-container text-on-primary-container font-mono text-xs font-bold uppercase">
                {session.session_code}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded text-xs font-bold uppercase ${
                  isProgramming
                    ? 'bg-purple-500/10 text-purple-700 border border-purple-500/20'
                    : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                }`}
              >
                {session.exam_templates?.type || 'typing'}
              </span>
              <span className="px-2.5 py-0.5 rounded bg-surface-container-high text-secondary text-xs font-bold uppercase">
                {session.status}
              </span>
            </div>
            <h3 className="font-title-md text-title-md font-bold text-on-surface mt-1">{session.title}</h3>
            <p className="font-body-sm text-body-sm text-secondary">
              {isProgramming ? (
                <>
                  Language: <strong className="text-on-surface">{tmplConfig?.language_name || 'Programming'}</strong> | Passing Score:{' '}
                  <strong className="text-on-surface">{session.exam_templates?.passing_score || 70}%</strong> | Duration:{' '}
                  <strong className="text-on-surface">{session.exam_templates?.duration_minutes} Mins</strong>
                </>
              ) : (
                <>
                  Target: <strong className="text-on-surface">{targetWpm} WPM</strong> | Accuracy:{' '}
                  <strong className="text-on-surface">{targetAccuracy}%</strong> | Duration:{' '}
                  <strong className="text-on-surface">{session.exam_templates?.duration_minutes} Mins</strong>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Realtime Status Indicator */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant text-xs font-mono">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-secondary font-bold">{realtimeStatus}</span>
          </div>

          {session.status === 'active' && (
            <button
              onClick={handleEndSession}
              className="px-4 py-2 bg-error text-on-error font-title-sm text-title-sm rounded-DEFAULT hover:bg-error/90 transition-colors flex items-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">stop_circle</span>
              <span>End Session</span>
            </button>
          )}
        </div>
      </div>

      {/* Participants & Live Progress Monitor */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-title-sm text-title-sm font-bold text-on-surface">
            Live Proctoring Dashboard ({participants.length} Joined)
          </h4>

          <button
            onClick={fetchParticipantsAndPassage}
            className="text-body-sm text-primary hover:underline flex items-center gap-1 cursor-pointer font-medium"
          >
            <span className="material-symbols-outlined text-[16px]">refresh</span>
            <span>Manual Refresh</span>
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-secondary">Loading live participants...</div>
        ) : participants.length === 0 ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-10 text-center text-secondary font-body-md">
            No students have joined this session code ({session.session_code}) yet. Have students enter session code on the Student Exam Client!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {participants.map((p) => {
              const typedText = p.submission_data?.typed_text || '';
              const progressPct = isProgramming
                ? p.status === 'submitted' ? 100 : (p.submission_data?.code ? 50 : 10)
                : passageText
                ? Math.min(100, Math.round((typedText.length / passageText.length) * 100))
                : p.submission_data?.progress_pct || 0;

              return (
                <div
                  key={p.id}
                  className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 shadow-sm space-y-4 hover:border-primary/40 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center font-mono">
                        {p.students?.full_name?.charAt(0) || 'S'}
                      </div>
                      <div>
                        <h5 className="font-title-sm text-title-sm font-bold text-on-surface">
                          {p.students?.full_name || 'Unknown Student'}
                        </h5>
                        <p className="font-data-mono text-data-mono text-secondary text-xs">
                          {p.students?.admission_no || 'N/A'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {getPassFailBadge(p)}

                      <div className="text-right">
                        {isProgramming ? (
                          <>
                            <div className="font-title-sm text-title-sm font-bold text-primary font-mono">
                              Score: {p.score ?? 0}%
                            </div>
                            <div className="font-body-sm text-body-sm text-secondary">
                              {p.submission_data?.test_results?.filter((t) => t.passed)?.length || 0} / {p.submission_data?.test_results?.length || 0} Passed
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="font-title-sm text-title-sm font-bold text-primary font-mono">
                              {p.wpm || 0} WPM
                            </div>
                            <div className="font-body-sm text-body-sm text-secondary">
                              {p.accuracy || 0}% Accuracy
                            </div>
                          </>
                        )}
                      </div>

                      {isProgramming && p.submission_data?.code && (
                        <button
                          onClick={() => setSelectedCodeStudent(p)}
                          className="px-3 py-1.5 bg-surface-container-high hover:bg-surface-container text-on-surface font-title-sm text-xs rounded border border-outline-variant transition-colors flex items-center gap-1 cursor-pointer ml-2"
                        >
                          <span className="material-symbols-outlined text-[16px]">code</span>
                          <span>View Code</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between font-label-caps text-[11px] text-secondary">
                      <span>{isProgramming ? 'Code Execution & Submission State' : 'Typing Completion'}</span>
                      <span className="font-mono font-bold text-on-surface">{progressPct}%</span>
                    </div>
                    <div className="w-full h-3 bg-surface-container-high rounded-full overflow-hidden border border-outline-variant/30">
                      <div
                        className={`h-full transition-all duration-500 rounded-full ${
                          isProgramming
                            ? 'bg-gradient-to-r from-purple-500 to-indigo-500'
                            : 'bg-gradient-to-r from-blue-500 to-emerald-500'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Live Proctoring Log snippet */}
                  <div className="flex items-center justify-between text-xs text-secondary pt-2 border-t border-outline-variant/40">
                    <span className="flex items-center gap-1 font-mono">
                      <span className="material-symbols-outlined text-[14px] text-emerald-500">sensors</span>
                      Status: <strong className="text-on-surface uppercase">{p.status}</strong>
                    </span>

                    <span className="font-mono">
                      Last Update:{' '}
                      {p.submitted_at
                        ? new Date(p.submitted_at).toLocaleTimeString()
                        : p.started_at
                        ? new Date(p.started_at).toLocaleTimeString()
                        : 'Waiting to start'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* View Submitted Code Modal */}
      {selectedCodeStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-xl max-w-4xl w-full max-h-[85vh] flex flex-col border border-outline-variant shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-4 border-b border-outline-variant bg-surface-container-low flex items-center justify-between">
              <div>
                <h4 className="font-title-md text-title-md font-bold text-on-surface">
                  Submission Code: {selectedCodeStudent.students?.full_name || 'Student'}
                </h4>
                <p className="text-xs text-secondary font-mono">
                  Admission: {selectedCodeStudent.students?.admission_no} | Status: {selectedCodeStudent.status}
                </p>
              </div>

              <button
                onClick={() => setSelectedCodeStudent(null)}
                className="p-1 text-secondary hover:text-on-surface rounded-full transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* Test Cases Results Detail */}
              {selectedCodeStudent.submission_data?.test_results && (
                <div className="space-y-3">
                  <h5 className="font-title-sm text-title-sm font-bold text-on-surface">Test Case Execution Breakdown</h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedCodeStudent.submission_data.test_results.map((tr, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-lg border text-xs font-mono space-y-1 ${
                          tr.passed
                            ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-800'
                            : 'bg-rose-500/5 border-rose-500/20 text-rose-800'
                        }`}
                      >
                        <div className="flex justify-between font-bold">
                          <span>Test Case #{idx + 1}</span>
                          <span className={tr.passed ? 'text-emerald-600' : 'text-rose-600'}>
                            {tr.passed ? '✓ PASSED' : '✗ FAILED'}
                          </span>
                        </div>
                        <div>Input: <code className="bg-black/5 px-1 rounded">{tr.input || '(none)'}</code></div>
                        <div>Expected: <code className="bg-black/5 px-1 rounded">{tr.expected_output}</code></div>
                        <div>Got: <code className="bg-black/5 px-1 rounded">{tr.actual_output || tr.error || '(empty)'}</code></div>
                        {tr.execution_time && <div className="text-[10px] text-gray-500">Time: {tr.execution_time}s</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Code Snippet Display */}
              <div className="space-y-2">
                <h5 className="font-title-sm text-title-sm font-bold text-on-surface">Submitted Source Code</h5>
                <pre className="p-4 bg-gray-900 text-gray-100 rounded-lg font-mono text-sm overflow-x-auto border border-gray-800 leading-relaxed">
                  {selectedCodeStudent.submission_data?.code || '// No code submitted yet'}
                </pre>
              </div>
            </div>

            <div className="p-4 border-t border-outline-variant bg-surface-container-low flex justify-end">
              <button
                onClick={() => setSelectedCodeStudent(null)}
                className="px-4 py-2 bg-surface-container-high hover:bg-surface-container text-on-surface font-title-sm text-sm rounded transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
