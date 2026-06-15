import { cva } from 'class-variance-authority';

export const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-slate-900 text-white',
        secondary: 'border-transparent bg-slate-100 text-slate-900',
        destructive: 'border-transparent bg-red-100 text-red-800',
        outline: 'text-slate-950',
        warning: 'border-transparent bg-amber-100 text-amber-900',
        success: 'border-transparent bg-emerald-100 text-emerald-900',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);
