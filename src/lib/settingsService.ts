import { supabase } from './supabaseClient';
import { AppSettings } from '../types';

export const DEFAULT_SETTINGS_ID = '00000000-0000-0000-0000-000000000000';

export const DEFAULT_SETTINGS: AppSettings = {
  id: DEFAULT_SETTINGS_ID,
  institute_name: 'Param Computers',
  institute_address: 'Main Road, Center City',
  institute_phone: '+91 9876543210',
  logo_url: '',
  receipt_format: 'compact',
};

/**
 * Fetch current application settings from Supabase.
 */
export async function getAppSettings(): Promise<AppSettings> {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('*')
      .eq('id', DEFAULT_SETTINGS_ID)
      .maybeSingle();

    if (error || !data) {
      console.warn('Could not fetch settings from DB, using fallback defaults:', error);
      return DEFAULT_SETTINGS;
    }

    return data as AppSettings;
  } catch (err) {
    console.error('Error in getAppSettings:', err);
    return DEFAULT_SETTINGS;
  }
}

/**
 * Save / Update application settings in Supabase.
 */
export async function updateAppSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
  const { data, error } = await supabase
    .from('settings')
    .upsert({
      id: DEFAULT_SETTINGS_ID,
      ...settings,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to update settings');
  }

  return data as AppSettings;
}

/**
 * Export all Supabase data into a local downloadable JSON snapshot file.
 */
export async function exportSystemBackup(): Promise<void> {
  const [coursesRes, batchesRes, studentsRes, paymentsRes, settingsRes] = await Promise.all([
    supabase.from('courses').select('*'),
    supabase.from('batches').select('*'),
    supabase.from('students').select('*'),
    supabase.from('payments').select('*'),
    supabase.from('settings').select('*'),
  ]);

  const backupData = {
    app: 'Param Computers Admissions',
    version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0',
    exported_at: new Date().toISOString(),
    data: {
      courses: coursesRes.data || [],
      batches: batchesRes.data || [],
      students: studentsRes.data || [],
      payments: paymentsRes.data || [],
      settings: settingsRes.data || [],
    },
  };

  const jsonStr = JSON.stringify(backupData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const dateStr = new Date().toISOString().split('T')[0];
  const filename = `param-admissions-backup-${dateStr}.json`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
