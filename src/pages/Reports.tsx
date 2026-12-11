import React, { useState, useEffect } from 'react';
import { TopHeader } from '../components/layout/TopHeader';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { StudentAvatar } from '../components/ui/StudentAvatar';

interface PendingStudent {
  id: string;
  admission_no: string;
  full_name: string;
  phone: string;
  photo_url?: string | null;
  course_name: string;
  course_fee: number;
  total_paid: number;
  balance_owed: number;
  status: 'partial' | 'overdue';
  due_date: string | null;
}

interface MonthlyRevenue {
  monthKey: string; // e.g. "2026-08"
  displayMonth: string; // e.g. "August 2026"
  totalAmount: number;
  count: number;
}

interface CourseAdmissions {
  id: string;
  name: string;
  count: number;
}

export const Reports: React.FC = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Time filter for Admissions Count per Course
  const [timeFilter, setTimeFilter] = useState<'all' | 'this_month' | '30_days' | '6_months' | 'this_year'>('all');

  // Metrics Data
  const [totalRevenue, setTotalRevenue] = useState<number>(0);
  const [totalPendingBalance, setTotalPendingBalance] = useState<number>(0);
  const [totalAdmissions, setTotalAdmissions] = useState<number>(0);

  // Chart Data
  const [courseAdmissions, setCourseAdmissions] = useState<CourseAdmissions[]>([]);
  const [allStudentsRaw, setAllStudentsRaw] = useState<any[]>([]);
  const [allCoursesRaw, setAllCoursesRaw] = useState<any[]>([]);

  // Monthly Revenue Data
  const [monthlyRevenueList, setMonthlyRevenueList] = useState<MonthlyRevenue[]>([]);

  // Pending Payments List
  const [pendingStudents, setPendingStudents] = useState<PendingStudent[]>([]);
  const [pendingSearch, setPendingSearch] = useState<string>('');
  const [pendingStatusFilter, setPendingStatusFilter] = useState<string>('all');

  useEffect(() => {
    fetchReportData();
  }, []);

  useEffect(() => {
    filterCourseAdmissions();
  }, [timeFilter, allStudentsRaw, allCoursesRaw]);

  const fetchReportData = async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch all courses
      const { data: coursesData, error: coursesErr } = await supabase
        .from('courses')
        .select('*')
        .order('name');
      if (coursesErr) throw coursesErr;
      setAllCoursesRaw(coursesData || []);

      // 2. Fetch all students with course details
      const { data: studentsData, error: studentsErr } = await supabase
        .from('students')
        .select('*, courses(name, fee)')
        .order('created_at', { ascending: false });
      if (studentsErr) throw studentsErr;
      setAllStudentsRaw(studentsData || []);
      setTotalAdmissions(studentsData?.length || 0);

      // 3. Fetch all payments
      const { data: paymentsData, error: paymentsErr } = await supabase
        .from('payments')
        .select('*')
        .order('paid_at', { ascending: false });
      if (paymentsErr) throw paymentsErr;

      const payments = paymentsData || [];

      // Calculate Total Revenue
      const revenueSum = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      setTotalRevenue(revenueSum);

      // Aggregate Monthly Revenue
      const monthlyMap: Record<string, { total: number; count: number; dateObj: Date }> = {};
      payments.forEach((p) => {
        const dateStr = p.paid_at || p.created_at;
        if (dateStr) {
          const d = new Date(dateStr);
          const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          if (!monthlyMap[monthKey]) {
            monthlyMap[monthKey] = { total: 0, count: 0, dateObj: d };
          }
          monthlyMap[monthKey].total += Number(p.amount) || 0;
          monthlyMap[monthKey].count += 1;
        }
      });

      const formattedMonthly: MonthlyRevenue[] = Object.keys(monthlyMap)
        .sort((a, b) => b.localeCompare(a))
        .map((key) => {
          const item = monthlyMap[key];
          return {
            monthKey: key,
            displayMonth: item.dateObj.toLocaleDateString('en-IN', {
              month: 'long',
              year: 'numeric',
            }),
            totalAmount: item.total,
            count: item.count,
          };
        });
      setMonthlyRevenueList(formattedMonthly);

      // Calculate Student Payment Balances & Pending Students
      const studentPaidMap: Record<string, number> = {};
      const studentLastDueDateMap: Record<string, string | null> = {};

      payments.forEach((p) => {
        studentPaidMap[p.student_id] = (studentPaidMap[p.student_id] || 0) + (Number(p.amount) || 0);
        if (p.due_date && (!studentLastDueDateMap[p.student_id] || p.due_date > studentLastDueDateMap[p.student_id]!)) {
          studentLastDueDateMap[p.student_id] = p.due_date;
        }
      });

      const pendingList: PendingStudent[] = [];
      let pendingSum = 0;
      const todayStr = new Date().toISOString().split('T')[0];

      (studentsData || []).forEach((stud) => {
        const fee = Number(stud.courses?.fee) || 0;
        const paid = studentPaidMap[stud.id] || 0;
        const balance = Math.max(0, fee - paid);

        if (balance > 0) {
          pendingSum += balance;
          const dueDate = studentLastDueDateMap[stud.id] || null;
          const isOverdue = paid === 0 || (dueDate ? dueDate < todayStr : false);
          pendingList.push({
            id: stud.id,
            admission_no: stud.admission_no,
            full_name: stud.full_name,
            phone: stud.phone,
            photo_url: stud.photo_url,
            course_name: stud.courses?.name || '—',
            course_fee: fee,
            total_paid: paid,
            balance_owed: balance,
            status: isOverdue ? 'overdue' : 'partial',
            due_date: dueDate,
          });
        }
      });

      setPendingStudents(pendingList);
      setTotalPendingBalance(pendingSum);
    } catch (err: any) {
      console.error('Failed to load reports data:', err);
      setError(err.message || 'Failed to load report analytics.');
    } finally {
      setLoading(false);
    }
  };

  const filterCourseAdmissions = () => {
    if (!allCoursesRaw.length) return;

    const now = new Date();
    let startDate: Date | null = null;

    if (timeFilter === 'this_month') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (timeFilter === '30_days') {
      startDate = new Date();
      startDate.setDate(now.getDate() - 30);
    } else if (timeFilter === '6_months') {
      startDate = new Date();
      startDate.setMonth(now.getMonth() - 6);
    } else if (timeFilter === 'this_year') {
      startDate = new Date(now.getFullYear(), 0, 1);
    }

    const filteredStudents = allStudentsRaw.filter((s) => {
      if (!startDate) return true;
      const created = new Date(s.created_at);
      return created >= startDate;
    });

    const countsMap: Record<string, number> = {};
    filteredStudents.forEach((s) => {
      if (s.course_id) {
        countsMap[s.course_id] = (countsMap[s.course_id] || 0) + 1;
      }
    });

    const formatted: CourseAdmissions[] = allCoursesRaw.map((c) => ({
      id: c.id,
      name: c.name,
      count: countsMap[c.id] || 0,
    }));

    formatted.sort((a, b) => b.count - a.count);
    setCourseAdmissions(formatted);
  };

  const maxAdmissionsCount = Math.max(...courseAdmissions.map((c) => c.count), 1);

  const filteredPendingStudents = pendingStudents.filter((s) => {
    const query = pendingSearch.toLowerCase().trim();
    const matchesQuery =
      s.full_name.toLowerCase().includes(query) ||
      s.admission_no.toLowerCase().includes(query) ||
      s.phone.includes(query) ||
      s.course_name.toLowerCase().includes(query);

    const matchesStatus =
      pendingStatusFilter === 'all' || s.status === pendingStatusFilter;

    return matchesQuery && matchesStatus;
  });

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <TopHeader title="Reports & Analytics" showDate={false} />

      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto flex flex-col gap-6">
          {error && (
            <div className="p-4 rounded-lg bg-error-container/30 border border-error-container text-on-error-container text-body-md flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px]">error</span>
                <span>{error}</span>
              </div>
              <button
                onClick={fetchReportData}
                className="underline font-medium hover:text-error text-body-sm cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Metric Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">payments</span>
              </div>
              <div>
                <p className="font-label-caps text-label-caps text-secondary uppercase font-semibold">Total Revenue Collected</p>
                <h3 className="font-headline-sm text-headline-sm font-bold text-primary mt-0.5">
                  ₹{totalRevenue.toLocaleString('en-IN')}
                </h3>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-error-container/30 text-error flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">pending_actions</span>
              </div>
              <div>
                <p className="font-label-caps text-label-caps text-secondary uppercase font-semibold">Total Outstanding Balance</p>
                <h3 className="font-headline-sm text-headline-sm font-bold text-error mt-0.5">
                  ₹{totalPendingBalance.toLocaleString('en-IN')}
                </h3>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-secondary-fixed-dim/30 text-secondary flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">school</span>
              </div>
              <div>
                <p className="font-label-caps text-label-caps text-secondary uppercase font-semibold">Total Student Admissions</p>
                <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface mt-0.5">
                  {totalAdmissions}
                </h3>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-tertiary-fixed-dim/30 text-tertiary flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">call</span>
              </div>
              <div>
                <p className="font-label-caps text-label-caps text-secondary uppercase font-semibold">Pending Follow-ups</p>
                <h3 className="font-headline-sm text-headline-sm font-bold text-on-surface mt-0.5">
                  {pendingStudents.length} Students
                </h3>
              </div>
            </div>
          </div>

          {/* Section 1 & 2: Analytics Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Admissions Count per Course (Chart) */}
            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-outline-variant pb-4 mb-5">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[24px]">bar_chart</span>
                    <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                      Admissions per Course
                    </h3>
                  </div>

                  {/* Month / Time Filter */}
                  <select
                    value={timeFilter}
                    onChange={(e: any) => setTimeFilter(e.target.value)}
                    className="p-1.5 bg-surface-container border border-outline-variant rounded-DEFAULT text-on-surface font-body-sm font-medium focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                  >
                    <option value="all">All Time</option>
                    <option value="this_month">This Month</option>
                    <option value="30_days">Last 30 Days</option>
                    <option value="6_months">Last 6 Months</option>
                    <option value="this_year">This Year</option>
                  </select>
                </div>

                {loading ? (
                  <div className="flex flex-col gap-4 py-4">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="flex items-center gap-3">
                        <div className="h-4 w-32 bg-surface-container animate-pulse rounded" />
                        <div className="flex-1 h-3 bg-surface-container animate-pulse rounded-full" />
                        <div className="h-4 w-8 bg-surface-container animate-pulse rounded" />
                      </div>
                    ))}
                  </div>
                ) : courseAdmissions.length === 0 ? (
                  <div className="p-8 text-center flex flex-col items-center justify-center gap-2">
                    <span className="material-symbols-outlined text-[40px] text-outline">bar_chart</span>
                    <p className="font-body-md text-body-md font-medium text-on-surface">No admissions data for this period</p>
                    <p className="font-body-sm text-body-sm text-secondary">
                      {timeFilter === 'all'
                        ? 'Add students to see course admission breakdowns.'
                        : 'Try a wider time range or switch to All Time.'}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {courseAdmissions.map((c, idx) => {
                      const widthPct = Math.round((c.count / maxAdmissionsCount) * 100);
                      const barColors = [
                        'bg-primary',
                        'bg-primary-fixed-dim',
                        'bg-secondary-fixed-dim',
                        'bg-outline-variant',
                      ];
                      return (
                        <div key={c.id} className="flex items-center gap-3">
                          <div className="w-36 font-body-sm text-body-sm font-medium text-on-surface truncate" title={c.name}>
                            {c.name}
                          </div>
                          <div className="flex-1 bg-surface-container h-3 rounded-full overflow-hidden flex">
                            <div
                              className={`${barColors[idx % barColors.length]} h-full rounded-full transition-all duration-500`}
                              style={{ width: `${Math.max(widthPct, 4)}%` }}
                            ></div>
                          </div>
                          <div className="w-10 text-right font-data-mono text-data-mono font-bold text-on-surface">
                            {c.count}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Monthly Revenue Summary */}
            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 shadow-sm flex flex-col">
              <div className="flex items-center justify-between border-b border-outline-variant pb-4 mb-5">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[24px]">calendar_month</span>
                  <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                    Monthly Revenue Summary
                  </h3>
                </div>
              </div>

              <div className="overflow-y-auto max-h-[260px] border border-outline-variant rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-container-low border-b border-outline-variant sticky top-0">
                    <tr>
                      <th className="p-[10px_14px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                        Month
                      </th>
                      <th className="p-[10px_14px] font-label-caps text-label-caps text-secondary uppercase font-semibold text-center">
                        Transactions
                      </th>
                      <th className="p-[10px_14px] font-label-caps text-label-caps text-secondary uppercase font-semibold text-right">
                        Collected Revenue
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-surface-container-lowest">
                    {loading ? (
                      <tr>
                        <td colSpan={3} className="p-6">
                          <div className="flex flex-col gap-3">
                            {[1, 2, 3].map((n) => (
                              <div key={n} className="h-8 bg-surface-container animate-pulse rounded" />
                            ))}
                          </div>
                        </td>
                      </tr>
                    ) : monthlyRevenueList.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-8 text-center">
                          <span className="material-symbols-outlined text-[36px] text-outline mb-1">calendar_month</span>
                          <p className="font-body-md text-body-md font-medium text-on-surface">No revenue recorded yet</p>
                          <p className="font-body-sm text-body-sm text-secondary">Record payments from student profiles to see monthly breakdowns.</p>
                        </td>
                      </tr>
                    ) : (
                      monthlyRevenueList.map((m) => (
                        <tr key={m.monthKey} className="border-b border-surface-variant hover:bg-surface-container/30">
                          <td className="p-[10px_14px] font-title-sm text-title-sm font-semibold text-on-surface">
                            {m.displayMonth}
                          </td>
                          <td className="p-[10px_14px] text-center font-data-mono text-data-mono font-medium text-secondary">
                            {m.count}
                          </td>
                          <td className="p-[10px_14px] text-right font-data-mono text-data-mono font-bold text-primary">
                            ₹{m.totalAmount.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Section 3: Pending Payments List (Follow-up List) */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg shadow-sm overflow-hidden flex flex-col">
            <div className="p-5 border-b border-outline-variant flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-error text-[24px]">support_agent</span>
                  <h3 className="font-title-sm text-title-sm font-semibold text-on-surface">
                    Pending Payments &amp; Administration Follow-up List
                  </h3>
                </div>
                <p className="font-body-sm text-body-sm text-secondary mt-0.5">
                  Students with partial or overdue fees requiring payment collection follow-up.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-secondary text-[18px]">
                    search
                  </span>
                  <input
                    type="text"
                    placeholder="Search pending student..."
                    value={pendingSearch}
                    onChange={(e) => setPendingSearch(e.target.value)}
                    className="pl-9 pr-3 py-1.5 bg-surface-container border border-outline-variant rounded-DEFAULT text-on-surface font-body-sm placeholder:text-secondary focus:outline-none focus:ring-1 focus:ring-primary w-52"
                  />
                </div>

                <select
                  value={pendingStatusFilter}
                  onChange={(e) => setPendingStatusFilter(e.target.value)}
                  className="p-1.5 bg-surface-container border border-outline-variant rounded-DEFAULT text-on-surface font-body-sm font-medium focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="overdue">Overdue Only</option>
                  <option value="partial">Partial Only</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Student
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Phone / Call
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Course
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Course Fee
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Paid
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Amount Owed
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Status
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-surface-container-lowest">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="p-8">
                        <div className="flex flex-col gap-3">
                          {[1, 2, 3].map((n) => (
                            <div key={n} className="h-12 bg-surface-container animate-pulse rounded" />
                          ))}
                        </div>
                      </td>
                    </tr>
                  ) : filteredPendingStudents.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-12 text-center">
                        <span className="material-symbols-outlined text-[48px] text-outline mb-2">
                          {pendingStudents.length === 0 ? 'check_circle' : 'filter_list_off'}
                        </span>
                        <p className="font-title-sm text-title-sm text-on-surface font-medium">
                          {pendingStudents.length === 0
                            ? 'All students are fully paid up!'
                            : 'No students match your search'}
                        </p>
                        <p className="font-body-sm text-body-sm text-secondary mt-1">
                          {pendingStudents.length === 0
                            ? 'No outstanding balances detected. Great going!'
                            : 'Try a different name, phone number, or change the status filter.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredPendingStudents.map((stud) => (
                      <tr
                        key={stud.id}
                        className="border-b border-surface-variant hover:bg-surface-container/30 transition-colors"
                      >
                        <td className="p-[12px_16px]">
                          <div className="flex items-center gap-3">
                            <StudentAvatar photoPath={stud.photo_url} name={stud.full_name} size="sm" />
                            <div>
                              <div
                                onClick={() => navigate(`/students/${stud.id}`)}
                                className="font-body-md text-body-md text-primary font-medium cursor-pointer hover:underline"
                              >
                                {stud.full_name}
                              </div>
                              <div className="font-data-mono text-label-caps text-secondary">
                                {stud.admission_no}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-[12px_16px]">
                          <a
                            href={`tel:${stud.phone}`}
                            className="inline-flex items-center gap-1 font-data-mono text-data-mono text-primary font-medium hover:underline"
                            title="Click to Call"
                          >
                            <span className="material-symbols-outlined text-[16px]">call</span>
                            {stud.phone}
                          </a>
                        </td>
                        <td className="p-[12px_16px] font-body-md text-body-md text-on-surface font-medium">
                          {stud.course_name}
                        </td>
                        <td className="p-[12px_16px] font-data-mono text-data-mono text-on-surface">
                          ₹{stud.course_fee.toLocaleString('en-IN')}
                        </td>
                        <td className="p-[12px_16px] font-data-mono text-data-mono text-primary font-medium">
                          ₹{stud.total_paid.toLocaleString('en-IN')}
                        </td>
                        <td className="p-[12px_16px] font-data-mono text-data-mono text-error font-bold">
                          ₹{stud.balance_owed.toLocaleString('en-IN')}
                        </td>
                        <td className="p-[12px_16px]">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label-caps text-label-caps tracking-wide border uppercase font-bold ${
                              stud.status === 'overdue'
                                ? 'bg-error-container/30 border-error-container text-on-error-container'
                                : 'bg-tertiary-fixed-dim/30 border-tertiary/40 text-tertiary'
                            }`}
                          >
                            {stud.status}
                          </span>
                        </td>
                        <td className="p-[12px_16px] text-right">
                          <button
                            onClick={() => navigate(`/students/${stud.id}`)}
                            className="px-3 py-1 bg-surface-container border border-outline-variant text-primary font-body-sm text-body-sm font-medium rounded hover:bg-surface-container-high transition-colors inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                            View Student
                          </button>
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
    </div>
  );
};
