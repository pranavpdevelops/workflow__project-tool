
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react";

const ThemeContext = createContext(null);

const STORAGE_KEY = "workflow_theme";

function getInitialTheme() {
    try {
        const savedTheme = localStorage.getItem(STORAGE_KEY);

        if (savedTheme === "light" || savedTheme === "dark") {
            return savedTheme;
        }
    } catch (error) {
        console.warn("Unable to read saved theme.");
    }

    // Use system preference on the first visit
    if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
        return "dark";
    }

    return "light";
}

export function ThemeProvider({ children }) {
    const [theme, setThemeState] = useState(getInitialTheme);

    // Apply theme globally and save preference
    useEffect(() => {
        document.documentElement.setAttribute("data-theme", theme);

        try {
            localStorage.setItem(STORAGE_KEY, theme);
        } catch (error) {
            console.warn("Unable to save theme preference.");
        }
    }, [theme]);

    const setTheme = useCallback((newTheme) => {
        if (newTheme !== "light" && newTheme !== "dark") {
            return;
        }

        setThemeState(newTheme);
    }, []);

    const toggleTheme = useCallback(() => {
        setThemeState((currentTheme) =>
            currentTheme === "light" ? "dark" : "light"
        );
    }, []);

    return (
        <ThemeContext.Provider
            value={{
                theme,
                setTheme,
                toggleTheme,
                isDark: theme === "dark",
            }}
        >
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const context = useContext(ThemeContext);

    if (!context) {
        throw new Error(
            "useTheme must be used inside ThemeProvider"
        );
    }

    return context;
}
