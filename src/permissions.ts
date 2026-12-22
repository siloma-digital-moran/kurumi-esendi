import { ModuleKey, RolePermissions, UserRole } from './types';

export const MODULES: { key: ModuleKey; label: string; description: string }[] = [
  { key: 'dashboard', label: 'Executive Panel', description: 'High-level firm overview and metrics' },
  { key: 'cases', label: 'Case Registries', description: 'Litigation and matter files' },
  { key: 'agreements', label: 'Agreements', description: 'Contracts, leases and deeds registry' },
  { key: 'clients', label: 'Clients', description: 'Client profiles and enrollment' },
  { key: 'documents', label: 'Document Vault', description: 'Filing, evidence and executed deeds' },
  { key: 'billing', label: 'Billing & Invoices', description: 'Fee notes, invoices and ledgers' },
  { key: 'calendar', label: 'Calendar', description: 'Hearings, meetings and office schedule' },
  { key: 'ai', label: 'AI Briefing', description: 'Generated case briefs and summaries' },
  { key: 'messenger', label: 'Team Messages', description: 'Internal secure messaging' },
  { key: 'memos', label: 'Memos & Circulars', description: 'Firm-wide notices and instructions' },
  { key: 'performance', label: 'Staff Performance', description: 'Task assignment and productivity board' },
  { key: 'leaves', label: 'Leave & Day-Offs', description: 'Staff leave petitions and approvals' },
  { key: 'audit', label: 'System Audit Logs', description: 'Security and activity trail' },
  { key: 'settings', label: 'Config & Rules', description: 'Workflow rules and firm configuration' },
  { key: 'staff', label: 'Staff & Access Control', description: 'Create staff, assign roles and module access' }
];

export const ROLES = Object.values(UserRole);

export const DEFAULT_ROLE_PERMISSIONS: RolePermissions = {
  SUPER_ADMIN: { dashboard: true, cases: true, agreements: true, clients: true, documents: true, billing: true, calendar: true, ai: true, messenger: true, memos: true, performance: true, leaves: true, audit: true, settings: true, staff: true },
  MANAGING_PARTNER: { dashboard: true, cases: true, agreements: true, clients: true, documents: true, billing: true, calendar: true, ai: true, messenger: true, memos: true, performance: true, leaves: true, audit: true, settings: true, staff: false },
  ADVOCATE: { dashboard: true, cases: true, agreements: true, clients: true, documents: true, billing: true, calendar: true, ai: true, messenger: true, memos: true, performance: true, leaves: true, audit: false, settings: false, staff: false },
  LAWYER: { dashboard: true, cases: true, agreements: true, clients: true, documents: true, billing: false, calendar: true, ai: true, messenger: true, memos: true, performance: true, leaves: true, audit: false, settings: false, staff: false },
  ACCOUNTANT: { dashboard: true, cases: false, agreements: false, clients: true, documents: true, billing: true, calendar: true, ai: false, messenger: true, memos: true, performance: true, leaves: true, audit: false, settings: false, staff: false },
  RECEPTIONIST: { dashboard: true, cases: false, agreements: false, clients: false, documents: false, billing: true, calendar: true, ai: false, messenger: true, memos: true, performance: true, leaves: true, audit: false, settings: false, staff: false },
  PARALEGAL: { dashboard: true, cases: true, agreements: true, clients: true, documents: true, billing: false, calendar: true, ai: true, messenger: true, memos: true, performance: true, leaves: true, audit: false, settings: false, staff: false },
  CLERK: { dashboard: true, cases: true, agreements: false, clients: true, documents: true, billing: false, calendar: true, ai: false, messenger: true, memos: true, performance: true, leaves: true, audit: false, settings: false, staff: false },
  CLIENT: { dashboard: true, cases: true, agreements: false, clients: false, documents: false, billing: true, calendar: false, ai: false, messenger: false, memos: false, performance: false, leaves: false, audit: false, settings: false, staff: false }
};

export function normalizeRolePermissions(input: any): RolePermissions {
  const next: RolePermissions = {};
  for (const role of ROLES) {
    next[role] = {
      ...DEFAULT_ROLE_PERMISSIONS[role],
      ...(input && typeof input[role] === 'object' ? input[role] : {})
    };
  }
  // Super Admin cannot be locked out of the control panel.
  for (const module of MODULES) next.SUPER_ADMIN[module.key] = true;
  return next;
}

export function canAccessModule(
  user: { role: UserRole; id?: string } | null,
  permissions: RolePermissions,
  module: ModuleKey
): boolean {
  if (!user) return false;
  if (user.role === UserRole.SUPER_ADMIN || user.id === 'usr_admin') return true;
  const row = permissions?.[user.role];
  if (!row) return DEFAULT_ROLE_PERMISSIONS[user.role]?.[module] ?? false;
  return row[module] !== false;
}
