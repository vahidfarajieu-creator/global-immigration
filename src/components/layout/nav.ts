/** `primary` items show in the desktop header; the rest are in the mobile menu and the footer. */
export const MAIN_NAV = [
  { key: "about", href: "/about", primary: true },
  { key: "services", href: "/services", primary: true },
  { key: "countries", href: "/countries", primary: true },
  { key: "eligibility", href: "/eligibility", primary: true },
  { key: "assistant", href: "/assistant", primary: true },
  { key: "professionals", href: "/professionals", primary: true },
  { key: "employers", href: "/employers", primary: false },
  { key: "knowledge", href: "/knowledge", primary: false },
  { key: "news", href: "/news", primary: false },
  { key: "faq", href: "/faq", primary: false },
  { key: "contact", href: "/contact", primary: true },
] as const;

export const FOOTER_LEGAL = ["privacy", "terms", "cookies", "complaints", "refunds"] as const;
