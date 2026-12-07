import { MoonIcon, SunIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const THEME_KEY = "threadslite:theme";

function getInitialDark(): boolean {
	const saved = localStorage.getItem(THEME_KEY);
	if (saved === "dark") return true;
	if (saved === "light") return false;
	return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function ThemeToggle() {
	const [isDark, setIsDark] = useState(getInitialDark);

	useEffect(() => {
		document.documentElement.classList.toggle("dark", isDark);
		localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
	}, [isDark]);

	return (
		<Button
			type="button"
			variant="ghost"
			size="icon-sm"
			aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
			onClick={() => setIsDark((prev) => !prev)}
		>
			{isDark ? <SunIcon /> : <MoonIcon />}
		</Button>
	);
}
