import { Check, Palette, Sun, Moon, Waves, TreePine, Sunset, Briefcase } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useTheme, Theme } from '@/contexts/ThemeContext';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/hooks/useTranslation';

const themeIcons: Record<Theme, React.ReactNode> = {
  light: <Sun className="h-5 w-5" />,
  dark: <Moon className="h-5 w-5" />,
  ocean: <Waves className="h-5 w-5" />,
  forest: <TreePine className="h-5 w-5" />,
  sunset: <Sunset className="h-5 w-5" />,
  professional: <Briefcase className="h-5 w-5" />,
};

const themeColors: Record<Theme, { bg: string; accent: string; text: string }> = {
  light: { bg: 'bg-slate-50', accent: 'bg-yellow-400', text: 'text-slate-900' },
  dark: { bg: 'bg-slate-900', accent: 'bg-yellow-500', text: 'text-slate-100' },
  ocean: { bg: 'bg-sky-50', accent: 'bg-sky-500', text: 'text-sky-900' },
  forest: { bg: 'bg-emerald-50', accent: 'bg-emerald-500', text: 'text-emerald-900' },
  sunset: { bg: 'bg-orange-50', accent: 'bg-orange-500', text: 'text-orange-900' },
  professional: { bg: 'bg-slate-100', accent: 'bg-indigo-500', text: 'text-slate-800' },
};

export function ThemeSelector() {
  const { theme, setTheme, themes } = useTheme();
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Palette className="h-5 w-5 text-primary" />
          <CardTitle>{t('settings.theme', 'Theme')}</CardTitle>
        </div>
        <CardDescription>
          {t('settings.themeDescription', 'Choose a color theme for your interface')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {themes.map((themeOption) => {
            const colors = themeColors[themeOption.id];
            const isSelected = theme === themeOption.id;
            
            return (
              <button
                key={themeOption.id}
                onClick={() => setTheme(themeOption.id)}
                className={cn(
                  'relative flex flex-col items-center p-4 rounded-xl border-2 transition-all',
                  'hover:scale-105 hover:shadow-lg',
                  isSelected 
                    ? 'border-primary ring-2 ring-primary/20' 
                    : 'border-border hover:border-primary/50'
                )}
              >
                {/* Theme Preview */}
                <div className={cn(
                  'w-full h-20 rounded-lg mb-3 flex items-center justify-center',
                  colors.bg
                )}>
                  <div className={cn(
                    'w-12 h-12 rounded-full flex items-center justify-center',
                    colors.accent,
                    'text-white'
                  )}>
                    {themeIcons[themeOption.id]}
                  </div>
                </div>
                
                {/* Theme Name */}
                <span className={cn(
                  'font-medium text-sm',
                  isSelected ? 'text-primary' : 'text-foreground'
                )}>
                  {themeOption.name}
                </span>
                <span className="text-xs text-muted-foreground text-center mt-1">
                  {themeOption.description}
                </span>
                
                {/* Selected Indicator */}
                {isSelected && (
                  <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                    <Check className="h-4 w-4 text-primary-foreground" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
