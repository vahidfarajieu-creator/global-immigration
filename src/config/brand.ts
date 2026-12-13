/**
 * Brand configuration. Change the name, contact details and palette here (or via platform_settings
 * once the admin dashboard is built) without touching components.
 */
export const brand = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME ?? "GLOBAL IMMIGRATION",
  nameFa: process.env.NEXT_PUBLIC_BRAND_NAME_FA ?? "گلوبال ایمیگریشن",
  colors: {
    black: "#101010",
    charcoal: "#1C1C1C",
    gold: "#C6A45C",
    lightGold: "#E3CD98",
    white: "#FFFFFF",
    warmWhite: "#F6F4EF",
  },
} as const;
