import { supabase } from './supabaseClient';
import { AppNotification } from '../types';
import changelogRaw from '../../CHANGELOG.md?raw';

/**
 * Fetch notifications list from Supabase ordered by newest first.
 */
export async function getNotifications(): Promise<AppNotification[]> {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('Failed to fetch notifications:', error);
      return [];
    }

    return (data as AppNotification[]) || [];
  } catch (err) {
    console.error('Error in getNotifications:', err);
    return [];
  }
}

/**
 * Add a new notification into Supabase.
 */
export async function addNotification(
  title: string,
  message: string,
  type: 'admission' | 'payment' | 'update' | 'info' = 'info'
): Promise<AppNotification | null> {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .insert([
        {
          title,
          message,
          type,
          is_read: false,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error('Failed to add notification:', error);
      return null;
    }

    return data as AppNotification;
  } catch (err) {
    console.error('Error in addNotification:', err);
    return null;
  }
}

/**
 * Mark a single notification as read.
 */
export async function markNotificationAsRead(id: string): Promise<void> {
  try {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  } catch (err) {
    console.error('Error in markNotificationAsRead:', err);
  }
}

/**
 * Mark all notifications as read.
 */
export async function markAllNotificationsAsRead(): Promise<void> {
  try {
    await supabase.from('notifications').update({ is_read: true }).eq('is_read', false);
  } catch (err) {
    console.error('Error in markAllNotificationsAsRead:', err);
  }
}

/**
 * Clear/Delete all notifications.
 */
export async function clearAllNotifications(): Promise<void> {
  try {
    await supabase.from('notifications').delete().gte('created_at', '1970-01-01');
  } catch (err) {
    console.error('Error in clearAllNotifications:', err);
  }
}

/**
 * Extract release notes for a given version from CHANGELOG.md text.
 */
export function extractReleaseNotes(version: string): string {
  if (!changelogRaw) return `Updated to version v${version}.`;

  const versionHeader = `## [${version}]`;
  const startIndex = changelogRaw.indexOf(versionHeader);

  if (startIndex === -1) {
    return `Updated to version v${version} with performance and stability improvements.`;
  }

  const contentAfter = changelogRaw.substring(startIndex + versionHeader.length);
  const nextHeaderIndex = contentAfter.search(/##\s+\[/);
  const rawNotes = nextHeaderIndex !== -1 ? contentAfter.substring(0, nextHeaderIndex) : contentAfter;

  // Clean up markdown headers / lines if needed
  const cleaned = rawNotes
    .split('\n')
    .filter((line) => line.trim() !== '')
    .join('\n')
    .trim();

  return cleaned || `Updated to version v${version}.`;
}

/**
 * Check if the running version differs from last_seen_version in localStorage.
 * If so, post an "Update — vX.X.X" notification with changelog notes.
 */
export async function checkForVersionUpdate(): Promise<boolean> {
  if (typeof __APP_VERSION__ === 'undefined') return false;

  const currentVersion = __APP_VERSION__;
  const lastSeenVersion = localStorage.getItem('param_admissions_last_seen_version');

  if (lastSeenVersion !== currentVersion) {
    const releaseNotes = extractReleaseNotes(currentVersion);
    await addNotification(
      `Update — v${currentVersion}`,
      releaseNotes,
      'update'
    );
    localStorage.setItem('param_admissions_last_seen_version', currentVersion);
    return true;
  }

  return false;
}
