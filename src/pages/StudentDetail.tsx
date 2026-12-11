import React, { useEffect, useState } from 'react';
import { TopHeader } from '../components/layout/TopHeader';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { StudentWithRelations, Course, Batch } from '../types';
import { getSignedDocUrl, deleteStudentsAndFiles } from '../lib/storage';
import { StudentAvatar } from '../components/ui/StudentAvatar';
import { useStudentPaymentStatus } from '../hooks/usePaymentStatus';
import { generatePaymentReceipt, printPaymentReceipt } from '../lib/pdfReceipt';
import { useNotifications } from '../context/NotificationContext';
import { getAppSettings } from '../lib/settingsService';

export const StudentDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { addNotification } = useNotifications();

  const [student, setStudent] = useState<StudentWithRelations | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);

  // Signed URL for private ID document
  const [signedDocUrl, setSignedDocUrl] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(searchParams.get('edit') === 'true');

  // Exam PIN Modal State
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinModalMode, setPinModalMode] = useState<'set' | 'unlock'>('set');
  const [newPin, setNewPin] = useState('');
  const [pinLoading, setPinLoading] = useState(false);
  const [pinMsg, setPinMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Record Payment Modal State
  const [showRecordPaymentModal, setShowRecordPaymentModal] = useState(false);
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [paymentFormData, setPaymentFormData] = useState({
    amount: '',
    method: 'Cash',
    dueDate: '',
    paidAt: new Date().toISOString().split('T')[0],
  });

  // Edit Form State
  const [formData, setFormData] = useState({
    full_name: '',
    dob: '',
    phone: '',
    email: '',
    address: '',
    status: 'active' as 'active' | 'completed' | 'dropped',
    course_id: '',
    batch_id: '',
  });

  // Derived Payment Status Hook
  const courseFee = student?.courses?.fee || 0;
  const {
    totalPaid,
    balance,
    status: paymentStatus,
    payments: studentPayments,
    refreshPayments,
  } = useStudentPaymentStatus(id, courseFee);

  useEffect(() => {
    if (id) {
      fetchStudentAndOptions();
    }
  }, [id]);

  const fetchStudentAndOptions = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      // 1. Fetch Student Data with course & batch relations
      const { data: studentData, error: studentErr } = await supabase
        .from('students')
        .select('*, courses(*), batches(*)')
        .eq('id', id)
        .single();

      if (studentErr) throw studentErr;
      const s = studentData as unknown as StudentWithRelations;
      setStudent(s);

      if (s.id_proof_url) {
        const docUrl = await getSignedDocUrl(s.id_proof_url);
        setSignedDocUrl(docUrl);
      } else {
        setSignedDocUrl(null);
      }

      // Populate Form State
      setFormData({
        full_name: s.full_name || '',
        dob: s.dob || '',
        phone: s.phone || '',
        email: s.email || '',
        address: s.address || '',
        status: s.status || 'active',
        course_id: s.course_id || '',
        batch_id: s.batch_id || '',
      });

      // 2. Fetch Courses and Batches for edit options
      const { data: coursesData } = await supabase.from('courses').select('*').order('name');
      const { data: batchesData } = await supabase.from('batches').select('*').order('timing');

      setCourses(coursesData || []);
      setBatches(batchesData || []);
    } catch (err: any) {
      console.error('Error loading student profile:', err);
      setErrorMsg(err.message || 'Failed to load student details.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const { error } = await supabase
        .from('students')
        .update({
          full_name: formData.full_name.trim(),
          dob: formData.dob,
          phone: formData.phone.trim(),
          email: formData.email.trim() || null,
          address: formData.address.trim() || null,
          status: formData.status,
          course_id: formData.course_id || null,
          batch_id: formData.batch_id || null,
        })
        .eq('id', id);

      if (error) throw error;

      setSuccessMsg('Student profile updated successfully!');
      setIsEditing(false);
      await fetchStudentAndOptions();
    } catch (err: any) {
      console.error('Update student error:', err);
      setErrorMsg(err.message || 'Failed to update student profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    setDeleting(true);
    setErrorMsg(null);

    try {
      await deleteStudentsAndFiles([id]);
      navigate('/students');
    } catch (err: any) {
      console.error('Delete student error:', err);
      setErrorMsg(err.message || 'Failed to delete student record.');
      setShowDeleteConfirm(false);
    } finally {
      setDeleting(false);
    }
  };

  // ── Exam PIN handlers ─────────────────────────────────────────────────────
  const openPinModal = (mode: 'set' | 'unlock') => {
    setNewPin('');
    setPinMsg(null);
    setPinModalMode(mode);
    setShowPinModal(true);
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    if (newPin.length < 4 || newPin.length > 10) {
      setPinMsg({ type: 'error', text: 'PIN must be 4–10 characters.' });
      return;
    }
    setPinLoading(true);
    setPinMsg(null);
    try {
      const { data, error } = await supabase.rpc('set_student_exam_pin', {
        p_student_id: id,
        p_new_pin: newPin,
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.message || 'Failed to set PIN.');
      setPinMsg({ type: 'success', text: 'Exam PIN set successfully.' });
      setNewPin('');
    } catch (err: any) {
      console.error('[setPin]', err);
      setPinMsg({ type: 'error', text: err.message || 'Could not set PIN.' });
    } finally {
      setPinLoading(false);
    }
  };

  const handleUnlockAccount = async () => {
    if (!id) return;
    setPinLoading(true);
    setPinMsg(null);
    try {
      const { data, error } = await supabase.rpc('unlock_student_account', {
        p_student_id: id,
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.message || 'Failed to unlock account.');
      setPinMsg({ type: 'success', text: 'Student account unlocked successfully.' });
    } catch (err: any) {
      console.error('[unlockAccount]', err);
      setPinMsg({ type: 'error', text: err.message || 'Could not unlock account.' });
    } finally {
      setPinLoading(false);
    }
  };
  // ─────────────────────────────────────────────────────────────────────────

  const handleOpenRecordPaymentModal = () => {
    setPaymentFormData({
      amount: balance > 0 ? balance.toString() : '',
      method: 'Cash',
      dueDate: '',
      paidAt: new Date().toISOString().split('T')[0],
    });
    setShowRecordPaymentModal(true);
  };

  const handleRecordPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !student) return;

    const numAmount = parseFloat(paymentFormData.amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      alert('Please enter a valid payment amount greater than zero.');
      return;
    }

    setRecordingPayment(true);
    try {
      const newTotalPaid = totalPaid + numAmount;
      const calculatedStatus =
        newTotalPaid >= courseFee ? 'paid' : paymentFormData.dueDate ? 'partial' : 'partial';

      const { data: inserted, error: insertErr } = await supabase
        .from('payments')
        .insert({
          student_id: id,
          amount: numAmount,
          method: paymentFormData.method,
          status: calculatedStatus,
          due_date: paymentFormData.dueDate || null,
          paid_at: new Date(paymentFormData.paidAt).toISOString(),
        })
        .select()
        .single();

      if (insertErr) throw insertErr;

      setSuccessMsg('Payment recorded successfully!');
      setShowRecordPaymentModal(false);
      await refreshPayments();

      // Trigger in-app notification
      try {
        await addNotification(
          'Payment Recorded',
          `Received Rs. ${numAmount.toLocaleString('en-IN')} via ${paymentFormData.method.toUpperCase()} for ${student.full_name} (${student.admission_no}).`,
          'payment'
        );
      } catch (nErr) {
        console.warn('Could not add notification:', nErr);
      }

      // Trigger automatic PDF receipt print dialog
      if (inserted) {
        const { data: { user } } = await supabase.auth.getUser();
        const receivedBy = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Admin Institute';
        const instSettings = await getAppSettings();

        await printPaymentReceipt({
          paymentId: inserted.id,
          amount: inserted.amount,
          method: inserted.method,
          paidAt: inserted.paid_at,
          dueDate: inserted.due_date,
          studentName: student.full_name,
          admissionNo: student.admission_no,
          phone: student.phone,
          courseName: student.courses?.name || 'Course',
          courseFee: student.courses?.fee || 0,
          totalPaidToDate: newTotalPaid,
          receivedBy,
          instituteName: instSettings.institute_name,
          instituteAddress: instSettings.institute_address,
          institutePhone: instSettings.institute_phone,
        });
      }
    } catch (err: any) {
      console.error('Error recording payment:', err);
      alert(err.message || 'Failed to record payment.');
    } finally {
      setRecordingPayment(false);
    }
  };

  const handleDownloadReceipt = async (p: any) => {
    if (!student) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const receivedBy = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Admin Institute';
      const instSettings = await getAppSettings();

      await generatePaymentReceipt({
        paymentId: p.id,
        amount: p.amount,
        method: p.method,
        paidAt: p.paid_at,
        dueDate: p.due_date,
        studentName: student.full_name,
        admissionNo: student.admission_no,
        phone: student.phone,
        courseName: student.courses?.name || 'Course',
        courseFee: student.courses?.fee || 0,
        totalPaidToDate: totalPaid,
        receivedBy,
        instituteName: instSettings.institute_name,
        instituteAddress: instSettings.institute_address,
        institutePhone: instSettings.institute_phone,
      });
    } catch (err: any) {
      console.error('Receipt download error:', err);
      alert('Failed to generate PDF receipt.');
    }
  };

  const handlePrintReceipt = async (p: any) => {
    if (!student) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const receivedBy = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Admin Institute';
      const instSettings = await getAppSettings();

      await printPaymentReceipt({
        paymentId: p.id,
        amount: p.amount,
        method: p.method,
        paidAt: p.paid_at,
        dueDate: p.due_date,
        studentName: student.full_name,
        admissionNo: student.admission_no,
        phone: student.phone,
        courseName: student.courses?.name || 'Course',
        courseFee: student.courses?.fee || 0,
        totalPaidToDate: totalPaid,
        receivedBy,
        instituteName: instSettings.institute_name,
        instituteAddress: instSettings.institute_address,
        institutePhone: instSettings.institute_phone,
      });
    } catch (err: any) {
      console.error('Receipt print error:', err);
      alert('Failed to print PDF receipt.');
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col min-h-screen">
        <TopHeader title="Student Profile" showDate={false} />
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="flex flex-col items-center gap-3 text-secondary">
            <span className="material-symbols-outlined animate-spin text-[32px] text-primary">
              progress_activity
            </span>
            <p className="font-body-md text-body-md">Loading student details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg && !student) {
    return (
      <div className="flex-1 flex flex-col min-h-screen">
        <TopHeader title="Student Profile" showDate={false} />
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="bg-surface-container-lowest p-8 rounded-lg border border-outline-variant max-w-md text-center">
            <span className="material-symbols-outlined text-[48px] text-error mb-2">
              error
            </span>
            <h3 className="font-title-sm text-title-sm text-on-surface mb-2 font-medium">
              Failed to load profile
            </h3>
            <p className="font-body-sm text-body-sm text-secondary mb-6">{errorMsg}</p>
            <button
              onClick={() => navigate('/students')}
              className="px-4 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors"
            >
              Back to Directory
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <TopHeader
        title={`Student Profile — ${student?.admission_no || id}`}
        showDate={false}
      />

      <main className="flex-1 p-container-padding flex flex-col gap-6 overflow-y-auto">
        <div className="max-w-[1200px] w-full mx-auto flex flex-col gap-6">
          {/* Action Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <button
              onClick={() => navigate('/students')}
              className="font-body-md text-body-md text-secondary hover:text-primary transition-colors flex items-center gap-1 cursor-pointer w-fit"
            >
              <span className="material-symbols-outlined text-[20px]">arrow_back</span>
              Back to Directory
            </button>

            <div className="flex items-center gap-3">
              {isEditing ? (
                <button
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 border border-outline-variant text-on-surface font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              ) : (
                <>
                  <button
                    onClick={() => setIsEditing(true)}
                    className="px-4 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[18px]">edit</span>
                    Edit Profile
                  </button>

                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="px-4 py-2 bg-error text-on-error font-title-sm text-title-sm rounded-DEFAULT hover:bg-error/90 transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                    Delete Student
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Feedback Banners */}
          {errorMsg && (
            <div className="p-4 rounded-md bg-error-container text-on-error-container border border-error-container text-body-sm font-body-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]">error</span>
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-4 rounded-md bg-primary-container text-on-primary-container border border-primary-container text-body-sm font-body-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]">check_circle</span>
              <span>{successMsg}</span>
            </div>
          )}

          {/* Main Card Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Photo & Key Details */}
            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 shadow-sm flex flex-col items-center text-center">
              <StudentAvatar
                photoPath={student?.photo_url}
                name={student?.full_name || 'Student'}
                size="lg"
                className="mb-4"
              />

              <h2 className="font-title-sm text-title-sm text-on-surface font-semibold m-0">
                {student?.full_name}
              </h2>
              <p className="font-data-mono text-data-mono text-secondary mt-1">
                {student?.admission_no}
              </p>

              {/* Status Badges Header */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full font-label-caps text-label-caps tracking-wide uppercase border ${
                    student?.status === 'active'
                      ? 'bg-primary-fixed-dim/30 text-on-primary-fixed border-primary-fixed'
                      : student?.status === 'completed'
                      ? 'bg-tertiary-fixed-dim/30 text-on-tertiary-fixed border-tertiary-fixed'
                      : 'bg-error-container/50 text-on-error-container border-error-container'
                  }`}
                >
                  {student?.status}
                </span>

                {/* Overall Derived Payment Status Badge */}
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full font-label-caps text-label-caps tracking-wide uppercase border ${
                    paymentStatus === 'paid'
                      ? 'bg-primary-fixed-dim/30 text-on-primary-fixed border-primary-fixed'
                      : paymentStatus === 'partial'
                      ? 'bg-tertiary-fixed-dim/30 text-on-tertiary-fixed border-tertiary-fixed'
                      : 'bg-error-container/50 text-on-error-container border-error-container'
                  }`}
                >
                  Fee: {paymentStatus}
                </span>
              </div>

              {/* Payment Quick Balance */}
              <div className="mt-4 p-3 bg-surface-container-low rounded-lg w-full text-center border border-outline-variant">
                <span className="font-label-caps text-label-caps text-secondary uppercase block mb-1">
                  Fee Balance Status
                </span>
                <p className="font-data-mono text-data-mono text-on-surface font-semibold">
                  Paid ₹{totalPaid.toLocaleString('en-IN')} / ₹{courseFee.toLocaleString('en-IN')}
                </p>
                {balance > 0 ? (
                  <p className="font-body-sm text-body-sm text-error font-medium mt-0.5">
                    Remaining: ₹{balance.toLocaleString('en-IN')}
                  </p>
                ) : (
                  <p className="font-body-sm text-body-sm text-primary font-medium mt-0.5">
                    Fully Paid ✓
                  </p>
                )}
              </div>

              <hr className="w-full border-outline-variant my-6" />

              <div className="w-full flex flex-col gap-3 text-left">
                <div>
                  <label className="font-label-caps text-label-caps text-secondary uppercase block mb-1">
                    Course Enrolled
                  </label>
                  <p className="font-body-md text-body-md text-on-surface font-medium">
                    {student?.courses?.name || 'Unassigned'}
                  </p>
                </div>
                <div>
                  <label className="font-label-caps text-label-caps text-secondary uppercase block mb-1">
                    Batch Schedule
                  </label>
                  <p className="font-body-md text-body-md text-on-surface">
                    {student?.batches?.timing || 'No Batch'}
                  </p>
                </div>
                <div>
                  <label className="font-label-caps text-label-caps text-secondary uppercase block mb-1">
                    Admission Date
                  </label>
                  <p className="font-data-mono text-data-mono text-secondary">
                    {student?.created_at
                      ? new Date(student.created_at).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'long',
                          year: 'numeric',
                        })
                      : '—'}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Profile Details or Edit Form */}
            <div className="lg:col-span-2 bg-surface-container-lowest border border-outline-variant rounded-lg p-6 shadow-sm flex flex-col gap-6">
              {isEditing ? (
                /* EDIT FORM MODE */
                <form onSubmit={handleSave} className="flex flex-col gap-5">
                  <h3 className="font-title-sm text-title-sm text-on-surface font-semibold pb-3 border-b border-outline-variant">
                    Edit Student Profile
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Full Name */}
                    <div>
                      <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.full_name}
                        onChange={(e) =>
                          setFormData({ ...formData, full_name: e.target.value })
                        }
                        className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>

                    {/* Date of Birth */}
                    <div>
                      <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                        Date of Birth *
                      </label>
                      <input
                        type="date"
                        required
                        value={formData.dob}
                        onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                        className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>

                    {/* Phone */}
                    <div>
                      <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        required
                        value={formData.phone}
                        onChange={(e) =>
                          setFormData({ ...formData, phone: e.target.value })
                        }
                        className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>

                    {/* Email */}
                    <div>
                      <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) =>
                          setFormData({ ...formData, email: e.target.value })
                        }
                        className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>

                    {/* Course */}
                    <div>
                      <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                        Course
                      </label>
                      <select
                        value={formData.course_id}
                        onChange={(e) =>
                          setFormData({ ...formData, course_id: e.target.value })
                        }
                        className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        <option value="">Select Course</option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Batch */}
                    <div>
                      <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                        Batch
                      </label>
                      <select
                        value={formData.batch_id}
                        onChange={(e) =>
                          setFormData({ ...formData, batch_id: e.target.value })
                        }
                        className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        <option value="">Select Batch</option>
                        {batches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.timing}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Status */}
                    <div className="md:col-span-2">
                      <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                        Admission Status
                      </label>
                      <select
                        value={formData.status}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            status: e.target.value as 'active' | 'completed' | 'dropped',
                          })
                        }
                        className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        <option value="active">Active</option>
                        <option value="completed">Completed</option>
                        <option value="dropped">Dropped</option>
                      </select>
                    </div>

                    {/* Address */}
                    <div className="md:col-span-2">
                      <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                        Residential Address
                      </label>
                      <textarea
                        rows={3}
                        value={formData.address}
                        onChange={(e) =>
                          setFormData({ ...formData, address: e.target.value })
                        }
                        className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant">
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-4 py-2 border border-outline-variant text-on-surface font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-6 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
                    >
                      {saving && (
                        <span className="material-symbols-outlined animate-spin text-[18px]">
                          progress_activity
                        </span>
                      )}
                      <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                /* READ ONLY VIEW MODE */
                <>
                  <h3 className="font-title-sm text-title-sm text-on-surface font-semibold pb-3 border-b border-outline-variant">
                    Personal &amp; Contact Details
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <span className="font-label-caps text-label-caps text-secondary uppercase block mb-1">
                        Full Name
                      </span>
                      <p className="font-body-md text-body-md text-on-surface font-medium">
                        {student?.full_name}
                      </p>
                    </div>

                    <div>
                      <span className="font-label-caps text-label-caps text-secondary uppercase block mb-1">
                        Date of Birth
                      </span>
                      <p className="font-data-mono text-data-mono text-on-surface">
                        {student?.dob || '—'}
                      </p>
                    </div>

                    <div>
                      <span className="font-label-caps text-label-caps text-secondary uppercase block mb-1">
                        Phone Number
                      </span>
                      <p className="font-body-md text-body-md text-on-surface font-medium">
                        {student?.phone}
                      </p>
                    </div>

                    <div>
                      <span className="font-label-caps text-label-caps text-secondary uppercase block mb-1">
                        Email Address
                      </span>
                      <p className="font-body-md text-body-md text-on-surface">
                        {student?.email || '—'}
                      </p>
                    </div>

                    <div className="md:col-span-2">
                      <span className="font-label-caps text-label-caps text-secondary uppercase block mb-1">
                        Residential Address
                      </span>
                      <p className="font-body-md text-body-md text-on-surface">
                        {student?.address || '—'}
                      </p>
                    </div>
                  </div>

                  {/* ID Proof Document Section */}
                  <div className="pt-4 border-t border-outline-variant">
                    <h4 className="font-title-sm text-title-sm text-on-surface font-semibold mb-3">
                      Uploaded Documents
                    </h4>
                    {signedDocUrl ? (
                      <div className="p-4 bg-surface-container-low rounded-lg border border-outline-variant flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <span className="material-symbols-outlined text-primary text-[28px]">
                            description
                          </span>
                          <div>
                            <p className="font-body-md text-body-md text-on-surface font-medium">
                              Identity Proof Document
                            </p>
                            <p className="font-body-sm text-body-sm text-secondary">
                              Stored securely in private bucket student-documents
                            </p>
                          </div>
                        </div>
                        <a
                          href={signedDocUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 bg-surface-container-lowest border border-outline-variant text-primary font-body-sm text-body-sm rounded hover:bg-surface-container transition-colors flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            open_in_new
                          </span>
                          View Document
                        </a>
                      </div>
                    ) : (
                      <p className="font-body-sm text-body-sm text-secondary">
                        No identity proof document uploaded for this student.
                      </p>
                    )}
                  </div>

                  {/* Exam PIN Management Section */}
                  <div className="pt-4 border-t border-outline-variant">
                    <div className="flex items-center justify-between gap-4 mb-3">
                      <div>
                        <h4 className="font-title-sm text-title-sm text-on-surface font-semibold">
                          Exam PIN Management
                        </h4>
                        <p className="font-body-sm text-body-sm text-secondary">
                          Set or reset the student's exam kiosk PIN. PINs are stored securely and never displayed.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openPinModal('set')}
                        className="px-3 py-1.5 bg-surface-container border border-outline-variant text-on-surface font-body-sm text-body-sm rounded hover:bg-surface-container-high transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px] text-primary">key</span>
                        Set / Reset Exam PIN
                      </button>
                      <button
                        type="button"
                        onClick={() => openPinModal('unlock')}
                        className="px-3 py-1.5 bg-surface-container border border-outline-variant text-on-surface font-body-sm text-body-sm rounded hover:bg-surface-container-high transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px] text-secondary">lock_open</span>
                        Unlock Account
                      </button>
                    </div>
                  </div>

                  {/* Payment History & Record Payment Section (Phase 3) */}
                  <div className="pt-4 border-t border-outline-variant flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h4 className="font-title-sm text-title-sm text-on-surface font-semibold">
                          Payment History &amp; Receipts
                        </h4>
                        <p className="font-body-sm text-body-sm text-secondary">
                          Track fee payments and generate PDF receipts
                        </p>
                      </div>

                      <button
                        onClick={handleOpenRecordPaymentModal}
                        className="px-4 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
                      >
                        <span className="material-symbols-outlined text-[18px]">add</span>
                        Record Payment
                      </button>
                    </div>

                    {studentPayments.length === 0 ? (
                      <div className="p-6 rounded-lg bg-surface-container-low border border-outline-variant text-center flex flex-col items-center justify-center gap-2">
                        <span className="material-symbols-outlined text-outline-variant text-[36px]">
                          payments
                        </span>
                        <p className="font-title-sm text-title-sm text-on-surface font-medium">
                          No payments recorded yet
                        </p>
                        <p className="font-body-sm text-body-sm text-secondary max-w-sm">
                          Click "Record Payment" above to record a fee installment or full payment and issue a receipt.
                        </p>
                      </div>
                    ) : (
                      <div className="border border-outline-variant rounded-lg overflow-hidden bg-surface-container-lowest">
                        <table className="w-full text-left border-collapse">
                          <thead className="bg-surface-container-low border-b border-outline-variant">
                            <tr>
                              <th className="p-3 font-label-caps text-label-caps text-secondary uppercase font-semibold">
                                Receipt No
                              </th>
                              <th className="p-3 font-label-caps text-label-caps text-secondary uppercase font-semibold">
                                Amount
                              </th>
                              <th className="p-3 font-label-caps text-label-caps text-secondary uppercase font-semibold">
                                Method
                              </th>
                              <th className="p-3 font-label-caps text-label-caps text-secondary uppercase font-semibold">
                                Paid Date
                              </th>
                              <th className="p-3 font-label-caps text-label-caps text-secondary uppercase font-semibold">
                                Due Date
                              </th>
                              <th className="p-3 font-label-caps text-label-caps text-secondary uppercase font-semibold text-right">
                                Action
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-surface-variant">
                            {studentPayments.map((p) => {
                              const receiptNo = `REC-${p.id.slice(0, 8).toUpperCase()}`;

                              return (
                                <tr key={p.id} className="hover:bg-surface-container/30">
                                  <td className="p-3 font-data-mono text-data-mono text-primary font-medium">
                                    {receiptNo}
                                  </td>
                                  <td className="p-3 font-data-mono text-data-mono font-semibold text-on-surface">
                                    ₹{Number(p.amount).toLocaleString('en-IN')}
                                  </td>
                                  <td className="p-3 font-body-sm text-body-sm capitalize">
                                    {p.method}
                                  </td>
                                  <td className="p-3 font-data-mono text-data-mono text-secondary">
                                    {p.paid_at
                                      ? new Date(p.paid_at).toLocaleDateString('en-GB', {
                                          day: '2-digit',
                                          month: 'short',
                                          year: 'numeric',
                                        })
                                      : '-'}
                                  </td>
                                  <td className="p-3 font-data-mono text-data-mono text-secondary">
                                    {p.due_date
                                      ? new Date(p.due_date).toLocaleDateString('en-GB', {
                                          day: '2-digit',
                                          month: 'short',
                                          year: 'numeric',
                                        })
                                      : '-'}
                                  </td>
                                  <td className="p-3 text-right">
                                    <div className="flex items-center justify-end gap-1.5">
                                      <button
                                        onClick={() => handleDownloadReceipt(p)}
                                        className="px-2.5 py-1 bg-surface-container border border-outline-variant text-primary font-body-sm text-body-sm rounded hover:bg-primary-container/20 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                        title="Download Receipt PDF"
                                      >
                                        <span className="material-symbols-outlined text-[16px]">
                                          download
                                        </span>
                                        Download
                                      </button>
                                      <button
                                        onClick={() => handlePrintReceipt(p)}
                                        className="px-2.5 py-1 bg-surface-container border border-outline-variant text-on-surface font-body-sm text-body-sm rounded hover:bg-surface-container-high transition-colors inline-flex items-center gap-1 cursor-pointer"
                                        title="Print Receipt"
                                      >
                                        <span className="material-symbols-outlined text-[16px]">
                                          print
                                        </span>
                                        Print
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Record Payment Modal */}
      {showRecordPaymentModal && (
        <div className="fixed inset-0 bg-on-surface/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 max-w-md w-full shadow-lg flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[24px]">
                  payments
                </span>
                <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                  Record Student Payment
                </h3>
              </div>
              <button
                onClick={() => setShowRecordPaymentModal(false)}
                className="text-secondary hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleRecordPaymentSubmit} className="flex flex-col gap-4">
              <div>
                <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                  Amount Paid (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  min="1"
                  placeholder="Enter amount"
                  value={paymentFormData.amount}
                  onChange={(e) =>
                    setPaymentFormData({ ...paymentFormData, amount: e.target.value })
                  }
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-data-mono focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {balance > 0 && (
                  <p className="font-body-sm text-body-sm text-secondary mt-1">
                    Current balance due: <strong>₹{balance.toLocaleString('en-IN')}</strong>
                  </p>
                )}
              </div>

              <div>
                <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                  Payment Method *
                </label>
                <select
                  value={paymentFormData.method}
                  onChange={(e) =>
                    setPaymentFormData({ ...paymentFormData, method: e.target.value })
                  }
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                  <option value="Net Banking">Net Banking</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>

              <div>
                <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                  Payment Date *
                </label>
                <input
                  type="date"
                  required
                  value={paymentFormData.paidAt}
                  onChange={(e) =>
                    setPaymentFormData({ ...paymentFormData, paidAt: e.target.value })
                  }
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                  Next Due Date (if partial)
                </label>
                <input
                  type="date"
                  value={paymentFormData.dueDate}
                  onChange={(e) =>
                    setPaymentFormData({ ...paymentFormData, dueDate: e.target.value })
                  }
                  className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <p className="font-body-sm text-body-sm text-secondary mt-1">
                  Leave blank if payment is full or no next installment set.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant">
                <button
                  type="button"
                  onClick={() => setShowRecordPaymentModal(false)}
                  disabled={recordingPayment}
                  className="px-4 py-2 border border-outline-variant text-on-surface font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recordingPayment}
                  className="px-5 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
                >
                  {recordingPayment && (
                    <span className="material-symbols-outlined animate-spin text-[18px]">
                      progress_activity
                    </span>
                  )}
                  <span>
                    {recordingPayment ? 'Recording...' : 'Record & Print Receipt'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Exam PIN Modal */}
      {showPinModal && (
        <div className="fixed inset-0 bg-on-surface/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 max-w-sm w-full shadow-lg flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[24px]">
                  {pinModalMode === 'set' ? 'key' : 'lock_open'}
                </span>
                <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                  {pinModalMode === 'set' ? 'Set / Reset Exam PIN' : 'Unlock Student Account'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => { setShowPinModal(false); setPinMsg(null); }}
                className="text-secondary hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {pinModalMode === 'set' ? (
              <form onSubmit={handleSetPin} className="flex flex-col gap-4">
                <p className="font-body-sm text-body-sm text-secondary">
                  Enter a new PIN for <strong>{student?.full_name}</strong>. The PIN will be stored securely using bcrypt. It will never be displayed.
                </p>
                <div>
                  <label className="block font-label-caps text-label-caps text-secondary uppercase mb-1">
                    New Exam PIN (4–10 characters)
                  </label>
                  <input
                    type="password"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="Enter new PIN"
                    autoComplete="new-password"
                    minLength={4}
                    maxLength={10}
                    required
                    className="w-full p-2.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-data-mono focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                {pinMsg && (
                  <div className={`flex items-center gap-2 p-3 rounded-md text-body-sm font-body-sm ${pinMsg.type === 'success' ? 'bg-primary-container text-on-primary-container' : 'bg-error-container text-on-error-container'}`}>
                    <span className="material-symbols-outlined text-[16px]">{pinMsg.type === 'success' ? 'check_circle' : 'error'}</span>
                    {pinMsg.text}
                  </div>
                )}
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => { setShowPinModal(false); setPinMsg(null); }}
                    className="px-4 py-2 border border-outline-variant text-on-surface font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={pinLoading}
                    className="px-5 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
                  >
                    {pinLoading ? (
                      <><span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span>Saving...</>
                    ) : 'Set PIN'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-col gap-4">
                <p className="font-body-sm text-body-sm text-secondary">
                  This will clear the failed-attempt counter and remove the lockout for <strong>{student?.full_name}</strong>. Their PIN remains unchanged.
                </p>
                {pinMsg && (
                  <div className={`flex items-center gap-2 p-3 rounded-md text-body-sm font-body-sm ${pinMsg.type === 'success' ? 'bg-primary-container text-on-primary-container' : 'bg-error-container text-on-error-container'}`}>
                    <span className="material-symbols-outlined text-[16px]">{pinMsg.type === 'success' ? 'check_circle' : 'error'}</span>
                    {pinMsg.text}
                  </div>
                )}
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => { setShowPinModal(false); setPinMsg(null); }}
                    className="px-4 py-2 border border-outline-variant text-on-surface font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleUnlockAccount}
                    disabled={pinLoading}
                    className="px-5 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
                  >
                    {pinLoading ? (
                      <><span className="material-symbols-outlined animate-spin text-[16px]">progress_activity</span>Unlocking...</>
                    ) : 'Unlock Account'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-on-surface/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 max-w-md w-full shadow-lg flex flex-col gap-4">
            <div className="flex items-center gap-3 text-error">
              <span className="material-symbols-outlined text-[32px]">warning</span>
              <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                Delete Student Profile?
              </h3>
            </div>
            <p className="font-body-md text-body-md text-secondary">
              Are you sure you want to delete <strong>{student?.full_name}</strong>? This action cannot be undone and will delete their photo and documents.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={deleting}
                className="px-4 py-2 border border-outline-variant text-on-surface font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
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
                  <span>Yes, Delete Student</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
