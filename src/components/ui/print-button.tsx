"use client";
import { Button } from "./button";

export function PrintButton({ label }: { label: string }) {
  return <Button type="button" variant="secondary" size="sm" onClick={() => window.print()}>{label}</Button>;
}
