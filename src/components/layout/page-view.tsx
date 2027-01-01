"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Counts a page view: only the page's address and language, no cookie and nothing about the visitor. */
export function PageView() {
  const path = usePathname();
  useEffect(() => {
    if (navigator.doNotTrack === "1" || /^\/[a-z]{2}\/(admin|account|eligibility\/result)/.test(path)) return;
    navigator.sendBeacon?.("/api/view", path);
  }, [path]);
  return null;
}
