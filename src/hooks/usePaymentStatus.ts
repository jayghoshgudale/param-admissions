import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { Payment } from '../types';

export type CalculatedPaymentStatus = 'paid' | 'partial' | 'overdue';

export interface StudentPaymentSummary {
  totalPaid: number;
  courseFee: number;
  balance: number;
  status: CalculatedPaymentStatus;
  payments: Payment[];
}

/**
 * Calculates payment status based on total payments vs course fee and due dates.
 */
export function calculatePaymentSummary(
  payments: Payment[] = [],
  courseFee: number = 0
): StudentPaymentSummary {
  const fee = Number(courseFee) || 0;
  const totalPaid = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const balance = Math.max(0, fee - totalPaid);

  if (fee <= 0 || totalPaid >= fee) {
    return {
      totalPaid,
      courseFee: fee,
      balance: 0,
      status: 'paid',
      payments,
    };
  }

  const todayStr = new Date().toISOString().split('T')[0];

  // Check if any logged payment has a due_date in the past while balance remains > 0
  const hasPastDueDate = payments.some(
    (p) => p.due_date && p.due_date < todayStr && balance > 0
  );

  const status: CalculatedPaymentStatus = hasPastDueDate ? 'overdue' : 'partial';

  return {
    totalPaid,
    courseFee: fee,
    balance,
    status,
    payments,
  };
}

/**
 * Hook to fetch and compute payment summary for a given student ID.
 */
export function useStudentPaymentStatus(studentId?: string, courseFee: number = 0) {
  const [summary, setSummary] = useState<StudentPaymentSummary>({
    totalPaid: 0,
    courseFee,
    balance: courseFee,
    status: 'partial',
    payments: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPayments = async () => {
    if (!studentId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchErr } = await supabase
        .from('payments')
        .select('*')
        .eq('student_id', studentId)
        .order('paid_at', { ascending: false });

      if (fetchErr) throw fetchErr;

      const paymentList = (data as Payment[]) || [];
      const computed = calculatePaymentSummary(paymentList, courseFee);
      setSummary(computed);
    } catch (err: any) {
      console.error('Error fetching student payments:', err);
      setError(err.message || 'Failed to load payments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, [studentId, courseFee]);

  return { ...summary, loading, error, refreshPayments: fetchPayments };
}
