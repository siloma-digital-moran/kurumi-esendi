import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  KeyRound,
  Plus,
  Power,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import { ModuleKey, RolePermissions, User, UserRole } from '../types';
import {
  MODULES,
  ROLES,
  normalizeRolePermissions,
  DEFAULT_ROLE_PERMISSIONS
} from '../permissions';

type Notice = { type: 'success' | 'error'; message: string };

type Props = {
  currentUser: User;
  users: User[];
  onUsersChanged?: () => void | Promise<void>;
  onPermissionsChange?: (permissions: RolePermissions) => void;
};

const formatRole = (role: string) => role.replaceAll('_', ' ');

const StaffAccessManager: React.FC<Props> = ({
  currentUser,
  users,
  onUsersChanged,
  onPermissionsChange
}) => {
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: UserRole.LAWYER as UserRole,
    phone: '',
    department: '',
    password: ''
  });
  const [staffSearch, setStaffSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({});
  const [permissions, setPermissions] = useState<RolePermissions>(DEFAULT_ROLE_PERMISSIONS);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingPermissions, setSavingPermissions] = useState(false);
  const [loadingPermissions, setLoadingPermissions] = useState(true);

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    'x-user-id': currentUser.id
  });

  const request = async (url: string, init: RequestInit = {}) => {
    const res = await fetch(url, {
      ...init,
      headers: { ...authHeaders(), ...(init.headers || {}) }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'The request could not be completed.');
    return data;
  };

  const loadPermissions = async () => {
    try {
      const data = await request('/api/role-permissions');
      const normalized = normalizeRolePermissions(data);
      setPermissions(normalized);
      onPermissionsChange?.(normalized);
    } catch (err: any) {
      setNotice({ type: 'error', message: err.message || 'Unable to load role permissions.' });
    } finally {
      setLoadingPermissions(false);
    }
  };

  useEffect(() => {
    loadPermissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id]);

  const filteredStaff = useMemo(() => {
    const query = staffSearch.trim().toLowerCase();
    return users.filter((user) => {
      const matchesRole = roleFilter === 'ALL' || user.role === roleFilter;
      const matchesQuery =
        !query ||
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        user.role.toLowerCase().includes(query) ||
        (user.phone || '').toLowerCase().includes(query) ||
        (user.department || '').toLowerCase().includes(query);
      return matchesRole && matchesQuery;
    });
  }, [users, staffSearch, roleFilter]);

  const showNotice = (next: Notice) => {
    setNotice(next);
    window.setTimeout(() => setNotice(null), 5000);
  };

  const handleCreateStaff = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || form.password.length < 6) {
      showNotice({ type: 'error', message: 'Name, email and an initial password of at least 6 characters are required.' });
      return;
    }
    setBusy(true);
    try {
      await request('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          email: form.email.trim().toLowerCase()
        })
      });
      setForm({ name: '', email: '', role: UserRole.LAWYER, phone: '', department: '', password: '' });
      showNotice({ type: 'success', message: 'Staff account created. Share the initial password securely.' });
      await onUsersChanged?.();
    } catch (err: any) {
      showNotice({ type: 'error', message: err.message || 'Unable to create staff account.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateRole = async (userId: string, role: UserRole) => {
    setBusy(true);
    try {
      await request(`/api/users/${userId}`, {
        method: 'PUT',
        body: JSON.stringify({ role })
      });
      showNotice({ type: 'success', message: 'Staff role updated.' });
      await onUsersChanged?.();
    } catch (err: any) {
      showNotice({ type: 'error', message: err.message || 'Unable to update role.' });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (user: User) => {
    const nextStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (
      nextStatus === 'INACTIVE' &&
      !window.confirm(`Disconnect ${user.name}? They will immediately lose access to the system.`)
    ) {
      return;
    }
    setBusy(true);
    try {
      await request(`/api/users/${user.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus })
      });
      showNotice({
        type: 'success',
        message: nextStatus === 'INACTIVE' ? `${user.name} has been disconnected.` : `${user.name} has been reconnected.`
      });
      await onUsersChanged?.();
    } catch (err: any) {
      showNotice({ type: 'error', message: err.message || 'Unable to change account status.' });
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (user: User) => {
    const password = passwordDrafts[user.id] || '';
    if (password.length < 6) {
      showNotice({ type: 'error', message: 'New password must be at least 6 characters.' });
      return;
    }
    setBusy(true);
    try {
      await request(`/api/users/${user.id}`, {
        method: 'PUT',
        body: JSON.stringify({ password })
      });
      setPasswordDrafts((prev) => ({ ...prev, [user.id]: '' }));
      showNotice({ type: 'success', message: `Password updated for ${user.name}.` });
      await onUsersChanged?.();
    } catch (err: any) {
      showNotice({ type: 'error', message: err.message || 'Unable to update password.' });
    } finally {
      setBusy(false);
    }
  };

  const togglePermission = (role: UserRole, module: ModuleKey) => {
    if (role === UserRole.SUPER_ADMIN) return;
    setPermissions((prev) => ({
      ...prev,
      [role]: { ...prev[role], [module]: !prev[role][module] }
    }));
  };

  const handleSavePermissions = async () => {
    setSavingPermissions(true);
    try {
      const data = await request('/api/role-permissions', {
        method: 'PUT',
        body: JSON.stringify({ rolePermissions: permissions })
      });
      const normalized = normalizeRolePermissions(data);
      setPermissions(normalized);
      onPermissionsChange?.(normalized);
      showNotice({ type: 'success', message: 'Module access matrix saved. Role navigation updated.' });
    } catch (err: any) {
      showNotice({ type: 'error', message: err.message || 'Unable to save module access matrix.' });
    } finally {
      setSavingPermissions(false);
    }
  };

  const activeCount = users.filter((user) => user.status === 'ACTIVE').length;
  const inactiveCount = users.length - activeCount;

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-brand-blue">
            <ShieldCheck className="w-5 h-5 text-brand-gold" />
            <h2 className="font-display font-bold text-xl">Staff & Access Control</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Create staff accounts, assign roles, disconnect access, set initial passwords and define which modules each role may open.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono uppercase text-slate-500">
          <span className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">{activeCount} active</span>
          <span className="px-2 py-1 rounded bg-red-50 text-red-700 border border-red-200">{inactiveCount} disconnected</span>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {notice.type === 'success' ? <Check className="w-4 h-4 mt-0.5" /> : <AlertTriangle className="w-4 h-4 mt-0.5" />}
          <span>{notice.message}</span>
          <button onClick={() => setNotice(null)} className="ml-auto opacity-60 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Create staff */}
        <form onSubmit={handleCreateStaff} className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-bold text-brand-blue">Add New Staff Member</h3>
              <p className="text-[11px] text-slate-500">The initial password is stored securely and is not shown again.</p>
            </div>
            <UserPlus className="w-5 h-5 text-brand-gold" />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">
              Full name
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Jane Wanjiku"
                className="mt-1 w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold"
              />
            </label>
            <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">
              Work email
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="name@kurumiesendi.com"
                className="mt-1 w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold"
              />
            </label>
            <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">
              Role
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                className="mt-1 w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold"
              >
                {ROLES.filter((role) => role !== UserRole.CLIENT).map((role) => (
                  <option key={role} value={role}>{formatRole(role)}</option>
                ))}
              </select>
            </label>
            <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">
              Phone
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+254 ..."
                className="mt-1 w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold"
              />
            </label>
            <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">
              Department
              <input
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="Legal & Litigation"
                className="mt-1 w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold"
              />
            </label>
            <label className="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">
              Initial password
              <input
                required
                type="password"
                minLength={6}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="At least 6 characters"
                className="mt-1 w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-lg bg-brand-blue hover:bg-slate-800 text-brand-gold text-xs font-bold uppercase tracking-wide transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            {busy ? 'Saving...' : 'Create Staff Account'}
          </button>
        </form>

        {/* Staff directory */}
        <div className="lg:col-span-7 bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-brand-blue">Staff Directory</h3>
              <p className="text-[11px] text-slate-500">Assign roles, reset passwords and disconnect accounts.</p>
            </div>
            <Users className="w-5 h-5 text-brand-gold" />
          </div>

          <div className="grid sm:grid-cols-[1fr_150px] gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                placeholder="Search staff..."
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-brand-gold"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'ALL' | UserRole)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-brand-gold"
            >
              <option value="ALL">All roles</option>
              {ROLES.map((role) => (
                <option key={role} value={role}>{formatRole(role)}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2 max-h-[470px] overflow-y-auto pr-1">
            {filteredStaff.length === 0 && (
              <p className="text-xs text-slate-400 italic text-center py-8">No staff match the current filters.</p>
            )}
            {filteredStaff.map((user) => {
              const isSelf = user.id === currentUser.id;
              const password = passwordDrafts[user.id] || '';
              return (
                <div key={user.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-brand-blue text-brand-gold font-bold text-xs flex items-center justify-center shrink-0">
                        {user.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-brand-blue truncate">{user.name}{isSelf && ' (You)'}</p>
                        <p className="text-[10px] text-slate-500 truncate">{user.email}</p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[9px] font-mono uppercase border ${
                        user.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {user.status === 'ACTIVE' ? 'Connected' : 'Disconnected'}
                    </span>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2">
                    <label className="block text-[9px] uppercase tracking-wider font-semibold text-slate-500">
                      Assigned role
                      <select
                        value={user.role}
                        disabled={busy || isSelf}
                        onChange={(e) => handleUpdateRole(user.id, e.target.value as UserRole)}
                        className="mt-1 w-full px-2 py-1.5 bg-white border border-slate-200 rounded text-[11px] text-slate-800 focus:outline-none focus:border-brand-gold disabled:opacity-60"
                      >
                        {ROLES.filter((role) => role !== UserRole.CLIENT || user.role === UserRole.CLIENT).map((role) => (
                          <option key={role} value={role}>{formatRole(role)}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[9px] uppercase tracking-wider font-semibold text-slate-500">
                      Set new password
                      <div className="mt-1 flex gap-1.5">
                        <div className="relative flex-1">
                          <KeyRound className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                          <input
                            type="password"
                            value={password}
                            onChange={(e) => setPasswordDrafts((prev) => ({ ...prev, [user.id]: e.target.value }))}
                            placeholder="Min. 6 characters"
                            className="w-full pl-7 pr-2 py-1.5 bg-white border border-slate-200 rounded text-[11px] focus:outline-none focus:border-brand-gold"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={busy || password.length < 6}
                          onClick={() => handleResetPassword(user)}
                          className="px-2.5 py-1.5 rounded bg-brand-blue text-brand-gold text-[10px] font-bold uppercase disabled:opacity-40"
                        >
                          Set
                        </button>
                      </div>
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busy || isSelf}
                      onClick={() => handleToggleStatus(user)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-[10px] font-bold uppercase border transition-colors disabled:opacity-40 ${
                        user.status === 'ACTIVE'
                          ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      {user.status === 'ACTIVE' ? 'Disconnect' : 'Reconnect'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Role-to-module access matrix */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-brand-gold" />
              <h3 className="font-display font-bold text-brand-blue">Role Module Access Matrix</h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Toggle a module on or off for each role. Changes control which sections appear in that role's navigation.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadPermissions}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-slate-600 text-[11px] font-semibold hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload
            </button>
            <button
              type="button"
              disabled={savingPermissions || loadingPermissions}
              onClick={handleSavePermissions}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-blue hover:bg-slate-800 text-brand-gold text-[11px] font-bold uppercase disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {savingPermissions ? 'Saving...' : 'Save Access Matrix'}
            </button>
          </div>
        </div>

        {loadingPermissions ? (
          <p className="text-xs text-slate-400 py-8 text-center">Loading module access matrix...</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[1180px] border-collapse text-[10px]">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider">
                  <th className="sticky left-0 z-10 bg-slate-50 text-left px-3 py-2.5 border-b border-r border-slate-200 font-bold min-w-[170px]">
                    Role
                  </th>
                  {MODULES.map((module) => (
                    <th key={module.key} title={module.description} className="px-2 py-2.5 border-b border-slate-200 font-bold text-center min-w-[74px]">
                      {module.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROLES.map((role) => (
                  <tr key={role} className={role === UserRole.SUPER_ADMIN ? 'bg-brand-gold/5' : 'odd:bg-white even:bg-slate-50/40'}>
                    <th className="sticky left-0 z-10 bg-inherit text-left px-3 py-2 border-b border-r border-slate-200 font-bold text-brand-blue whitespace-nowrap">
                      <span>{formatRole(role)}</span>
                      {role === UserRole.SUPER_ADMIN && (
                        <span className="ml-1.5 text-[8px] text-brand-gold uppercase">Locked</span>
                      )}
                    </th>
                    {MODULES.map((module) => {
                      const enabled = permissions[role]?.[module.key] ?? false;
                      const locked = role === UserRole.SUPER_ADMIN;
                      return (
                        <td key={module.key} className="px-2 py-1.5 border-b border-slate-100 text-center">
                          <button
                            type="button"
                            disabled={locked}
                            aria-label={`${enabled ? 'Disable' : 'Enable'} ${module.label} for ${formatRole(role)}`}
                            aria-pressed={enabled}
                            onClick={() => togglePermission(role, module.key)}
                            className={`w-9 h-5 mx-auto rounded-full relative transition-colors disabled:cursor-not-allowed disabled:opacity-80 ${
                              enabled ? 'bg-brand-gold' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow flex items-center justify-center transition-all ${
                                enabled ? 'left-[18px] text-brand-blue' : 'left-0.5 text-slate-400'
                              }`}
                            >
                              {enabled ? <Check className="w-2.5 h-2.5" /> : <X className="w-2.5 h-2.5" />}
                            </span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="text-[10px] text-slate-400 font-mono uppercase">
          Super Admin access is always enabled and cannot be disabled from this matrix.
        </p>
      </div>
    </div>
  );
};

export default StaffAccessManager;
