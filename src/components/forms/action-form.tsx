"use client";
import { startTransition, useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export type FormState = { error?: string; done?: boolean; data?: string[] };
type Action = (state: FormState, form: FormData) => Promise<FormState>;

/**
 * Submits a server action without React's automatic form reset, so typed values survive a validation
 * error. Error codes are translated on the server and passed in as `errors`.
 */
export function ActionForm({
  action, submit, pendingLabel, errors, doneText, dataTitle, children, className, variant = "primary",
}: {
  action: Action; submit: string; pendingLabel?: string; errors: Record<string, string>; doneText?: string; dataTitle?: string;
  children?: ReactNode; className?: string; variant?: "primary" | "secondary";
}) {
  const [state, dispatch, pending] = useActionState<FormState, FormData>(action, {});
  if (state.done && doneText && !state.data) {
    return <p role="status" className="border-s-2 border-success bg-success/5 p-4 text-sm leading-7 text-success">{doneText}</p>;
  }
  return (
    <form
      className={className ?? "space-y-5"}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => dispatch(fd));
      }}
    >
      {!(state.done && state.data) && children}
      {state.error && (
        <p role="alert" className="border-s-2 border-danger bg-danger/5 p-3 text-sm text-danger">{errors[state.error] ?? errors.invalid_input}</p>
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
