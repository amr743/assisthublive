import { useState, createContext, useContext, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Globe } from 'lucide-react';

type Language = 'en' | 'zh';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const translations: Record<Language, Record<string, string>> = {
  en: {
    'home': 'Home',
    'start_live_call': 'Start Live Call',
    'monitor': 'Monitor',
    'metrics_dashboard': 'Metrics Dashboard',
    'web_rater': 'Web Rater',
    'coaching_hub': 'Coaching Hub',
    'tickets': 'Tickets',
    'my_requests': 'My Requests',
    'audit_history': 'Audit History',
    'customer_feedback': 'Customer Feedback',
    'knowledge_base': 'Knowledge Base',
    'assist': '51Talk Assist',
    'role_overview': 'Role Overview',
    'planner': 'Planner',
    'my_daily_workflow': 'My Daily Workflow',
    'system_settings': 'System Settings',
    'sharepoint': 'SharePoint Database',
    'search': 'Search...',
    'notifications': 'Notifications',
    'settings': 'Settings',
    'logout': 'Log Out',
  },
  zh: {
    'home': '首页',
    'start_live_call': '开始通话',
    'monitor': '监控',
    'metrics_dashboard': '指标仪表板',
    'web_rater': '网络评分器',
    'coaching_hub': '教练中心',
    'tickets': '工单',
    'my_requests': '我的请求',
    'audit_history': '审核历史',
    'customer_feedback': '客户反馈',
    'knowledge_base': '知识库',
    'assist': '51Talk助手',
    'role_overview': '角色概览',
    'planner': '计划器',
    'my_daily_workflow': '我的日常工作流程',
    'system_settings': '系统设置',
    'sharepoint': 'SharePoint数据库',
    'search': '搜索...',
    'notifications': '通知',
    'settings': '设置',
    'logout': '退出登录',
  },
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>('en');

  const t = (key: string): string => {
    return translations[language][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

export function LanguageToggle() {
  const { language, setLanguage } = useLanguage();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 w-8 px-0">
          <Globe className="h-4 w-4" />
          <span className="sr-only">Toggle language</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem 
          onClick={() => setLanguage('en')}
          className={language === 'en' ? 'bg-accent' : ''}
        >
          🇺🇸 English
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={() => setLanguage('zh')}
          className={language === 'zh' ? 'bg-accent' : ''}
        >
          🇨🇳 中文
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
