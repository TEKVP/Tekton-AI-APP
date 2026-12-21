import { useEffect, useState } from 'react';
import { loadCustomLogoUrl, CUSTOM_LOGO_EVENT } from '../store/storage';

interface TektonLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-7 max-w-[140px]',
  md: 'h-9 max-w-[180px]',
  lg: 'h-12 max-w-[240px]',
};

export default function TektonLogo({
  variant = 'light',
  size = 'md',
}: TektonLogoProps) {
  const [customLogo, setCustomLogo] = useState<string | null>(() => loadCustomLogoUrl());

  useEffect(() => {
    const sync = () => setCustomLogo(loadCustomLogoUrl());
    window.addEventListener(CUSTOM_LOGO_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CUSTOM_LOGO_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const src =
    customLogo ||
    (variant === 'light'
      ? '/src/assets/images/tekton-logo-light.png'
      : '/src/assets/images/tekton-logo-dark.png');

  return (
    <img
      src={src}
      alt="Tekton Elevators"
      className={`block w-auto object-contain object-left select-none ${SIZE_CLASSES[size]}`}
      draggable={false}
    />
  );
}
