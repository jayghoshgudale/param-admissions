import React from 'react';
import { useStudentPhotoUrl } from '../../hooks/useStudentPhotoUrl';

interface StudentAvatarProps {
  photoPath?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const StudentAvatar: React.FC<StudentAvatarProps> = ({
  photoPath,
  name,
  size = 'sm',
  className = '',
}) => {
  const signedUrl = useStudentPhotoUrl(photoPath);

  const sizeClasses = {
    sm: 'w-8 h-8 text-title-sm',
    md: 'w-12 h-12 text-title-md',
    lg: 'w-32 h-32 text-display-lg border-2 border-primary',
  };

  const initial = name ? name.charAt(0).toUpperCase() : 'S';

  if (signedUrl) {
    return (
      <img
        src={signedUrl}
        alt={name}
        className={`${sizeClasses[size]} rounded-full object-cover border border-outline-variant shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClasses[size]} rounded-full bg-surface-container-high border border-outline-variant flex items-center justify-center font-title-sm text-secondary uppercase shrink-0 ${className}`}
    >
      {initial}
    </div>
  );
};
