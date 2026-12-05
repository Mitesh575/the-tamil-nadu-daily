import { useEffect } from "react";

/**
 * Newsprint mode is permanently Light (#F9F9F7 Off-White & #111111 Ink Black).
 */
export function useTheme() {
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", "light");
  }, []);

  return { theme: "light" as const, toggleTheme: () => {} };
}
