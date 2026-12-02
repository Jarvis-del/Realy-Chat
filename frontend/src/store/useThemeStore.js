import { create } from "zustand";

const apply = (theme) => {
  const dark = theme === "dark";
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.setAttribute("data-theme", dark ? "relay-dark" : "relay");
};

let initial = "dark";
try {
  initial = localStorage.getItem("relay-theme") || "dark";
} catch {
  // storage blocked: keep the default
}

export const useThemeStore = create((set, get) => ({
  theme: initial,
  toggleTheme: () => {
    const next = get().theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("relay-theme", next);
    } catch {
      // ignore
    }
    apply(next);
    set({ theme: next });
  },
}));
