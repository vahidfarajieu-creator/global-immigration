/** Shows ?ok=1 / ?error=code after a staff action, using already-translated texts. */
export function ResultFlash({ ok, error, errors, savedText }: { ok?: string; error?: string; errors: Record<string, string>; savedText: string }) {
  if (error) return <p role="alert" className="mb-6 border-s-2 border-danger bg-danger/5 p-3 text-sm text-danger">{errors[error] ?? errors.invalid_input}</p>;
  if (ok) return <p role="status" className="mb-6 border-s-2 border-success bg-success/5 p-3 text-sm text-success">{savedText}</p>;
  return null;
}
