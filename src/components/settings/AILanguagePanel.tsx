import { Bot, Languages, Mic, FileText, Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { useUserSettings } from '@/hooks/useUserSettings';
import { useTranslation } from '@/hooks/useTranslation';

const aiLanguages = [
  { value: 'auto', labelKey: 'settings.autoDetect', icon: '🔄' },
  { value: 'eg-ar', labelKey: 'settings.egyptianArabic', icon: '🇪🇬' },
  { value: 'sa-ar', labelKey: 'settings.saudiArabic', icon: '🇸🇦' },
  { value: 'en', labelKey: 'settings.english', icon: '🇺🇸' },
];

export function AILanguagePanel() {
  const { settings, updateSingleSetting, saving } = useUserSettings();
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary" />
          <CardTitle>{t('settings.aiLanguage', 'AI Language')}</CardTitle>
        </div>
        <CardDescription>
          {t('settings.aiLanguageDescription', 'Configure AI transcription and analysis language')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Supported Languages Info */}
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            <div className="font-medium mb-2">Supported Languages for AI Analysis:</div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">🇪🇬 Egyptian Arabic</Badge>
              <Badge variant="secondary">🇸🇦 Saudi Arabic</Badge>
              <Badge variant="secondary">🇺🇸 English</Badge>
            </div>
            <p className="text-sm mt-2 text-muted-foreground">
              Auto-detect mode automatically identifies the spoken language based on colloquial expressions and grammar patterns.
            </p>
          </AlertDescription>
        </Alert>

        {/* Voice Analysis Language */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Mic className="h-4 w-4" />
            {t('settings.voiceAnalysis', 'Voice Analysis')}
          </Label>
          <Select 
            value={settings.ai_language} 
            onValueChange={(value) => updateSingleSetting('ai_language', value)}
            disabled={saving}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select language" />
            </SelectTrigger>
            <SelectContent>
              {aiLanguages.map((lang) => (
                <SelectItem key={lang.value} value={lang.value}>
                  <span className="mr-2">{lang.icon}</span>
                  {t(lang.labelKey, lang.value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Language used for call transcription and voice quality analysis
          </p>
        </div>

        {/* Text Processing Info */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            {t('settings.textProcessing', 'Text Processing')}
          </Label>
          <div className="p-3 bg-muted/50 rounded-lg text-sm">
            <p className="text-muted-foreground">
              Text processing uses the same language setting as voice analysis. The AI will:
            </p>
            <ul className="list-disc list-inside mt-2 space-y-1 text-muted-foreground">
              <li>Analyze call remarks in the selected language</li>
              <li>Generate quality scores based on language-specific SOP rules</li>
              <li>Provide coaching recommendations in the detected language</li>
            </ul>
          </div>
        </div>

        {/* Language Detection Details */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Languages className="h-4 w-4" />
            Auto-Detection Markers
          </Label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3 bg-muted/30 rounded-lg">
              <div className="font-medium text-sm mb-1">🇪🇬 Egyptian Arabic</div>
              <div className="text-xs text-muted-foreground">
                ايوه، عايز، كده، ماشي
              </div>
            </div>
            <div className="p-3 bg-muted/30 rounded-lg">
              <div className="font-medium text-sm mb-1">🇸🇦 Saudi Arabic</div>
              <div className="text-xs text-muted-foreground">
                ايش، وش، يلا، خلاص
              </div>
            </div>
            <div className="p-3 bg-muted/30 rounded-lg">
              <div className="font-medium text-sm mb-1">🇺🇸 English</div>
              <div className="text-xs text-muted-foreground">
                Standard English markers
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
