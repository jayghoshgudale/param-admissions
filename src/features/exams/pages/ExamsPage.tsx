import React, { useEffect, useState } from 'react';
import { TopHeader } from '../../../components/layout/TopHeader';
import { supabase } from '../../../lib/supabaseClient';
import { ExamTemplate, ExamSession, Passage } from '../types';
import { PassageBank } from '../components/PassageBank';
import { CreateSessionModal } from '../components/CreateSessionModal';
import { LiveSessionMonitor } from '../components/LiveSessionMonitor';

export const ExamsPage: React.FC = () => {
  const [templates, setTemplates] = useState<ExamTemplate[]>([]);
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [passages, setPassages] = useState<Passage[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'sessions' | 'passages' | 'templates'>('sessions');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedSessionForMonitor, setSelectedSessionForMonitor] = useState<ExamSession | null>(null);
  const [showArchivedSessions, setShowArchivedSessions] = useState(false);
  const [deletingTemplateId, setDeletingTemplateId] = useState<string | null>(null);
  const [templateDeleteError, setTemplateDeleteError] = useState<string | null>(null);

  useEffect(() => {
    fetchExamsData();
  }, []);

  const fetchExamsData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      // 1. Fetch Passages
      const { data: passData, error: passErr } = await supabase
        .from('passages')
        .select('*')
        .order('created_at', { ascending: false });

      if (passErr) throw passErr;
      setPassages(passData || []);

      // 2. Fetch Templates
      const { data: tmplData, error: tmplErr } = await supabase
        .schema('exams')
        .from('exam_templates')
        .select('*')
        .order('created_at', { ascending: false });

      if (tmplErr) throw tmplErr;
      setTemplates(tmplData || []);

      // 3. Fetch Sessions
      const { data: sessData, error: sessErr } = await supabase
        .schema('exams')
        .from('exam_sessions')
        .select('*, exam_templates(*)')
        .order('created_at', { ascending: false });

      if (sessErr) throw sessErr;

      let mergedSessions = sessData || [];

      // 4. Fetch matching batches explicitly (avoids PostgREST view cross-schema FK embed limitations)
      const batchIds = Array.from(new Set(mergedSessions.map((s) => s.batch_id).filter(Boolean)));
      if (batchIds.length > 0) {
        const { data: batchData } = await supabase
          .from('batches')
          .select('id, name')
          .in('id', batchIds);

        const batchMap = new Map((batchData || []).map((b) => [b.id, b]));
        mergedSessions = mergedSessions.map((sess) => ({
          ...sess,
          batches: sess.batch_id ? batchMap.get(sess.batch_id) || null : null,
        }));
      }

      setSessions(mergedSessions);
    } catch (err: any) {
      console.error('Error loading exams data:', err);
      setErrorMsg(err.message || 'Failed to fetch exam data.');
    } finally {
      setLoading(false);
    }
  };

  const handleClearEndedSessions = async () => {
    // Archive ended/completed sessions — does NOT delete them,
    // so historical results (exam_participants) are preserved.
    const endedIds = sessions
      .filter((s) => s.status === 'ended' || s.status === 'completed')
      .map((s) => s.id);

    if (endedIds.length === 0) return;

    try {
      const { error } = await supabase
        .schema('exams')
        .from('exam_sessions')
        .update({ status: 'archived' })
        .in('id', endedIds);

      if (error) throw error;
      fetchExamsData();
    } catch (err: any) {
      console.error('Error archiving sessions:', err);
      setErrorMsg(err.message || 'Could not clear ended sessions.');
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!window.confirm('Are you sure you want to delete this exam session?')) return;
    try {
      // Remove participants first to prevent FK violation if non-cascading
      await supabase
        .schema('exams')
        .from('exam_participants')
        .delete()
        .eq('session_id', sessionId);

      const { error: sessErr } = await supabase
        .schema('exams')
        .from('exam_sessions')
        .delete()
        .eq('id', sessionId);

      if (sessErr) throw sessErr;
      await fetchExamsData();
    } catch (err: any) {
      console.error('Error deleting session:', err);
      setErrorMsg(err.message || 'Could not delete session.');
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    setTemplateDeleteError(null);
    setDeletingTemplateId(templateId);
    try {
      // Always execute a live fresh query against Supabase DB at the moment of click
      // Archived sessions keep historical student results intact but do not block template deletion
      const { data: usages, error: checkErr } = await supabase
        .schema('exams')
        .from('exam_sessions')
        .select('id')
        .neq('status', 'archived')
        .eq('template_id', templateId);

      if (checkErr) throw checkErr;

      if (usages && usages.length > 0) {
        setTemplateDeleteError(
          `Cannot delete — this template is currently used in ${usages.length} active/scheduled session(s). Clear or delete active sessions first.`
        );
        return;
      }

      const { error: delErr } = await supabase
        .schema('exams')
        .from('exam_templates')
        .delete()
        .eq('id', templateId);

      if (delErr) throw delErr;
      await fetchExamsData();
    } catch (err: any) {
      console.error('Error deleting template:', err);
      setTemplateDeleteError(err.message || 'Could not delete template.');
    } finally {
      setDeletingTemplateId(null);
    }
  };

  const visibleSessions = showArchivedSessions
    ? sessions
    : sessions.filter((s) => s.status !== 'archived');
  const endedCount = sessions.filter(
    (s) => s.status === 'ended' || s.status === 'completed'
  ).length;

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-surface-bright">
      <TopHeader title="Exam Proctoring Platform" showDate={true} />

      <main className="flex-1 p-container-padding flex flex-col gap-6 overflow-y-auto max-w-[1440px] w-full mx-auto">
        {selectedSessionForMonitor ? (
          <LiveSessionMonitor
            session={selectedSessionForMonitor}
            onBack={() => setSelectedSessionForMonitor(null)}
            onRefresh={fetchExamsData}
          />
        ) : (
          <>
            {/* Header Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant pb-4">
              <div>
                <h2 className="font-title-lg text-title-lg font-bold text-on-surface">
                  Exams &amp; Proctoring Evaluation Center
                </h2>
                <p className="font-body-md text-body-md text-secondary mt-0.5">
                  Manage typing speed exams, passage bank, live proctoring, and student evaluations.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-4 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary/90 transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
                >
                  <span className="material-symbols-outlined text-[18px]">add_circle</span>
                  <span>Schedule Exam Session</span>
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {errorMsg && (
              <div className="p-4 rounded-md bg-error-container text-on-error-container border border-error-container flex items-center justify-between gap-4 font-body-sm text-body-sm">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-error">error</span>
                  <span>{errorMsg}</span>
                </div>
                <button onClick={() => setErrorMsg(null)} className="text-on-error-container hover:opacity-75">
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex border-b border-outline-variant">
              <button
                onClick={() => setActiveTab('sessions')}
                className={`px-6 py-3 font-title-sm text-title-sm border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
                  activeTab === 'sessions'
                    ? 'border-primary text-primary font-bold'
                    : 'border-transparent text-secondary hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">sensors</span>
                <span>Live Exam Sessions ({visibleSessions.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('passages')}
                className={`px-6 py-3 font-title-sm text-title-sm border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
                  activeTab === 'passages'
                    ? 'border-primary text-primary font-bold'
                    : 'border-transparent text-secondary hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">article</span>
                <span>Passage Bank ({passages.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('templates')}
                className={`px-6 py-3 font-title-sm text-title-sm border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
                  activeTab === 'templates'
                    ? 'border-primary text-primary font-bold'
                    : 'border-transparent text-secondary hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">quiz</span>
                <span>Exam Templates ({templates.length})</span>
              </button>
            </div>

            {/* Tab Content */}
            {loading ? (
              <div className="flex-1 flex items-center justify-center p-12">
                <div className="flex flex-col items-center gap-3 text-secondary">
                  <span className="material-symbols-outlined animate-spin text-[32px] text-primary">
                    progress_activity
                  </span>
                  <p className="font-body-md text-body-md">Loading exam data...</p>
                </div>
              </div>
            ) : activeTab === 'sessions' ? (
              visibleSessions.length === 0 ? (
                <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-12 text-center flex flex-col items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-[32px]">assignment_turned_in</span>
                  </div>
                  <div className="max-w-md">
                    <h3 className="font-title-md text-title-md text-on-surface font-semibold">
                      No Exam Sessions Scheduled
                    </h3>
                    <p className="font-body-md text-body-md text-secondary mt-1">
                      Click "Schedule Exam Session" above to set up a new typing speed assessment session.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Session list toolbar */}
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-body-sm font-body-sm text-secondary cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={showArchivedSessions}
                        onChange={(e) => setShowArchivedSessions(e.target.checked)}
                        className="accent-primary"
                      />
                      Show archived sessions ({sessions.filter((s) => s.status === 'archived').length})
                    </label>

                    {endedCount > 0 && (
                      <button
                        onClick={handleClearEndedSessions}
                        title="Marks ended sessions as archived — does NOT delete results"
                        className="px-3.5 py-1.5 border border-outline-variant text-secondary font-title-sm text-title-sm rounded hover:bg-surface-container-high hover:text-on-surface transition-colors flex items-center gap-1.5 cursor-pointer text-sm"
                      >
                        <span className="material-symbols-outlined text-[16px]">archive</span>
                        <span>Clear {endedCount} Ended Session{endedCount !== 1 ? 's' : ''}</span>
                      </button>
                    )}
                  </div>

                  <div className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden shadow-sm">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface-container-low border-b border-outline-variant">
                          <th className="p-4 font-label-caps text-label-caps text-secondary uppercase font-semibold">Session Code</th>
                          <th className="p-4 font-label-caps text-label-caps text-secondary uppercase font-semibold">Session Title</th>
                          <th className="p-4 font-label-caps text-label-caps text-secondary uppercase font-semibold">Type</th>
                          <th className="p-4 font-label-caps text-label-caps text-secondary uppercase font-semibold">Target / Duration</th>
                          <th className="p-4 font-label-caps text-label-caps text-secondary uppercase font-semibold">Status</th>
                          <th className="p-4 font-label-caps text-label-caps text-secondary uppercase font-semibold">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant">
                        {visibleSessions.map((sess) => {
                          const isProg = sess.exam_templates?.type === 'programming';
                          return (
                            <tr key={sess.id} className="hover:bg-surface-container-low/50 transition-colors">
                              <td className="p-4 font-data-mono text-data-mono font-bold text-primary">
                                {sess.session_code}
                              </td>
                              <td className="p-4 font-body-md text-body-md font-medium text-on-surface">
                                {sess.title}
                                {sess.batches?.name && (
                                  <span className="block text-xs text-secondary font-normal mt-0.5">
                                    Batch: {sess.batches.name}
                                  </span>
                                )}
                              </td>
                              <td className="p-4">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full font-label-caps text-[10px] font-bold uppercase ${
                                    isProg
                                      ? 'bg-purple-500/10 text-purple-700 border border-purple-500/20'
                                      : 'bg-primary-container/30 text-primary border border-primary/20'
                                  }`}
                                >
                                  {sess.exam_templates?.type || 'typing'}
                                </span>
                              </td>
                              <td className="p-4 font-body-sm text-body-sm text-secondary">
                                {isProg ? (
                                  <span>
                                    {sess.exam_templates?.config?.language_name || 'Programming'} ({sess.exam_templates?.config?.total_test_cases ?? sess.exam_templates?.config?.test_cases?.length ?? 0} Test Cases) /{' '}
                                    {sess.exam_templates?.duration_minutes || 15} Mins
                                  </span>
                                ) : (
                                  <span>
                                    {sess.exam_templates?.config?.target_wpm || 30} WPM /{' '}
                                    {sess.exam_templates?.duration_minutes || 10} Mins
                                  </span>
                                )}
                              </td>
                              <td className="p-4">
                                <span
                                  className={`px-2.5 py-1 rounded-full font-label-caps text-[11px] font-semibold uppercase ${
                                    sess.status === 'active'
                                      ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                                      : sess.status === 'archived'
                                      ? 'bg-surface-container-high text-tertiary border border-outline-variant'
                                      : 'bg-surface-container-high text-secondary'
                                  }`}
                                >
                                  {sess.status}
                                </span>
                              </td>
                              <td className="p-4">
                                <div className="flex items-center gap-2">
                                  {sess.status === 'active' && (
                                    <button
                                      onClick={() => setSelectedSessionForMonitor(sess)}
                                      className="px-3.5 py-1.5 bg-primary-container text-on-primary-container font-title-sm text-title-sm rounded hover:bg-primary-container/80 transition-colors flex items-center gap-1.5 cursor-pointer font-semibold"
                                    >
                                      <span className="material-symbols-outlined text-[18px]">sensors</span>
                                      <span>Live Proctor Monitor</span>
                                    </button>
                                  )}
                                  {(sess.status === 'ended' || sess.status === 'completed' || sess.status === 'archived') && (
                                    <span className="text-xs text-secondary italic">Results preserved</span>
                                  )}
                                  <button
                                    onClick={() => handleDeleteSession(sess.id)}
                                    title="Delete session"
                                    className="p-1.5 text-secondary hover:text-error hover:bg-error-container/20 rounded transition-colors cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[18px]">delete</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            ) : activeTab === 'passages' ? (
              <PassageBank passages={passages} onRefresh={fetchExamsData} />
            ) : (
              // ── Templates Tab ────────────────────────────────────────────────
              <div className="space-y-4">
                {templateDeleteError && (
                  <div className="p-3.5 rounded-md bg-error-container text-on-error-container border border-error-container flex items-center justify-between gap-4 text-body-sm">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] text-error">block</span>
                      <span>{templateDeleteError}</span>
                    </div>
                    <button onClick={() => setTemplateDeleteError(null)} className="hover:opacity-75">
                      <span className="material-symbols-outlined text-[18px]">close</span>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {templates.map((tmpl) => (
                    <div
                      key={tmpl.id}
                      className="p-5 bg-surface-container-lowest border border-outline-variant rounded-lg space-y-3 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-full font-label-caps text-[10px] font-bold uppercase bg-primary-container text-on-primary-container">
                          {tmpl.type}
                        </span>
                        <span className="font-body-sm text-body-sm text-secondary">
                          {tmpl.duration_minutes} Mins
                        </span>
                      </div>
                      <h4 className="font-title-sm text-title-sm font-bold text-on-surface">{tmpl.title}</h4>
                      <p className="font-body-sm text-body-sm text-secondary line-clamp-2">
                        {tmpl.description || 'No description provided.'}
                      </p>
                      <div className="pt-2 border-t border-outline-variant/50">
                        <button
                          onClick={() => handleDeleteTemplate(tmpl.id)}
                          disabled={deletingTemplateId === tmpl.id}
                          className="flex items-center gap-1.5 text-xs text-error hover:text-error/80 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <span className="material-symbols-outlined text-[15px]">delete</span>
                          <span>{deletingTemplateId === tmpl.id ? 'Checking usage...' : 'Delete Template'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Create Session Modal */}
            {showCreateModal && (
              <CreateSessionModal
                passages={passages}
                onClose={() => setShowCreateModal(false)}
                onSuccess={fetchExamsData}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
};
