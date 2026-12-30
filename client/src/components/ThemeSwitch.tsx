/**
 * Changes the ground between Cream and Midnight. On the chart and the map it
 * is one more instrument on the rail; everywhere else it is a small
 * sun or moon. It never names the ground in words.
 */
import { Moon, Sun } from "lucide-react";
import { currentTheme, switchTheme } from "@/lib/theme";

export default function ThemeSwitch({ variant }: { variant: "rail" | "icon" }) {
  const midnight = currentTheme() === "midnight";
  const label = midnight ? "Light mode" : "Dark mode";
  if (variant === "rail") {
    return (
      <button type="button" onClick={switchTheme} aria-label={label} title={label} className="rail-btn [@media(pointer:coarse)]:!h-11 [@media(pointer:coarse)]:!w-11">
        {midnight ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
      </button>
    );
  }
  return (
    <button type="button" onClick={switchTheme} aria-label={label} title={label} className="theme-icon">
      {midnight ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </button>
  );
}
