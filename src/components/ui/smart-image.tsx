'use client';
import { cn } from '@/lib/utils';
import { useState } from 'react';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
}

export function SmartImage({ src, alt, className, loading = 'lazy' }: SmartImageProps) {
  const [error, setError] = useState(false);

  if (error) return null;

  return (
    <img
      src={src}
      alt={alt}
      className={cn(className)}
      loading={loading}
      onError={() => setError(true)}
    />
  );
}
