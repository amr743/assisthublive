import { useState, useCallback, createContext, useContext, ReactNode, useEffect } from 'react';

type Language = 'en' | 'zh';

// Translation keys - add more as needed
const translations: Record<Language, Record<string, string>> = {
  en: {
    // Navigation
    'nav.home': 'Home',
    'nav.startLiveCall': 'Start Live Call',
    'nav.monitor': 'Monitor',
    'nav.metricsDashboard': 'Metrics Dashboard',
    'nav.webRater': 'Web Rater',
    'nav.coachingHub': 'Coaching Hub',
    'nav.tickets': 'Tickets',
    'nav.myRequests': 'My Requests',
    'nav.auditHistory': 'Audit History',
    'nav.customerFeedback': 'Customer Feedback',
    'nav.knowledgeBase': 'Knowledge Base',
    'nav.51talkAssist': '51Talk Assist',
    'nav.adminDashboard': 'Admin Dashboard',
    'nav.roleOverview': 'Role Overview',
    'nav.planner': 'Planner',
    'nav.myDailyWorkflow': 'My Daily Workflow',
    'nav.systemSettings': 'System Settings',
    'nav.sharepointDatabase': 'SharePoint Database',
    
    // Common actions
    'action.save': 'Save',
    'action.cancel': 'Cancel',
    'action.delete': 'Delete',
    'action.edit': 'Edit',
    'action.create': 'Create',
    'action.submit': 'Submit',
    'action.confirm': 'Confirm',
    'action.close': 'Close',
    'action.search': 'Search',
    'action.filter': 'Filter',
    'action.export': 'Export',
    'action.import': 'Import',
    'action.upload': 'Upload',
    'action.download': 'Download',
    'action.view': 'View',
    'action.assign': 'Assign',
    'action.signOut': 'Sign Out',
    
    // Status
    'status.open': 'Open',
    'status.inProgress': 'In Progress',
    'status.resolved': 'Resolved',
    'status.closed': 'Closed',
    'status.pending': 'Pending',
    'status.completed': 'Completed',
    'status.active': 'Active',
    'status.inactive': 'Inactive',
    
    // Priority
    'priority.low': 'Low',
    'priority.medium': 'Medium',
    'priority.high': 'High',
    'priority.urgent': 'Urgent',
    
    // Common labels
    'label.name': 'Name',
    'label.email': 'Email',
    'label.phone': 'Phone',
    'label.date': 'Date',
    'label.time': 'Time',
    'label.status': 'Status',
    'label.priority': 'Priority',
    'label.type': 'Type',
    'label.description': 'Description',
    'label.remarks': 'Remarks',
    'label.team': 'Team',
    'label.role': 'Role',
    
    // Messages
    'message.success': 'Success',
    'message.error': 'Error',
    'message.loading': 'Loading...',
    'message.noData': 'No data available',
    'message.confirmDelete': 'Are you sure you want to delete this?',
  },
  zh: {
    // Navigation
    'nav.home': '首页',
    'nav.startLiveCall': '开始实时通话',
    'nav.monitor': '监控',
    'nav.metricsDashboard': '指标仪表板',
    'nav.webRater': '网络评分器',
    'nav.coachingHub': '辅导中心',
    'nav.tickets': '工单',
    'nav.myRequests': '我的请求',
    'nav.auditHistory': '审计历史',
    'nav.customerFeedback': '客户反馈',
    'nav.knowledgeBase': '知识库',
    'nav.51talkAssist': '51Talk助手',
    'nav.adminDashboard': '管理员仪表板',
    'nav.roleOverview': '角色概览',
    'nav.planner': '计划器',
    'nav.myDailyWorkflow': '我的日常工作流程',
    'nav.systemSettings': '系统设置',
    'nav.sharepointDatabase': 'SharePoint数据库',
    
    // Common actions
    'action.save': '保存',
    'action.cancel': '取消',
    'action.delete': '删除',
    'action.edit': '编辑',
    'action.create': '创建',
    'action.submit': '提交',
    'action.confirm': '确认',
    'action.close': '关闭',
    'action.search': '搜索',
    'action.filter': '筛选',
    'action.export': '导出',
    'action.import': '导入',
    'action.upload': '上传',
    'action.download': '下载',
    'action.view': '查看',
    'action.assign': '分配',
    'action.signOut': '退出登录',
    
    // Status
    'status.open': '开放',
    'status.inProgress': '进行中',
    'status.resolved': '已解决',
    'status.closed': '已关闭',
    'status.pending': '待处理',
    'status.completed': '已完成',
    'status.active': '活跃',
    'status.inactive': '非活跃',
    
    // Priority
    'priority.low': '低',
    'priority.medium': '中',
    'priority.high': '高',
    'priority.urgent': '紧急',
    
    // Common labels
    'label.name': '姓名',
    'label.email': '邮箱',
    'label.phone': '电话',
    'label.date': '日期',
    'label.time': '时间',
    'label.status': '状态',
    'label.priority': '优先级',
    'label.type': '类型',
    'label.description': '描述',
    'label.remarks': '备注',
    'label.team': '团队',
    'label.role': '角色',
    
    // Messages
    'message.success': '成功',
    'message.error': '错误',
    'message.loading': '加载中...',
    'message.noData': '暂无数据',
    'message.confirmDelete': '确定要删除吗？',
  }
};

interface TranslationContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, fallback?: string) => string;
}

const TranslationContext = createContext<TranslationContextType | null>(null);

export function TranslationProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('language');
    return (saved as Language) || 'en';
  });

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('language', lang);
  }, []);

  const t = useCallback((key: string, fallback?: string): string => {
    return translations[language][key] || fallback || key;
  }, [language]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = { language, setLanguage, t };

  return (
    <TranslationContext.Provider value={value}>
      {children}
    </TranslationContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(TranslationContext);
  if (!context) {
    throw new Error('useTranslation must be used within TranslationProvider');
  }
  return context;
}
