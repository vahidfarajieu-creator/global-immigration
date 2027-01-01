"use client";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export type FormState = { error?: string; done?: boolean; data?: string[] };
type Action = (state: FormState, form: FormData) => Promise<FormState>;

/**
 * Submits a server action without React's automatic form reset, so typed values survive a validation
 * error. Error codes are translated on the server and passed in as `errors`.
 */
export function ActionForm({
  action, submit, pendingLabel, errors, doneText, dataTitle, children, className, variant = "primary", replace = false, reset = false,
}: {
  action: Action; submit: string; pendingLabel?: string; errors: Record<string, string>; doneText?: string; dataTitle?: string;
  children?: ReactNode; className?: string; variant?: "primary" | "secondary";
  /** Replace the whole form with the done text (one-off forms such as sign-up). */
  replace?: boolean;
  /** Clear the fields after a successful submit (add-item and password forms). */
  reset?: boolean;
}) {
  const [state, dispatch, pending] = useActionState<FormState, FormData>(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done && reset) formRef.current?.reset();
  }, [state, reset]);
  if (state.done && doneText && replace && !state.data) {
    return <p role="status" className="rounded-[var(--radius-sm)] border border-success/30 bg-success/5 p-4 text-sm leading-7 text-success">{doneText}</p>;
  }
  return (
    <form
      ref={formRef}
      className={className ?? "space-y-5"}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => dispatch(fd));
      }}
    >
      {!(state.done && state.data) && children}
      {state.done && doneText && !state.data && !pending && (
        <p role="status" className="rounded-[var(--radius-sm)] border border-success/30 bg-success/5 p-3 text-sm text-success md:col-span-full">{doneText}</p>
      )}
      {state.error && (
        <p role="alert" className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger/5 p-3 text-sm text-danger md:col-span-full">{errors[state.error] ?? errors.invalid_input}</p>
      )}
      {state.data && (
        <div role="status" className="border border-gold bg-gold/5 p-4">
          {dataTitle && <p className="mb-3 text-sm font-semibold">{dataTitle}</p>}
          <ul className="grid grid-cols-2 gap-2 font-mono text-sm" dir="ltr">{state.data.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      )}
      {!(state.done && state.data) && (
        <Button type="submit" variant={variant} disabled={pending}>{pending ? (pendingLabel ?? "…") : submit}</Button>
      )}
    </form>
  );
}
