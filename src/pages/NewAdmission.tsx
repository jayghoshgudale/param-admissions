import React, { useState, useEffect } from 'react';
import { TopHeader } from '../components/layout/TopHeader';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { compressImage } from '../lib/imageCompress';
import { Course, Batch } from '../types';
import { useNotifications } from '../context/NotificationContext';

export const NewAdmission: React.FC = () => {
  const navigate = useNavigate();
  const { addNotification } = useNotifications();

  // Dynamic Options State
  const [courses, setCourses] = useState<Course[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [filteredBatches, setFilteredBatches] = useState<Batch[]>([]);

  // Form Field State
  const [admissionNo, setAdmissionNo] = useState(
    `PC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState('');

  // Files
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);

  // Status & Error
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selected Course Object calculation
  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  useEffect(() => {
    fetchCoursesAndBatches();
  }, []);

  const fetchCoursesAndBatches = async () => {
    try {
      const { data: coursesData, error: coursesError } = await supabase
        .from('courses')
        .select('*')
        .order('name');
      if (coursesError) throw coursesError;
      setCourses(coursesData || []);

      const { data: batchesData, error: batchesError } = await supabase
        .from('batches')
        .select('*')
        .order('timing');
      if (batchesError) throw batchesError;
      setBatches(batchesData || []);
    } catch (err: any) {
      console.error('Failed to load courses/batches:', err);
    }
  };

  const handleCourseChange = (courseId: string) => {
    setSelectedCourseId(courseId);
    setSelectedBatchId('');
    if (courseId) {
      setFilteredBatches(batches.filter((b) => b.course_id === courseId));
    } else {
      setFilteredBatches([]);
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleDocSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setDocFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      let photoUrl: string | null = null;
      let docUrl: string | null = null;

      const fileTimestamp = Date.now();

      // 1. Upload compressed photo if provided
      if (photoFile) {
        const compressed = await compressImage(photoFile);
        const fileName = `${admissionNo}_photo_${fileTimestamp}.jpg`;
        const { data: photoUploadData, error: photoUploadErr } = await supabase.storage
          .from('student-photos')
          .upload(fileName, compressed, { upsert: true });

        if (photoUploadErr) throw photoUploadErr;
        photoUrl = photoUploadData.path;
      }

      // 2. Upload ID proof document if provided
      if (docFile) {
        const fileExt = docFile.name.split('.').pop();
        const fileName = `${admissionNo}_doc_${fileTimestamp}.${fileExt}`;
        const { data: docUploadData, error: docUploadErr } = await supabase.storage
          .from('student-documents')
          .upload(fileName, docFile, { upsert: true });

        if (docUploadErr) throw docUploadErr;
        docUrl = docUploadData.path;
      }

      // 3. Insert student record into Postgres
      const { error: insertErr } = await supabase.from('students').insert([
        {
          admission_no: admissionNo,
          full_name: fullName,
          dob: dob || null,
          phone: phone,
          email: email || null,
          address: address || null,
          course_id: selectedCourseId || null,
          batch_id: selectedBatchId || null,
          photo_url: photoUrl,
          id_proof_url: docUrl,
          status: 'active',
        },
      ]);

      if (insertErr) throw insertErr;

      // 4. Trigger in-app notification
      const selectedCourseName = courses.find((c) => c.id === selectedCourseId)?.name || 'Course';
      try {
        await addNotification(
          `New Student Admission`,
          `Enrolled ${fullName} (${admissionNo}) in ${selectedCourseName}.`,
          'admission'
        );
      } catch (nErr) {
        console.warn('Could not add notification:', nErr);
      }

      // Navigate to student directory on success
      navigate('/students');
    } catch (err: any) {
      console.error('Admission submit error:', err);
      setErrorMsg(err.message || 'Failed to submit admission. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <TopHeader title="New Student Admission" showDate={false} />

      <main className="flex-1 p-container-padding flex flex-col gap-6 overflow-y-auto">
        <form onSubmit={handleSubmit} className="max-w-[1440px] w-full mx-auto space-y-8">
          {/* Action Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant pb-4">
            <div>
              <h2 className="font-display-sm text-display-sm text-on-surface font-bold">
                Student Admission Form
              </h2>
              <p className="font-body-md text-body-md text-secondary">
                Enter student details, select course, batch, and upload required documents.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/students')}
                className="px-4 py-2 bg-surface-container border border-outline-variant text-on-surface font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container-high transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors shadow-sm disabled:opacity-50 cursor-pointer flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-[20px]">
                      progress_activity
                    </span>
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[20px]">check_circle</span>
                    <span>Save &amp; Complete Admission</span>
                  </>
                )}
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
                <strong className="block font-semibold">Submission Failed</strong>
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-on-error-container hover:opacity-75"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
          )}

          {/* Grid Layout: 2 Columns */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column: Personal Info & Course Setup (Span 2) */}
            <div className="lg:col-span-2 space-y-6">
              {/* Card 1: Personal Details */}
              <div className="bg-surface-container-lowest p-6 rounded-lg border border-outline-variant shadow-sm space-y-4">
                <h3 className="font-title-sm text-title-sm text-on-surface font-semibold border-b border-outline-variant pb-2 flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[20px]">
                    person
                  </span>
                  Personal Details
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Roll/Admission No */}
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary uppercase font-semibold mb-1">
                      Admission / Roll No *
                    </label>
                    <input
                      type="text"
                      required
                      value={admissionNo}
                      onChange={(e) => setAdmissionNo(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-container-low border border-outline-variant rounded-DEFAULT text-on-surface font-data-mono text-data-mono focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  {/* Full Name */}
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary uppercase font-semibold mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ramesh Patel"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  {/* Mobile Number */}
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary uppercase font-semibold mb-1">
                      Mobile Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="e.g. 9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary uppercase font-semibold mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      placeholder="e.g. student@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  {/* Date of Birth */}
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary uppercase font-semibold mb-1">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>

                {/* Address */}
                <div>
                  <label className="block font-label-caps text-label-caps text-secondary uppercase font-semibold mb-1">
                    Full Residential Address
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Enter permanent or local residential address..."
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              {/* Card 2: Course & Batch Selection */}
              <div className="bg-surface-container-lowest p-6 rounded-lg border border-outline-variant shadow-sm space-y-4">
                <h3 className="font-title-sm text-title-sm text-on-surface font-semibold border-b border-outline-variant pb-2 flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[20px]">
                    school
                  </span>
                  Course &amp; Batch Enrollment
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Select Course */}
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary uppercase font-semibold mb-1">
                      Select Course *
                    </label>
                    <select
                      required
                      value={selectedCourseId}
                      onChange={(e) => handleCourseChange(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                    >
                      <option value="">-- Choose Course --</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} (₹{c.fee.toLocaleString()})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Select Batch */}
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary uppercase font-semibold mb-1">
                      Select Batch Timing *
                    </label>
                    <select
                      required
                      value={selectedBatchId}
                      onChange={(e) => setSelectedBatchId(e.target.value)}
                      disabled={!selectedCourseId}
                      className="w-full px-3 py-2 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 cursor-pointer"
                    >
                      <option value="">-- Choose Batch --</option>
                      {(filteredBatches.length > 0 ? filteredBatches : batches).map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.timing} (Starts: {b.start_date})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Photo & Doc Upload & Summary (Span 1) */}
            <div className="space-y-6">
              {/* Photo Upload Card */}
              <div className="bg-surface-container-lowest p-6 rounded-lg border border-outline-variant shadow-sm space-y-4">
                <h3 className="font-title-sm text-title-sm text-on-surface font-semibold border-b border-outline-variant pb-2 flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[20px]">
                    account_box
                  </span>
                  Student Passport Photo
                </h3>

                <div className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-outline-variant rounded-lg bg-surface-container-low text-center">
                  {photoPreview ? (
                    <div className="relative group w-32 h-32 rounded-md overflow-hidden border border-outline-variant">
                      <img
                        src={photoPreview}
                        alt="Student Photo Preview"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoFile(null);
                          setPhotoPreview(null);
                        }}
                        className="absolute inset-0 bg-on-surface/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <span className="material-symbols-outlined">delete</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[40px] text-outline-variant mb-2">
                        add_a_photo
                      </span>
                      <p className="font-body-sm text-body-sm text-secondary mb-2">
                        Upload passport size photo (Auto compressed)
                      </p>
                    </>
                  )}

                  <label className="mt-3 px-3 py-1.5 bg-surface-container-high border border-outline-variant rounded text-body-sm text-on-surface hover:bg-surface-container transition-colors cursor-pointer">
                    Browse File
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* ID Proof Document Card */}
              <div className="bg-surface-container-lowest p-6 rounded-lg border border-outline-variant shadow-sm space-y-4">
                <h3 className="font-title-sm text-title-sm text-on-surface font-semibold border-b border-outline-variant pb-2 flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[20px]">
                    badge
                  </span>
                  Identity Proof Document
                </h3>

                <div className="space-y-2">
                  <label className="block font-body-sm text-body-sm text-secondary">
                    Upload Aadhar Card / Voter ID / Govt Document (PDF or Image)
                  </label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleDocSelect}
                    className="w-full text-body-sm text-secondary file:mr-4 file:py-1.5 file:px-3 file:rounded file:border file:border-outline-variant file:text-body-sm file:font-medium file:bg-surface-container-high hover:file:bg-surface-container cursor-pointer"
                  />
                  {docFile && (
                    <p className="font-data-mono text-data-mono text-primary text-xs flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">
                        check_circle
                      </span>
                      Attached: {docFile.name}
                    </p>
                  )}
                </div>
              </div>

              {/* Fee Breakdown Summary */}
              {selectedCourse && (
                <div className="bg-surface-container-low p-6 rounded-lg border border-outline-variant shadow-sm space-y-3">
                  <h3 className="font-title-sm text-title-sm text-on-surface font-semibold flex items-center justify-between">
                    <span>Fee Summary</span>
                    <span className="font-data-mono text-primary">
                      ₹{selectedCourse.fee.toLocaleString()}
                    </span>
                  </h3>
                  <div className="text-body-sm text-secondary space-y-1 pt-2 border-t border-outline-variant">
                    <div className="flex justify-between">
                      <span>Course Duration:</span>
                      <span className="font-data-mono text-on-surface">
                        {selectedCourse.duration_weeks} weeks
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Status:</span>
                      <span className="text-primary font-medium">Pending Payment</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </form>
      </main>
    </div>
  );
};
