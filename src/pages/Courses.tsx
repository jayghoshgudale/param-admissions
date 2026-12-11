import React, { useState, useEffect } from 'react';
import { TopHeader } from '../components/layout/TopHeader';
import { supabase } from '../lib/supabaseClient';
import { Course } from '../types';

interface CourseWithCount extends Course {
  enrolled_count: number;
}

export const Courses: React.FC = () => {
  const [courses, setCourses] = useState<CourseWithCount[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  // Add / Edit Modal state
  const [showFormModal, setShowFormModal] = useState<boolean>(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    fee: '',
    duration_weeks: '',
  });
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Delete Confirmation Modal state
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);
  const [courseToDelete, setCourseToDelete] = useState<CourseWithCount | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch courses
      const { data: coursesData, error: coursesErr } = await supabase
        .from('courses')
        .select('*')
        .order('name');
      if (coursesErr) throw coursesErr;

      // 2. Fetch student course counts
      const { data: studentsData, error: studentsErr } = await supabase
        .from('students')
        .select('course_id');
      if (studentsErr) throw studentsErr;

      const countsMap: Record<string, number> = {};
      studentsData?.forEach((s) => {
        if (s.course_id) {
          countsMap[s.course_id] = (countsMap[s.course_id] || 0) + 1;
        }
      });

      const formatted: CourseWithCount[] =
        coursesData?.map((c) => ({
          ...c,
          enrolled_count: countsMap[c.id] || 0,
        })) || [];

      setCourses(formatted);
    } catch (err: any) {
      console.error('Failed to fetch courses:', err);
      setError(err.message || 'Failed to load courses list.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAddModal = () => {
    setEditingCourse(null);
    setFormData({ name: '', fee: '', duration_weeks: '' });
    setShowFormModal(true);
  };

  const handleOpenEditModal = (course: CourseWithCount) => {
    setEditingCourse(course);
    setFormData({
      name: course.name,
      fee: course.fee.toString(),
      duration_weeks: course.duration_weeks.toString(),
    });
    setShowFormModal(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        name: formData.name.trim(),
        fee: parseFloat(formData.fee),
        duration_weeks: parseInt(formData.duration_weeks, 10),
      };

      if (editingCourse) {
        const { error: updateErr } = await supabase
          .from('courses')
          .update(payload)
          .eq('id', editingCourse.id);
        if (updateErr) throw updateErr;
      } else {
        const { error: insertErr } = await supabase
          .from('courses')
          .insert([payload]);
        if (insertErr) throw insertErr;
      }

      setShowFormModal(false);
      await fetchCourses();
    } catch (err: any) {
      console.error('Course save error:', err);
      setError(err.message || 'Failed to save course details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDeleteModal = async (course: CourseWithCount) => {
    try {
      // Pre-check student count for this course from database
      const { count, error: countErr } = await supabase
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('course_id', course.id);

      const enrolledCount = countErr ? course.enrolled_count : (count ?? 0);

      setCourseToDelete({
        ...course,
        enrolled_count: enrolledCount,
      });
      setShowDeleteModal(true);
    } catch (err) {
      console.error('Error pre-checking student count for course delete:', err);
      setCourseToDelete(course);
      setShowDeleteModal(true);
    }
  };

  const handleDeleteSubmit = async () => {
    if (!courseToDelete || courseToDelete.enrolled_count > 0) return;
    setDeleting(true);
    try {
      const { error: delErr } = await supabase
        .from('courses')
        .delete()
        .eq('id', courseToDelete.id);

      if (delErr) throw delErr;

      setShowDeleteModal(false);
      setCourseToDelete(null);
      await fetchCourses();
    } catch (err: any) {
      console.error('Course deletion error:', err);
      setError(err.message || 'Failed to delete course. Please check if students are linked.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredCourses = courses.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  const totalEnrolled = courses.reduce((sum, c) => sum + c.enrolled_count, 0);

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <TopHeader title="Courses" showDate={false} />

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto flex flex-col gap-6">
          {error && (
            <div className="p-4 rounded-lg bg-error-container/30 border border-error-container text-on-error-container text-body-md flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px]">error</span>
                <span>{error}</span>
              </div>
              <button
                onClick={fetchCourses}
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
                <span className="material-symbols-outlined text-[28px]">menu_book</span>
              </div>
              <div>
                <p className="font-label-caps text-label-caps text-secondary uppercase font-semibold">Total Courses</p>
                <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface mt-0.5">{courses.length}</h3>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-secondary-fixed-dim/30 text-secondary flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">school</span>
              </div>
              <div>
                <p className="font-label-caps text-label-caps text-secondary uppercase font-semibold">Total Enrolled Students</p>
                <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface mt-0.5">{totalEnrolled}</h3>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-tertiary-fixed-dim/30 text-tertiary flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">payments</span>
              </div>
              <div>
                <p className="font-label-caps text-label-caps text-secondary uppercase font-semibold">Average Course Fee</p>
                <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface mt-0.5">
                  ₹{courses.length > 0 ? Math.round(courses.reduce((sum, c) => sum + Number(c.fee), 0) / courses.length).toLocaleString('en-IN') : 0}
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
                placeholder="Search courses by name..."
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
              Add Course
            </button>
          </div>

          {/* Table Container */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg shadow-sm overflow-hidden flex flex-col">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Course Name
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Fee (₹)
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Duration
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Enrolled Students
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
                          <span>Loading courses...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredCourses.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-12 text-center">
                        <span className="material-symbols-outlined text-[48px] text-outline-variant mb-2">
                          {courses.length === 0 ? 'menu_book' : 'filter_list_off'}
                        </span>
                        <p className="font-title-sm text-title-sm text-on-surface font-medium">
                          {courses.length === 0 ? 'No courses added yet' : 'No courses match your search'}
                        </p>
                        <p className="font-body-sm text-body-sm text-secondary mt-1 max-w-sm mx-auto">
                          {courses.length === 0
                            ? "Click '+ Add Course' to set up your first course offering."
                            : 'Try a different course name in the search box.'}
                        </p>
                        <div className="mt-4">
                          {courses.length > 0 && (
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
                    filteredCourses.map((course) => (
                      <tr
                        key={course.id}
                        className="border-b border-surface-variant hover:bg-surface-container/30 transition-colors"
                      >
                        <td className="p-[12px_16px] font-title-sm text-title-sm font-semibold text-on-surface">
                          {course.name}
                        </td>
                        <td className="p-[12px_16px] font-data-mono text-data-mono font-semibold text-primary">
                          ₹{Number(course.fee).toLocaleString('en-IN')}
                        </td>
                        <td className="p-[12px_16px] font-body-md text-body-md text-on-surface">
                          {course.duration_weeks} Weeks
                        </td>
                        <td className="p-[12px_16px]">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container border border-outline-variant font-data-mono text-data-mono font-medium text-on-surface">
                            <span className="material-symbols-outlined text-[16px] text-secondary">
                              group
                            </span>
                            {course.enrolled_count}
                          </span>
                        </td>
                        <td className="p-[12px_16px] text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEditModal(course)}
                              className="px-2.5 py-1 bg-surface-container border border-outline-variant text-on-surface font-body-sm text-body-sm rounded hover:bg-surface-container-high transition-colors inline-flex items-center gap-1 cursor-pointer"
                              title="Edit Course"
                            >
                              <span className="material-symbols-outlined text-[16px]">edit</span>
                              Edit
                            </button>
                            <button
                              onClick={() => handleOpenDeleteModal(course)}
                              className="px-2.5 py-1 bg-surface-container border border-outline-variant text-error font-body-sm text-body-sm rounded hover:bg-error-container/20 transition-colors inline-flex items-center gap-1 cursor-pointer"
                              title="Delete Course"
                            >
                              <span className="material-symbols-outlined text-[16px]">delete</span>
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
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
                  {editingCourse ? 'edit_note' : 'add_box'}
                </span>
                <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                  {editingCourse ? 'Edit Course' : 'Add New Course'}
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
                  Course Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. DCA (Diploma in Computer Applications)"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                  Course Fee (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="1"
                  placeholder="e.g. 15000"
                  value={formData.fee}
                  onChange={(e) => setFormData({ ...formData, fee: e.target.value })}
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-data-mono focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                  Duration (Weeks) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  placeholder="e.g. 12"
                  value={formData.duration_weeks}
                  onChange={(e) =>
                    setFormData({ ...formData, duration_weeks: e.target.value })
                  }
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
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
                  <span>{editingCourse ? 'Save Changes' : 'Create Course'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && courseToDelete && (
        <div className="fixed inset-0 bg-on-surface/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 max-w-md w-full shadow-lg flex flex-col gap-4">
            {courseToDelete.enrolled_count > 0 ? (
              <>
                <div className="flex items-center gap-3 text-error">
                  <span className="material-symbols-outlined text-[32px]">block</span>
                  <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                    Cannot Delete Course
                  </h3>
                </div>

                <p className="font-body-md text-body-md text-on-surface">
                  Cannot delete <strong>'{courseToDelete.name}'</strong> — {courseToDelete.enrolled_count} student{courseToDelete.enrolled_count === 1 ? '' : 's'} {courseToDelete.enrolled_count === 1 ? 'is' : 'are'} currently enrolled in this course. Reassign or remove those students first.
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
                    Delete Course?
                  </h3>
                </div>

                <p className="font-body-md text-body-md text-secondary">
                  Are you sure you want to delete course <strong>'{courseToDelete.name}'</strong>? This action cannot be undone.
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
                    <span>Delete Course</span>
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
