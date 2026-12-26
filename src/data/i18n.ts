import type { Lang, Severity, TaskStatus } from '../types';

export const COPY = {
  brand: { bn: 'সুরক্ষা', en: 'Shuraksha' },
  nav: {
    overview: { bn: 'ওভারভিউ', en: 'Overview' },
    scanner: { bn: 'স্ক্যানার ও রিপোর্ট', en: 'Scanner & Reports' },
    payments: { bn: 'পেমেন্ট গেটওয়ে', en: 'Payment Gateways' },
    alerts: { bn: 'অ্যালার্ট সেন্টার', en: 'Alert Center' },
    projects: { bn: 'প্রজেক্ট ও টাস্ক', en: 'Projects & Tasks' },
    agent: { bn: 'এআই সিকিউরিটি এজেন্ট', en: 'AI Security Agent' },
  },
  actions: {
    newScan: { bn: 'নতুন স্ক্যান', en: 'New Scan' },
    runHeaderScan: { bn: 'হেডার ও সিকিউরিটি স্ক্যান', en: 'Scan URL Headers' },
    runAiAudit: { bn: 'AI ডিপ অডিট রিপোর্ট', en: 'Run AI Deep Audit' },
    createTask: { bn: 'টাস্ক তৈরি করুন', en: 'Create Task' },
    exportCsv: { bn: 'CSV ডাউনলোড', en: 'Export CSV' },
    exportJson: { bn: 'JSON রিপোর্ট', en: 'Export JSON' },
    verifyCode: { bn: 'কোড যাচাই করুন', en: 'Verify Code' },
    loadVulnerable: { bn: 'ঝুঁকিপূর্ণ নমুনা', en: 'Risky Sample' },
    loadSecure: { bn: 'নিরাপদ নমুনা', en: 'Secure Sample' },
    acknowledge: { bn: 'দেখা হয়েছে', en: 'Acknowledge' },
    ackAll: { bn: 'সবগুলো দেখা হিসেবে চিহ্নিত করুন', en: 'Mark all read' },
    addProject: { bn: 'নতুন প্রজেক্ট', en: 'Add Project' },
    addTask: { bn: 'নতুন টাস্ক', en: 'Add Task' },
    send: { bn: 'পাঠান', en: 'Send' },
    clearChat: { bn: 'চ্যাট মুছুন', en: 'Clear' },
  },
  severityLabel: (sev: Severity, lang: Lang): string => {
    const map: Record<Severity, { bn: string; en: string }> = {
      critical: { bn: 'গুরুতর', en: 'Critical' },
      high: { bn: 'উচ্চ', en: 'High' },
      medium: { bn: 'মাঝারি', en: 'Medium' },
      low: { bn: 'নিম্ন', en: 'Low' },
      pass: { bn: 'সুরক্ষিত', en: 'Passed' },
    };
    return map[sev][lang];
  },
  statusLabel: (status: TaskStatus, lang: Lang): string => {
    const map: Record<TaskStatus, { bn: string; en: string }> = {
      todo: { bn: 'বাকি আছে', en: 'To Do' },
      in_progress: { bn: 'চলছে', en: 'In Progress' },
      review: { bn: 'যাচাই চলছে', en: 'In Review' },
      done: { bn: 'সমাধান হয়েছে', en: 'Resolved' },
    };
    return map[status][lang];
  },
};
