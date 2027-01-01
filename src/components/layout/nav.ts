/** `primary` items show in the desktop header; the rest are in the mobile menu and the footer. */
export const MAIN_NAV = [
  { key: "about", href: "/about", primary: true, icon: "info" },
  { key: "services", href: "/services", primary: true, icon: "star" },
  { key: "countries", href: "/countries", primary: true, icon: "globe" },
  { key: "eligibility", href: "/eligibility", primary: true, icon: "check" },
  { key: "assistant", href: "/assistant", primary: true, icon: "chat" },
  { key: "professionals", href: "/professionals", primary: true, icon: "scales" },
  { key: "employers", href: "/employers", primary: false, icon: "briefcase" },
  { key: "knowledge", href: "/knowledge", primary: false, icon: "book" },
  { key: "news", href: "/news", primary: false, icon: "news" },
  { key: "faq", href: "/faq", primary: false, icon: "help" },
  { key: "contact", href: "/contact", primary: true, icon: "mail" },
] as const;

export const FOOTER_LEGAL = ["privacy", "terms", "cookies", "complaints", "refunds"] as const;
