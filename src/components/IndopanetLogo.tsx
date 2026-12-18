import React from 'react';

export const INDOPANET_LOGO_SRC =
  './assets/aistudio/Gemini_Generated_Image_spnpykspnpykspnp_cb552498.png';

export interface IndopanetLogoProps {
  className?: string;
  alt?: string;
}

export const IndopanetLogo: React.FC<IndopanetLogoProps> = ({
  className = 'w-6 h-6',
  alt = '',
}) => (
  <img
    src={INDOPANET_LOGO_SRC}
    alt={alt}
    aria-hidden={alt === '' ? true : undefined}
    draggable={false}
    decoding="async"
    className={`object-contain shrink-0 select-none ${className}`}
  />
);
