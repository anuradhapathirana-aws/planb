import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

import { Label } from '@/components/ui/label';

/**
 * The CV editor's building blocks, matching the profile form's look: a bordered
 * card per group with a small uppercase label row, and labelled fields with a
 * red asterisk when required and the error (else a hint) underneath.
 */
export function CvFormSection({
  icon: Icon,
  title,
  actions,
  children,
}: {
  icon: LucideIcon;
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <h2 className="flex flex-1 items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <Icon className="size-4" aria-hidden="true" />
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function CvField({
  id,
  label,
  required = false,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className ?? 'space-y-1.5'}>
      <Label htmlFor={id}>
        {label}
        {required ? (
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        ) : null}
      </Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
