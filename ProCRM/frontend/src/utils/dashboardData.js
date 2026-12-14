import {
  BarChart3,
  CalendarCheck2,
  ContactRound,
  LayoutDashboard,
  ListTodo,
  Settings2,
  UserRound,
  UsersRound,
} from 'lucide-react'

export const navigationGroups = [
  {
    label: 'Workspace',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'leads', label: 'Leads', icon: UsersRound, badge: '12' },
      { id: 'customers', label: 'Customers', icon: UserRound },
      { id: 'contacts', label: 'Contacts', icon: ContactRound },
      { id: 'tasks', label: 'Tasks', icon: ListTodo },
      { id: 'follow-ups', label: 'Follow-ups', icon: CalendarCheck2, badge: '4' },
    ],
  },
  {
    label: 'Insights',
    items: [{ id: 'reports', label: 'Reports', icon: BarChart3 }],
  },
  {
    label: 'Manage',
    items: [{ id: 'settings', label: 'Settings', icon: Settings2 }],
  },
]

export const navigationItems = navigationGroups.flatMap((group) => group.items)

export const stats = [
  {
    label: 'Total leads',
    value: '2,847',
    change: '12.8%',
    comparison: 'vs. last month',
    icon: UsersRound,
    tone: 'blue',
  },
  {
    label: 'Total customers',
    value: '1,482',
    change: '8.2%',
    comparison: 'vs. last month',
    icon: UserRound,
    tone: 'violet',
  },
  {
    label: 'Active deals',
    value: '284',
    change: '5.4%',
    comparison: 'vs. last month',
    icon: BarChart3,
    tone: 'amber',
  },
  {
    label: 'Total revenue',
    value: '$84,254',
    change: '14.6%',
    comparison: 'vs. last month',
    icon: CalendarCheck2,
    tone: 'green',
  },
]

export const salesSeries = [
  { month: 'Jan', revenue: 32, target: 27 },
  { month: 'Feb', revenue: 39, target: 34 },
  { month: 'Mar', revenue: 35, target: 37 },
  { month: 'Apr', revenue: 52, target: 42 },
  { month: 'May', revenue: 47, target: 45 },
  { month: 'Jun', revenue: 59, target: 51 },
  { month: 'Jul', revenue: 54, target: 56 },
  { month: 'Aug', revenue: 67, target: 61 },
  { month: 'Sep', revenue: 62, target: 64 },
  { month: 'Oct', revenue: 78, target: 70 },
  { month: 'Nov', revenue: 72, target: 74 },
  { month: 'Dec', revenue: 91, target: 82 },
]

export const leadStages = [
  { label: 'New leads', count: '2,847', width: 100, tone: 'blue' },
  { label: 'Contacted', count: '1,946', width: 72, tone: 'cyan' },
  { label: 'Qualified', count: '1,086', width: 51, tone: 'violet' },
  { label: 'Proposal sent', count: '462', width: 33, tone: 'amber' },
  { label: 'Converted', count: '218', width: 22, tone: 'green' },
]

export const weeklyActivity = [
  { day: 'Mon', calls: 44, meetings: 24 },
  { day: 'Tue', calls: 62, meetings: 36 },
  { day: 'Wed', calls: 50, meetings: 42 },
  { day: 'Thu', calls: 78, meetings: 45 },
  { day: 'Fri', calls: 66, meetings: 31 },
  { day: 'Sat', calls: 35, meetings: 18 },
  { day: 'Sun', calls: 26, meetings: 14 },
]

export const recentLeads = [
  {
    name: 'Olivia Rhye',
    initials: 'OR',
    color: 'rose',
    company: 'Layers',
    email: 'olivia@layers.com',
    status: 'Qualified',
    assignee: 'Alex Morgan',
    assigneeInitials: 'AM',
    date: 'Dec 02, 2026',
  },
  {
    name: 'Phoenix Baker',
    initials: 'PB',
    color: 'purple',
    company: 'Catalog',
    email: 'phoenix@catalog.com',
    status: 'Contacted',
    assignee: 'Jordan Lee',
    assigneeInitials: 'JL',
    date: 'Dec 01, 2026',
  },
  {
    name: 'Lana Steiner',
    initials: 'LS',
    color: 'blue',
    company: 'Circooles',
    email: 'lana@circooles.com',
    status: 'Proposal sent',
    assignee: 'Alex Morgan',
    assigneeInitials: 'AM',
    date: 'Nov 30, 2026',
  },
  {
    name: 'Demi Wilkinson',
    initials: 'DW',
    color: 'amber',
    company: 'Command+R',
    email: 'demi@commandr.com',
    status: 'New',
    assignee: 'Sam Rivera',
    assigneeInitials: 'SR',
    date: 'Nov 29, 2026',
  },
  {
    name: 'Candice Wu',
    initials: 'CW',
    color: 'green',
    company: 'Sisyphus',
    email: 'candice@sisyphus.com',
    status: 'Converted',
    assignee: 'Jordan Lee',
    assigneeInitials: 'JL',
    date: 'Nov 28, 2026',
  },
  {
    name: 'Natali Craig',
    initials: 'NC',
    color: 'cyan',
    company: 'Quotient',
    email: 'natali@quotient.com',
    status: 'Contacted',
    assignee: 'Sam Rivera',
    assigneeInitials: 'SR',
    date: 'Nov 27, 2026',
  },
]

export const followUps = [
  {
    name: 'Olivia Rhye',
    company: 'Layers',
    initials: 'OR',
    color: 'rose',
    date: 'Today, 2:30 PM',
    priority: 'High',
  },
  {
    name: 'Phoenix Baker',
    company: 'Catalog',
    initials: 'PB',
    color: 'purple',
    date: 'Today, 4:00 PM',
    priority: 'Medium',
  },
  {
    name: 'Lana Steiner',
    company: 'Circooles',
    initials: 'LS',
    color: 'blue',
    date: 'Tomorrow, 10:00 AM',
    priority: 'High',
  },
  {
    name: 'Candice Wu',
    company: 'Sisyphus',
    initials: 'CW',
    color: 'green',
    date: 'Thu, Dec 05 · 1:15 PM',
    priority: 'Low',
  },
]
