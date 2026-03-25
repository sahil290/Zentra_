// ─── Emerald Forest Glassmorphism Theme ───────────────────
// Fresh, vital, outdoorsy · Deep teal-green gradients · Emerald accents

export const Colors = {
  // ── Background ──
  background: "transparent",
  // Near-black with subtle emerald tint
  gradientBg: ["#050e0b", "#081a14", "#0a1f18", "#0c241b"] as string[],
  
  // ── Accents ──
  emerald: "#10b981",
  mint: "#34d399",
  accent: "#10b981",
  accentLight: "#34d399",
  accentDim: "rgba(16, 185, 129, 0.4)",
  accentFaint: "rgba(16, 185, 129, 0.15)",
  accentBorder: "rgba(16, 185, 129, 0.25)",

  // ── Glass Card System ──
  glass: "rgba(255, 255, 255, 0.11)",          // spec: 0.10-0.12
  glassBorder: "rgba(255, 255, 255, 0.20)",    // spec: 0.20
  glassElevated: "rgba(255, 255, 255, 0.18)",
  glassStrong: "rgba(255, 255, 255, 0.25)",
  glassHighlight: "rgba(255, 255, 255, 0.25)", // inner highlight

  // ── Text ──
  white: "#ffffff",
  textPrimary: "#ffffff",
  textSecondary: "rgba(255, 255, 255, 0.88)",  // spec: 0.88
  textMuted: "rgba(255, 255, 255, 0.52)",     // spec: 0.50-0.55
  textAccent: "#34d399",                      // spec: mint green

  // ── Semantic ──
  danger: "#f87171", // soft red
  dangerFaint: "rgba(248, 113, 113, 0.15)",
  success: "#10b981",
  successFaint: "rgba(16, 185, 129, 0.15)",

  // ── Utility ──
  black: "#000000",
  border: "rgba(255, 255, 255, 0.12)",
  card: "rgba(255, 255, 255, 0.11)",
  cardBorder: "rgba(255, 255, 255, 0.20)",

  // ── Backward-compatible & Aliases ──
  teal: "#10b981",
  tealDim: "rgba(16, 185, 129, 0.4)",
  tealFaint: "rgba(16, 185, 129, 0.15)",
  amber: "#10b981", // mapped to emerald for consistency
  amberFaint: "rgba(16, 185, 129, 0.15)",
  gold: "#10b981",
  goldFaint: "rgba(16, 185, 129, 0.15)",
  goldBorder: "rgba(16, 185, 129, 0.25)",
  goldDim: "rgba(16, 185, 129, 0.4)",
  whiteHigh: "#ffffff",
  whiteMid: "rgba(255, 255, 255, 0.88)",
  whiteLow: "rgba(255, 255, 255, 0.52)",
  whiteFaint: "rgba(255, 255, 255, 0.08)",
};

export const Font = {
  black: "Lato_900Black",     // spec: 900 for hero
  bold: "Lato_700Bold",      // spec: 700 for titles
  regular: "Lato_400Regular", // spec: 400 for body
  light: "Lato_300Light",    // spec: 300 for labels
};

export const Radius = {
  sm: 10,
  md: 14,
  lg: 20,                    // spec: 20-24px
  xl: 24,                    // spec: 20-24px
  full: 999,
};

export const Shadow = {
  card: {
    shadowColor: "rgba(0, 0, 0, 0.15)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 6,
  },
  glow: {
    shadowColor: "rgba(16, 185, 129, 0.5)", // spec: emerald glow
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 10,
  },
  soft: {
    shadowColor: "rgba(0, 0, 0, 0.1)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 3,
  },
  // backward-compatible
  glass: {
    shadowColor: "rgba(0, 0, 0, 0.1)",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 4,
  },
  gold: {
    shadowColor: "rgba(16, 185, 129, 0.4)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 8,
  },
};

export const RankColors = {
  Bronze: "#CD7F32",
  Silver: "#C0C0C0",
  Gold: "#10b981",
  Platinum: "#A0D2DB",
  Diamond: "#B9F2FF",
};
