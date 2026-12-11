import React, { useState, useEffect } from 'react';
import { TopHeader } from '../components/layout/TopHeader';
import { supabase } from '../lib/supabaseClient';
import { Batch, Course } from '../types';

interface BatchWithRelations extends Batch {
  courses?: { id: string; name: string } | null;
  enrolled_count: number;
}

export const Batches: React.FC = () => {
  const [batches, setBatches] = useState<BatchWithRelations[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  // Add / Edit Modal state
  const [showFormModal, setShowFormModal] = useState<boolean>(false);
  const [editingBatch, setEditingBatch] = useState<BatchWithRelations | null>(null);
  const [formData, setFormData] = useState({
    course_id: '',
    timing: '',
    start_date: '',
    seats_total: '20',
  });
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Delete Confirmation Modal state
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);
  const [batchToDelete, setBatchToDelete] = useState<BatchWithRelations | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  useEffect(() => {
    fetchBatchesAndCourses();
  }, []);

  const fetchBatchesAndCourses = async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch courses map
      const { data: coursesData, error: coursesErr } = await supabase
        .from('courses')
        .select('*');
      if (coursesErr) throw coursesErr;

      const coursesMap: Record<string, Course> = {};
      coursesData?.forEach((c) => {
        coursesMap[c.id] = c;
      });
      setCourses(coursesData || []);

      // 2. Fetch batches
      const { data: batchesData, error: batchesErr } = await supabase
        .from('batches')
        .select('*')
        .order('start_date', { ascending: false });
      if (batchesErr) throw batchesErr;

      // 3. Fetch student counts per batch
      const { data: studentsData, error: studentsErr } = await supabase
        .from('students')
        .select('batch_id');
      if (studentsErr) throw studentsErr;

      const countsMap: Record<string, number> = {};
      studentsData?.forEach((s) => {
        if (s.batch_id) {
          countsMap[s.batch_id] = (countsMap[s.batch_id] || 0) + 1;
        }
      });

      const formatted: BatchWithRelations[] =
        batchesData?.map((b) => ({
          ...b,
          courses: coursesMap[b.course_id],
          enrolled_count: countsMap[b.id] || 0,
        })) || [];

      setBatches(formatted);
    } catch (err: any) {
      console.error('Failed to fetch batches:', err);
      setError(err.message || 'Failed to load batches list.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAddModal = () => {
    setEditingBatch(null);
    setFormData({
      course_id: courses[0]?.id || '',
      timing: '',
      start_date: new Date().toISOString().split('T')[0],
      seats_total: '20',
    });
    setShowFormModal(true);
  };

  const handleOpenEditModal = (batch: BatchWithRelations) => {
    setEditingBatch(batch);
    setFormData({
      course_id: batch.course_id,
      timing: batch.timing,
      start_date: batch.start_date ? batch.start_date.split('T')[0] : '',
      seats_total: batch.seats_total.toString(),
    });
    setShowFormModal(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.course_id) {
      setError('Please select a course for this batch.');
      return;
    }
    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        course_id: formData.course_id,
        timing: formData.timing.trim(),
        start_date: formData.start_date,
        seats_total: parseInt(formData.seats_total, 10),
      };

      if (editingBatch) {
        const { error: updateErr } = await supabase
          .from('batches')
          .update(payload)
          .eq('id', editingBatch.id);
        if (updateErr) throw updateErr;
      } else {
        const { error: insertErr } = await supabase
          .from('batches')
          .insert([payload]);
        if (insertErr) throw insertErr;
      }

      setShowFormModal(false);
      await fetchBatchesAndCourses();
    } catch (err: any) {
      console.error('Batch save error:', err);
      setError(err.message || 'Failed to save batch. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDeleteModal = async (batch: BatchWithRelations) => {
    try {
      // Pre-check student count for this batch from database
      const { count, error: countErr } = await supabase
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('batch_id', batch.id);

      const enrolledCount = countErr ? batch.enrolled_count : (count ?? 0);

      setBatchToDelete({
        ...batch,
        enrolled_count: enrolledCount,
      });
      setShowDeleteModal(true);
    } catch (err) {
      console.error('Error pre-checking student count for batch delete:', err);
      setBatchToDelete(batch);
      setShowDeleteModal(true);
    }
  };

  const handleDeleteSubmit = async () => {
    if (!batchToDelete || batchToDelete.enrolled_count > 0) return;
    setDeleting(true);
    try {
      const { error: delErr } = await supabase
        .from('batches')
        .delete()
        .eq('id', batchToDelete.id);

      if (delErr) throw delErr;

      setShowDeleteModal(false);
      setBatchToDelete(null);
      await fetchBatchesAndCourses();
    } catch (err: any) {
      console.error('Batch deletion error:', err);
      setError(err.message || 'Failed to delete batch. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredBatches = batches.filter((b) => {
    const query = searchQuery.toLowerCase().trim();
    const courseName = b.courses?.name.toLowerCase() || '';
    const timing = b.timing.toLowerCase();
    return courseName.includes(query) || timing.includes(query);
  });

  const totalCapacity = batches.reduce((sum, b) => sum + b.seats_total, 0);
  const totalOccupied = batches.reduce((sum, b) => sum + b.enrolled_count, 0);

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <TopHeader title="Batches" showDate={false} />

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto flex flex-col gap-6">
          {error && (
            <div className="p-4 rounded-lg bg-error-container/30 border border-error-container text-on-error-container text-body-md flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px]">error</span>
                <span>{error}</span>
              </div>
              <button
                onClick={fetchBatchesAndCourses}
                className="underline font-medium hover:text-error text-body-sm cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Metric Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">groups</span>
              </div>
              <div>
                <p className="font-label-caps text-label-caps text-secondary uppercase font-semibold">Active Batches</p>
                <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface mt-0.5">{batches.length}</h3>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-secondary-fixed-dim/30 text-secondary flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">event_seat</span>
              </div>
              <div>
                <p className="font-label-caps text-label-caps text-secondary uppercase font-semibold">Total Seats Capacity</p>
                <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface mt-0.5">{totalCapacity}</h3>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-tertiary-fixed-dim/30 text-tertiary flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">pie_chart</span>
              </div>
              <div>
                <p className="font-label-caps text-label-caps text-secondary uppercase font-semibold">Occupancy Rate</p>
                <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface mt-0.5">
                  {totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0}% ({totalOccupied}/{totalCapacity})
                </h3>
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative flex-1 w-full max-w-md">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-secondary text-[20px]">
                search
              </span>
              <input
                type="text"
                placeholder="Search batches by timing or course..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-surface-container border border-outline-variant rounded-DEFAULT text-on-surface font-body-md placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <button
              onClick={handleOpenAddModal}
              className="px-4 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors flex items-center gap-2 cursor-pointer shadow-sm w-full sm:w-auto justify-center"
            >
              <span className="material-symbols-outlined text-[20px]">add</span>
              Add Batch
            </button>
          </div>

          {/* Table Container */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg shadow-sm overflow-hidden flex flex-col">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[750px]">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Batch Timing
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Linked Course
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Start Date
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Seats Filled / Total
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-surface-container-lowest">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-secondary font-body-md">
                        <div className="flex items-center justify-center gap-2">
                          <span className="material-symbols-outlined animate-spin text-[24px] text-primary">
                            progress_activity
                          </span>
                          <span>Loading batches...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredBatches.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-12 text-center">
                        <span className="material-symbols-outlined text-[48px] text-outline-variant mb-2">
                          {batches.length === 0 ? 'groups' : 'filter_list_off'}
                        </span>
                        <p className="font-title-sm text-title-sm text-on-surface font-medium">
                          {batches.length === 0 ? 'No batches created yet' : 'No batches match your search'}
                        </p>
                        <p className="font-body-sm text-body-sm text-secondary mt-1 max-w-sm mx-auto">
                          {batches.length === 0
                            ? "Click 'Add Batch' to create your first batch and assign it to a course."
                            : 'Try a different batch timing or course name in the search box.'}
                        </p>
                        <div className="mt-4">
                          {batches.length === 0 ? (
                            <button
                              onClick={handleOpenAddModal}
                              className="px-4 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors inline-flex items-center gap-2 cursor-pointer shadow-sm"
                            >
                              <span className="material-symbols-outlined text-[18px]">add</span>
                              Add Batch
                            </button>
                          ) : (
                            <button
                              onClick={() => setSearchQuery('')}
                              className="px-4 py-2 bg-surface-container border border-outline-variant text-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container-high transition-colors inline-flex items-center gap-2 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[18px]">restart_alt</span>
                              Clear Search
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredBatches.map((batch) => {
                      const isFull = batch.enrolled_count >= batch.seats_total;
                      return (
                        <tr
                          key={batch.id}
                          className="border-b border-surface-variant hover:bg-surface-container/30 transition-colors"
                        >
                          <td className="p-[12px_16px] font-title-sm text-title-sm font-semibold text-on-surface">
                            {batch.timing}
                          </td>
                          <td className="p-[12px_16px] font-body-md text-body-md text-on-surface font-medium">
                            {batch.courses?.name || '—'}
                          </td>
                          <td className="p-[12px_16px] font-body-md text-body-md text-on-surface">
                            {batch.start_date
                              ? new Date(batch.start_date).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : '—'}
                          </td>
                          <td className="p-[12px_16px]">
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-data-mono text-data-mono font-medium border ${
                                  isFull
                                    ? 'bg-error-container/30 border-error-container text-on-error-container'
                                    : 'bg-surface-container border-outline-variant text-on-surface'
                                }`}
                              >
                                {batch.enrolled_count} / {batch.seats_total}
                              </span>
                              {isFull && (
                                <span className="font-label-caps text-label-caps uppercase text-error font-bold">
                                  FULL
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-[12px_16px] text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleOpenEditModal(batch)}
                                className="px-2.5 py-1 bg-surface-container border border-outline-variant text-on-surface font-body-sm text-body-sm rounded hover:bg-surface-container-high transition-colors inline-flex items-center gap-1 cursor-pointer"
                                title="Edit Batch"
                              >
                                <span className="material-symbols-outlined text-[16px]">edit</span>
                                Edit
                              </button>
                              <button
                                onClick={() => handleOpenDeleteModal(batch)}
                                className="px-2.5 py-1 bg-surface-container border border-outline-variant text-error font-body-sm text-body-sm rounded hover:bg-error-container/20 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                title="Delete Batch"
                              >
                                <span className="material-symbols-outlined text-[16px]">delete</span>
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      {/* Add / Edit Modal */}
      {showFormModal && (
        <div className="fixed inset-0 bg-on-surface/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 max-w-md w-full shadow-lg flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[24px]">
                  {editingBatch ? 'edit_note' : 'add_box'}
                </span>
                <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                  {editingBatch ? 'Edit Batch' : 'Add New Batch'}
                </h3>
              </div>
              <button
                onClick={() => setShowFormModal(false)}
                className="text-secondary hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="flex flex-col gap-4">
              <div>
                <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                  Linked Course *
                </label>
                <select
                  required
                  value={formData.course_id}
                  onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="" disabled>
                    Select Course
                  </option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (₹{Number(c.fee).toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                  Batch Timing *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Morning 9:00 AM - 11:00 AM"
                  value={formData.timing}
                  onChange={(e) => setFormData({ ...formData, timing: e.target.value })}
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                  Start Date *
                </label>
                <input
                  type="date"
                  required
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                  Total Seats Capacity *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  placeholder="e.g. 20"
                  value={formData.seats_total}
                  onChange={(e) => setFormData({ ...formData, seats_total: e.target.value })}
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-data-mono focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  disabled={submitting}
                  className="px-4 py-2 border border-outline-variant text-on-surface font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
                >
                  {submitting && (
                    <span className="material-symbols-outlined animate-spin text-[18px]">
                      progress_activity
                    </span>
                  )}
                  <span>{editingBatch ? 'Save Changes' : 'Create Batch'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && batchToDelete && (
        <div className="fixed inset-0 bg-on-surface/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 max-w-md w-full shadow-lg flex flex-col gap-4">
            {batchToDelete.enrolled_count > 0 ? (
              <>
                <div className="flex items-center gap-3 text-error">
                  <span className="material-symbols-outlined text-[32px]">block</span>
                  <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                    Cannot Delete Batch
                  </h3>
                </div>

                <p className="font-body-md text-body-md text-on-surface">
                  Cannot delete <strong>'{batchToDelete.timing}'</strong> ({batchToDelete.courses?.name}) — {batchToDelete.enrolled_count} student{batchToDelete.enrolled_count === 1 ? '' : 's'} {batchToDelete.enrolled_count === 1 ? 'is' : 'are'} currently enrolled in this batch. Reassign or remove those students first.
                </p>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowDeleteModal(false)}
                    className="px-4 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 text-error">
                  <span className="material-symbols-outlined text-[32px]">warning</span>
                  <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                    Delete Batch?
                  </h3>
                </div>

                <p className="font-body-md text-body-md text-secondary">
                  Are you sure you want to delete batch <strong>'{batchToDelete.timing}'</strong> ({batchToDelete.courses?.name})? This action cannot be undone.
                </p>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowDeleteModal(false)}
                    disabled={deleting}
                    className="px-4 py-2 border border-outline-variant text-on-surface font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteSubmit}
                    disabled={deleting}
                    className="px-4 py-2 bg-error text-on-error font-title-sm text-title-sm rounded-DEFAULT hover:bg-error/90 transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    {deleting && (
                      <span className="material-symbols-outlined animate-spin text-[18px]">
                        progress_activity
                      </span>
                    )}
                    <span>Delete Batch</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
