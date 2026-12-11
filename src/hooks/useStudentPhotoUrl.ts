import { useState, useEffect } from 'react';
import { getSignedPhotoUrl } from '../lib/storage';

/**
 * Custom hook to convert a student photo storage path into a secure signed URL.
 * Manages fetching, mounting state, and error handling.
 */
export const useStudentPhotoUrl = (photoPath?: string | null) => {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    if (!photoPath) {
      setSignedUrl(null);
      return;
    }

    getSignedPhotoUrl(photoPath)
      .then((url) => {
        if (isMounted) {
          setSignedUrl(url);
        }
      })
      .catch((err) => {
        console.error('Error in useStudentPhotoUrl:', err);
        if (isMounted) {
          setSignedUrl(null);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [photoPath]);

  return signedUrl;
};
