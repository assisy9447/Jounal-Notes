import { Check } from 'lucide-react';

interface CheckCircleProps {
  checked: boolean;
  size?: 'sm' | 'md';
}

export function CheckCircle({ checked, size = 'sm' }: CheckCircleProps) {
  const dim = size === 'md' ? 'w-6 h-6' : 'w-5 h-5';
  const iconDim = size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3';

  return (
    <span
      aria-hidden="true"
      className={`${dim} rounded-full border flex items-center justify-center shrink-0 transition-colors duration-150 ${
        checked
          ? 'bg-[#181818] border-[#181818] text-white'
          : 'border-[#C9C3B8] bg-white group-hover:border-[#181818]'
      }`}
    >
      {checked && <Check className={iconDim} strokeWidth={3} />}
    </span>
  );
}
