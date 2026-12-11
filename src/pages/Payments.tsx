import React, { useState, useEffect } from 'react';
import { TopHeader } from '../components/layout/TopHeader';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { generatePaymentReceipt, printPaymentReceipt } from '../lib/pdfReceipt';
import { StudentAvatar } from '../components/ui/StudentAvatar';

interface PaymentWithRelations {
  id: string;
  student_id: string;
  amount: number;
  method: string;
  status: 'paid' | 'partial' | 'overdue';
  due_date: string | null;
  paid_at: string | null;
  created_at: string;
  students: {
    id: string;
    admission_no: string;
    full_name: string;
    phone: string;
    photo_url?: string | null;
    courses?: {
      name: string;
      fee: number;
    };
  };
}

export const Payments: React.FC = () => {
  const navigate = useNavigate();

  const [payments, setPayments] = useState<PaymentWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedMethod, setSelectedMethod] = useState('');

  useEffect(() => {
    fetchPayments();
  }, []);

  const fetchPayments = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('payments')
        .select(
          `
          *,
          students (
            id,
            admission_no,
            full_name,
            phone,
            photo_url,
            courses ( name, fee )
          )
        `
        )
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPayments((data as unknown as PaymentWithRelations[]) || []);
    } catch (err: any) {
      console.error('Error fetching payments:', err);
      setErrorMsg(err.message || 'Failed to load payments ledger.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadReceipt = async (p: PaymentWithRelations) => {
    try {
      const studentPayments = payments.filter((pay) => pay.student_id === p.student_id);
      const totalPaidToDate = studentPayments.reduce(
        (sum, pay) => sum + (Number(pay.amount) || 0),
        0
      );

      const { data: { user } } = await supabase.auth.getUser();
      const receivedBy = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Admin Institute';

      await generatePaymentReceipt({
        paymentId: p.id,
        amount: p.amount,
        method: p.method,
        paidAt: p.paid_at,
        dueDate: p.due_date,
        studentName: p.students?.full_name || 'N/A',
        admissionNo: p.students?.admission_no || 'N/A',
        phone: p.students?.phone || '',
        courseName: p.students?.courses?.name || 'N/A',
        courseFee: p.students?.courses?.fee || 0,
        totalPaidToDate: totalPaidToDate > 0 ? totalPaidToDate : Number(p.amount),
        receivedBy,
      });
    } catch (err: any) {
      console.error('Download receipt error:', err);
      alert('Failed to generate PDF receipt. Please check console for details.');
    }
  };

  const handlePrintReceipt = async (p: PaymentWithRelations) => {
    try {
      // Calculate total paid to date for this student up to this payment
      const studentPayments = payments.filter((pay) => pay.student_id === p.student_id);
      const totalPaidToDate = studentPayments.reduce(
        (sum, pay) => sum + (Number(pay.amount) || 0),
        0
      );

      const { data: { user } } = await supabase.auth.getUser();
      const receivedBy = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Admin Institute';

      await printPaymentReceipt({
        paymentId: p.id,
        amount: p.amount,
        method: p.method,
        paidAt: p.paid_at,
        dueDate: p.due_date,
        studentName: p.students?.full_name || 'N/A',
        admissionNo: p.students?.admission_no || 'N/A',
        phone: p.students?.phone || '',
        courseName: p.students?.courses?.name || 'N/A',
        courseFee: p.students?.courses?.fee || 0,
        totalPaidToDate: totalPaidToDate > 0 ? totalPaidToDate : Number(p.amount),
        receivedBy,
      });
    } catch (err: any) {
      console.error('Print receipt error:', err);
      alert('Failed to print PDF receipt. Please check console for details.');
    }
  };

  const filteredPayments = payments.filter((p) => {
    const sName = p.students?.full_name?.toLowerCase() || '';
    const sRoll = p.students?.admission_no?.toLowerCase() || '';
    const q = searchQuery.toLowerCase().trim();

    const matchesSearch = !q || sName.includes(q) || sRoll.includes(q);
    const matchesStatus = !selectedStatus || p.status === selectedStatus;
    const matchesMethod =
      !selectedMethod || p.method.toLowerCase() === selectedMethod.toLowerCase();

    return matchesSearch && matchesStatus && matchesMethod;
  });

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedStatus('');
    setSelectedMethod('');
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <TopHeader title="Payments Ledger" showDate={false} />

      {/* Main Content Area */}
      <main className="flex-1 p-container-padding flex flex-col gap-6 overflow-y-auto">
        <div className="max-w-[1440px] w-full mx-auto flex flex-col gap-6">
          {/* Top Control Bar */}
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
                placeholder="Search by student name or roll number..."
                className="w-full pl-10 pr-4 py-2 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-md placeholder:text-outline-variant focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-shadow"
              />
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="p-4 rounded-md bg-error-container text-on-error-container border border-error-container text-body-sm font-body-sm flex items-start gap-3">
              <span className="material-symbols-outlined text-[20px] shrink-0 text-error">
                error
              </span>
              <div className="flex-1">
                <strong className="block font-semibold">Error Loading Payments</strong>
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

              {/* Status Filter */}
              <div className="relative">
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="pl-3 pr-8 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-sm appearance-none focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                >
                  <option value="">All Statuses</option>
                  <option value="paid">Paid</option>
                  <option value="partial">Partial</option>
                  <option value="overdue">Overdue</option>
                </select>
                <span
                  className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-outline-variant text-[18px] pointer-events-none"
                  data-icon="expand_more"
                >
                  expand_more
                </span>
              </div>

              {/* Method Filter */}
              <div className="relative">
                <select
                  value={selectedMethod}
                  onChange={(e) => setSelectedMethod(e.target.value)}
                  className="pl-3 pr-8 py-1.5 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT text-on-surface font-body-sm appearance-none focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                >
                  <option value="">All Payment Methods</option>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="netbanking">Net Banking</option>
                  <option value="cheque">Cheque</option>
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

          {/* Payments Table Container */}
          <div className="bg-surface-container-lowest rounded-lg border border-outline-variant shadow-sm overflow-hidden flex flex-col">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Receipt No
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Student Name
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Course
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Amount Paid
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Method
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Paid Date
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Due Date
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold">
                      Status
                    </th>
                    <th className="p-[12px_16px] font-label-caps text-label-caps text-secondary uppercase font-semibold text-right">
                      Receipt
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-variant bg-surface-container-lowest">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-secondary">
                        <span className="material-symbols-outlined animate-spin text-[28px] text-primary mb-2">
                          progress_activity
                        </span>
                        <p className="font-body-md text-body-md">Loading payments ledger...</p>
                      </td>
                    </tr>
                  ) : filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-12 text-center text-secondary">
                        <span className="material-symbols-outlined text-[48px] text-outline-variant mb-2">
                          {payments.length === 0 ? 'payments' : 'filter_list_off'}
                        </span>
                        <p className="font-title-sm text-title-sm text-on-surface font-medium">
                          {payments.length === 0 ? 'No payment records yet' : 'No payments match your filters'}
                        </p>
                        <p className="font-body-sm text-body-sm text-secondary mt-1 max-w-sm mx-auto">
                          {payments.length === 0
                            ? 'Payments recorded from student profiles will appear here with receipt download options.'
                            : 'Try clearing the search query or resetting the status and method filters.'}
                        </p>
                        {payments.length > 0 && (
                          <div className="mt-4">
                            <button
                              onClick={handleResetFilters}
                              className="px-4 py-2 bg-surface-container border border-outline-variant text-primary font-title-sm text-title-sm rounded-DEFAULT hover:bg-surface-container-high transition-colors inline-flex items-center gap-2 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[18px]">restart_alt</span>
                              Reset Filters
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => {
                      const receiptNo = `REC-${p.id.slice(0, 8).toUpperCase()}`;

                      return (
                        <tr
                          key={p.id}
                          className="hover:bg-surface-container/30 transition-colors"
                        >
                          <td className="p-[12px_16px] font-data-mono text-data-mono text-primary font-medium">
                            {receiptNo}
                          </td>
                          <td className="p-[12px_16px]">
                            <div className="flex items-center gap-3">
                              <StudentAvatar
                                photoPath={p.students?.photo_url}
                                name={p.students?.full_name || 'Student'}
                                size="sm"
                              />
                              <div>
                                <div
                                  onClick={() => navigate(`/students/${p.student_id}`)}
                                  className="font-body-md text-body-md text-primary font-medium cursor-pointer hover:underline"
                                >
                                  {p.students?.full_name || 'Unknown Student'}
                                </div>
                                <div className="font-body-sm text-body-sm text-secondary font-data-mono">
                                  {p.students?.admission_no}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="p-[12px_16px] font-body-md text-body-md text-on-surface">
                            {p.students?.courses?.name || 'Unassigned'}
                          </td>
                          <td className="p-[12px_16px] font-data-mono text-data-mono text-on-surface font-semibold">
                            ₹{Number(p.amount).toLocaleString('en-IN')}
                          </td>
                          <td className="p-[12px_16px] font-body-sm text-body-sm text-on-surface capitalize">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-container border border-outline-variant font-medium">
                              {p.method}
                            </span>
                          </td>
                          <td className="p-[12px_16px] font-data-mono text-data-mono text-secondary">
                            {p.paid_at
                              ? new Date(p.paid_at).toLocaleDateString('en-GB', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : '-'}
                          </td>
                          <td className="p-[12px_16px] font-data-mono text-data-mono text-secondary">
                            {p.due_date
                              ? new Date(p.due_date).toLocaleDateString('en-GB', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : '-'}
                          </td>
                          <td className="p-[12px_16px]">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label-caps text-label-caps tracking-wide uppercase border ${
                                p.status === 'paid'
                                  ? 'bg-primary-fixed-dim/30 text-on-primary-fixed border-primary-fixed'
                                  : p.status === 'partial'
                                  ? 'bg-tertiary-fixed-dim/30 text-on-tertiary-fixed border-tertiary-fixed'
                                  : 'bg-error-container/50 text-on-error-container border-error-container'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="p-[12px_16px] text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleDownloadReceipt(p)}
                                className="px-2.5 py-1 bg-surface-container border border-outline-variant text-primary font-body-sm text-body-sm rounded hover:bg-primary-container/20 transition-colors inline-flex items-center gap-1 cursor-pointer"
                                title="Download PDF Receipt"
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
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-outline-variant bg-surface-container-low flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="font-body-sm text-body-sm text-secondary">
                Showing <strong className="text-on-surface">{filteredPayments.length}</strong> payment record(s)
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
