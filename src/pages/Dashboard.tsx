import React, { useEffect, useState } from 'react';
import { TopHeader } from '../components/layout/TopHeader';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { StudentAvatar } from '../components/ui/StudentAvatar';

interface CourseCount {
  id: string;
  name: string;
  count: number;
}

interface RecentStudent {
  id: string;
  full_name: string;
  created_at: string;
  status: string;
  photo_url?: string;
  courses?: { name: string } | null;
  batches?: { timing: string } | null;
}

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [totalStudents, setTotalStudents] = useState<number | null>(null);
  const [activeBatches, setActiveBatches] = useState<number | null>(null);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState<number | null>(null);
  const [monthlyRevenue, setMonthlyRevenue] = useState<number | null>(null);
  const [courseCounts, setCourseCounts] = useState<CourseCount[]>([]);
  const [recentStudents, setRecentStudents] = useState<RecentStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Total Students Count
      const { count: studentCount, error: studentErr } = await supabase
        .from('students')
        .select('*', { count: 'exact', head: true });

      if (studentErr) throw studentErr;
      setTotalStudents(studentCount ?? 0);

      // 2. Active Batches Count
      const { count: batchCount, error: batchErr } = await supabase
        .from('batches')
        .select('*', { count: 'exact', head: true });

      if (batchErr) throw batchErr;
      setActiveBatches(batchCount ?? 0);

      // 3. Pending Payments (Students with totalPaid < courseFee)
      const { data: studentsWithFees, error: feesErr } = await supabase
        .from('students')
        .select('id, courses(fee), payments(amount)');

      if (feesErr) throw feesErr;

      let pendingCount = 0;
      studentsWithFees?.forEach((s: any) => {
        const fee = Number(s.courses?.fee) || 0;
        const paid = s.payments?.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0) || 0;
        if (fee > 0 && paid < fee) {
          pendingCount++;
        }
      });
      setPendingPaymentsCount(pendingCount);

      // 4. Revenue This Month
      const startOfMonth = new Date(
        new Date().getFullYear(),
        new Date().getMonth(),
        1
      ).toISOString();

      const { data: monthPayments, error: revErr } = await supabase
        .from('payments')
        .select('amount')
        .gte('paid_at', startOfMonth);

      if (revErr) throw revErr;

      const revTotal = monthPayments?.reduce(
        (sum, p) => sum + (Number(p.amount) || 0),
        0
      ) || 0;
      setMonthlyRevenue(revTotal);

      // 5. Course Stats
      const { data: coursesData, error: coursesErr } = await supabase
        .from('courses')
        .select('id, name');

      if (coursesErr) throw coursesErr;

      const { data: allStudents, error: allStudErr } = await supabase
        .from('students')
        .select('course_id');

      if (allStudErr) throw allStudErr;

      const countsMap: Record<string, number> = {};
      allStudents?.forEach((s) => {
        if (s.course_id) {
          countsMap[s.course_id] = (countsMap[s.course_id] || 0) + 1;
        }
      });

      const formattedCounts: CourseCount[] =
        coursesData?.map((c) => ({
          id: c.id,
          name: c.name,
          count: countsMap[c.id] || 0,
        })) || [];

      formattedCounts.sort((a, b) => b.count - a.count);
      setCourseCounts(formattedCounts);

      // 6. Recent Admissions
      const { data: recentData, error: recentErr } = await supabase
        .from('students')
        .select('id, full_name, created_at, status, photo_url, courses(name), batches(timing)')
        .order('created_at', { ascending: false })
        .limit(6);

      if (recentErr) throw recentErr;
      setRecentStudents((recentData as unknown as RecentStudent[]) || []);
    } catch (err: any) {
      console.error('Failed to fetch dashboard data:', err);
      setError(err.message || 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  const maxCourseCount = Math.max(...courseCounts.map((c) => c.count), 1);

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <TopHeader title="Dashboard" showDate={true} />

      {/* Scrollable Canvas Container */}
      <div className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto flex flex-col gap-6">
          {error && (
            <div className="p-4 rounded-lg bg-error-container/30 border border-error-container text-on-error-container text-body-md flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px]">error</span>
                <span>{error}</span>
              </div>
              <button
                onClick={fetchDashboardData}
                className="underline font-medium hover:text-error text-body-sm cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Stat Cards Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Stat Card 1: Total Students */}
            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 shadow-[0_4px_6px_-1px_rgb(0,0,0,0.05),0_2px_4px_-2px_rgb(0,0,0,0.05)] transition-all hover:border-primary-fixed">
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-label-caps text-label-caps text-secondary uppercase m-0 tracking-wider">
                  Total Students
                </h3>
                <span className="material-symbols-outlined text-outline text-[20px]">
                  school
                </span>
              </div>
              <div className="font-display-lg text-display-lg text-on-surface mt-1 min-h-[44px] flex items-center">
                {loading ? (
                  <div className="h-8 w-24 bg-surface-container animate-pulse rounded" />
                ) : (
                  (totalStudents ?? 0).toLocaleString()
                )}
              </div>
              <div className="mt-2 flex items-center gap-1 font-body-sm text-body-sm text-secondary">
                <span>Total enrolled students</span>
              </div>
            </div>

            {/* Stat Card 2: Active Batches */}
            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 shadow-[0_4px_6px_-1px_rgb(0,0,0,0.05),0_2px_4px_-2px_rgb(0,0,0,0.05)] transition-all hover:border-primary-fixed">
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-label-caps text-label-caps text-secondary uppercase m-0 tracking-wider">
                  Active Batches
                </h3>
                <span className="material-symbols-outlined text-outline text-[20px]">
                  groups
                </span>
              </div>
              <div className="font-display-lg text-display-lg text-on-surface mt-1 min-h-[44px] flex items-center">
                {loading ? (
                  <div className="h-8 w-16 bg-surface-container animate-pulse rounded" />
                ) : (
                  activeBatches ?? 0
                )}
              </div>
              <div className="mt-2 flex items-center gap-1 font-body-sm text-body-sm text-secondary">
                <span>Across all active courses</span>
              </div>
            </div>

            {/* Stat Card 3: Pending Payments */}
            <div
              onClick={() => navigate('/payments')}
              className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 shadow-[0_4px_6px_-1px_rgb(0,0,0,0.05),0_2px_4px_-2px_rgb(0,0,0,0.05)] transition-all hover:border-primary-fixed cursor-pointer"
            >
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-label-caps text-label-caps text-secondary uppercase m-0 tracking-wider">
                  Pending Payments
                </h3>
                <span className="material-symbols-outlined text-tertiary-fixed text-[20px]">
                  hourglass_empty
                </span>
              </div>
              <div className="font-display-lg text-display-lg text-on-surface mt-1 font-data-mono min-h-[44px] flex items-center">
                {loading ? (
                  <div className="h-8 w-20 bg-surface-container animate-pulse rounded" />
                ) : (
                  (pendingPaymentsCount ?? 0).toLocaleString()
                )}
              </div>
              <div className="mt-2 flex items-center justify-between font-body-sm text-body-sm text-secondary">
                <span>Students with balance due</span>
                <span className="material-symbols-outlined text-[16px] text-primary">arrow_forward</span>
              </div>
            </div>

            {/* Stat Card 4: Revenue This Month */}
            <div
              onClick={() => navigate('/payments')}
              className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 shadow-[0_4px_6px_-1px_rgb(0,0,0,0.05),0_2px_4px_-2px_rgb(0,0,0,0.05)] transition-all hover:border-primary-fixed cursor-pointer"
            >
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-label-caps text-label-caps text-secondary uppercase m-0 tracking-wider">
                  Revenue This Month
                </h3>
                <span className="material-symbols-outlined text-primary text-[20px]">
                  account_balance_wallet
                </span>
              </div>
              <div className="font-display-lg text-display-lg text-primary mt-1 font-data-mono font-semibold min-h-[44px] flex items-center">
                {loading ? (
                  <div className="h-8 w-28 bg-surface-container animate-pulse rounded" />
                ) : (
                  `₹${(monthlyRevenue ?? 0).toLocaleString('en-IN')}`
                )}
              </div>
              <div className="mt-2 flex items-center justify-between font-body-sm text-body-sm text-secondary">
                <span>Current calendar month</span>
                <span className="material-symbols-outlined text-[16px] text-primary">arrow_forward</span>
              </div>
            </div>
          </div>

          {/* Secondary Grid: Charts & Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Admissions per Course (Bar Chart Card) */}
            <div className="lg:col-span-1 bg-surface-container-lowest border border-outline-variant rounded-lg p-5 shadow-[0_4px_6px_-1px_rgb(0,0,0,0.05),0_2px_4px_-2px_rgb(0,0,0,0.05)] flex flex-col h-full min-h-[320px]">
              <h3 className="font-title-sm text-title-sm text-on-surface mb-6 font-medium">
                Admissions per Course
              </h3>
              {loading ? (
                <div className="flex-1 flex flex-col gap-4 justify-center">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-6 bg-surface-container animate-pulse rounded w-full" />
                  ))}
                </div>
              ) : courseCounts.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-6 gap-2">
                  <span className="material-symbols-outlined text-[40px] text-outline">menu_book</span>
                  <p className="font-body-md text-body-md font-medium text-on-surface">No course data available</p>
                  <button
                    onClick={() => navigate('/courses')}
                    className="text-primary font-title-sm text-title-sm hover:underline cursor-pointer"
                  >
                    Add Courses
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-5 mt-auto">
                  {courseCounts.slice(0, 5).map((course, idx) => {
                    const widthPct = Math.round((course.count / maxCourseCount) * 100);
                    const colors = [
                      'bg-primary',
                      'bg-primary-fixed-dim',
                      'bg-secondary-fixed-dim',
                      'bg-outline-variant',
                      'bg-surface-variant',
                    ];
                    return (
                      <div key={course.id} className="flex items-center gap-3">
                        <div
                          className="w-[100px] font-body-sm text-body-sm text-on-surface-variant truncate"
                          title={course.name}
                        >
                          {course.name}
                        </div>
                        <div className="flex-1 bg-surface-container h-2.5 rounded-full overflow-hidden flex">
                          <div
                            className={`${colors[idx % colors.length]} h-full rounded-full transition-all duration-500`}
                            style={{ width: `${Math.max(widthPct, 4)}%` }}
                          ></div>
                        </div>
                        <div className="w-8 text-right font-data-mono text-data-mono text-on-surface">
                          {course.count}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent Admissions (Data Table) */}
            <div className="lg:col-span-2 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-[0_4px_6px_-1px_rgb(0,0,0,0.05),0_2px_4px_-2px_rgb(0,0,0,0.05)] overflow-hidden flex flex-col h-full">
              <div className="p-4 border-b border-outline-variant flex justify-between items-center bg-surface-container-lowest">
                <h3 className="font-title-sm text-title-sm text-on-surface font-medium m-0">
                  Recent Admissions
                </h3>
                <button
                  onClick={() => navigate('/students')}
                  className="font-label-caps text-label-caps text-primary uppercase hover:underline cursor-pointer"
                >
                  View All
                </button>
              </div>
              <div className="overflow-x-auto flex-1">
                {loading ? (
                  <div className="p-6 flex flex-col gap-3">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="h-12 bg-surface-container animate-pulse rounded" />
                    ))}
                  </div>
                ) : recentStudents.length === 0 ? (
                  <div className="p-12 text-center flex flex-col items-center justify-center gap-3">
                    <span className="material-symbols-outlined text-[48px] text-outline">school</span>
                    <p className="font-title-sm text-title-sm text-on-surface font-semibold">No admissions recorded yet</p>
                    <p className="font-body-sm text-body-sm text-secondary max-w-sm">
                      Click 'New Admission' to enroll your first student and start tracking payments.
                    </p>
                    <button
                      onClick={() => navigate('/admissions/new')}
                      className="mt-2 px-4 py-2 bg-primary text-on-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-primary-fixed-variant transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
                    >
                      <span className="material-symbols-outlined text-[20px]">person_add</span>
                      New Admission
                    </button>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse min-w-[600px]">
                    <thead className="bg-surface-container-low border-b border-outline-variant">
                      <tr>
                        <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                          Student
                        </th>
                        <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                          Course &amp; Batch
                        </th>
                        <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                          Status
                        </th>
                        <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                          Date
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-surface-container-lowest">
                      {recentStudents.map((stud) => (
                        <tr
                          key={stud.id}
                          className="border-b border-surface-variant hover:bg-surface-container/30 transition-colors"
                        >
                          <td className="p-[12px_16px]">
                            <div className="flex items-center gap-3">
                              <StudentAvatar
                                photoPath={stud.photo_url}
                                name={stud.full_name}
                                size="sm"
                              />
                              <span
                                onClick={() => navigate(`/students/${stud.id}`)}
                                className="font-body-md text-body-md text-primary font-medium cursor-pointer hover:underline"
                              >
                                {stud.full_name}
                              </span>
                            </div>
                          </td>
                          <td className="p-[12px_16px] font-body-sm text-body-sm text-on-surface">
                            <div className="font-medium text-on-surface">
                              {stud.courses?.name || '—'}
                            </div>
                            <div className="text-secondary mt-0.5">
                              {stud.batches?.timing || 'Standard Batch'}
                            </div>
                          </td>
                          <td className="p-[12px_16px]">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label-caps text-label-caps tracking-wide border capitalize ${
                                stud.status === 'active'
                                  ? 'bg-primary-fixed-dim/30 text-on-primary-fixed border-primary-fixed'
                                  : stud.status === 'completed'
                                  ? 'bg-tertiary-fixed-dim/30 text-on-tertiary-fixed border-tertiary-fixed'
                                  : 'bg-error-container/30 text-on-error-container border-error-container'
                              }`}
                            >
                              {stud.status}
                            </span>
                          </td>
                          <td className="p-[12px_16px] font-data-mono text-data-mono text-secondary">
                            {stud.created_at
                              ? new Date(stud.created_at).toLocaleDateString('en-GB', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
