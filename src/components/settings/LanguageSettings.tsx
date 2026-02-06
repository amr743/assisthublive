import { Globe, Check } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useTranslation } from '@/hooks/useTranslation';
import { cn } from '@/lib/utils';

const languages = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇺🇸' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', flag: '🇨🇳' },
];

export function LanguageSettings() {
  const { language, setLanguage, t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-primary" />
          <CardTitle>{t('settings.language', 'Language')}</CardTitle>
        </div>
        <CardDescription>
          {t('settings.languageDescription', 'Select your preferred language')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          {languages.map((lang) => {
            const isSelected = language === lang.code;
            
            return (
              <button
                key={lang.code}
                onClick={() => setLanguage(lang.code as 'en' | 'zh')}
                className={cn(
                  'relative flex items-center gap-4 p-4 rounded-xl border-2 transition-all',
                  'hover:scale-102 hover:shadow-md',
                  isSelected 
                    ? 'border-primary bg-primary/5 ring-2 ring-primary/20' 
                    : 'border-border hover:border-primary/50'
                )}
              >
                <span className="text-3xl">{lang.flag}</span>
                <div className="text-left">
                  <div className={cn(
                    'font-medium',
                    isSelected ? 'text-primary' : 'text-foreground'
                  )}>
                    {lang.nativeName}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {lang.name}
                  </div>
                </div>
                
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
