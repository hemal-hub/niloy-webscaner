import { useState } from 'react';
import { LayoutGrid, List, Plus, Trash2 } from 'lucide-react';
import { COPY } from '../data/i18n';
import { TEAM_MEMBERS } from '../data/seedData';
import type {
  Lang,
  PaymentGatewayId,
  ProjectItem,
  RemediationTask,
  Severity,
  TaskStatus,
} from '../types';
import { MemberAvatar, SeverityText } from './StatusIndicator';

interface ProjectsBoardViewProps {
  lang: Lang;
  projects: ProjectItem[];
  activeProjectId: string;
  tasks: RemediationTask[];
  onSelectProject: (id: string) => void;
  onAddProject: (project: Omit<ProjectItem, 'id' | 'lastScanAt'>) => void;
  onAddTask: (task: Omit<RemediationTask, 'id' | 'createdAt'>) => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onDeleteTask: (taskId: string) => void;
}

const COLUMNS: TaskStatus[] = ['todo', 'in_progress', 'review', 'done'];

export function ProjectsBoardView({
  lang,
  projects,
  activeProjectId,
  tasks,
  onSelectProject,
  onAddProject,
  onAddTask,
  onUpdateTaskStatus,
  onDeleteTask,
}: ProjectsBoardViewProps) {
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [showProjectForm, setShowProjectForm] = useState(false);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<Exclude<Severity, 'pass'>>('high');
  const [newTaskAssignee, setNewTaskAssignee] = useState(TEAM_MEMBERS[0].id);
  const [newTaskDue, setNewTaskDue] = useState('2026-12-31');

  const [projName, setProjName] = useState('');
  const [projDomain, setProjDomain] = useState('https://');
  const [projGateway, setProjGateway] = useState<PaymentGatewayId>('sslcommerz');

  const projectTasks = tasks.filter((t) => t.projectId === activeProjectId);

  function handleTaskSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    onAddTask({
      projectId: activeProjectId,
      title: newTaskTitle.trim(),
      description: newTaskDesc.trim() || (lang === 'bn' ? 'সিকিউরিটি রিভিউ থেকে যুক্ত করা হয়েছে।' : 'Added from security remediation board.'),
      status: 'todo',
      priority: newTaskPriority,
      assigneeId: newTaskAssignee,
      dueDate: newTaskDue,
      category: 'Remediation',
    });
    setNewTaskTitle('');
    setNewTaskDesc('');
    setShowTaskForm(false);
  }

  function handleProjectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!projName.trim() || !projDomain.trim()) return;
    onAddProject({
      name: projName.trim(),
      domain: projDomain.trim(),
      environment: 'production',
      gateway: projGateway,
    });
    setProjName('');
    setProjDomain('https://');
    setShowProjectForm(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {lang === 'bn' ? 'প্রজেক্ট ও ফিক্স ম্যানেজমেন্ট' : 'Projects & Remediation Board'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'শনাক্তকৃত নিরাপত্তা সমস্যাগুলো টিম সদস্যদের দায়িত্ব দিন এবং সমাধানের অগ্রগতি ট্র্যাক করুন।'
              : 'Assign findings to engineers and track remediation from backlog to verified fix.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === 'board'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-50'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
              aria-label="Kanban Board"
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'bn' ? 'বোর্ড' : 'Board'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-50'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
              aria-label="List View"
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === 'bn' ? 'তালিকা' : 'List'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowProjectForm((s) => !s);
              setShowTaskForm(false);
            }}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {COPY.actions.addProject[lang]}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowTaskForm((s) => !s);
              setShowProjectForm(false);
            }}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {COPY.actions.addTask[lang]}
          </button>
        </div>
      </div>

      {/* Project Selector Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {projects.map((p) => {
          const active = p.id === activeProjectId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectProject(p.id)}
              className={`rounded-lg border px-3.5 py-2 text-left text-xs transition-colors ${
                active
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-blue-500 dark:bg-blue-600'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <span className="font-semibold">{p.name}</span>
              <span className={`ml-2 ${active ? 'text-slate-300 dark:text-blue-100' : 'text-slate-400'}`}>
                {p.gateway.toUpperCase()}
              </span>
            </button>
          );
        })}
      </div>

      {/* Inline New Project Form */}
      {showProjectForm && (
        <form onSubmit={handleProjectSubmit} className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
          <input
            type="text"
            required
            value={projName}
            onChange={(e) => setProjName(e.target.value)}
            placeholder={lang === 'bn' ? 'প্রজেক্টের নাম' : 'Project name'}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <input
            type="url"
            required
            value={projDomain}
            onChange={(e) => setProjDomain(e.target.value)}
            placeholder="https://mysite.com"
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <select
            value={projGateway}
            onChange={(e) => setProjGateway(e.target.value as PaymentGatewayId)}
            aria-label="Payment gateway"
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="sslcommerz">SSLCommerz</option>
            <option value="bkash">bKash</option>
            <option value="stripe">Stripe</option>
            <option value="razorpay">Razorpay</option>
          </select>
          <button
            type="submit"
            className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 dark:bg-blue-600"
          >
            {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Project'}
          </button>
        </form>
      )}

      {/* Inline New Task Form */}
      {showTaskForm && (
        <form onSubmit={handleTaskSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder={lang === 'bn' ? 'টাস্কের শিরোনাম' : 'Task title'}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 lg:col-span-2"
            />
            <select
              value={newTaskPriority}
              onChange={(e) => setNewTaskPriority(e.target.value as Exclude<Severity, 'pass'>)}
              aria-label="Priority"
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="critical">{COPY.severityLabel('critical', lang)}</option>
              <option value="high">{COPY.severityLabel('high', lang)}</option>
              <option value="medium">{COPY.severityLabel('medium', lang)}</option>
              <option value="low">{COPY.severityLabel('low', lang)}</option>
            </select>
            <select
              value={newTaskAssignee}
              onChange={(e) => setNewTaskAssignee(e.target.value)}
              aria-label="Assignee"
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {TEAM_MEMBERS.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={newTaskDesc}
              onChange={(e) => setNewTaskDesc(e.target.value)}
              placeholder={lang === 'bn' ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)' : 'Short description (optional)'}
              className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <input
              type="date"
              value={newTaskDue}
              onChange={(e) => setNewTaskDue(e.target.value)}
              aria-label="Due date"
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              className="h-10 shrink-0 whitespace-nowrap rounded-lg bg-slate-900 px-5 text-sm font-medium text-white hover:bg-slate-800 dark:bg-blue-600"
            >
              {lang === 'bn' ? 'টাস্ক যোগ করুন' : 'Create Task'}
            </button>
          </div>
        </form>
      )}

      {/* Board or List View */}
      {viewMode === 'board' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const colTasks = projectTasks.filter((t) => t.status === col);
            return (
              <section key={col} className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
                <div className="mb-3 flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {COPY.statusLabel(col, lang)}
                  </h2>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">{colTasks.length}</span>
                </div>

                <div className="space-y-3">
                  {colTasks.map((task) => {
                    const member = TEAM_MEMBERS.find((m) => m.id === task.assigneeId) ?? TEAM_MEMBERS[0];
                    return (
                      <article
                        key={task.id}
                        className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <SeverityText severity={task.priority} lang={lang} />
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            aria-label={`Delete ${task.title}`}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <h3 className="mt-2 text-sm font-medium leading-snug text-slate-900 dark:text-slate-100">
                          {task.title}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                          {task.description}
                        </p>

                        <div className="mt-3.5 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <MemberAvatar src={member.avatar} name={member.name} initials={member.initials} size="xs" />
                              <span className="truncate text-xs text-slate-600 dark:text-slate-300">{member.name}</span>
                            </div>
                            <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                              {task.dueDate.slice(5)}
                            </span>
                          </div>
                          <select
                            value={task.status}
                            aria-label={`Status for ${task.title}`}
                            onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as TaskStatus)}
                            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {COLUMNS.map((s) => (
                              <option key={s} value={s}>{COPY.statusLabel(s, lang)}</option>
                            ))}
                          </select>
                        </div>
                      </article>
                    );
                  })}
                  {colTasks.length === 0 && (
                    <p className="py-6 text-center text-xs text-slate-400">
                      {lang === 'bn' ? 'কোনো টাস্ক নেই' : 'No tasks'}
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3 font-medium">{lang === 'bn' ? 'টাস্ক' : 'Task'}</th>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'অগ্রাধিকার' : 'Priority'}</th>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'দায়িত্বপ্রাপ্ত' : 'Assignee'}</th>
                <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'তারিখ' : 'Due Date'}</th>
                <th className="px-5 py-3 text-right font-medium">{lang === 'bn' ? 'মুছুন' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {projectTasks.map((task) => {
                const member = TEAM_MEMBERS.find((m) => m.id === task.assigneeId) ?? TEAM_MEMBERS[0];
                return (
                  <tr key={task.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-slate-100">{task.title}</td>
                    <td className="px-4 py-3.5"><SeverityText severity={task.priority} lang={lang} /></td>
                    <td className="px-4 py-3.5">
                      <select
                        value={task.status}
                        aria-label={`Status for ${task.title}`}
                        onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as TaskStatus)}
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {COLUMNS.map((s) => (
                          <option key={s} value={s}>{COPY.statusLabel(s, lang)}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <MemberAvatar src={member.avatar} name={member.name} initials={member.initials} size="xs" />
                        <span className="text-xs text-slate-700 dark:text-slate-300">{member.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-500 tabular-nums">{task.dueDate}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        aria-label={`Delete ${task.title}`}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
