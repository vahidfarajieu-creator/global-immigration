import type { ReactNode } from "react";

// The <html> element is rendered by the [locale] layout so that lang/dir are correct per language.
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
