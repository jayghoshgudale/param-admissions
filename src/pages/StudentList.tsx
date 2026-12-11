import React, { useState, useEffect } from 'react';
import { TopHeader } from '../components/layout/TopHeader';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { StudentWithRelations, Course, Batch } from '../types';
import { deleteStudentsAndFiles } from '../lib/storage';
import { StudentAvatar } from '../components/ui/StudentAvatar';

export const StudentList: React.FC = () => {
  const navigate = useNavigate();

  // State
  const [students, setStudents] = useState<StudentWithRelations[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

  // Bulk Selection & Deletion State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [targetDeleteIds, setTargetDeleteIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      // Fetch Courses for filter
      const { data: coursesData } = await supabase.from('courses').select('*').order('name');
      setCourses(coursesData || []);

      // Fetch Batches for filter
      const { data: batchesData } = await supabase.from('batches').select('*').order('timing');
      setBatches(batchesData || []);

      // Fetch Students with relations
      await fetchStudents();
    } catch (err: any) {
      console.error('Error fetching student list:', err);
      setErrorMsg(err.message || 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      let query = supabase
        .from('students')
        .select(
          `
          *,
          courses ( id, name, fee, duration_weeks ),
          batches ( id, timing, start_date )
        `
        )
        .order('created_at', { ascending: false });

      if (selectedCourse) {
        query = query.eq('course_id', selectedCourse);
      }
      if (selectedBatch) {
        query = query.eq('batch_id', selectedBatch);
      }
      if (selectedStatus) {
        query = query.eq('status', selectedStatus);
      }

      const { data, error } = await query;
      if (error) throw error;
      setStudents((data as any) || []);
    } catch (err: any) {
      console.error('Fetch students error:', err);
      setErrorMsg(err.message || 'Failed to query student data.');
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [selectedCourse, selectedBatch, selectedStatus]);

  // Client-side search filter by student name, roll number, or phone
  const filteredStudents = students.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      s.full_name.toLowerCase().includes(q) ||
      s.admission_no.toLowerCase().includes(q) ||
      s.phone.toLowerCase().includes(q) ||
      (s.email && s.email.toLowerCase().includes(q))
    );
  });

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCourse('');
    setSelectedBatch('');
    setSelectedStatus('');
  };

  // Selection handlers
  const allFilteredSelected =
    filteredStudents.length > 0 &&
    filteredStudents.every((s) => selectedIds.includes(s.id));

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      const allIds = filteredStudents.map((s) => s.id);
      setSelectedIds(Array.from(new Set([...selectedIds, ...allIds])));
    } else {
      const filteredIdSet = new Set(filteredStudents.map((s) => s.id));
      setSelectedIds(selectedIds.filter((id) => !filteredIdSet.has(id)));
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds((prev) => [...prev, id]);
    } else {
      setSelectedIds((prev) => prev.filter((i) => i !== id));
    }
  };

  const promptBulkDelete = () => {
    if (selectedIds.length === 0) return;
    setTargetDeleteIds(selectedIds);
    setShowDeleteConfirm(true);
  };

  const promptSingleDelete = (id: string) => {
    setTargetDeleteIds([id]);
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = async () => {
    if (targetDeleteIds.length === 0) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await deleteStudentsAndFiles(targetDeleteIds);
      setSelectedIds((prev) => prev.filter((id) => !targetDeleteIds.includes(id)));
      setShowDeleteConfirm(false);
      setTargetDeleteIds([]);
      await fetchStudents();
    } catch (err: any) {
      console.error('Delete students error:', err);
      setErrorMsg(err.message || 'Failed to delete selected student(s).');
      setShowDeleteConfirm(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <TopHeader title="Student Directory" showDate={false} />

      {/* Main Content Area */}
      <main className="flex-1 p-container-padding flex flex-col gap-6 overflow-y-auto">
        <div className="max-w-[1440px] w-full mx-auto flex flex-col gap-6">
          {/* Top Control Bar: Search & Action */}
          <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1 max-w-[480px]">
              <span
                className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline-variant text-[20px] pointer-events-none"
                data-icon="search"
              >
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by student name, roll number, or phone..."
                className="w-full pl-10 pr-4 py-2 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md placeholder:text-outline-variant focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-shadow"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3">
              {selectedIds.length > 0 && (
                <button
                  onClick={promptBulkDelete}
                  className="px-4 py-2 bg-error text-on-error font-title-sm text-title-sm rounded-DEFAULT hover:bg-error/90 transition-colors flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">delete</span>
                  <span>Delete Selected ({selectedIds.length})</span>
                </button>
              )}

              <button
                onClick={() => navigate('/admissions/new')}
                className="px-4 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <span
                  className="material-symbols-outlined text-[20px]"
                  data-icon="person_add"
                >
                  person_add
                </span>
                <span>New Admission</span>
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="p-4 rounded-md bg-error-container text-on-error-container border border-error-container text-body-sm font-body-sm flex items-start gap-3">
              <span className="material-symbols-outlined text-[20px] shrink-0 text-error">
                error
              </span>
              <div className="flex-1">
                <strong className="block font-semibold">Error Processing Action</strong>
                <span>{errorMsg}</span>
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <div className="bg-surface-container-lowest p-4 rounded-lg border border-outline-variant shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-label-caps text-label-caps text-secondary uppercase font-semibold mr-1">
                Filter By:
              </span>

              {/* Course Filter */}
              <div className="relative">
                <select
                  value={selectedCourse}
                  onChange={(e) => setSelectedCourse(e.target.value)}
                  className="pl-3 pr-8 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-sm appearance-none focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                >
                  <option value="">All Courses</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <span
                  className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-outline-variant text-[18px] pointer-events-none"
                  data-icon="expand_more"
                >
                  expand_more
                </span>
              </div>

              {/* Batch Filter */}
              <div className="relative">
                <select
                  value={selectedBatch}
                  onChange={(e) => setSelectedBatch(e.target.value)}
                  className="pl-3 pr-8 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-sm appearance-none focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                >
                  <option value="">All Batches</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.timing}
                    </option>
                  ))}
                </select>
                <span
                  className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-outline-variant text-[18px] pointer-events-none"
                  data-icon="expand_more"
                >
                  expand_more
                </span>
              </div>

              {/* Status Filter */}
              <div className="relative">
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="pl-3 pr-8 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-sm appearance-none focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                >
                  <option value="">Status (All)</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="dropped">Dropped</option>
                </select>
                <span
                  className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-outline-variant text-[18px] pointer-events-none"
                  data-icon="expand_more"
                >
                  expand_more
                </span>
              </div>
            </div>

            <button
              onClick={handleResetFilters}
              className="font-body-sm text-body-sm text-primary hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-[16px]"
                data-icon="restart_alt"
              >
                restart_alt
              </span>
              Reset Filters
            </button>
          </div>

          {/* Student Table Container */}
          <div className="bg-surface-container-lowest rounded-lg border border-outline-variant shadow-sm overflow-hidden flex flex-col">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="p-[12px_16px] w-10 text-center">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={handleSelectAll}
                        className="rounded border-outline-variant text-primary focus:ring-primary cursor-pointer"
                        title="Select All"
                      />
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Roll No
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Student Name
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Course &amp; Batch
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Joining Date
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Status
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-variant bg-surface-container-lowest">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-secondary">
                        <span className="material-symbols-outlined animate-spin text-[28px] text-primary mb-2">
                          progress_activity
                        </span>
                        <p className="font-body-md text-body-md">Loading student directory...</p>
                      </td>
                    </tr>
                  ) : filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-12 text-center text-secondary">
                        <span className="material-symbols-outlined text-[48px] text-outline-variant mb-2">
                          {students.length === 0 ? 'school' : 'filter_list_off'}
                        </span>
                        <p className="font-title-sm text-title-sm text-on-surface font-medium">
                          {students.length === 0
                            ? 'No students enrolled yet'
                            : 'No students match your search criteria'}
                        </p>
                        <p className="font-body-sm text-body-sm text-secondary mt-1 max-w-sm mx-auto">
                          {students.length === 0
                            ? "Click 'New Admission' to register your first student into the system."
                            : 'Try clearing your search query or changing your course/batch filter selections.'}
                        </p>
                        <div className="mt-4 flex items-center justify-center gap-3">
                          {students.length === 0 ? (
                            <button
                              onClick={() => navigate('/admissions/new')}
                              className="px-4 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors inline-flex items-center gap-2 cursor-pointer shadow-sm"
                            >
                              <span className="material-symbols-outlined text-[18px]">person_add</span>
                              New Admission
                            </button>
                          ) : (
                            <button
                              onClick={handleResetFilters}
                              className="px-4 py-2 bg-surface-container border border-outline-variant text-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container-high transition-colors inline-flex items-center gap-2 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[18px]">restart_alt</span>
                              Reset Filters
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                      const isSelected = selectedIds.includes(s.id);

                      return (
                        <tr
                          key={s.id}
                          className={`transition-colors ${
                            isSelected
                              ? 'bg-primary-container/20'
                              : 'hover:bg-surface-container/30'
                          }`}
                        >
                          <td className="p-[12px_16px] text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => handleSelectOne(s.id, e.target.checked)}
                              className="rounded border-outline-variant text-primary focus:ring-primary cursor-pointer"
                            />
                          </td>
                          <td className="p-[12px_16px] font-data-mono text-data-mono text-on-surface font-medium">
                            {s.admission_no}
                          </td>
                          <td className="p-[12px_16px]">
                            <div className="flex items-center gap-3">
                              <StudentAvatar
                                photoPath={s.photo_url}
                                name={s.full_name}
                                size="sm"
                              />
                              <div>
                                <div
                                  onClick={() => navigate(`/students/${s.id}`)}
                                  className="font-body-md text-body-md text-primary font-medium cursor-pointer hover:underline"
                                >
                                  {s.full_name}
                                </div>
                                <div className="font-body-sm text-body-sm text-secondary">
                                  {s.phone} {s.email ? `• ${s.email}` : ''}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="p-[12px_16px]">
                            <div className="font-body-md text-body-md text-on-surface font-medium">
                              {s.courses?.name || 'Unassigned'}
                            </div>
                            <div className="font-body-sm text-body-sm text-secondary">
                              {s.batches?.timing || 'No Batch'}
                            </div>
                          </td>
                          <td className="p-[12px_16px] font-data-mono text-data-mono text-secondary">
                            {s.created_at
                              ? new Date(s.created_at).toLocaleDateString('en-GB', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : '-'}
                          </td>
                          <td className="p-[12px_16px]">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label-caps text-label-caps tracking-wide uppercase border ${
                                s.status === 'active'
                                  ? 'bg-primary-fixed-dim/30 text-on-primary-fixed border-primary-fixed'
                                  : s.status === 'completed'
                                  ? 'bg-tertiary-fixed-dim/30 text-on-tertiary-fixed border-tertiary-fixed'
                                  : 'bg-error-container/50 text-on-error-container border-error-container'
                              }`}
                            >
                              {s.status}
                            </span>
                          </td>
                          <td className="p-[12px_16px] text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => navigate(`/students/${s.id}`)}
                                className="p-1 text-secondary hover:text-primary transition-colors rounded cursor-pointer"
                                title="View Profile"
                              >
                                <span
                                  className="material-symbols-outlined text-[20px]"
                                  data-icon="visibility"
                                >
                                  visibility
                                </span>
                              </button>
                              <button
                                onClick={() => navigate(`/students/${s.id}?edit=true`)}
                                className="p-1 text-secondary hover:text-primary transition-colors rounded cursor-pointer"
                                title="Edit Student"
                              >
                                <span
                                  className="material-symbols-outlined text-[20px]"
                                  data-icon="edit"
                                >
                                  edit
                                </span>
                              </button>
                              <button
                                onClick={() => promptSingleDelete(s.id)}
                                className="p-1 text-secondary hover:text-error transition-colors rounded cursor-pointer"
                                title="Delete Student"
                              >
                                <span
                                  className="material-symbols-outlined text-[20px]"
                                  data-icon="delete"
                                >
                                  delete
                                </span>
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

            {/* Footer */}
            <div className="p-4 border-t border-outline-variant bg-surface-container-low flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="font-body-sm text-body-sm text-secondary">
                Showing <strong className="text-on-surface">{filteredStudents.length}</strong>{' '}
                student(s) {selectedIds.length > 0 && `(${selectedIds.length} selected)`}
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-on-surface/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 max-w-md w-full shadow-lg flex flex-col gap-4">
            <div className="flex items-center gap-3 text-error">
              <span className="material-symbols-outlined text-[32px]">warning</span>
              <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                Delete {targetDeleteIds.length > 1 ? 'Selected Students' : 'Student Record'}?
              </h3>
            </div>
            <p className="font-body-md text-body-md text-secondary">
              Are you sure you want to delete <strong>{targetDeleteIds.length}</strong> student record(s)? This action cannot be undone and will permanently remove all associated photos and documents.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setTargetDeleteIds([]);
                }}
                disabled={deleting}
                className="px-4 py-2 border border-outline-variant text-on-surface font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-5 py-2 bg-error text-on-error font-title-sm text-title-sm rounded-DEFAULT hover:bg-error/90 transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
              >
                {deleting ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-[18px]">
                      progress_activity
                    </span>
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Yes, Delete {targetDeleteIds.length > 1 ? `${targetDeleteIds.length} Record(s)` : 'Student'}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
