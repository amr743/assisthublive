export type UserRole = 'agent' | 'team_leader' | 'manager';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  teamId?: string;
}

export interface Agent extends User {
  role: 'agent';
  performanceScore: number;
  callsHandled: number;
  avgHandleTime: number;
  customerSatisfaction: number;
  referralScore: number;
}

export interface Team {
  id: string;
  name: string;
  leaderId: string;
  agentIds: string[];
}

export interface CallTranscript {
  id: string;
  agentId: string;
  customerId: string;
  customerName: string;
  duration: number;
  timestamp: string;
  transcript: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  referralScore: number;
  careAnalysis: CAREAnalysis;
  status: 'pending' | 'reviewed' | 'flagged';
}

export interface CAREAnalysis {
  compassion: number;
  accountability: number;
  resolution: number;
  empathy: number;
  overallScore: number;
  recommendations: string[];
}

export interface Task {
  id: string;
  title: string;
  description: string;
  assigneeId: string;
  assignerId: string;
  status: 'todo' | 'in_progress' | 'completed';
  priority: 'low' | 'medium' | 'high';
  dueDate: string;
  createdAt: string;
}

export interface PerformanceMetric {
  id: string;
  agentId: string;
  date: string;
  callsHandled: number;
  avgHandleTime: number;
  firstCallResolution: number;
  customerSatisfaction: number;
  referralScore: number;
  careScore: number;
}

// Mock Users
export const mockUsers: User[] = [
  { id: 'u1', name: 'Sarah Johnson', email: 'sarah@callcenter.com', role: 'manager' },
  { id: 'u2', name: 'Michael Chen', email: 'michael@callcenter.com', role: 'team_leader', teamId: 't1' },
  { id: 'u3', name: 'Emily Davis', email: 'emily@callcenter.com', role: 'team_leader', teamId: 't2' },
  { id: 'u4', name: 'James Wilson', email: 'james@callcenter.com', role: 'agent', teamId: 't1' },
  { id: 'u5', name: 'Maria Garcia', email: 'maria@callcenter.com', role: 'agent', teamId: 't1' },
  { id: 'u6', name: 'David Brown', email: 'david@callcenter.com', role: 'agent', teamId: 't1' },
  { id: 'u7', name: 'Lisa Anderson', email: 'lisa@callcenter.com', role: 'agent', teamId: 't2' },
  { id: 'u8', name: 'Robert Taylor', email: 'robert@callcenter.com', role: 'agent', teamId: 't2' },
];

export const mockAgents: Agent[] = [
  { id: 'u4', name: 'James Wilson', email: 'james@callcenter.com', role: 'agent', teamId: 't1', performanceScore: 87, callsHandled: 156, avgHandleTime: 4.2, customerSatisfaction: 4.5, referralScore: 72 },
  { id: 'u5', name: 'Maria Garcia', email: 'maria@callcenter.com', role: 'agent', teamId: 't1', performanceScore: 92, callsHandled: 189, avgHandleTime: 3.8, customerSatisfaction: 4.8, referralScore: 85 },
  { id: 'u6', name: 'David Brown', email: 'david@callcenter.com', role: 'agent', teamId: 't1', performanceScore: 78, callsHandled: 134, avgHandleTime: 5.1, customerSatisfaction: 4.1, referralScore: 58 },
  { id: 'u7', name: 'Lisa Anderson', email: 'lisa@callcenter.com', role: 'agent', teamId: 't2', performanceScore: 95, callsHandled: 201, avgHandleTime: 3.5, customerSatisfaction: 4.9, referralScore: 91 },
  { id: 'u8', name: 'Robert Taylor', email: 'robert@callcenter.com', role: 'agent', teamId: 't2', performanceScore: 82, callsHandled: 145, avgHandleTime: 4.6, customerSatisfaction: 4.3, referralScore: 67 },
];

export const mockTeams: Team[] = [
  { id: 't1', name: 'Alpha Team', leaderId: 'u2', agentIds: ['u4', 'u5', 'u6'] },
  { id: 't2', name: 'Beta Team', leaderId: 'u3', agentIds: ['u7', 'u8'] },
];

