import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { resolveMediaUrl } from '../services/api';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel = 'Field photo unavailable',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const resolved = src ? resolveMediaUrl(src) : '';

  if (!resolved || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EAF0EB] text-[#4B5E52] px-4 py-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-5 h-5 mb-1.5 opacity-70" />
        <span className="text-xs font-medium">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
