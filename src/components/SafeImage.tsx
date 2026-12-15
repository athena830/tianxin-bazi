import React, { useState } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  fallbackTitle?: string;
  fallbackSubtitle?: string;
  className?: string;
  imgClassName?: string;
}

/**
 * Image wrapper with warm crimson-gold temple backdrop and graceful fallback.
 * Never leaves a solid black void if an image is loading or fails to load.
 */
export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  fallbackTitle,
  fallbackSubtitle,
  className = '',
  imgClassName = 'w-full h-full object-cover object-top',
}) => {
  const [failed, setFailed] = useState(false);

  const hasPosition = /\b(absolute|fixed|sticky)\b/.test(className);

  return (
    <div
      className={`${hasPosition ? '' : 'relative'} overflow-hidden bg-gradient-to-br from-[#35131E] via-[#1E1424] to-[#13101A] ${className}`}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          className={imgClassName}
          loading="eager"
          decoding="async"
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#3E1422] via-[#221327] to-[#14101B]"
        >
          <span className="font-serif-tc text-lg font-black text-[#F3D57C] tracking-widest">
            天心仙姑
          </span>
          <p className="mt-1 text-xs font-bold text-white line-clamp-2">
            {fallbackTitle || alt}
          </p>
          {fallbackSubtitle && (
            <p className="mt-0.5 text-[10px] text-zinc-300 line-clamp-1">{fallbackSubtitle}</p>
          )}
        </div>
      )}
    </div>
  );
};