export const mockCallTranscripts: CallTranscript[] = [
  {
    id: 'c1',
    agentId: 'u4',
    customerId: 'cust1',
    customerName: 'John Smith',
    duration: 245,
    timestamp: '2024-01-15T10:30:00Z',
    transcript: "Agent: Good morning, thank you for calling. How may I help you today?\n\nCustomer: Hi, I'm having trouble with my account login. It keeps saying my password is incorrect.\n\nAgent: I'm sorry to hear that. Let me help you resolve this right away. Can you please verify your email address for me?\n\nCustomer: Sure, it's john.smith@email.com\n\nAgent: Thank you, John. I can see your account here. I'll send a password reset link to your email. You should receive it within the next few minutes.\n\nCustomer: That would be great, thank you.\n\nAgent: Is there anything else I can help you with today?\n\nCustomer: No, that's all. Thank you for your help!\n\nAgent: You're welcome! Have a great day!",
    sentiment: 'positive',
    referralScore: 78,
    careAnalysis: {
      compassion: 85,
      accountability: 90,
      resolution: 95,
      empathy: 88,
      overallScore: 89,
      recommendations: ['Great resolution time', 'Consider offering additional services']
    },
    status: 'reviewed'
  },
  {
    id: 'c2',
    agentId: 'u5',
    customerId: 'cust2',
    customerName: 'Emma Wilson',
    duration: 480,
    timestamp: '2024-01-15T11:15:00Z',
    transcript: "Agent: Hello, this is Maria speaking. How can I assist you?\n\nCustomer: I'm really frustrated. I've been charged twice for my subscription this month.\n\nAgent: I completely understand your frustration, and I sincerely apologize for this inconvenience. Let me look into this for you immediately.\n\nCustomer: This is the second time this has happened.\n\nAgent: I see that in your account history, and I'm truly sorry for the repeated issue. I'm going to process a refund for you right now and also add a credit to your account as a gesture of apology. Additionally, I'll flag this to our billing team to ensure it doesn't happen again.\n\nCustomer: Okay, thank you. I appreciate that.\n\nAgent: The refund has been processed and should appear in 3-5 business days. Is there anything else I can help you with today?\n\nCustomer: No, that's all. Thanks for taking care of it quickly.\n\nAgent: Thank you for your patience, Emma. We value you as a customer!",
    sentiment: 'positive',
    referralScore: 92,
    careAnalysis: {
      compassion: 95,
      accountability: 98,
      resolution: 92,
      empathy: 96,
      overallScore: 95,
      recommendations: ['Excellent handling of complaint', 'Proactive compensation offered']
    },
    status: 'reviewed'
  },
  {
    id: 'c3',
    agentId: 'u6',
    customerId: 'cust3',
    customerName: 'Mike Johnson',
    duration: 720,
    timestamp: '2024-01-15T14:00:00Z',
    transcript: "Agent: Thank you for calling, how can I help?\n\nCustomer: I need to cancel my service. The quality has been terrible lately.\n\nAgent: I understand. Can I ask what issues you've been experiencing?\n\nCustomer: Constant outages and slow speeds. I've called three times and nothing has been fixed.\n\nAgent: Let me check your account... I see the previous tickets. I can offer you a discounted rate if you'd like to stay.\n\nCustomer: I don't think so. I've had enough.\n\nAgent: I understand. Let me process that cancellation for you. It will be effective at the end of your billing cycle.\n\nCustomer: Fine. Thanks.\n\nAgent: Is there anything else?\n\nCustomer: No.",
    sentiment: 'negative',
    referralScore: 35,
    careAnalysis: {
      compassion: 55,
      accountability: 50,
      resolution: 60,
      empathy: 45,
      overallScore: 52,
      recommendations: [
        'Show more empathy for customer frustrations',
        'Acknowledge past issues more thoroughly',
        'Offer more concrete solutions before cancellation',
        'Follow up on previous unresolved tickets'
      ]
    },
    status: 'flagged'
  },
  {
    id: 'c4',
    agentId: 'u7',
    customerId: 'cust4',
    customerName: 'Sarah Lee',
    duration: 320,
    timestamp: '2024-01-15T15:30:00Z',
    transcript: "Agent: Good afternoon! This is Lisa. How may I brighten your day?\n\nCustomer: Hi Lisa! I'm interested in upgrading my plan.\n\nAgent: Wonderful! I'd be happy to help you explore our options. What features are most important to you?\n\nCustomer: More data and maybe some international calling.\n\nAgent: Perfect! Based on your current usage, I'd recommend our Premium Plus plan. It includes unlimited data and 500 international minutes to over 50 countries. Plus, as a valued customer, I can offer you the first two months at a 20% discount.\n\nCustomer: That sounds great! Let's do it.\n\nAgent: Excellent choice! I've upgraded your plan effective immediately. You'll receive a confirmation email shortly. Is there anything else I can help with?\n\nCustomer: No, this was so easy! Thank you, Lisa!\n\nAgent: My pleasure! Thank you for choosing us. Have a fantastic day!",
    sentiment: 'positive',
    referralScore: 96,
    careAnalysis: {
      compassion: 92,
      accountability: 95,
      resolution: 98,
      empathy: 94,
      overallScore: 95,
      recommendations: ['Outstanding upselling technique', 'Excellent customer engagement']
    },
    status: 'reviewed'
  }
];

