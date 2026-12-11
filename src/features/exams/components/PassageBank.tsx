import React, { useState } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { Passage } from '../types';
import { DEFAULT_PASSAGES } from '../lib/passageSeeds';

interface PassageBankProps {
  passages: Passage[];
  onRefresh: () => void;
}

export const PassageBank: React.FC<PassageBankProps> = ({ passages, onRefresh }) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingPassageId, setDeletingPassageId] = useState<string | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('typing_30');
  const [language, setLanguage] = useState('en');
  const [difficulty, setDifficulty] = useState('medium');
  const [content, setContent] = useState('');

  const handleSeedDefaults = async () => {
    setLoading(true);
    setError(null);
    try {
      const { error: seedErr } = await supabase.from('passages').insert(DEFAULT_PASSAGES);
      if (seedErr) throw seedErr;
      onRefresh();
    } catch (err: any) {
      console.error('Error seeding passages:', err);
      setError(err.message || 'Failed to seed sample passages.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePassage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Please provide both Title and Content text.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { error: insertErr } = await supabase.from('passages').insert({
        title: title.trim(),
        category,
        language,
        difficulty,
        content: content.trim(),
      });

      if (insertErr) throw insertErr;

      setShowAddModal(false);
      setTitle('');
      setContent('');
      onRefresh();
    } catch (err: any) {
      console.error('Error creating passage:', err);
      setError(err.message || 'Failed to create passage.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePassage = async (passageId: string) => {
    setDeletingPassageId(passageId);
    setError(null);
    try {
      const { error: delErr } = await supabase
        .from('passages')
        .delete()
        .eq('id', passageId);

      if (delErr) throw delErr;
      onRefresh();
    } catch (err: any) {
      console.error('Error deleting passage:', err);
      setError(err.message || 'Could not delete passage.');
    } finally {
      setDeletingPassageId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-title-md text-title-md font-bold text-on-surface">Typing Passage Bank</h3>
          <p className="font-body-sm text-body-sm text-secondary">
            Manage reference texts for English and Marathi typing speed exams.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {passages.length === 0 && (
            <button
              onClick={handleSeedDefaults}
              disabled={loading}
              className="px-4 py-2 bg-secondary-container text-on-secondary-container font-title-sm text-title-sm rounded-DEFAULT hover:bg-secondary-container/80 transition-colors flex items-center gap-2 cursor-pointer border border-outline-variant disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">cloud_download</span>
              <span>Load Default Passages</span>
            </button>
          )}

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary/90 transition-colors flex items-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>Add New Passage</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-md bg-error-container text-on-error-container border border-error-container flex items-center justify-between text-body-sm">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="hover:opacity-75">
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      )}

      {/* Passage Grid */}
      {passages.length === 0 ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-12 text-center flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-surface-container-high flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[28px]">article</span>
          </div>
          <div className="max-w-md">
            <h4 className="font-title-sm text-title-sm text-on-surface font-semibold">Passage Bank Empty</h4>
            <p className="font-body-sm text-body-sm text-secondary mt-1">
              Click "Load Default Passages" to automatically load English &amp; Marathi sample passages or create a custom one.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {passages.map((p) => (
            <div
              key={p.id}
              className="p-5 bg-surface-container-lowest border border-outline-variant rounded-lg space-y-3 shadow-sm hover:border-primary/50 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full font-label-caps text-[10px] font-bold uppercase bg-primary-container text-on-primary-container">
                    {p.language === 'mr' ? 'Marathi' : 'English'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full font-label-caps text-[10px] font-semibold bg-surface-container-high text-secondary uppercase">
                    {p.difficulty}
                  </span>
                </div>
                <span className="font-data-mono text-[11px] text-secondary">
                  {p.content.split(/\s+/).length} Words
                </span>
              </div>

              <h4 className="font-title-sm text-title-sm font-bold text-on-surface">{p.title}</h4>

              <p className="font-body-sm text-body-sm text-secondary line-clamp-3 bg-surface-container-low p-3 rounded border border-outline-variant/50 font-mono text-[12px] leading-relaxed">
                "{p.content}"
              </p>

              <div className="pt-2 border-t border-outline-variant/50">
                <button
                  onClick={() => handleDeletePassage(p.id)}
                  disabled={deletingPassageId === p.id}
                  className="flex items-center gap-1.5 text-xs text-error hover:text-error/80 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[15px]">delete</span>
                  <span>{deletingPassageId === p.id ? 'Deleting...' : 'Delete Passage'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Passage Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl max-w-xl w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <h3 className="font-title-md text-title-md font-bold text-on-surface">Add New Typing Passage</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-secondary hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleCreatePassage} className="space-y-4">
              <div>
                <label className="block font-label-caps text-label-caps text-secondary mb-1">Passage Title</label>
                <input
                  type="text"
                  placeholder="e.g. GCC-TBC Marathi 30 WPM Passage #1"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3.5 py-2 text-on-surface font-body-md focus:outline-none focus:border-primary"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-label-caps text-label-caps text-secondary mb-1">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3 py-2 text-on-surface font-body-sm focus:outline-none focus:border-primary"
                  >
                    <option value="en">English</option>
                    <option value="mr">Marathi</option>
                  </select>
                </div>

                <div>
                  <label className="block font-label-caps text-label-caps text-secondary mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3 py-2 text-on-surface font-body-sm focus:outline-none focus:border-primary"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                <div>
                  <label className="block font-label-caps text-label-caps text-secondary mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-md px-3 py-2 text-on-surface font-body-sm focus:outline-none focus:border-primary"
                  >
                    <option value="typing_30">Typing 30 WPM</option>
                    <option value="typing_40">Typing 40 WPM</option>
                    <option value="typing_60">Typing 60 WPM</option>
                    <option value="general">General</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-label-caps text-label-caps text-secondary mb-1">Passage Content</label>
                <textarea
                  rows={6}
                  placeholder="Paste or type the reference passage text here..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full bg-surface-container-low border border-outline-variant rounded-md p-3.5 text-on-surface font-mono text-sm leading-relaxed focus:outline-none focus:border-primary"
                  required
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-outline-variant">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-outline-variant text-secondary hover:text-on-surface rounded-DEFAULT font-title-sm text-title-sm transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-primary text-on-primary rounded-DEFAULT font-title-sm text-title-sm font-bold hover:bg-primary/90 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Save Passage'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
