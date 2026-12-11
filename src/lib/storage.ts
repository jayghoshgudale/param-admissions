import { supabase } from './supabaseClient';

export function getCleanPath(urlOrPath: string | null, bucket: string): string | null {
  if (!urlOrPath) return null;
  if (urlOrPath.includes(`/${bucket}/`)) {
    return urlOrPath.split(`/${bucket}/`)[1];
  }
  return urlOrPath;
}

export async function getSignedPhotoUrl(path: string | null): Promise<string | null> {
  const cleanPath = getCleanPath(path, 'student-photos');
  if (!cleanPath) return null;

  try {
    const { data, error } = await supabase.storage
      .from('student-photos')
      .createSignedUrl(cleanPath, 3600); // 1 hour expiry
    if (error || !data) return null;
    return data.signedUrl;
  } catch (err) {
    console.error('Error fetching signed photo URL:', err);
    return null;
  }
}

export async function getSignedDocUrl(path: string | null): Promise<string | null> {
  const cleanPath = getCleanPath(path, 'student-documents');
  if (!cleanPath) return null;

  try {
    const { data, error } = await supabase.storage
      .from('student-documents')
      .createSignedUrl(cleanPath, 3600); // 1 hour expiry
    if (error || !data) return null;
    return data.signedUrl;
  } catch (err) {
    console.error('Error fetching signed doc URL:', err);
    return null;
  }
}

/**
 * Deletes student records from the database and removes their associated files from storage buckets.
 */
export async function deleteStudentsAndFiles(studentIds: string[]): Promise<void> {
  if (studentIds.length === 0) return;

  // 1. Fetch student records to get file paths before deletion
  const { data: students, error: fetchErr } = await supabase
    .from('students')
    .select('id, photo_url, id_proof_url')
    .in('id', studentIds);

  if (fetchErr) throw fetchErr;

  const photoPaths: string[] = [];
  const docPaths: string[] = [];

  students?.forEach((s) => {
    const photo = getCleanPath(s.photo_url, 'student-photos');
    if (photo) photoPaths.push(photo);

    const doc = getCleanPath(s.id_proof_url, 'student-documents');
    if (doc) docPaths.push(doc);
  });

  // 2. Delete database rows first
  const { error: deleteDbErr } = await supabase
    .from('students')
    .delete()
    .in('id', studentIds);

  if (deleteDbErr) throw deleteDbErr;

  // 3. Delete files from storage buckets (best-effort cleanup)
  if (photoPaths.length > 0) {
    const { error: photoErr } = await supabase.storage.from('student-photos').remove(photoPaths);
    if (photoErr) console.warn('Warning deleting photo files:', photoErr);
  }

  if (docPaths.length > 0) {
    const { error: docErr } = await supabase.storage.from('student-documents').remove(docPaths);
    if (docErr) console.warn('Warning deleting doc files:', docErr);
  }
}
