export interface Course {
  id: string;
  name: string;
  fee: number;
  duration_weeks: number;
  created_at?: string;
}

export interface Batch {
  id: string;
  course_id: string;
  timing: string;
  start_date: string;
  seats_total: number;
  seats_filled: number;
  created_at?: string;
}

export interface Student {
  id: string;
  admission_no: string;
  full_name: string;
  dob: string;
  phone: string;
  email?: string;
  address?: string;
  course_id?: string;
  batch_id?: string;
  photo_url?: string;
  id_proof_url?: string;
  status: 'active' | 'completed' | 'dropped';
  created_at?: string;
  // UI Display helpers
  course_name?: string;
  batch_name?: string;
  payment_status?: 'paid' | 'partial' | 'overdue';
}

export interface StudentWithRelations extends Student {
  courses?: Course | null;
  batches?: Batch | null;
}


export interface Payment {
  id: string;
  student_id: string;
  amount: number;
  method: string;
  status: 'paid' | 'partial' | 'overdue';
  due_date?: string;
  paid_at?: string;
  created_at?: string;
}

export interface AppSettings {
  id: string;
  institute_name: string;
  institute_address: string;
  institute_phone: string;
  logo_url?: string;
  receipt_format: 'compact' | 'a4';
  created_at?: string;
  updated_at?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'admission' | 'payment' | 'update' | 'info';
  is_read: boolean;
  created_at: string;
}

