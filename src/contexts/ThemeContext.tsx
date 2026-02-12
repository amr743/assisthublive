import { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './AuthContext';

export type Theme = 'light' | 'dark' | 'ocean' | 'forest' | 'sunset' | 'professional';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  themes: { id: Theme; name: string; description: string }[];
}

const ThemeContext = createContext<ThemeContextType | null>(null);

const themesList: { id: Theme; name: string; description: string }[] = [
  { id: 'light', name: 'Light', description: '51Talk default bright theme' },
  { id: 'dark', name: 'Dark', description: 'Easy on the eyes dark mode' },
  { id: 'ocean', name: 'Ocean Blue', description: 'Calm and professional blue tones' },
  { id: 'forest', name: 'Forest Green', description: 'Nature-inspired green palette' },
  { id: 'sunset', name: 'Sunset', description: 'Warm orange and coral hues' },
  { id: 'professional', name: 'Professional', description: 'Corporate neutral slate' },
];

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem('app-theme') as Theme;
    return saved || 'light';
  });

  // Load theme from database on mount
  useEffect(() => {
    if (user?.id) {
      loadThemeFromDatabase();
    }
  }, [user?.id]);

  const loadThemeFromDatabase = async () => {
    if (!user?.id) return;
    
    try {
      const { data } = await supabase
        .from('user_settings')
        .select('theme')
        .eq('user_id', user.id)
        .single();
      
      if (data?.theme) {
        setThemeState(data.theme as Theme);
        localStorage.setItem('app-theme', data.theme);
      }
    } catch (error) {
      console.error('Error loading theme:', error);
    }
  };

  const setTheme = async (newTheme: Theme) => {
    setThemeState(newTheme);
    localStorage.setItem('app-theme', newTheme);
    
    if (user?.id) {
      try {
        await supabase
          .from('user_settings')
          .upsert({ 
            user_id: user.id, 
            theme: newTheme,
            updated_at: new Date().toISOString()
          }, { 
            onConflict: 'user_id' 
          });
      } catch (error) {
        console.error('Error saving theme:', error);
      }
    }
  };

  const themeCssLoaded = useRef(false);

  // Dynamically load theme CSS when a non-default theme is selected
  useEffect(() => {
    const needsThemeCss = ['ocean', 'forest', 'sunset', 'professional'].includes(theme);
    if (needsThemeCss && !themeCssLoaded.current) {
      import('@/styles/themes.css');
      themeCssLoaded.current = true;
    }
  }, [theme]);

  // Apply theme class to document
  useEffect(() => {
    const root = document.documentElement;
    
    // Remove all theme classes
    root.classList.remove(
      'theme-light', 'theme-dark', 'theme-ocean',
      'theme-forest', 'theme-sunset', 'theme-professional'
    );
    
    // Add current theme class
    root.classList.add(`theme-${theme}`);
    
    // Handle dark mode class for Tailwind
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, themes: themesList }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