export const mockTasks: Task[] = [
  { id: 'task1', title: 'Review Q4 call metrics', description: 'Analyze call handling times and customer satisfaction scores for Q4', assigneeId: 'u2', assignerId: 'u1', status: 'in_progress', priority: 'high', dueDate: '2024-01-20', createdAt: '2024-01-10' },
  { id: 'task2', title: 'Complete coaching session', description: 'One-on-one coaching session with team lead', assigneeId: 'u4', assignerId: 'u2', status: 'todo', priority: 'medium', dueDate: '2024-01-18', createdAt: '2024-01-12' },
  { id: 'task3', title: 'Update call scripts', description: 'Review and update customer service scripts for new products', assigneeId: 'u5', assignerId: 'u2', status: 'completed', priority: 'medium', dueDate: '2024-01-15', createdAt: '2024-01-08' },
  { id: 'task4', title: 'Attend CARE training', description: 'Complete the advanced CARE framework training module', assigneeId: 'u6', assignerId: 'u2', status: 'todo', priority: 'high', dueDate: '2024-01-22', createdAt: '2024-01-14' },
  { id: 'task5', title: 'Team performance review', description: 'Conduct monthly performance reviews for all team members', assigneeId: 'u3', assignerId: 'u1', status: 'in_progress', priority: 'high', dueDate: '2024-01-25', createdAt: '2024-01-05' },
];

export const mockPerformanceMetrics: PerformanceMetric[] = [
  { id: 'pm1', agentId: 'u4', date: '2024-01-15', callsHandled: 28, avgHandleTime: 4.1, firstCallResolution: 82, customerSatisfaction: 4.4, referralScore: 71, careScore: 85 },
  { id: 'pm2', agentId: 'u4', date: '2024-01-14', callsHandled: 32, avgHandleTime: 4.3, firstCallResolution: 78, customerSatisfaction: 4.5, referralScore: 73, careScore: 87 },
  { id: 'pm3', agentId: 'u5', date: '2024-01-15', callsHandled: 35, avgHandleTime: 3.7, firstCallResolution: 91, customerSatisfaction: 4.8, referralScore: 88, careScore: 93 },
  { id: 'pm4', agentId: 'u5', date: '2024-01-14', callsHandled: 38, avgHandleTime: 3.9, firstCallResolution: 89, customerSatisfaction: 4.7, referralScore: 86, careScore: 91 },
  { id: 'pm5', agentId: 'u6', date: '2024-01-15', callsHandled: 24, avgHandleTime: 5.2, firstCallResolution: 72, customerSatisfaction: 4.0, referralScore: 55, careScore: 74 },
  { id: 'pm6', agentId: 'u7', date: '2024-01-15', callsHandled: 40, avgHandleTime: 3.4, firstCallResolution: 94, customerSatisfaction: 4.9, referralScore: 93, careScore: 96 },
  { id: 'pm7', agentId: 'u8', date: '2024-01-15', callsHandled: 30, avgHandleTime: 4.5, firstCallResolution: 80, customerSatisfaction: 4.2, referralScore: 65, careScore: 81 },
];

// Helper function to get current user (simulated)
export const getCurrentUser = (): User => {
  const savedRole = localStorage.getItem('userRole') as UserRole || 'agent';
  const userMap: Record<UserRole, User> = {
    manager: mockUsers[0],
    team_leader: mockUsers[1],
    agent: mockUsers[3]
  };
  return userMap[savedRole];
};

export const setCurrentUserRole = (role: UserRole) => {
  localStorage.setItem('userRole', role);
};
