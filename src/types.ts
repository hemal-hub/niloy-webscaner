export type Lang = 'bn' | 'en';
export type Theme = 'light' | 'dark';
export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'pass';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type PaymentGatewayId = 'stripe' | 'sslcommerz' | 'bkash' | 'razorpay';
export type ActiveTab = 'overview' | 'scanner' | 'payments' | 'alerts' | 'projects' | 'agent';

export interface BilingualText {
  bn: string;
  en: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: BilingualText;
  avatar: string;
  initials: string;
}

export interface SecurityFinding {
  id: string;
  title: string;
  severity: Severity;
  category: string;
  owaspRef: string;
  description: string;
  remediation: string;
  codeSnippet?: string;
  source: 'headers' | 'code_static' | 'ai_audit';
  headerName?: string;
  detectedValue?: string;
}

export interface ScanReport {
  id: string;
  projectId: string;
  target: string;
  mode: 'url_headers' | 'code_audit' | 'combined';
  createdAt: string;
  score: number;
  grade: string;
  riskLevel: 'critical' | 'high' | 'medium' | 'low';
  summary: string;
  findings: SecurityFinding[];
  rawHeaders?: Record<string, string>;
  aiEnhanced: boolean;
  liveReached?: boolean;
  statusNote?: string;
}

export interface AlertItem {
  id: string;
  projectId: string;
  title: string;
  message: string;
  severity: Exclude<Severity, 'pass'>;
  category: string;
  timestamp: string;
  acknowledged: boolean;
  source: string;
  findingId?: string;
}

export interface AlertRule {
  id: string;
  label: BilingualText;
  description: BilingualText;
  enabled: boolean;
  threshold: string;
}

export interface RemediationTask {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Exclude<Severity, 'pass'>;
  assigneeId: string;
  dueDate: string;
  category: string;
  owaspRef?: string;
  createdAt: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  domain: string;
  environment: 'production' | 'staging';
  gateway: PaymentGatewayId;
  lastScanAt: string;
}

export interface PaymentChecklistItem {
  id: string;
  gateway: PaymentGatewayId | 'all';
  category: 'transport' | 'auth' | 'webhook' | 'data' | 'ops';
  title: BilingualText;
  description: BilingualText;
  critical: boolean;
  checked: boolean;
}

export interface PaymentCheckResult {
  id: string;
  label: BilingualText;
  status: 'pass' | 'fail' | 'warning';
  severity: Severity;
  detail: BilingualText;
  fixExample: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  error?: boolean;
}

export interface AppState {
  projects: ProjectItem[];
  activeProjectId: string;
  scans: ScanReport[];
  alerts: AlertItem[];
  alertRules: AlertRule[];
  tasks: RemediationTask[];
  paymentChecklist: PaymentChecklistItem[];
  chatMessages: ChatMessage[];
}
