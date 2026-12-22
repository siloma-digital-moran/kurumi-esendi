/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Scale, 
  Shield, 
  Briefcase, 
  Calendar, 
  FileText, 
  DollarSign, 
  Bot, 
  Users, 
  Activity, 
  UserCheck, 
  Bell, 
  Search, 
  Plus, 
  TrendingUp, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  FileSignature, 
  Send, 
  ArrowRight, 
  Zap, 
  Smartphone, 
  Menu,
  X,
  Sparkles,
  RefreshCw,
  LogOut,
  Sliders,
  ChevronRight,
  Database,
  Download,
  ShieldCheck,
  Megaphone,
  Pin,
  ListTodo,
  CheckSquare,
  Award,
  CalendarOff,
  Coffee,
  BarChart3,
  FileSpreadsheet,
  Upload,
  LayoutGrid,
  List,
  Trash2,
  Eye,
  FolderOpen,
  ChevronDown,
  ChevronUp,
  Printer,
  Mail,
  Check,
  CheckCheck
} from 'lucide-react';
import { User, UserRole, Case, Task, Document, CalendarEvent, ScheduleAlert, Invoice, AuditLog, SecureMessage, EmailNotification, LeaveRequest, LeaveType, LeaveStatus, ClientProfile, ClientDocument, ClientDocumentType, FirmSettings, StampPreset, ModuleKey, RolePermissions, SignatureRequest } from './types';
import { canAccessModule, normalizeRolePermissions } from './permissions';
import { DocumentSignerModal } from './components/DocumentSignerModal';
import StaffAccessManager from './components/StaffAccessManager';

const formatRoleLabel = (role?: string) => {
  if (!role) return "";
  if (role === UserRole.SUPER_ADMIN) return "SUPER ADMIN";
  if (role === UserRole.ADVOCATE) return "ADMIN & ADVOCATE";
  if (role === UserRole.LAWYER) return "LAWYER";
  return role.replace("_", " ");
};

export default function App() {
  // Authentication states
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const raw = localStorage.getItem('kea_current_user');
      return raw ? JSON.parse(raw) as User : null;
    } catch {
      return null;
    }
  });
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // System states populated from APIs
  const [users, setUsers] = useState<User[]>([]);
  const [rolePermissions, setRolePermissions] = useState<RolePermissions>({});
  const [cases, setCases] = useState<Case[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [clientDocuments, setClientDocuments] = useState<ClientDocument[]>([]);
  const [selectedClientBank, setSelectedClientBank] = useState<ClientProfile | null>(null);
  const [clientSearchQuery, setClientSearchQuery] = useState<string>("");
  const [clientTypeFilter, setClientTypeFilter] = useState<"ALL" | ClientProfile['clientType']>("ALL");
  const [clientDocSearchQuery, setClientDocSearchQuery] = useState<string>("");
  const [clientDocTypeFilter, setClientDocTypeFilter] = useState<"ALL" | ClientDocumentType>("ALL");
  const [newClientModal, setNewClientModal] = useState<boolean>(false);
  const [newClientForm, setNewClientForm] = useState<{
    name: string;
    clientType: ClientProfile['clientType'];
    registrationOrIdNumber: string;
    kraPin: string;
    contactPerson: string;
    email: string;
    phone: string;
    physicalAddress: string;
    notes: string;
  }>({
    name: "",
    clientType: "CORPORATE",
    registrationOrIdNumber: "",
    kraPin: "",
    contactPerson: "",
    email: "",
    phone: "",
    physicalAddress: "",
    notes: ""
  });
  const [clientDocUploadModal, setClientDocUploadModal] = useState<boolean>(false);
  const [newClientDocForm, setNewClientDocForm] = useState<{
    clientId: string;
    title: string;
    docType: ClientDocumentType;
    customDocType: string;
    referenceNumber: string;
    notes: string;
  }>({
    clientId: "",
    title: "",
    docType: "NATIONAL_ID",
    customDocType: "",
    referenceNumber: "",
    notes: ""
  });
  const [clientDocFile, setClientDocFile] = useState<File | null>(null);
  const [clientDocBase64, setClientDocBase64] = useState<string>("");
  const [clientDocUploading, setClientDocUploading] = useState<boolean>(false);
  const [clientDocError, setClientDocError] = useState<string>("");
  const [clientDocDragActive, setClientDocDragActive] = useState<boolean>(false);
  const [viewingClientDoc, setViewingClientDoc] = useState<ClientDocument | null>(null);
  const [clientDocPreviewMode, setClientDocPreviewMode] = useState<"FILE" | "SHEET">("FILE");
  const [clientDeleteConfirmId, setClientDeleteConfirmId] = useState<string | null>(null);
  const [clientDocDeleteConfirmId, setClientDocDeleteConfirmId] = useState<string | null>(null);
  const [clientNotice, setClientNotice] = useState<{ type: "success" | "error" | ""; message: string }>({ type: "", message: "" });
  const [firmSettings, setFirmSettings] = useState<FirmSettings>({
    stampUrl: "",
    signatureUrl: "",
    advocateName: "",
    stamps: []
  });
  const [viewingDoc, setViewingDoc] = useState<Document | null>(null);
  const [viewingDocSigningMode, setViewingDocSigningMode] = useState<boolean>(false);
  const [signatureRequests, setSignatureRequests] = useState<SignatureRequest[]>([]);
  const [signatureRequestForSigning, setSignatureRequestForSigning] = useState<SignatureRequest | null>(null);
  const [requestSignatureDoc, setRequestSignatureDoc] = useState<Document | null>(null);
  const [signatureSigneeId, setSignatureSigneeId] = useState<string>("");
  const [signatureRequestMessage, setSignatureRequestMessage] = useState<string>("");
  const [requestSignatureBusy, setRequestSignatureBusy] = useState<boolean>(false);
  const [pendingSignToken, setPendingSignToken] = useState<string | null>(() => {
    try {
      return window.location.pathname.match(/^\/sign\/([^/]+)\/?$/)?.[1] || null;
    } catch {
      return null;
    }
  });
  const [vaultStampLabelDraft, setVaultStampLabelDraft] = useState<string>("RECEIVED");
  const [vaultCustomStampDraft, setVaultCustomStampDraft] = useState<string>("");
  const [selectedUploadFile, setSelectedUploadFile] = useState<File | null>(null);
  const [uploadFileBase64, setUploadFileBase64] = useState<string>("");
  const [docSearchQuery, setDocSearchQuery] = useState<string>("");
  const [docFilterCategory, setDocFilterCategory] = useState<string>("ALL");
  const [docFilterCaseId, setDocFilterCaseId] = useState<string>("ALL");
  const [docFilterSigned, setDocFilterSigned] = useState<"ALL" | "SIGNED" | "UNSIGNED">("ALL");
  const [docSortBy, setDocSortBy] = useState<"NEWEST" | "OLDEST" | "NAME" | "SIZE">("NEWEST");
  const [docViewMode, setDocViewMode] = useState<"grid" | "list">("grid");
  const [showVaultSealPanel, setShowVaultSealPanel] = useState<boolean>(false);
  const [stampUploadError, setStampUploadError] = useState<string>("");
  const [docUploading, setDocUploading] = useState<boolean>(false);
  const [docUploadError, setDocUploadError] = useState<string>("");
  const [docDragActive, setDocDragActive] = useState<boolean>(false);
  const [docFeedback, setDocFeedback] = useState<{ type: "success" | "error" | ""; message: string }>({ type: "", message: "" });
  const [docDeleteConfirmId, setDocDeleteConfirmId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<"FILE" | "CERTIFICATE">("FILE");
  const [dashboardSearchQuery, setDashboardSearchQuery] = useState<string>("");
  const [caseCategoryFilter, setCaseCategoryFilter] = useState<"ALL" | Case['category']>("ALL");
  const [caseSearchQuery, setCaseSearchQuery] = useState<string>("");
  const [caseStatusFilter, setCaseStatusFilter] = useState<"ALL" | Case['status']>("ALL");
  const [agreementsSearchQuery, setAgreementsSearchQuery] = useState<string>("");
  const [agreementsStatusFilter, setAgreementsStatusFilter] = useState<"ALL" | Case['status']>("ALL");
  const [selectedAgreement, setSelectedAgreement] = useState<Case | null>(null);
  const [billingSearchQuery, setBillingSearchQuery] = useState<string>("");
  const [billingStatusFilter, setBillingStatusFilter] = useState<string>("ALL");
  const [billingEnrollForm, setBillingEnrollForm] = useState<{
    name: string;
    clientType: "INDIVIDUAL" | "CORPORATE";
    email: string;
    phone: string;
    assistanceBrief: string;
  }>({
    name: "",
    clientType: "INDIVIDUAL",
    email: "",
    phone: "",
    assistanceBrief: ""
  });
  const [billingEnrollSaving, setBillingEnrollSaving] = useState<boolean>(false);
  const [billingEnrollNotice, setBillingEnrollNotice] = useState<{ type: "success" | "error" | ""; message: string }>({ type: "", message: "" });
  const [billingClientSearch, setBillingClientSearch] = useState<string>("");
  const [calendarSearchQuery, setCalendarSearchQuery] = useState<string>("");
  const [calendarTypeFilter, setCalendarTypeFilter] = useState<string>("ALL");
  const [calendarMonth, setCalendarMonth] = useState<number>(() => new Date().getMonth());
  const [calendarYear, setCalendarYear] = useState<number>(() => new Date().getFullYear());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>("");
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [aiPresetSearchQuery, setAiPresetSearchQuery] = useState<string>("");
  const [aiHistorySearchQuery, setAiHistorySearchQuery] = useState<string>("");
  const [messengerStaffSearch, setMessengerStaffSearch] = useState<string>("");
  const [messengerMsgSearch, setMessengerMsgSearch] = useState<string>("");
  const [auditSearchQuery, setAuditSearchQuery] = useState<string>("");
  const [auditModuleFilter, setAuditModuleFilter] = useState<string>("ALL");
  const [settingsOfficerSearch, setSettingsOfficerSearch] = useState<string>("");
  const [googleLogSearch, setGoogleLogSearch] = useState<string>("");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [billings, setBillings] = useState<Invoice[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [messages, setMessages] = useState<SecureMessage[]>([]);
  const [communications, setCommunications] = useState<any[]>([]);
  const [memosSearchQuery, setMemosSearchQuery] = useState<string>("");
  const [memosFilterPriority, setMemosFilterPriority] = useState<string>("ALL");
  const [memosFilterType, setMemosFilterType] = useState<string>("ALL");
  const [memoCreateModal, setMemoCreateModal] = useState<boolean>(false);
  const [selectedMemo, setSelectedMemo] = useState<any | null>(null);
  const [memoAttachmentName, setMemoAttachmentName] = useState<string>("");
  const [memoAttachmentBase64, setMemoAttachmentBase64] = useState<string>("");
  const [newMemoData, setNewMemoData] = useState({
    title: "",
    content: "",
    type: "MEMO",
    priority: "NORMAL",
    targetDepartment: "ALL",
    isPinned: false,
    scheduledFor: ""
  });

  // UI State
  const [activeTab, setActiveTab ] = useState<'dashboard' | 'cases' | 'agreements' | 'clients' | 'documents' | 'billing' | 'calendar' | 'ai' | 'messenger' | 'audit' | 'settings' | 'memos' | 'performance' | 'leaves' | 'staff'>('dashboard');
  
  // Staff Performance & Tasks Module states
  const [performanceSearchQuery, setPerformanceSearchQuery] = useState<string>("");
  const [performanceFilterStatus, setPerformanceFilterStatus] = useState<string>("ALL");
  const [performanceFilterPriority, setPerformanceFilterPriority] = useState<string>("ALL");
  const [performanceFilterAssignee, setPerformanceFilterAssignee] = useState<string>("ALL");
  const [performanceViewMode, setPerformanceViewMode] = useState<'kanban' | 'list'>("kanban");
  const [taskCreateModalOpen, setTaskCreateModalOpen] = useState<boolean>(false);
  const [selectedPerformanceTask, setSelectedPerformanceTask] = useState<any | null>(null);
  const [newPerformanceTaskData, setNewPerformanceTaskData] = useState({
    title: "",
    description: "",
    assignedToId: "",
    assignedToName: "",
    startDate: "",
    dueDate: "",
    status: "PENDING",
    priority: "MEDIUM",
    caseId: "",
    caseTitle: "",
    existingTaskId: "",
    otherLabel: "",
    instructions: ""
  });
  const [taskCommentText, setTaskCommentText] = useState<string>("");
  const [taskWorkUpdateText, setTaskWorkUpdateText] = useState<string>("");
  const [taskUploadFileName, setTaskUploadFileName] = useState<string>("");
  const [taskUploadFileBase64, setTaskUploadFileBase64] = useState<string>("");
  const [unreadTasksNotification, setUnreadTasksNotification] = useState<string[]>([]);
  const [emailNotifications, setEmailNotifications] = useState<EmailNotification[]>([]);
  const [scheduleAlerts, setScheduleAlerts] = useState<ScheduleAlert[]>([]);
  const knownScheduleAlertIdsRef = useRef<Set<string>>(new Set());
  const [notifBellOpen, setNotifBellOpen] = useState<boolean>(false);
  const [selectedEmailAlert, setSelectedEmailAlert] = useState<EmailNotification | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [newCaseModal, setNewCaseModal] = useState(false);
  const [newDocModal, setNewDocModal] = useState(false);
  const [newInvoiceModal, setNewInvoiceModal] = useState(false);
  const [newEventModal, setNewEventModal] = useState(false);
  const [selectedCase, setSelectedCase] = useState<Case | null>(null);
  const [aiGeneratingBrief, setAiGeneratingBrief] = useState(false);
  
  // Google Calendar Sync States
  const [googleSettings, setGoogleSettings] = useState<any>({
    syncEnabled: true,
    sharedCalendarId: "primary",
    defaultReminderTiming: "30",
    syncHearings: true,
    syncMeetings: true,
    syncTasks: true,
    syncLeaves: true,
    syncBilling: true
  });
  const [googleAccounts, setGoogleAccounts] = useState<any[]>([]);
  const [googleLogs, setGoogleLogs] = useState<any[]>([]);
  const [isSyncing, setIsSyncing ] = useState(false);
  const [connectEmail, setConnectEmail] = useState("");
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [gcalFeedback, setGcalFeedback] = useState({ type: "", message: "" });
  
  // New Case wizard model 
  const [newCaseData, setNewCaseData] = useState<{
    title: string;
    description: string;
    category: Case['category'];
    agreementType: string;
    priority: Case['priority'];
    clientName: string;
    opposingParty: string;
    opposingCounsel: string;
    courtName: string;
    valueAmount: string;
    assignedAdvocateId: string;
    assignedParalegalId: string;
  }>({
    title: '',
    description: '',
    category: 'LITIGATION',
    agreementType: '',
    priority: 'HIGH',
    clientName: '',
    opposingParty: '',
    opposingCounsel: '',
    courtName: '',
    valueAmount: '',
    assignedAdvocateId: 'usr_admin',
    assignedParalegalId: ''
  });

  // New Doc state
  const [newDocFile, setNewDocFile] = useState<{
    name: string;
    category: Document['category'];
    tags: string;
    caseId?: string;
    agreementType: string;
    clientName: string;
    description: string;
    priority: Case['priority'];
    valueAmount: string;
    opposingParty: string;
    courtName: string;
  }>({
    name: '',
    category: 'CONTRACT',
    tags: '',
    caseId: '',
    agreementType: '',
    clientName: '',
    description: '',
    priority: 'HIGH',
    valueAmount: '',
    opposingParty: '',
    courtName: ''
  });

  // My Calendar (Advocate Kurumi Esendi & Claire) scheduler state
  const [newEventData, setNewEventData] = useState({
    title: '',
    description: '',
    type: 'CLIENT_MEETING' as CalendarEvent['type'],
    date: '',
    startTime: '09:30',
    endTime: '11:00',
    clientName: '',
    caseId: '',
    location: "Advocate's Meeting"
  });

  // Invoice wizard state
  const [newInvoiceData, setNewInvoiceData] = useState({
    clientId: 'usr_client',
    clientName: 'Amani Agro Ltd',
    caseId: '',
    lineItemDesc: 'General Professional Fees',
    lineItemRate: 150000,
    notes: 'Standard legal handling rates.'
  });

  // Messenger State
  const [chatRecipientId, setChatRecipientId] = useState('usr_advocate');
  const [newMessageText, setNewMessageText] = useState('');

  // AI Advisory Workspace
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiHistory, setAiHistory] = useState<Array<{ prompt: string; answer: string; date: string }>>([
    {
      prompt: "Brief precedent summaries on Section 34 Tax Procedures Act",
      answer: "Under Kenyan jurisprudence and Section 34 of the Tax Procedures Act, bio-biological agricultural inputs demonstrate key industrial exemptions (TAT Appeals Court Precedent #89 of 2024), shifting the VAT burden away from classified local importers.",
      date: "2026-06-05 10:12"
    }
  ]);
  const [aiPending, setAiPending] = useState(false);

  // Leave Management states
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [newLeaveData, setNewLeaveData] = useState({
    leaveType: 'ANNUAL' as LeaveType,
    startDate: '',
    endDate: '',
    reason: '',
    attachmentName: '',
    attachmentUrl: ''
  });
  const [selectedLeave, setSelectedLeave] = useState<LeaveRequest | null>(null);
  const [leaveCommentText, setLeaveCommentText] = useState("");
  const [leaveCalendarMonth, setLeaveCalendarMonth] = useState(5); // June
  const [leaveCalendarYear, setLeaveCalendarYear] = useState(2026);
  const [leaveFilterType, setLeaveFilterType] = useState<string>("ALL");
  const [leaveFilterStatus, setLeaveFilterStatus] = useState<string>("ALL");
  const [leaveSearchQuery, setLeaveSearchQuery] = useState<string>("");

  const safeFetchJson = async <T,>(url: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false }> => {
    try {
      const res = await fetch(url, init);
      if (!res.ok) return { ok: false };
      const raw = await res.text();
      if (!raw || raw.trim().startsWith('<')) return { ok: false };
      return { ok: true, data: JSON.parse(raw) as T };
    } catch {
      return { ok: false };
    }
  };

  // Load everything
  const systemInitLoad = async () => {
    try {
      const h = currentUser ? { 'x-user-id': currentUser.id } : {};

      const [
        resUsers,
        resCases,
        resTasks,
        resDocs,
        resEvents,
        resBillings,
        resAudit,
        resMessages,
        resSettings,
        resComms,
        resLeaves,
        resClients,
        resClientDocs,
        resEmailNotifs,
        resScheduleAlerts,
        resGoogle,
        resPermissions,
        resSignatureRequests
      ] = await Promise.all([
        safeFetchJson<User[]>('/api/users'),
        safeFetchJson<Case[]>('/api/cases', { headers: h }),
        safeFetchJson<Task[]>('/api/tasks', { headers: h }),
        safeFetchJson<Document[]>('/api/documents', { headers: h }),
        safeFetchJson<CalendarEvent[]>('/api/events', { headers: h }),
        safeFetchJson<Invoice[]>('/api/billing', { headers: h }),
        safeFetchJson<AuditLog[]>('/api/audit', { headers: h }),
        safeFetchJson<SecureMessage[]>('/api/messages', { headers: h }),
        safeFetchJson<FirmSettings>('/api/firm-settings'),
        safeFetchJson<any[]>('/api/communications', { headers: h }),
        safeFetchJson<LeaveRequest[]>('/api/leaves', { headers: h }),
        safeFetchJson<ClientProfile[]>('/api/clients', { headers: h }),
        safeFetchJson<ClientDocument[]>('/api/client-documents', { headers: h }),
        safeFetchJson<EmailNotification[]>('/api/email-notifications', { headers: h }),
        safeFetchJson<ScheduleAlert[]>('/api/schedule-alerts', { headers: h }),
        safeFetchJson<any>('/api/google/settings', { headers: h }),
        safeFetchJson<RolePermissions>('/api/role-permissions', { headers: h }),
        safeFetchJson<SignatureRequest[]>('/api/signature-requests', { headers: h })
      ]);

      if (resUsers.ok) setUsers(Array.isArray(resUsers.data) ? resUsers.data : []);
      if (resPermissions.ok && resPermissions.data) setRolePermissions(normalizeRolePermissions(resPermissions.data));
      if (resCases.ok) setCases(Array.isArray(resCases.data) ? resCases.data : []);
      if (resTasks.ok) {
        const nextTasks = Array.isArray(resTasks.data) ? resTasks.data : [];
        setTasks(nextTasks);
        if (currentUser) {
          const unseenIds = nextTasks
            .filter((t: Task) => t.assignedToId === currentUser.id && !t.seenByAssignee && (t.notificationSentAt || t.assignedById))
            .map((t: Task) => t.id);
          setUnreadTasksNotification(unseenIds);
        } else {
          setUnreadTasksNotification([]);
        }
      } else if (!currentUser) {
        setUnreadTasksNotification([]);
      }
      if (resDocs.ok) setDocuments(Array.isArray(resDocs.data) ? resDocs.data : []);
      if (resEvents.ok) setEvents(Array.isArray(resEvents.data) ? resEvents.data : []);
      if (resBillings.ok) setBillings(Array.isArray(resBillings.data) ? resBillings.data : []);
      if (resAudit.ok) setAuditLogs(Array.isArray(resAudit.data) ? resAudit.data : []);
      if (resMessages.ok) setMessages(Array.isArray(resMessages.data) ? resMessages.data : []);
      if (resComms.ok) setCommunications(Array.isArray(resComms.data) ? resComms.data : []);
      if (resLeaves.ok) setLeaves(Array.isArray(resLeaves.data) ? resLeaves.data : []);
      if (resClients.ok) setClients(Array.isArray(resClients.data) ? resClients.data : []);
      if (resClientDocs.ok) setClientDocuments(Array.isArray(resClientDocs.data) ? resClientDocs.data : []);
      if (resEmailNotifs.ok) setEmailNotifications(Array.isArray(resEmailNotifs.data) ? resEmailNotifs.data : []);
      if (resScheduleAlerts.ok) setScheduleAlerts(Array.isArray(resScheduleAlerts.data) ? resScheduleAlerts.data : []);
      if (resSignatureRequests.ok) setSignatureRequests(Array.isArray(resSignatureRequests.data) ? resSignatureRequests.data : []);

      if (resSettings.ok && resSettings.data && typeof resSettings.data === 'object') {
        setFirmSettings({
          stampUrl: resSettings.data.stampUrl || "",
          signatureUrl: resSettings.data.signatureUrl || "",
          advocateName: resSettings.data.advocateName || "",
          stamps: Array.isArray(resSettings.data.stamps) ? resSettings.data.stamps : []
        });
      }

      if (resGoogle.ok && resGoogle.data) {
        if (resGoogle.data.settings) setGoogleSettings(resGoogle.data.settings);
        if (resGoogle.data.accounts) setGoogleAccounts(resGoogle.data.accounts);
        if (resGoogle.data.logs) setGoogleLogs(resGoogle.data.logs);
      }
    } catch {
      // Ignore transient network interruption during server restart
    }
  };

  useEffect(() => {
    systemInitLoad();
    // Auto-poll logs and chats for realistic multiplayer dynamic every 8s
    const timer = setInterval(() => {
      systemInitLoad();
    }, 8000);
    return () => clearInterval(timer);
  }, [currentUser]);

  // Fast 4-second live listener on Kurumi Esendi's phone/desktop for assistant calendar pushes
  useEffect(() => {
    if (!currentUser || (currentUser.role !== UserRole.SUPER_ADMIN && currentUser.id !== 'usr_admin')) {
      knownScheduleAlertIdsRef.current = new Set();
      return;
    }

    const pollScheduleAlerts = async () => {
      const result = await safeFetchJson<ScheduleAlert[]>('/api/schedule-alerts', { headers: { 'x-user-id': currentUser.id } });
      if (result.ok && Array.isArray(result.data)) {
        setScheduleAlerts(result.data);
      }
    };

    const fastTimer = setInterval(pollScheduleAlerts, 4000);
    return () => clearInterval(fastTimer);
  }, [currentUser]);

  // Trigger mobile phone vibration / OS notification when a brand-new unacknowledged schedule alert arrives for Kurumi Esendi
  useEffect(() => {
    if (!currentUser || (currentUser.role !== UserRole.SUPER_ADMIN && currentUser.id !== 'usr_admin')) return;
    const unacked = scheduleAlerts.filter(a => !a.acknowledgedAt);
    const freshAlerts = unacked.filter(a => !knownScheduleAlertIdsRef.current.has(a.id));

    if (freshAlerts.length > 0) {
      freshAlerts.forEach(a => knownScheduleAlertIdsRef.current.add(a.id));
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate([240, 120, 240]);
        }
      } catch {
        // Ignore vibration restriction
      }
      try {
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          const first = freshAlerts[0];
          new Notification(`Kurumi Esendi • ${first.actionType} by ${first.scheduledByName}`, {
            body: `${first.dayOfWeek}, ${first.date} (${first.startTime}${first.endTime ? `–${first.endTime}` : ''}) — ${first.title}`,
            tag: first.id
          });
        }
      } catch {
        // Ignore browser notification restriction
      }
    }
  }, [scheduleAlerts, currentUser]);

  useEffect(() => {
    if (!currentUser || activeTab !== 'messenger' || !chatRecipientId) return;
    const hasUnreadFromActive = messages.some(
      m => m.senderId === chatRecipientId && m.receiverId === currentUser.id && !m.isRead
    );
    if (hasUnreadFromActive) {
      markConversationRead(chatRecipientId);
    }
  }, [activeTab, chatRecipientId, currentUser, messages.length]);

  // Handle Login Flow
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setAuthLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Login credentials authentication failed.");
      }

      setCurrentUser(data.user);
      try { localStorage.setItem('kea_current_user', JSON.stringify(data.user)); } catch {}
      setActiveTab('dashboard');
    } catch (err: any) {
      setLoginError(err.message || 'Server network connection error');
    } finally {
      setAuthLoading(false);
    }
  };

  // Fill the primary super-admin credentials only.
  const useSuperAdminCredentials = () => {
    setLoginEmail('info@digitalmoran.africa');
    setLoginPassword('1234');
  };

  const logout = () => {
    setCurrentUser(null);
    try { localStorage.removeItem('kea_current_user'); } catch {}
  };

  // Create Case
  const handleCreateCase = async () => {
    if (!currentUser) return;
    try {
      const payload = {
        ...newCaseData,
        agreementType: newCaseData.agreementType.trim() || undefined,
        courtName: newCaseData.courtName.trim() || undefined,
        valueAmount:
          newCaseData.valueAmount.trim() !== '' && !Number.isNaN(Number(newCaseData.valueAmount))
            ? Number(newCaseData.valueAmount)
            : undefined
      };
      const res = await fetch('/api/cases', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const created: Case = await res.json();
        setNewCaseModal(false);
        systemInitLoad();
        if (created.category === 'AGREEMENTS') {
          setSelectedAgreement(created);
        }
        setNewCaseData({
          title: '',
          description: '',
          category: 'LITIGATION',
          agreementType: '',
          priority: 'HIGH',
          clientName: '',
          opposingParty: '',
          opposingCounsel: '',
          courtName: '',
          valueAmount: '',
          assignedAdvocateId: 'usr_admin',
          assignedParalegalId: ''
        });
      }
    } catch (e) {
      alert("Error saving case to registry.");
    }
  };

  // AI summary triggered
  const triggerAiCaseBriefing = async (caseId: string) => {
    if (!currentUser) return;
    setAiGeneratingBrief(true);
    try {
      const res = await fetch(`/api/cases/${caseId}/ai-summary`, {
        method: 'POST',
        headers: { 'x-user-id': currentUser.id }
      });
      const data = await res.json();
      if (res.ok) {
        // Refresh selected case details
        const updatedCases = cases.map(c => c.id === caseId ? { ...c, lastSummary: data.summary } : c);
        setCases(updatedCases);
        if (selectedCase && selectedCase.id === caseId) {
          setSelectedCase({ ...selectedCase, lastSummary: data.summary });
        }
        systemInitLoad();
      } else {
        alert(data.error);
      }
    } catch (err) {
      alert("AI summary network connection problem.");
    } finally {
      setAiGeneratingBrief(false);
    }
  };

  const showDocNotice = (type: "success" | "error", message: string) => {
    setDocFeedback({ type, message });
    setTimeout(() => {
      setDocFeedback(prev => (prev.message === message ? { type: "", message: "" } : prev));
    }, 4500);
  };

  const formatDocSize = (bytes: number) => {
    if (!bytes || bytes <= 0) return "0 KB";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  };

  const VAULT_CATEGORY_META: Record<Document['category'], { label: string; badge: string }> = {
    ALLOTMENT: { label: 'Allotment', badge: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
    BIRTH_CERTIFICATE: { label: 'Birth Certificate', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
    CONTRACT: { label: 'Contract', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
    COURT_ORDER: { label: 'Court Order', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
    DEATH_CERTIFICATE: { label: 'Death Certificate', badge: 'bg-stone-100 text-stone-800 border-stone-300' },
    EVIDENCE: { label: 'Evidence', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
    GAZETTE_NOTICE: { label: 'Gazette Notice', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
    INVOICE: { label: 'Invoice', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    LAND_SHARE_DOCUMENT: { label: 'Land Share Document', badge: 'bg-lime-50 text-lime-800 border-lime-200' },
    MARRIAGE: { label: 'Marriages', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
    OPINION: { label: 'Legal Opinion', badge: 'bg-teal-50 text-teal-700 border-teal-200' },
    PLEADING: { label: 'Court Pleading', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    RECEIPT: { label: 'Receipt', badge: 'bg-stone-100 text-stone-700 border-stone-200' },
    SUCCESSION_DOCUMENT: { label: 'Succession Document', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
    TITLE: { label: 'Title', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
  };

  const getSortedVaultCategories = () =>
    (Object.keys(VAULT_CATEGORY_META) as Document['category'][]).sort((a, b) =>
      VAULT_CATEGORY_META[a].label.localeCompare(VAULT_CATEGORY_META[b].label)
    );

  const getDocCategoryMeta = (category: Document['category']) => {
    return VAULT_CATEGORY_META[category] || { label: category, badge: 'bg-slate-100 text-slate-700 border-slate-200' };
  };

  const getFileExtensionBadge = (name: string, fileType?: string) => {
    const ext = name.split('.').pop()?.toUpperCase() || '';
    if (ext === 'PDF' || fileType?.includes('pdf')) return { ext: 'PDF', style: 'bg-rose-50 text-rose-700 border-rose-200' };
    if (ext === 'DOCX' || ext === 'DOC' || fileType?.includes('word')) return { ext: 'DOC', style: 'bg-sky-50 text-sky-700 border-sky-200' };
    if (['PNG', 'JPG', 'JPEG', 'SVG', 'WEBP'].includes(ext) || fileType?.startsWith('image/')) return { ext: 'IMG', style: 'bg-violet-50 text-violet-700 border-violet-200' };
    if (ext === 'TXT' || ext === 'CSV' || fileType?.startsWith('text/')) return { ext: 'TXT', style: 'bg-slate-100 text-slate-700 border-slate-200' };
    return { ext: ext.slice(0, 4) || 'FILE', style: 'bg-slate-100 text-slate-700 border-slate-200' };
  };

  const decodeTextDataUrl = (url: string) => {
    try {
      const [header, payload = ""] = url.split(',');
      if (header.includes(';base64')) {
        return atob(payload);
      }
      return decodeURIComponent(payload);
    } catch {
      return "Unable to decode text file preview. Please download the file to view it locally.";
    }
  };

  const handleSelectVaultFile = (file: File) => {
    setDocUploadError("");
    setSelectedUploadFile(file);
    setNewDocFile(prev => ({
      ...prev,
      name: prev.name.trim() ? prev.name : file.name
    }));

    const reader = new FileReader();
    reader.onload = () => {
      setUploadFileBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const resetUploadModal = () => {
    setNewDocModal(false);
    setSelectedUploadFile(null);
    setUploadFileBase64("");
    setDocUploadError("");
    setDocDragActive(false);
    setNewDocFile({
      name: '',
      category: 'CONTRACT',
      tags: '',
      caseId: '',
      agreementType: '',
      clientName: '',
      description: '',
      priority: 'HIGH',
      valueAmount: '',
      opposingParty: '',
      courtName: ''
    });
  };

  // File Upload helper
  const handleUploadDoc = async () => {
    if (!currentUser) return;
    const trimmedName = newDocFile.name.trim();
    if (!trimmedName) {
      setDocUploadError("Please select a file or enter a document title.");
      return;
    }

    setDocUploading(true);
    setDocUploadError("");
    const bodyPayload = {
      name: trimmedName,
      category: newDocFile.category,
      fileType: selectedUploadFile ? (selectedUploadFile.type || "application/octet-stream") : "application/pdf",
      size: selectedUploadFile ? selectedUploadFile.size : 24576,
      tags: newDocFile.tags.split(",").map(t => t.trim()).filter(Boolean),
      caseId: newDocFile.caseId || undefined,
      contentUrl: uploadFileBase64 || "",
      agreementType: newDocFile.agreementType.trim() || undefined,
      clientName: newDocFile.clientName.trim() || undefined,
      description: newDocFile.description.trim() || undefined,
      priority: newDocFile.priority || undefined,
      valueAmount:
        newDocFile.valueAmount.trim() !== '' && !Number.isNaN(Number(newDocFile.valueAmount))
          ? Number(newDocFile.valueAmount)
          : undefined,
      opposingParty: newDocFile.opposingParty.trim() || undefined,
      courtName: newDocFile.courtName.trim() || undefined
    };

    try {
      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify(bodyPayload)
      });
      if (res.ok) {
        resetUploadModal();
        showDocNotice("success", `"${trimmedName}" uploaded to the Document Vault.`);
        systemInitLoad();
      } else {
        const errData = await res.json().catch(() => ({}));
        setDocUploadError(errData.error || "Upload failed. Please try again.");
      }
    } catch (err) {
      setDocUploadError("Network error while uploading document.");
    } finally {
      setDocUploading(false);
    }
  };

  const CLIENT_DOC_TYPE_META: Record<ClientDocumentType, { label: string; badge: string }> = {
    NATIONAL_ID: { label: "National ID", badge: "bg-sky-50 text-sky-700 border-sky-200" },
    PASSPORT: { label: "Passport", badge: "bg-cyan-50 text-cyan-700 border-cyan-200" },
    REGISTRATION_CERTIFICATE: { label: "Registration Certificate", badge: "bg-indigo-50 text-indigo-700 border-indigo-200" },
    CR12: { label: "CR12 Form", badge: "bg-violet-50 text-violet-700 border-violet-200" },
    KRA_PIN: { label: "KRA PIN Certificate", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    TITLE_DEED: { label: "Title Deed", badge: "bg-amber-50 text-amber-800 border-amber-200" },
    LEASE_AGREEMENT: { label: "Lease Agreement", badge: "bg-teal-50 text-teal-700 border-teal-200" },
    POWER_OF_ATTORNEY: { label: "Power of Attorney", badge: "bg-purple-50 text-purple-700 border-purple-200" },
    SHARE_CERTIFICATE: { label: "Share Certificate", badge: "bg-blue-50 text-blue-700 border-blue-200" },
    TAX_COMPLIANCE: { label: "Tax Compliance (TCC)", badge: "bg-lime-50 text-lime-800 border-lime-200" },
    BOARD_RESOLUTION: { label: "Board Resolution", badge: "bg-rose-50 text-rose-700 border-rose-200" },
    MOTOR_VEHICLE: { label: "Motor Vehicle", badge: "bg-orange-50 text-orange-700 border-orange-200" },
    MACHINERY: { label: "Machinery", badge: "bg-zinc-100 text-zinc-700 border-zinc-300" },
    MOTOR_VEHICLE_MACHINERY: { label: "Motor Vehicle / Machinery", badge: "bg-orange-100 text-orange-800 border-orange-200" },
    CONVEYANCING: { label: "Conveyancing", badge: "bg-emerald-50 text-emerald-800 border-emerald-200" },
    LEASES: { label: "Leases", badge: "bg-cyan-50 text-cyan-800 border-cyan-200" },
    AGREEMENTS: { label: "Agreement", badge: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200" },
    OTHER: { label: "Other Document", badge: "bg-slate-100 text-slate-700 border-slate-200" }
  };

  const getSortedClientDocTypes = () =>
    (Object.keys(CLIENT_DOC_TYPE_META) as ClientDocumentType[]).sort((a, b) =>
      CLIENT_DOC_TYPE_META[a].label.localeCompare(CLIENT_DOC_TYPE_META[b].label)
    );

  const getClientTypeBadge = (clientType: ClientProfile['clientType']) => {
    switch (clientType) {
      case "CORPORATE":
        return "bg-indigo-50 text-indigo-700 border-indigo-200";
      case "SME":
        return "bg-amber-50 text-amber-800 border-amber-200";
      case "TRUST":
        return "bg-purple-50 text-purple-700 border-purple-200";
      default:
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
    }
  };

  const showClientNotice = (type: "success" | "error", message: string) => {
    setClientNotice({ type, message });
    setTimeout(() => {
      setClientNotice(prev => (prev.message === message ? { type: "", message: "" } : prev));
    }, 4500);
  };

  const handleSelectClientDocFile = (file: File) => {
    setClientDocError("");
    setClientDocFile(file);
    setNewClientDocForm(prev => ({
      ...prev,
      title: prev.title.trim() ? prev.title : file.name.replace(/\.[^/.]+$/, "")
    }));
    const reader = new FileReader();
    reader.onload = () => {
      setClientDocBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const openClientDocUploadModal = (clientId?: string) => {
    const defaultClientId = clientId || selectedClientBank?.id || clients[0]?.id || "";
    setClientDocFile(null);
    setClientDocBase64("");
    setClientDocError("");
    setClientDocDragActive(false);
    setNewClientDocForm({
      clientId: defaultClientId,
      title: "",
      docType: "NATIONAL_ID",
      customDocType: "",
      referenceNumber: "",
      notes: ""
    });
    setClientDocUploadModal(true);
  };

  const resetClientDocUploadModal = () => {
    setClientDocUploadModal(false);
    setClientDocFile(null);
    setClientDocBase64("");
    setClientDocError("");
    setClientDocDragActive(false);
  };

  const handleCreateClient = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentUser) return;
    const trimmedName = newClientForm.name.trim();
    if (!trimmedName) {
      showClientNotice("error", "Please enter the client or organization name.");
      return;
    }

    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          ...newClientForm,
          name: trimmedName
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showClientNotice("error", data.error || "Could not create client document bank.");
        return;
      }
      setClients(prev => [data, ...prev]);
      setSelectedClientBank(data);
      setNewClientModal(false);
      setNewClientForm({
        name: "",
        clientType: "CORPORATE",
        registrationOrIdNumber: "",
        kraPin: "",
        contactPerson: "",
        email: "",
        phone: "",
        physicalAddress: "",
        notes: ""
      });
      showClientNotice("success", `Separate document bank created for "${data.name}".`);
    } catch {
      showClientNotice("error", "Network error while creating client bank.");
    }
  };

  const handleUploadClientDoc = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentUser) return;

    if (!newClientDocForm.clientId) {
      setClientDocError("Please select a target client document bank.");
      return;
    }
    const trimmedTitle = newClientDocForm.title.trim();
    if (!trimmedTitle) {
      setClientDocError("Please enter a document title or attach a file.");
      return;
    }
    if (newClientDocForm.docType === "OTHER" && !newClientDocForm.customDocType.trim()) {
      setClientDocError("Please specify the custom document type.");
      return;
    }

    setClientDocUploading(true);
    setClientDocError("");
    try {
      const res = await fetch('/api/client-documents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          clientId: newClientDocForm.clientId,
          title: trimmedTitle,
          docType: newClientDocForm.docType,
          customDocType: newClientDocForm.docType === "OTHER" ? newClientDocForm.customDocType.trim() : undefined,
          referenceNumber: newClientDocForm.referenceNumber.trim(),
          notes: newClientDocForm.notes.trim(),
          fileName: clientDocFile ? clientDocFile.name : `${trimmedTitle.replace(/\s+/g, "_")}.pdf`,
          fileType: clientDocFile ? (clientDocFile.type || "application/octet-stream") : "application/pdf",
          size: clientDocFile ? clientDocFile.size : 24576,
          contentUrl: clientDocBase64 || ""
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setClientDocError(data.error || "Failed to upload client document.");
        return;
      }
      setClientDocuments(prev => [data, ...prev]);
      const matchedClient = clients.find(c => c.id === data.clientId);
      if (matchedClient) setSelectedClientBank(matchedClient);
      resetClientDocUploadModal();
      showClientNotice("success", `"${data.title}" uploaded into ${data.clientName}'s document bank.`);
      systemInitLoad();
    } catch {
      setClientDocError("Network error while uploading client document.");
    } finally {
      setClientDocUploading(false);
    }
  };

  const handleDeleteClientDoc = async (docId: string) => {
    if (!currentUser) return;
    try {
      const res = await fetch(`/api/client-documents/${docId}`, {
        method: 'DELETE',
        headers: { 'x-user-id': currentUser.id }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showClientNotice("error", data.error || "Failed to delete document.");
        return;
      }
      setClientDocuments(prev => prev.filter(d => d.id !== docId));
      setClientDocDeleteConfirmId(null);
      if (viewingClientDoc?.id === docId) setViewingClientDoc(null);
      showClientNotice("success", "Document removed from client bank.");
    } catch {
      showClientNotice("error", "Network error while removing document.");
    }
  };

  const handleDeleteClient = async (clientId: string) => {
    if (!currentUser) return;
    try {
      const res = await fetch(`/api/clients/${clientId}`, {
        method: 'DELETE',
        headers: { 'x-user-id': currentUser.id }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showClientNotice("error", data.error || "Failed to delete client bank.");
        return;
      }
      setClients(prev => prev.filter(c => c.id !== clientId));
      setClientDocuments(prev => prev.filter(d => d.clientId !== clientId));
      setClientDeleteConfirmId(null);
      if (selectedClientBank?.id === clientId) setSelectedClientBank(null);
      showClientNotice("success", "Client bank and archived entries removed.");
    } catch {
      showClientNotice("error", "Network error while removing client bank.");
    }
  };

  const generateClientDocSheetText = (doc: ClientDocument) => {
    const typeLabel = doc.docType === "OTHER" && doc.customDocType
      ? doc.customDocType
      : (CLIENT_DOC_TYPE_META[doc.docType]?.label || doc.docType);
    return `==========================================================
CLIENT DOCUMENT BANK RECORD - Kurumi Esendi Advocates
NAIROBI, KENYA
==========================================================

CLIENT BANK: ${doc.clientName}
DOCUMENT ID: ${doc.id}
DOCUMENT TITLE: ${doc.title}
DOCUMENT TYPE: ${typeLabel}
REFERENCE / TITLE / ID NO.: ${doc.referenceNumber || "N/A"}
ORIGINAL FILE NAME: ${doc.fileName}
UPLOADED BY: ${doc.uploadedByName}
UPLOAD DATE: ${doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleString() : "N/A"}
NOTES: ${doc.notes || "None"}

Maintained under Advocate-Client Confidentiality
(Section 134, Evidence Act Cap 80, Laws of Kenya)
==========================================================`;
  };

  // Update firm official stamps and signature in DB (Super Admin only)
  const handleUpdateFirmSettings = async (updatedSettings: FirmSettings) => {
    if (!currentUser || currentUser.role !== UserRole.SUPER_ADMIN) return;
    try {
      const res = await fetch('/api/firm-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify(updatedSettings)
      });
      const rawText = await res.text();
      let data: any = null;
      if (rawText && !rawText.trim().startsWith('<')) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = null;
        }
      }

      if (res.ok && data && typeof data === 'object') {
        setFirmSettings({
          stampUrl: data.stampUrl || "",
          signatureUrl: data.signatureUrl || "",
          advocateName: data.advocateName || "",
          stamps: Array.isArray(data.stamps) ? data.stamps : []
        });
      } else {
        showDocNotice("error", data?.error || "Unable to save stamp/signature settings right now. Please try again.");
      }
    } catch {
      showDocNotice("error", "Unable to reach the server to save settings. Please try again.");
    }
  };

  // Generate detailed text-based legal document report for downloading
  const generateMockDocText = (doc: Document) => {
    return `==========================================================
OFFICIAL RECORD - LEXSCRIPT LEDGER SECURE REPOSITORY
Kurumi Esendi Advocates, NAIROBI, KENYA
==========================================================

DOCUMENT ID: ${doc.id}
DOCUMENT TITLE: ${doc.name}
CATEGORY: ${doc.category}
VERSION: v${doc.version}
ASSOCIATED MATTER: ${doc.caseTitle || "General Corporate Records"}
UPLOADED BY: ${doc.uploadedByName}
DATE FILED: ${doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleString() : "N/A"}
SIGNATURE STATUS: ${doc.digitalSignedBy ? `Signed & Stamped by ${doc.digitalSignedBy}${doc.stampLabel ? ` (${doc.stampLabel})` : ""}` : "Pending Super Admin Signature & Stamp"}

----------------------------------------------------------
PREAMBLE & PLEADINGS STATEMENT:
This document serves as an official record stored in the
Kurumi Esendi Advocates Secure Vault.
Pursuant to the Advocates Act (Cap 16) and Section 134 of the
Evidence Act (Cap 80), access and modifications are logged.
----------------------------------------------------------`;
  };

  // Request-based signing (DocuSign-style workflow)
  const canRequestSignature = Boolean(
    currentUser &&
    [UserRole.SUPER_ADMIN, UserRole.ADVOCATE, UserRole.MANAGING_PARTNER, UserRole.LAWYER, UserRole.PARALEGAL].includes(currentUser.role)
  );

  const pendingRequestForDoc = (doc: Document) =>
    signatureRequests.find(r => r.documentId === doc.id && r.signeeId === currentUser?.id && r.status === "PENDING");

  const requestSignatureForDoc = (doc: Document) => {
    const firstActive = users.find(u => u.status === "ACTIVE" && u.id !== currentUser?.id);
    setRequestSignatureDoc(doc);
    setSignatureSigneeId(firstActive?.id || "");
    setSignatureRequestMessage("");
  };

  const handleSendSignatureRequest = async () => {
    if (!requestSignatureDoc || !signatureSigneeId || !currentUser) return;
    setRequestSignatureBusy(true);
    try {
      const res = await fetch(`/api/documents/${requestSignatureDoc.id}/signature-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-id": currentUser.id },
        body: JSON.stringify({ signeeId: signatureSigneeId, message: signatureRequestMessage })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showDocNotice("error", data.error || "Unable to send the signature request.");
        return;
      }
      showDocNotice("success", `Signature request sent to ${data.signeeName || "the selected signee"}.`);
      setRequestSignatureDoc(null);
      systemInitLoad();
    } catch {
      showDocNotice("error", "Network error while sending the signature request.");
    } finally {
      setRequestSignatureBusy(false);
    }
  };

  const handleOpenSignatureRequest = (request: SignatureRequest) => {
    const doc = request.document || documents.find(d => d.id === request.documentId);
    if (!doc) {
      showDocNotice("error", "The document for this signature request is no longer available.");
      return;
    }
    setPreviewMode(doc.contentUrl ? "FILE" : "CERTIFICATE");
    setSignatureRequestForSigning(request);
    setViewingDocSigningMode(true);
    setViewingDoc(doc);
  };

  const handleCancelSignatureRequest = async (request: SignatureRequest) => {
    if (!currentUser) return;
    try {
      const res = await fetch(`/api/signature-requests/${request.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-user-id": currentUser.id }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showDocNotice("error", data.error || "Unable to cancel the signature request.");
        return;
      }
      showDocNotice("success", "Signature request cancelled.");
      systemInitLoad();
    } catch {
      showDocNotice("error", "Network error while cancelling the signature request.");
    }
  };

  // Open a direct signing link (/sign/<token>) after the signee is authenticated.
  useEffect(() => {
    if (!currentUser || !pendingSignToken) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/signature-requests/token/${encodeURIComponent(pendingSignToken)}`, {
          headers: { 'x-user-id': currentUser.id }
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || !data.document) {
          showDocNotice("error", data.error || "This signing link is invalid or the document is no longer available.");
        } else {
          handleOpenSignatureRequest(data as SignatureRequest);
        }
        setPendingSignToken(null);
        try { window.history.replaceState({}, "", "/"); } catch {}
      } catch {
        if (!cancelled) showDocNotice("error", "Network error while opening the signature request.");
      }
    })();
    return () => { cancelled = true; };
  }, [currentUser, pendingSignToken]);

  // Open document directly into Super Admin interactive Signing & Stamping Studio
  const handleOpenDocForSigning = (doc: Document) => {
    if (currentUser?.role !== UserRole.SUPER_ADMIN) {
      showDocNotice("error", "Access denied. Only the Super Admin can sign and stamp documents.");
      return;
    }
    setPreviewMode(doc.contentUrl ? "FILE" : "CERTIFICATE");
    setSignatureRequestForSigning(null);
    setViewingDocSigningMode(true);
    setViewingDoc(doc);
  };

  const handleDeleteDoc = async (doc: Document) => {
    if (!currentUser) return;
    try {
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: 'DELETE',
        headers: { 'x-user-id': currentUser.id }
      });
      if (res.ok) {
        setDocDeleteConfirmId(null);
        if (viewingDoc?.id === doc.id) {
          setViewingDoc(null);
        }
        showDocNotice("success", `"${doc.name}" removed from the Document Vault.`);
        systemInitLoad();
      } else {
        const err = await res.json().catch(() => ({}));
        showDocNotice("error", err.error || "Could not remove document.");
      }
    } catch (err) {
      showDocNotice("error", "Network error while removing document.");
    }
  };

  const handleLogOpen = async (doc: Document) => {
    setPreviewMode(doc.contentUrl ? "FILE" : "CERTIFICATE");
    setSignatureRequestForSigning(null);
    setViewingDocSigningMode(false);
    setViewingDoc(doc);
    if (!currentUser) return;
    try {
      await fetch(`/api/documents/${doc.id}/log-open`, {
        method: 'POST',
        headers: { 'x-user-id': currentUser.id }
      });
      systemInitLoad();
    } catch (err) {
      console.error("Failed to log document open event:", err);
    }
  };

  const handleLogDownload = async (doc: Document) => {
    if (!currentUser) return;
    try {
      await fetch(`/api/documents/${doc.id}/log-download`, {
        method: 'POST',
        headers: { 'x-user-id': currentUser.id }
      });
      systemInitLoad();
    } catch (err) {
      console.error("Failed to log document download event:", err);
    }
  };

  const handleCreateMemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    try {
      const attachments = [];
      if (memoAttachmentName && memoAttachmentBase64) {
        attachments.push({
          name: memoAttachmentName,
          contentUrl: memoAttachmentBase64
        });
      }

      const res = await fetch("/api/communications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser.id
        },
        body: JSON.stringify({
          ...newMemoData,
          attachments
        })
      });

      if (res.ok) {
        setNewMemoData({
          title: "",
          content: "",
          type: "MEMO",
          priority: "NORMAL",
          targetDepartment: "ALL",
          isPinned: false,
          scheduledFor: ""
        });
        setMemoAttachmentName("");
        setMemoAttachmentBase64("");
        setMemoCreateModal(false);
        systemInitLoad();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to publish memo.");
      }
    } catch (err) {
      console.error("Memo creation failure:", err);
    }
  };

  const handleViewMemo = async (comm: any) => {
    setSelectedMemo(comm);
    if (!currentUser) return;
    try {
      const res = await fetch(`/api/communications/${comm.id}/view`, {
        method: "POST",
        headers: { "x-user-id": currentUser.id }
      });
      if (res.ok) {
        const updated = await res.json();
        setCommunications(prev => prev.map(c => c.id === comm.id ? updated : c));
        // Force list state refresh
        const h = { 'x-user-id': currentUser.id };
        fetch('/api/communications', { headers: h })
          .then(r => r.json())
          .then(resComms => {
            if (Array.isArray(resComms)) setCommunications(resComms);
          });
      }
    } catch (err) {
      console.error("Failed to post memo view:", err);
    }
  };

  const handleDeleteMemo = async (commId: string) => {
    if (!currentUser) return;
    if (!window.confirm("Are you sure you want to withdraw this communication? This action is irreversible.")) return;
    try {
      const res = await fetch(`/api/communications/${commId}`, {
        method: "DELETE",
        headers: { "x-user-id": currentUser.id }
      });
      if (res.ok) {
        setSelectedMemo(null);
        systemInitLoad();
      }
    } catch (err) {
      console.error("Memo delete failure:", err);
    }
  };

  // STAFF PERFORMANCE & TASK ASSIGNMENT HANDLERS
  const handleCreatePerformanceTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    try {
      const isOther = newPerformanceTaskData.caseId === "OTHER";
      const assignedUser = users.find(u => u.id === newPerformanceTaskData.assignedToId);
      const linkedCase = !isOther ? cases.find(c => c.id === newPerformanceTaskData.caseId) : undefined;
      const isUpdatingExistingTask = !isOther && Boolean(newPerformanceTaskData.existingTaskId);

      const payload = {
        title: newPerformanceTaskData.title,
        description: newPerformanceTaskData.description,
        assignedToId: newPerformanceTaskData.assignedToId,
        assignedToName: assignedUser ? assignedUser.name : "Unassigned Staff",
        startDate: newPerformanceTaskData.startDate || undefined,
        dueDate: newPerformanceTaskData.dueDate,
        priority: newPerformanceTaskData.priority,
        caseId: isOther ? "" : (newPerformanceTaskData.caseId || ""),
        caseTitle: isOther
          ? (newPerformanceTaskData.otherLabel.trim() || "Other (Custom Directive)")
          : (linkedCase ? linkedCase.title : ""),
        isOtherTask: isOther,
        instructions: newPerformanceTaskData.instructions,
        status: newPerformanceTaskData.status || "PENDING",
        ...(isUpdatingExistingTask
          ? { notifyAssignee: true }
          : {
              comments: [],
              attachments: [],
              workAttachments: [],
              workUpdate: "",
              createdAt: new Date().toISOString()
            })
      };

      const res = await fetch(
        isUpdatingExistingTask ? `/api/tasks/${newPerformanceTaskData.existingTaskId}` : "/api/tasks",
        {
          method: isUpdatingExistingTask ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
            "x-user-id": currentUser.id
          },
          body: JSON.stringify(payload)
        }
      );

      if (res.ok) {
        setNewPerformanceTaskData({
          title: "",
          description: "",
          assignedToId: "",
          assignedToName: "",
          startDate: "",
          dueDate: "",
          status: "PENDING",
          priority: "MEDIUM",
          caseId: "",
          caseTitle: "",
          existingTaskId: "",
          otherLabel: "",
          instructions: ""
        });
        setTaskCreateModalOpen(false);
        systemInitLoad();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to assign task.");
      }
    } catch (err) {
      console.error("Task assignment failure:", err);
    }
  };

  const acknowledgeTaskNotification = async (
    taskId: string,
    via: "TEAMS_MESSAGES" | "EMAIL_ALERT" | "NOTIFICATION_BELL" | "TASK_CONSOLE" = "TASK_CONSOLE"
  ) => {
    if (!currentUser) return;
    setUnreadTasksNotification(prev => prev.filter(id => id !== taskId));
    try {
      const res = await fetch(`/api/tasks/${taskId}/acknowledge`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser.id
        },
        body: JSON.stringify({ via })
      });
      if (res.ok) {
        const updatedTask = await res.json();
        setTasks(prev => prev.map(t => (t.id === taskId ? updatedTask : t)));
        setSelectedPerformanceTask((prev: any) => (prev && prev.id === taskId ? updatedTask : prev));
        systemInitLoad();
      }
    } catch (err) {
      console.error("Task acknowledge failure:", err);
    }
  };

  const markConversationRead = async (partnerId: string) => {
    if (!currentUser || !partnerId) return;
    try {
      const nowIso = new Date().toISOString();
      setMessages(prev =>
        prev.map(m =>
          m.senderId === partnerId && m.receiverId === currentUser.id && !m.isRead
            ? { ...m, isRead: true, seenByReceiverAt: nowIso }
            : m
        )
      );
      const res = await fetch("/api/messages/mark-conversation-read", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser.id
        },
        body: JSON.stringify({ partnerId })
      });
      if (res.ok) {
        systemInitLoad();
      }
    } catch (err) {
      console.error("Failed marking conversation read:", err);
    }
  };

  const handleOpenEmailNotification = async (emailItem: EmailNotification) => {
    setSelectedEmailAlert(emailItem);
    setNotifBellOpen(false);
    if (!currentUser || emailItem.openedAt || emailItem.recipientId !== currentUser.id) return;
    try {
      const res = await fetch(`/api/email-notifications/${emailItem.id}/open`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser.id
        }
      });
      if (res.ok) {
        const updatedEmail = await res.json();
        setEmailNotifications(prev => prev.map(e => (e.id === emailItem.id ? updatedEmail : e)));
        setSelectedEmailAlert(updatedEmail);
        systemInitLoad();
      }
    } catch (err) {
      console.error("Failed opening email alert:", err);
    }
  };

  const dismissPerformanceTaskNotification = (taskId: string) => {
    if (!currentUser) return;
    const matched = tasks.find(t => t.id === taskId);
    if (matched && matched.assignedToId === currentUser.id && !matched.seenByAssignee) {
      acknowledgeTaskNotification(taskId, "TASK_CONSOLE");
      return;
    }
    setUnreadTasksNotification(prev => prev.filter(id => id !== taskId));
  };

  const handleUpdateTaskStatus = async (taskId: string, newStatus: string) => {
    if (!currentUser) return;
    try {
      const existingTask = tasks.find(t => t.id === taskId);
      if (!existingTask) return;

      const payload: any = { status: newStatus };
      if (newStatus === "COMPLETED") {
        payload.completedAt = new Date().toISOString();
      }

      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser.id
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        // Log action on status shift
        await fetch('/api/audit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': currentUser.id
          },
          body: JSON.stringify({
            action: 'TASK_STATUS_TRANSFER',
            module: 'TASK',
            details: `Task status for "${existingTask.title}" updated to ${newStatus} by ${currentUser.name}`
          })
        }).catch(() => {});
        
        systemInitLoad();
        if (selectedPerformanceTask && selectedPerformanceTask.id === taskId) {
          setSelectedPerformanceTask(prev => ({ ...prev, ...payload }));
        }
      }
    } catch (err) {
      console.error("Task status update failure:", err);
    }
  };

  const handleAddTaskComment = async (taskId: string) => {
    if (!currentUser || !taskCommentText.trim()) return;
    try {
      const existingTask = tasks.find(t => t.id === taskId);
      if (!existingTask) return;

      const currentComments = existingTask.comments || [];
      const newComment = {
        id: "comm_t_" + Math.random().toString(36).substring(2, 9),
        userName: currentUser.name,
        userId: currentUser.id,
        comment: taskCommentText,
        timestamp: new Date().toISOString()
      };

      const updatedComments = [...currentComments, newComment];

      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser.id
        },
        body: JSON.stringify({ comments: updatedComments })
      });

      if (res.ok) {
        setTaskCommentText("");
        systemInitLoad();
        if (selectedPerformanceTask && selectedPerformanceTask.id === taskId) {
          setSelectedPerformanceTask(prev => ({ ...prev, comments: updatedComments }));
        }
      }
    } catch (err) {
      console.error("Failure adding comment to task:", err);
    }
  };

  const handleUploadTaskWorkUpdate = async (taskId: string) => {
    if (!currentUser) return;
    if (!taskWorkUpdateText.trim() && !taskUploadFileBase64) return;
    try {
      const existingTask = tasks.find(t => t.id === taskId);
      if (!existingTask) return;

      const currentWorkAttachments = existingTask.workAttachments || [];
      const updatedWorkAttachments = [...currentWorkAttachments];

      if (taskUploadFileName && taskUploadFileBase64) {
        updatedWorkAttachments.push({
          name: taskUploadFileName,
          contentUrl: taskUploadFileBase64,
          uploadedBy: currentUser.name,
          uploadedAt: new Date().toISOString()
        });
      }

      const payloadObj: any = {
        workUpdate: taskWorkUpdateText || existingTask.workUpdate,
        workAttachments: updatedWorkAttachments
      };

      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser.id
        },
        body: JSON.stringify(payloadObj)
      });

      if (res.ok) {
        setTaskWorkUpdateText("");
        setTaskUploadFileName("");
        setTaskUploadFileBase64("");
        
        await fetch('/api/audit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': currentUser.id
          },
          body: JSON.stringify({
            action: 'TASK_WORK_UPLOAD',
            module: 'TASK',
            details: `Work update and file uploaded for task "${existingTask.title}" by ${currentUser.name}`
          })
        }).catch(() => {});

        systemInitLoad();
        if (selectedPerformanceTask && selectedPerformanceTask.id === taskId) {
          setSelectedPerformanceTask(prev => ({ 
            ...prev, 
            workUpdate: payloadObj.workUpdate,
            workAttachments: updatedWorkAttachments
          }));
        }
        alert("Work progress update successfully recorded.");
      }
    } catch (err) {
      console.error("Failed uploading work update:", err);
    }
  };

  const handleReassignTask = async (taskId: string, targetStaffId: string) => {
    if (!currentUser) return;
    const targetUser = users.find(u => u.id === targetStaffId);
    if (!targetUser) return;
    try {
      const existingTask = tasks.find(t => t.id === taskId);
      if (!existingTask) return;

      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser.id
        },
        body: JSON.stringify({
          assignedToId: targetUser.id,
          assignedToName: targetUser.name,
          notifyAssignee: true
        })
      });

      if (res.ok) {
        const updatedTask = await res.json().catch(() => null);
        await fetch('/api/audit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': currentUser.id
          },
          body: JSON.stringify({
            action: 'TASK_REASSIGN',
            module: 'TASK',
            details: `Reassigned task "${existingTask.title}" to ${targetUser.name} by ${currentUser.name}`
          })
        }).catch(() => {});

        systemInitLoad();
        if (selectedPerformanceTask && selectedPerformanceTask.id === taskId) {
          setSelectedPerformanceTask((prev: any) =>
            updatedTask
              ? updatedTask
              : {
                  ...prev,
                  assignedToId: targetUser.id,
                  assignedToName: targetUser.name
                }
          );
        }
        alert(`Successfully reassigned task to ${targetUser.name}`);
      }
    } catch (err) {
      console.error("Reassign failure:", err);
    }
  };

  // LEAVE OPERATION HANDLERS
  const handleCreateLeaveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!newLeaveData.startDate || !newLeaveData.endDate) {
      alert("Please select both start and end dates.");
      return;
    }
    
    try {
      const res = await fetch("/api/leaves", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser.id
        },
        body: JSON.stringify(newLeaveData)
      });
      if (res.ok) {
        setNewLeaveData({
          leaveType: 'ANNUAL' as LeaveType,
          startDate: '',
          endDate: '',
          reason: '',
          attachmentName: '',
          attachmentUrl: ''
        });
        setLeaveModalOpen(false);
        systemInitLoad();
        alert("Leave request submitted successfully. It is now pending management review.");
      } else {
        const err = await res.json();
        alert(err.error || "Failed to submit leave request.");
      }
    } catch (e) {
      console.error("Leave request failed:", e);
    }
  };

  const handleUpdateLeaveStatus = async (leaveId: string, status: LeaveStatus, comments: string) => {
    if (!currentUser) return;
    try {
      const res = await fetch(`/api/leaves/${leaveId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUser.id
        },
        body: JSON.stringify({ status, comments })
      });
      if (res.ok) {
        systemInitLoad();
        setSelectedLeave(null);
        alert(`Leave request updated status to ${status}`);
      } else {
        const err = await res.json();
        alert(err.error || "Failed to update leave status.");
      }
    } catch (e) {
      console.error("Leave update failed:", e);
    }
  };

  const handleLeaveDocChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setNewLeaveData(prev => ({
        ...prev,
        attachmentName: file.name,
        attachmentUrl: reader.result as string
      }));
    };
    reader.readAsDataURL(file);
  };

  // Super Admin widget to upload her signature and named stamp library (Received, Accepted, Agreed, etc.)
  const renderAdminStampAndSignatureCard = () => {
    if (currentUser?.role !== UserRole.SUPER_ADMIN) return null;
    const savedStamps: StampPreset[] = Array.isArray(firmSettings.stamps) ? firmSettings.stamps : [];
    const targetStampLabel =
      vaultStampLabelDraft === "CUSTOM"
        ? (vaultCustomStampDraft.trim().toUpperCase() || "CUSTOM STAMP")
        : vaultStampLabelDraft;

    const isPngFile = (file: File) =>
      file.type === "image/png" || file.name.toLowerCase().endsWith(".png");

    return (
      <div className="bg-slate-50 p-5 rounded-xl border border-brand-gold/30 shadow-md mb-6 font-sans space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-brand-gold shrink-0" />
          <div>
            <h4 className="font-display font-bold text-xs text-brand-blue uppercase font-mono">Super Admin: Signature &amp; Stamp Library</h4>
            <p className="text-[11px] text-slate-500">
              Upload your Advocate Signature and specific stamp images in PNG (.png) format only (e.g. Received, Accepted, Agreed). Open any document to drag and resize them onto the exact fields.
            </p>
          </div>
        </div>

        {stampUploadError && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{stampUploadError}</span>
            </div>
            <button onClick={() => setStampUploadError("")} className="text-rose-500 hover:text-rose-800 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {/* Advocate Name */}
          <div>
            <label className="block text-slate-500 uppercase font-semibold text-[9.5px] mb-1 font-mono">Advocate Name</label>
            <input
              type="text"
              value={firmSettings.advocateName}
              onChange={(e) => {
                const updated = { ...firmSettings, advocateName: e.target.value };
                setFirmSettings(updated);
                handleUpdateFirmSettings(updated);
              }}
              placeholder="Kurumi Esendi, Senior Counsel"
              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-slate-800"
            />
          </div>

          {/* Upload Signature (PNG Only) */}
          <div>
            <label className="block text-slate-500 uppercase font-semibold text-[9.5px] mb-1 font-mono">
              Advocate Signature (PNG Only)
            </label>
            <div className="relative border border-dashed border-slate-300 hover:border-brand-gold bg-white p-1.5 rounded text-center cursor-pointer transition-colors">
              <input
                type="file"
                accept=".png,image/png"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (!isPngFile(file)) {
                    const msg = "Only PNG (.png) format is accepted for the Advocate Signature.";
                    setStampUploadError(msg);
                    showDocNotice("error", msg);
                    return;
                  }
                  setStampUploadError("");
                  const r = new FileReader();
                  r.onload = () => {
                    const dataUrl = r.result as string;
                    if (!dataUrl.startsWith("data:image/png")) {
                      const msg = "Only PNG (.png) format is accepted for the Advocate Signature.";
                      setStampUploadError(msg);
                      showDocNotice("error", msg);
                      return;
                    }
                    const updated = { ...firmSettings, signatureUrl: dataUrl };
                    setFirmSettings(updated);
                    handleUpdateFirmSettings(updated);
                  };
                  r.readAsDataURL(file);
                }}
              />
              <span className="text-[10px] text-slate-600 block font-sans truncate">
                {firmSettings.signatureUrl ? "✓ Signature PNG Uploaded (Click to Replace)" : "Upload Signature (PNG Only)"}
              </span>
            </div>
          </div>

          {/* Upload Named Stamp (Received, Accepted, Agreed, etc.) */}
          <div className="space-y-1.5">
            <label className="block text-slate-500 uppercase font-semibold text-[9.5px] mb-1 font-mono">
              Add / Update Stamp (PNG Only)
            </label>
            <div className="flex gap-1.5">
              <select
                value={vaultStampLabelDraft}
                onChange={(e) => setVaultStampLabelDraft(e.target.value)}
                className="px-2 py-1.5 bg-white border border-slate-200 rounded text-[11px] font-semibold text-brand-blue"
              >
                <option value="RECEIVED">RECEIVED</option>
                <option value="ACCEPTED">ACCEPTED</option>
                <option value="AGREED">AGREED</option>
                <option value="APPROVED">APPROVED</option>
                <option value="CERTIFIED TRUE COPY">CERTIFIED TRUE COPY</option>
                <option value="CUSTOM">CUSTOM...</option>
              </select>
              <label className="flex-1 border border-dashed border-slate-300 hover:border-brand-gold bg-white px-2 py-1.5 rounded text-center cursor-pointer text-[10px] text-slate-700 font-medium truncate">
                <span>Upload &ldquo;{targetStampLabel}&rdquo; PNG</span>
                <input
                  type="file"
                  accept=".png,image/png"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (!isPngFile(file)) {
                      const msg = "Only PNG (.png) format is accepted for the Stamp.";
                      setStampUploadError(msg);
                      showDocNotice("error", msg);
                      return;
                    }
                    setStampUploadError("");
                    const r = new FileReader();
                    r.onload = () => {
                      const dataUrl = r.result as string;
                      if (!dataUrl.startsWith("data:image/png")) {
                        const msg = "Only PNG (.png) format is accepted for the Stamp.";
                        setStampUploadError(msg);
                        showDocNotice("error", msg);
                        return;
                      }
                      const filtered = savedStamps.filter(s => s.label.toUpperCase() !== targetStampLabel.toUpperCase());
                      const nextStamps: StampPreset[] = [
                        {
                          id: "stp_" + Math.random().toString(36).substring(2, 9),
                          label: targetStampLabel,
                          imageUrl: dataUrl,
                          uploadedAt: new Date().toISOString()
                        },
                        ...filtered
                      ];
                      const updated = { ...firmSettings, stampUrl: dataUrl, stamps: nextStamps };
                      setFirmSettings(updated);
                      handleUpdateFirmSettings(updated);
                    };
                    r.readAsDataURL(file);
                  }}
                />
              </label>
            </div>
            {vaultStampLabelDraft === "CUSTOM" && (
              <input
                type="text"
                value={vaultCustomStampDraft}
                onChange={(e) => setVaultCustomStampDraft(e.target.value)}
                placeholder="Custom stamp label (e.g. FILED)"
                className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-[11px]"
              />
            )}
          </div>
        </div>

        {/* Visual Previews Row */}
        {(firmSettings.signatureUrl || savedStamps.length > 0) && (
          <div className="pt-3 border-t border-slate-200/60 flex flex-wrap items-center gap-4 bg-white p-3 text-xs rounded border border-slate-200">
            {firmSettings.signatureUrl && (
              <div className="text-center border border-slate-100 rounded-lg p-2 bg-slate-50">
                <span className="text-[9px] text-slate-400 block uppercase font-mono font-bold mb-1">Uploaded Signature</span>
                <img src={firmSettings.signatureUrl} alt="Advocate Signature" className="h-10 w-28 object-contain mx-auto bg-white border p-1 rounded" referrerPolicy="no-referrer" />
              </div>
            )}
            {savedStamps.map(stp => (
              <div key={stp.id} className="text-center border border-slate-100 rounded-lg p-2 bg-slate-50 relative pr-6">
                <button
                  type="button"
                  onClick={() => {
                    const updated = { ...firmSettings, stamps: savedStamps.filter(s => s.id !== stp.id) };
                    setFirmSettings(updated);
                    handleUpdateFirmSettings(updated);
                  }}
                  title="Remove stamp"
                  className="absolute top-1.5 right-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
                <span className="text-[9px] text-brand-blue block uppercase font-mono font-bold mb-1">{stp.label}</span>
                <img src={stp.imageUrl} alt={stp.label} className="h-12 w-14 object-contain mx-auto bg-white border p-1 rounded" referrerPolicy="no-referrer" />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Add or Update Schedule on Kurumi Esendi's Calendar (Kurumi Esendi & Claire)
  const openScheduleModal = (dateStr?: string, evToEdit?: CalendarEvent) => {
    if (evToEdit) {
      const startIso = evToEdit.start || new Date().toISOString();
      const endIso = evToEdit.end || startIso;
      const datePart = startIso.includes("T") ? startIso.split("T")[0] : startIso.slice(0, 10);
      const startTimePart = startIso.includes("T") ? startIso.split("T")[1].slice(0, 5) : "09:30";
      const endTimePart = endIso.includes("T") ? endIso.split("T")[1].slice(0, 5) : "11:00";
      setEditingEventId(evToEdit.id);
      setNewEventData({
        title: evToEdit.title || "",
        description: evToEdit.description || "",
        type: (evToEdit.type === "HEARING" || evToEdit.type === "TASK_DEADLINE") ? "CLIENT_MEETING" : evToEdit.type,
        date: datePart,
        startTime: startTimePart,
        endTime: endTimePart,
        clientName: evToEdit.clientName || "",
        caseId: evToEdit.caseId || "",
        location: (evToEdit.location === "Advocate's Meeting" || evToEdit.location === "Claire's Office" || evToEdit.location === "Boardroom")
          ? evToEdit.location
          : "Advocate's Meeting"
      });
    } else {
      const fallbackDate = dateStr || selectedCalendarDate || new Date().toISOString().split("T")[0];
      setEditingEventId(null);
      setNewEventData({
        title: '',
        description: '',
        type: 'CLIENT_MEETING',
        date: fallbackDate,
        startTime: '09:30',
        endTime: '11:00',
        clientName: '',
        caseId: '',
        location: "Advocate's Meeting"
      });
    }
    setNewEventModal(true);
  };

  const handleBookEvent = async () => {
    if (!currentUser) return;
    const datePart = newEventData.date || new Date().toISOString().split("T")[0];
    const startTimePart = newEventData.startTime || "09:30";
    const endTimePart = newEventData.endTime || "11:00";
    const startIso = `${datePart}T${startTimePart}:00Z`;
    const endIso = `${datePart}T${endTimePart}:00Z`;
    const matchedCase = newEventData.caseId ? cases.find(c => c.id === newEventData.caseId) : undefined;
    const selectedVenue = (newEventData.location === "Advocate's Meeting" || newEventData.location === "Claire's Office" || newEventData.location === "Boardroom")
      ? newEventData.location
      : "Advocate's Meeting";

    const dataToSend = {
      title: newEventData.title.trim() || "Client & Chambers Engagement",
      description: newEventData.description.trim(),
      start: startIso,
      end: endIso,
      type: newEventData.type,
      clientName: newEventData.clientName.trim(),
      caseId: newEventData.caseId || undefined,
      caseTitle: matchedCase?.title || "",
      attendeeIds: ["usr_admin", "usr_advocate"],
      location: selectedVenue
    };

    try {
      const url = editingEventId ? `/api/events/${editingEventId}` : '/api/events';
      const method = editingEventId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify(dataToSend)
      });
      if (res.ok) {
        setNewEventModal(false);
        setEditingEventId(null);
        systemInitLoad();
        setNewEventData({
          title: '',
          description: '',
          type: 'CLIENT_MEETING',
          date: '',
          startTime: '09:30',
          endTime: '11:00',
          clientName: '',
          caseId: '',
          location: "Advocate's Meeting"
        });
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Unable to save schedule.");
      }
    } catch {
      alert("Failed saving schedule to My Calendar");
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!currentUser) return;
    try {
      const res = await fetch(`/api/events/${eventId}`, {
        method: 'DELETE',
        headers: { 'x-user-id': currentUser.id }
      });
      if (res.ok) {
        systemInitLoad();
      }
    } catch {
      alert("Failed removing schedule");
    }
  };

  const acknowledgeScheduleAlert = async (alertId: string) => {
    if (!currentUser) return;
    const nowIso = new Date().toISOString();
    setScheduleAlerts(prev => prev.map(a => (a.id === alertId ? { ...a, acknowledgedAt: nowIso, acknowledgedBy: currentUser.name } : a)));
    try {
      await fetch(`/api/schedule-alerts/${alertId}/acknowledge`, {
        method: 'POST',
        headers: { 'x-user-id': currentUser.id }
      });
      systemInitLoad();
    } catch {
      // Keep optimistic state
    }
  };

  const acknowledgeAllScheduleAlerts = async () => {
    if (!currentUser) return;
    const nowIso = new Date().toISOString();
    setScheduleAlerts(prev => prev.map(a => (!a.acknowledgedAt ? { ...a, acknowledgedAt: nowIso, acknowledgedBy: currentUser.name } : a)));
    try {
      await fetch('/api/schedule-alerts/acknowledge-all', {
        method: 'POST',
        headers: { 'x-user-id': currentUser.id }
      });
      systemInitLoad();
    } catch {
      // Keep optimistic state
    }
  };

  const openScheduleAlertInCalendar = (alertItem: ScheduleAlert) => {
    if (alertItem.date) {
      const parts = alertItem.date.split("-");
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        if (!Number.isNaN(y) && !Number.isNaN(m)) {
          setCalendarYear(y);
          setCalendarMonth(m);
        }
      }
      setSelectedCalendarDate(alertItem.date);
    }
    setActiveTab('calendar');
    acknowledgeScheduleAlert(alertItem.id);
  };

  // Create Invoice
  const handleCreateInvoice = async () => {
    if (!currentUser) return;
    const items = [
      {
        id: "li_" + Date.now(),
        description: newInvoiceData.lineItemDesc,
        quantity: 1,
        rate: Number(newInvoiceData.lineItemRate),
        amount: Number(newInvoiceData.lineItemRate)
      }
    ];

    const payload = {
      clientId: newInvoiceData.clientId,
      clientName: newInvoiceData.clientName,
      caseId: newInvoiceData.caseId || undefined,
      notes: newInvoiceData.notes,
      lineItems: items
    };

    try {
      const res = await fetch('/api/billing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setNewInvoiceModal(false);
        systemInitLoad();
      }
    } catch {
      alert("Invoicing entry creation failed");
    }
  };

  // Enroll New Client from Ledger & Invoices (Super Admin or Receptionist)
  const handleEnrollClientInBilling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (currentUser.role !== UserRole.SUPER_ADMIN && currentUser.role !== UserRole.RECEPTIONIST) return;

    const trimmedName = billingEnrollForm.name.trim();
    const trimmedEmail = billingEnrollForm.email.trim();
    const trimmedPhone = billingEnrollForm.phone.trim();
    const trimmedBrief = billingEnrollForm.assistanceBrief.trim();

    if (!trimmedName) {
      setBillingEnrollNotice({ type: "error", message: "Please enter the client or organization name." });
      return;
    }
    if (!trimmedEmail && !trimmedPhone) {
      setBillingEnrollNotice({ type: "error", message: "Please provide client email or phone contact details." });
      return;
    }
    if (!trimmedBrief) {
      setBillingEnrollNotice({ type: "error", message: "Please write a brief of the assistance the client is seeking." });
      return;
    }

    setBillingEnrollSaving(true);
    setBillingEnrollNotice({ type: "", message: "" });
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          name: trimmedName,
          clientType: billingEnrollForm.clientType,
          email: trimmedEmail,
          phone: trimmedPhone,
          assistanceBrief: trimmedBrief,
          notes: trimmedBrief
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBillingEnrollNotice({ type: "error", message: data.error || "Could not enroll client record." });
        return;
      }
      setClients(prev => [data, ...prev]);
      setBillingEnrollForm({
        name: "",
        clientType: "INDIVIDUAL",
        email: "",
        phone: "",
        assistanceBrief: ""
      });
      setBillingEnrollNotice({
        type: "success",
        message: `Client "${data.name}" (${data.clientType === "INDIVIDUAL" ? "Individual" : "Organization"}) enrolled and saved for firm records.`
      });
    } catch {
      setBillingEnrollNotice({ type: "error", message: "Network error while saving client record." });
    } finally {
      setBillingEnrollSaving(false);
    }
  };

  // Secure message transmission
  const handleSendMessage = async () => {
    if (!currentUser || !newMessageText) return;
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          receiverId: chatRecipientId,
          content: newMessageText
        })
      });
      if (res.ok) {
        setNewMessageText('');
        systemInitLoad();
      }
    } catch {
      alert("Failed delivering internal communication pack.");
    }
  };

  // Advisory smart copilot
  const submitAiCopilotQuery = async () => {
    if (!currentUser || !aiPrompt) return;
    setAiPending(true);
    const queryTemp = aiPrompt;
    setAiPrompt('');
    
    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          prompt: queryTemp,
          caseContext: selectedCase ? `${selectedCase.title} - ${selectedCase.description}` : undefined
        })
      });
      const data = await res.json();
      if (res.ok) {
        setAiHistory([
          { prompt: queryTemp, answer: data.answer, date: new Date().toLocaleTimeString() },
          ...aiHistory
        ]);
        systemInitLoad();
      }
    } catch {
      alert("Copilot system error");
    } finally {
      setAiPending(false);
    }
  };

  // Toggle single task status and update state
  const handleToggleTaskStatus = async (taskId: string, currentStatus: string) => {
    if (!currentUser) return;
    const newStatus = currentStatus === "COMPLETED" ? "PENDING" : "COMPLETED";
    
    // Optimistically update local react state for instant reactivity
    setTasks(prevTasks => prevTasks.map(t => 
      t.id === taskId ? { 
        ...t, 
        status: newStatus, 
        completedAt: newStatus === "COMPLETED" ? new Date().toISOString() : undefined 
      } : t
    ));

    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          status: newStatus
        })
      });

      if (!res.ok) {
        // Rollback state if server request fails
        const originalStatus = currentStatus;
        setTasks(prevTasks => prevTasks.map(t => 
          t.id === taskId ? { ...t, status: originalStatus, completedAt: originalStatus === "COMPLETED" ? t.completedAt : undefined } : t
        ));
        alert("Failed to update task status.");
      } else {
        // Trigger a fresh reload of all metadata from backend
        systemInitLoad();
      }
    } catch (err) {
      // Rollback state on network error
      setTasks(prevTasks => prevTasks.map(t => 
        t.id === taskId ? { ...t, status: currentStatus, completedAt: currentStatus === "COMPLETED" ? t.completedAt : undefined } : t
      ));
      console.error(err);
    }
  };

  // Helper calculation metrics 
  const totalBilled = billings.reduce((sum, b) => b.status === "PAID" ? sum + b.totalAmount : sum, 0);
  const outstandingBilled = billings.reduce((sum, b) => b.status === "SENT" ? sum + b.totalAmount : sum, 0);
  const overdueTasksCount = tasks.filter(t => t.status === "OVERDUE" || t.status === "ESCALATED").length;

  // Case completion progress tracking logic
  const getCaseProgress = (caseId: string, caseStatus: string) => {
    if (caseStatus === "CLOSED" || caseStatus === "ARCHIVED") {
      return { percentage: 100, completed: true, totalTasks: 0, completedTasks: 0, hasTasks: false };
    }
    const caseTasks = tasks.filter(t => t.caseId === caseId);
    if (caseTasks.length === 0) {
      return { percentage: 0, completed: false, totalTasks: 0, completedTasks: 0, hasTasks: false };
    }
    const completedTasks = caseTasks.filter(t => t.status === "COMPLETED").length;
    const totalTasks = caseTasks.length;
    const percentage = Math.round((completedTasks / totalTasks) * 100);
    const completed = percentage === 100;
    return { percentage, completed, totalTasks, completedTasks, hasTasks: true };
  };

  // Filter dynamic metrics per login user role
  const isReceptionist = currentUser?.role === UserRole.RECEPTIONIST;
  const canModule = (module: ModuleKey) => canAccessModule(currentUser, rolePermissions, module);
  const canManageMyCalendar =
    currentUser?.role === UserRole.SUPER_ADMIN ||
    currentUser?.role === UserRole.LAWYER ||
    currentUser?.id === 'usr_advocate' ||
    (currentUser?.name || '').toLowerCase().includes('claire');

  const filteredCases = currentUser?.role === UserRole.CLIENT 
    ? cases.filter(c => c.clientId === currentUser.id) 
    : isReceptionist
      ? []
      : cases;

  const filteredTasks = currentUser?.role === UserRole.CLIENT
    ? []
    : (currentUser?.role === UserRole.SUPER_ADMIN || currentUser?.role === UserRole.MANAGING_PARTNER)
      ? tasks
      : tasks.filter(t => t.assignedToId === currentUser?.id);

  // AUTH SCREEN UI REDIRECT IF NOT LOGGED IN
  if (!currentUser) {
    return (
      <div id="auth-screen" className="min-h-screen grid lg:grid-cols-12 bg-slate-900 text-white selection:bg-brand-gold selection:text-brand-blue relative overflow-hidden font-sans">
        {/* Ambient brand background shapes */}
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[70%] rounded-full bg-blue-900/20 blur-[140px] pointer-events-none"></div>
        <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[60%] rounded-full bg-brand-gold/10 blur-[150px] pointer-events-none"></div>

        {/* Brand visual showcase (Left column, desktop-only) */}
        <div className="hidden lg:flex lg:col-span-7 flex-col justify-between p-12 bg-gradient-to-br from-brand-blue to-brand-teal border-r border-brand-gold/20 relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-brand-gold/10 border border-brand-gold/30">
              <Scale className="w-8 h-8 text-brand-gold" />
            </div>
            <div>
              <span className="font-display font-extrabold tracking-wider text-base text-white">Welcome to Kurumi Esendi Advocates</span>
              <p className="text-xs text-brand-gold font-mono uppercase tracking-widest">Enterprise Tech Core</p>
            </div>
          </div>

          <div className="my-auto max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-gold/10 border border-brand-gold/20 rounded-full text-xs text-brand-gold-light mb-6 font-mono">
              <Sparkles className="w-3.5 h-3.5 animate-pulse" /> Global Sovereign Authority Node
            </div>
            <h1 className="text-5xl font-display font-extrabold tracking-tight leading-tight mb-6">
              Empowering High-Stakes Law with <span className="text-brand-gold bg-clip-text">Autonomous Intelligence.</span>
            </h1>
            <p className="text-lg text-slate-300 leading-relaxed font-sans">
              Designed for **Kurumi Esendi Advocates**, our system orchestrates case intelligence registries, automated statutory calendars, Kenyan M-Pesa micro-settlements, and generative document summaries in one hyper-secure platform.
            </p>
          </div>

          <div className="text-xs text-slate-400 font-mono border-t border-brand-gold/10 pt-6 flex items-center justify-between">
            <span>© 2026 Kurumi Esendi Advocates</span>
            <span>v4.2.14 LTS</span>
          </div>
        </div>

        {/* Auth form sheet (Right area) */}
        <div className="col-span-12 lg:col-span-5 flex flex-col justify-center p-8 sm:p-12 md:p-16 relative z-10">
          <div className="w-full max-w-md mx-auto">
            {/* Small header for mobile */}
            <div className="flex items-center gap-2 mb-8 lg:hidden">
              <Scale className="w-6 h-6 text-brand-gold" />
              <span className="font-display font-bold tracking-wider text-sm text-white">Welcome to Kurumi Esendi Advocates</span>
            </div>

            <div className="mb-8">
              <h2 className="text-xl font-display font-bold text-white mb-2">Welcome to Kurumi Esendi Advocates</h2>
              <p className="text-sm text-slate-400">Authenticate hardware verification keys to log into the advocate core.</p>
            </div>

            {loginError && (
              <div className="p-4 mb-6 rounded-lg bg-red-950/40 border border-red-500/30 text-xs text-red-100 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-mono uppercase text-brand-gold-light mb-2 font-semibold">Advocate Corporate Email</label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@kurumiesendi.com"
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-brand-gold text-sm font-sans placeholder-slate-600 transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-brand-gold-light mb-2 font-semibold">Security Passkey</label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-brand-gold text-sm font-sans placeholder-slate-600 transition-colors"
                  required
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="accent-brand-gold rounded" defaultChecked />
                  <span>Trust secure session token</span>
                </label>
                <a href="#" className="hover:text-white transition-colors">Forgot passkey?</a>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 shadow-lg shadow-brand-gold/10"
              >
                {authLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Decrypt & Open Ledger</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Primary super-admin access only */}
            <div className="mt-10 pt-8 border-t border-slate-800/60">
              <span className="block text-xs font-mono uppercase text-brand-gold/70 mb-4 tracking-wider">Super Admin Access</span>
              <button
                onClick={useSuperAdminCredentials}
                className="w-full p-3 bg-slate-950 hover:bg-slate-900 border border-slate-850 rounded-lg text-left transition-colors"
              >
                <p className="font-semibold text-brand-gold">Digital Moran</p>
                <p className="text-[10px] text-slate-400">info@digitalmoran.africa · 1234</p>
              </button>
            </div>
          </div>
        </div>


      </div>
    );
  }

  const renderGoogleCalendarSyncSubsystem = () => {
    const handleSaveGoogleSettings = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        const res = await fetch('/api/google/settings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': currentUser?.id || 'usr_admin'
          },
          body: JSON.stringify(googleSettings)
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setGcalFeedback({ type: "success", message: "Corporate sync policies successfully registered in Kurumi Esendi Advocates directory." });
          // Clear feedback after 4 seconds
          setTimeout(() => setGcalFeedback({ type: "", message: "" }), 4000);
        } else {
          throw new Error(data.error || "Permission assessment rejected.");
        }
      } catch (err: any) {
        setGcalFeedback({ type: "error", message: err.message });
        setTimeout(() => setGcalFeedback({ type: "", message: "" }), 5000);
      }
    };

    const handleConnectSimulator = async (emailToConnect: string) => {
      if (!emailToConnect || !emailToConnect.includes("@")) {
        alert("Please enter a valid Google email account.");
        return;
      }
      try {
        const res = await fetch('/api/google/connect', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': currentUser?.id || 'usr_admin'
          },
          body: JSON.stringify({ email: emailToConnect, clientBypass: true })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setGoogleAccounts([data.account, ...googleAccounts.filter(x => x.userEmail !== emailToConnect)]);
          setConnectEmail("");
          setShowConnectModal(false);
          setGcalFeedback({ type: "success", message: `Directly integrated simulated pipeline for: ${emailToConnect}` });
          setTimeout(() => setGcalFeedback({ type: "", message: "" }), 4000);
          if (data.logs) setGoogleLogs(data.logs);
        }
      } catch (err: any) {
        alert("Connection failed: " + err.message);
      }
    };

    const handleInitiateRealOAuth = async () => {
      try {
        const res = await fetch(`/api/google/oauth-url?userId=${encodeURIComponent(currentUser?.id || "usr_admin")}`);
        if (!res.ok) {
          const errData = await res.json();
          setGcalFeedback({ type: "error", message: errData.error || "GCP credential initialization failed." });
          setTimeout(() => setGcalFeedback({ type: "", message: "" }), 6000);
          return;
        }
        const data = await res.json();
        if (data.url) {
          window.open(data.url, "GoogleAuthPopup", "width=600,height=700,status=yes,toolbar=no,menubar=no,location=yes");
        }
      } catch (err: any) {
        setGcalFeedback({ type: "error", message: "OAuth service unavailable in offline testing." });
        setTimeout(() => setGcalFeedback({ type: "", message: "" }), 5000);
      }
    };

    const handleDisconnectAccount = async (emailToDisconnect: string) => {
      try {
        const res = await fetch('/api/google/disconnect', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': currentUser?.id || 'usr_admin'
          },
          body: JSON.stringify({ userEmail: emailToDisconnect })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setGoogleAccounts(googleAccounts.filter(x => x.userEmail !== emailToDisconnect));
          setGcalFeedback({ type: "success", message: `Successfully unlinked corporate account: ${emailToDisconnect}` });
          setTimeout(() => setGcalFeedback({ type: "", message: "" }), 4000);
        }
      } catch (err: any) {
        alert("Disconnection failed: " + err.message);
      }
    };

    const handleExecuteForceSync = async () => {
      setIsSyncing(true);
      setGcalFeedback({ type: "info", message: "Executing global real-time synchronization sequence across all ledgers..." });
      try {
        const res = await fetch('/api/google/force-sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': currentUser?.id || 'usr_admin'
          }
        });
        const data = await res.json();
        if (res.ok && data.success) {
          if (data.logs) setGoogleLogs(data.logs);
          setGcalFeedback({ type: "success", message: "Bi-directional ledger synchronization finalized successfully. Check sync logs below." });
          setTimeout(() => setGcalFeedback({ type: "", message: "" }), 4000);
        } else {
          throw new Error(data.error || "Google APIs sync failed or network timed out.");
        }
      } catch (err: any) {
        setGcalFeedback({ type: "error", message: err.message });
        setTimeout(() => setGcalFeedback({ type: "", message: "" }), 6000);
      } finally {
        setIsSyncing(false);
      }
    };

    const isAdmin = currentUser?.role === "SUPER_ADMIN" || currentUser?.role === "MANAGING_PARTNER";

    return (
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6 mt-6 col-span-12" id="gcal-sync-panel">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-amber-50 rounded-lg text-brand-gold shrink-0">
              <Calendar className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h3 className="font-display font-black text-brand-blue tracking-tight text-base flex items-center gap-2">
                Google Workspace Calendar & Scheduling Coordination Matrix
              </h3>
              <p className="text-xs text-slate-500 max-w-xl">
                Bilateral real-time synchronization framework connecting court hearings, client consultations, task deadlines, approved staff leaves, and billing schedules.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 relative">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${googleSettings.syncEnabled ? "bg-emerald-400" : "bg-rose-400"}`}></span>
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${googleSettings.syncEnabled ? "bg-emerald-500" : "bg-rose-500"}`}></span>
            </span>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-600">
              {googleSettings.syncEnabled ? "Live Coordination Sync Active" : "Synchronization Suspended"}
            </span>
          </div>
        </div>

        {gcalFeedback.message && (
          <div className={`p-3.5 rounded-lg border text-xs flex items-center gap-2.5 transition-all animate-fade-in ${
            gcalFeedback.type === "success" ? "bg-emerald-50/90 text-emerald-800 border-emerald-200" :
            gcalFeedback.type === "error" ? "bg-rose-50/90 text-rose-800 border-rose-200" :
            "bg-blue-50/90 text-blue-800 border-blue-200"
          }`}>
            <span className="font-bold text-sm">
              {gcalFeedback.type === "success" ? "✓" : gcalFeedback.type === "error" ? "⚠" : "ℹ"}
            </span>
            <p className="font-medium leading-normal">{gcalFeedback.message}</p>
          </div>
        )}

        {googleAccounts.length === 0 && (
          <div className="p-4 bg-amber-50/85 border border-amber-200 rounded-lg text-amber-950 text-xs flex gap-3">
            <div className="text-lg">⚡</div>
            <div className="space-y-1 leading-relaxed">
              <strong className="font-bold block text-amber-950">Pending Credentials Onboard Sequence</strong>
              <p>No Google accounts are currently linked. Authorized firm personnel must securely complete authentication to forward court dates, client agenda files, and workflow milestones directly to external calendars.</p>
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          <form onSubmit={handleSaveGoogleSettings} className="lg:col-span-6 space-y-5">
            <div className="bg-slate-50/60 p-4.5 rounded-lg border border-slate-200 space-y-4">
              <h4 className="text-xs font-extrabold uppercase font-mono tracking-wider text-brand-blue flex items-center gap-2 border-b border-slate-200 pb-2">
                ⚙️ Synchronization Policy Controls {!isAdmin && <span className="text-[9px] font-sans text-amber-600 lowercase bg-amber-50 px-1.5 py-0.5 rounded border border-amber-250">Read-Only View</span>}
              </h4>

              <div className="flex items-center justify-between text-xs bg-white p-3 rounded border border-slate-150">
                <div>
                  <span className="font-bold text-slate-800 block">Master Bilateral Sync Switch</span>
                  <span className="text-[10px] text-slate-500">Enable or disable Google synchronization globally for the entire advocates chambers.</span>
                </div>
                <input 
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={googleSettings.syncEnabled}
                  onChange={(e) => setGoogleSettings({ ...googleSettings, syncEnabled: e.target.checked })}
                  className="w-5 h-5 accent-brand-gold cursor-pointer disabled:opacity-50"
                />
              </div>

              <div className="space-y-1 text-xs">
                <label className="font-bold text-slate-700 block">Organization Shared Corporate Calendar ID</label>
                <input 
                  type="text"
                  disabled={!isAdmin}
                  value={googleSettings.sharedCalendarId}
                  onChange={(e) => setGoogleSettings({ ...googleSettings, sharedCalendarId: e.target.value })}
                  placeholder="primary (or calendar ID like info@kurumiesendi.com)"
                  className="w-full px-3 py-2 bg-white border border-slate-250 rounded text-slate-800 focus:outline-none focus:border-brand-gold disabled:bg-slate-100 disabled:text-slate-500 font-mono text-xs"
                />
              </div>

              <div className="space-y-1 text-xs">
                <label className="font-bold text-slate-700 block">Default Sync Reminder Notification</label>
                <select 
                  disabled={!isAdmin}
                  value={googleSettings.defaultReminderTiming}
                  onChange={(e) => setGoogleSettings({ ...googleSettings, defaultReminderTiming: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-250 rounded text-slate-800 focus:outline-none focus:border-brand-gold disabled:bg-slate-100 text-xs"
                >
                  <option value="15">15 Minutes Before Event</option>
                  <option value="30">30 Minutes Before Event</option>
                  <option value="60">1 Hour Before Event</option>
                  <option value="120">2 Hours Before Event</option>
                  <option value="1440">1 Day Before Event</option>
                </select>
              </div>

              <div className="space-y-2 text-xs">
                <span className="font-bold text-slate-700 block">Categories Authorized to Synchronize:</span>
                
                <div className="grid sm:grid-cols-2 gap-2 bg-white p-3 rounded border border-slate-150">
                  <label className="flex items-center gap-2.5 cursor-pointer text-[11px] text-slate-700">
                    <input 
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={googleSettings.syncHearings}
                      onChange={(e) => setGoogleSettings({ ...googleSettings, syncHearings: e.target.checked })}
                      className="accent-brand-gold"
                    />
                    <span>Advocate Engagements &amp; Office Schedules</span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer text-[11px] text-slate-700">
                    <input 
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={googleSettings.syncMeetings}
                      onChange={(e) => setGoogleSettings({ ...googleSettings, syncMeetings: e.target.checked })}
                      className="accent-brand-gold"
                    />
                    <span>Client Consultations</span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer text-[11px] text-slate-700">
                    <input 
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={googleSettings.syncTasks}
                      onChange={(e) => setGoogleSettings({ ...googleSettings, syncTasks: e.target.checked })}
                      className="accent-brand-gold"
                    />
                    <span>Assigned Task Deadlines</span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer text-[11px] text-slate-700">
                    <input 
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={googleSettings.syncLeaves}
                      onChange={(e) => setGoogleSettings({ ...googleSettings, syncLeaves: e.target.checked })}
                      className="accent-brand-gold"
                    />
                    <span>Approved Staff Leaves</span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer text-[11px] text-slate-700 col-span-2 border-t border-slate-105 pt-2 mt-1">
                    <input 
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={googleSettings.syncBilling}
                      onChange={(e) => setGoogleSettings({ ...googleSettings, syncBilling: e.target.checked })}
                      className="accent-brand-gold"
                    />
                    <span>Client Invoices & Due Ledger Alerts</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isAdmin && (
                <button 
                  type="submit"
                  className="px-4.5 py-2.5 text-xs font-bold bg-brand-blue hover:bg-slate-800 text-white border border-slate-300 rounded shadow-xs focus:outline-none transition-all flex items-center gap-2 uppercase tracking-wide cursor-pointer"
                >
                  Save Sync Policies
                </button>
              )}

              <button 
                type="button"
                disabled={isSyncing}
                onClick={handleExecuteForceSync}
                className="px-4.5 py-2.5 text-xs font-bold bg-slate-900 text-brand-gold hover:bg-slate-950 border border-slate-300 rounded shadow-xs focus:outline-none transition-all flex items-center gap-2 uppercase tracking-wide cursor-pointer"
              >
                {isSyncing ? (
                  <>
                    <span className="inline-block animate-spin">⏳</span> Syncing Ledger...
                  </>
                ) : (
                  <>
                    <span>⚡</span> Manual Sync Force
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="lg:col-span-6 space-y-5">
            <div className="bg-slate-50/60 p-4.5 rounded-lg border border-slate-200 space-y-4">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                <h4 className="text-xs font-extrabold uppercase font-mono tracking-wider text-brand-blue flex items-center gap-2">
                  🔒 Authenticated Workspace Identities
                </h4>
                <button 
                  type="button"
                  onClick={() => setShowConnectModal(true)}
                  className="px-2.5 py-1 text-[10px] font-bold bg-amber-50 hover:bg-amber-100 border border-brand-gold text-brand-blue rounded tracking-wider uppercase transition-colors"
                >
                  + Link Account
                </button>
              </div>

              <div className="space-y-3 max-h-[290px] overflow-y-auto pr-1">
                {googleAccounts.length === 0 ? (
                  <div className="text-center py-8 bg-white border border-slate-150 p-4 rounded-lg">
                    <p className="text-[11px] text-slate-400 italic font-mono leading-relaxed">
                      No active verified Google OAuth tokens compiled in this session registry. Close security gaps by pairing calendars now.
                    </p>
                  </div>
                ) : (
                  googleAccounts.map((acct, ix) => {
                    const matchStaff = users.find(u => u.id === acct.userId);
                    return (
                      <div key={acct.userEmail + "_" + ix} className="p-3 bg-white border border-slate-150 rounded-lg flex justify-between items-center text-xs shadow-3xs">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center font-bold text-xs text-brand-blue border border-slate-200 shrink-0">
                            📧
                          </div>
                          <div>
                            <div className="font-bold text-brand-blue leading-tight truncate max-w-[170px]">{acct.userEmail}</div>
                            <div className="text-[9px] text-slate-500 font-mono mt-0.5 flex flex-wrap items-center gap-1">
                              <span>User: <strong className="text-slate-700 font-semibold">{matchStaff ? matchStaff.name : "Senior Advocate"}</strong></span>
                              <span>•</span>
                              <span className="text-emerald-600 font-bold">ACTIVE</span>
                            </div>
                          </div>
                        </div>

                        <button 
                          type="button"
                          onClick={() => handleDisconnectAccount(acct.userEmail)}
                          className="px-2.5 py-1 text-[10px] bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-250 rounded font-semibold transition-all hover:shadow-xs cursor-pointer shrink-0"
                        >
                          Disconnect
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="p-4 bg-stone-50 border border-slate-200 rounded-lg text-[10px] text-slate-500 space-y-1.5 leading-relaxed">
              <strong className="text-brand-blue block font-extrabold uppercase font-mono tracking-wider text-[9px]">⚖️ Security Synchronization Protocol and Safeguards</strong>
              <p>
                Our system ensures compliance with privacy schedules. Personal events from your private calendar are never loaded back onto the advocates ledger dashboard. Real-time Changes, event status overrides, and cancellations made inside the workspace are instantly projected outward to connected Google accounts.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 bg-slate-900 border border-slate-800 p-4.5 rounded-lg text-slate-200">
          <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-800 pb-2">
            <h4 className="text-[11px] font-extrabold uppercase font-mono tracking-wider text-brand-gold flex items-center gap-2">
              🧭 Real-Time Google Workspace Synchronization Log Output Console
            </h4>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={googleLogSearch}
                  onChange={(e) => setGoogleLogSearch(e.target.value)}
                  placeholder="Search sync logs..."
                  className="pl-8 pr-7 py-1 bg-slate-800 border border-slate-700 rounded text-[10.5px] text-slate-100 placeholder-slate-400 focus:outline-none focus:border-brand-gold"
                />
                {googleLogSearch && (
                  <button
                    type="button"
                    onClick={() => setGoogleLogSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <span className="text-[9px] text-slate-450 font-mono bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                Total logs: {googleLogs.length}
              </span>
            </div>
          </div>

          <div className="space-y-2 font-mono text-[10px] max-h-[160px] overflow-y-auto pr-1">
            {(() => {
              const filteredSyncLogs = googleLogs.filter(log => {
                if (!googleLogSearch.trim()) return true;
                const q = googleLogSearch.toLowerCase();
                return (
                  (log.eventType || "").toLowerCase().includes(q) ||
                  (log.itemName || "").toLowerCase().includes(q) ||
                  (log.details || "").toLowerCase().includes(q) ||
                  (log.operatorName || "").toLowerCase().includes(q) ||
                  (log.status || "").toLowerCase().includes(q)
                );
              });
              if (filteredSyncLogs.length === 0) {
                return <p className="text-slate-500 italic py-4 text-center">No synchronization logs match your search.</p>;
              }
              return filteredSyncLogs.map((log, index) => (
                <div key={log.id || index} className="flex flex-col sm:flex-row sm:items-start gap-1 py-1 px-1.5 border-b border-slate-800 last:border-0 leading-relaxed text-slate-300">
                  <span className="text-slate-500 shrink-0 select-none w-[140px]">[{new Date(log.timestamp).toLocaleString()}]</span>
                  <span className={`w-[60px] shrink-0 font-bold ${
                    log.status === "SUCCESS" ? "text-emerald-500" : "text-rose-400"
                  }`}>
                    {log.status}
                  </span>
                  <div className="flex-1">
                    <span className="text-brand-gold font-bold uppercase mr-1">{log.eventType}:</span>{" "}
                    <span className="text-slate-100 font-semibold font-sans">"{log.itemName}"</span>{" "}
                    <span className="text-slate-400 font-normal">({log.details})</span>
                  </div>
                  <span className="text-slate-500 text-[9px] self-end sm:self-start italic shrink-0">by {log.operatorName}</span>
                </div>
              ));
            })()}
          </div>
        </div>

        {showConnectModal && (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl border border-slate-300 shadow-2xl max-w-sm w-full animate-fade-in font-sans">
              <div className="p-4.5 bg-brand-blue text-white flex justify-between items-center rounded-t-xl">
                <h4 className="font-display font-bold text-xs uppercase tracking-wide">Link Authorized Google Account</h4>
                <button onClick={() => setShowConnectModal(false)} className="text-slate-300 hover:text-white font-bold text-xs cursor-pointer">✕</button>
              </div>

              <div className="p-6 space-y-4">
                <div className="space-y-1.5 text-xs">
                  <label className="font-bold text-slate-700 block">Workspace Google Gmail Address</label>
                  <input 
                    type="email"
                    value={connectEmail}
                    onChange={(e) => setConnectEmail(e.target.value)}
                    placeholder="claire@gmail.com"
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded focus:outline-none focus:border-brand-gold text-xs text-slate-800"
                  />
                  <p className="text-[10px] text-slate-500 leading-normal">Enter correct Google email address of the connecting firm officer</p>
                </div>

                <div className="space-y-3.5 pt-2">
                  <button 
                    type="button"
                    onClick={() => handleConnectSimulator(connectEmail)}
                    className="w-full py-2.5 bg-slate-900 border border-slate-405 text-brand-gold hover:bg-slate-950 font-bold rounded text-xs tracking-wide uppercase transition-all cursor-pointer"
                  >
                    ⚡ Connect Developer Mode
                  </button>

                  <button 
                    type="button"
                    onClick={handleInitiateRealOAuth}
                    className="w-full py-2.5 bg-brand-blue border border-slate-300 text-white hover:bg-slate-800 font-bold rounded text-xs tracking-wide uppercase transition-all cursor-pointer"
                  >
                    🔑 Connect secure Workspace OAuth
                  </button>
                </div>

                <div className="p-3 bg-slate-50 rounded border border-slate-200 text-[9px] text-slate-500 leading-normal">
                  Authentications are verified directly over encrypted channels against Google Cloud Directory. Auth structures are stored safely inside system records.
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderSignatureRequestActions = (doc: Document) => {
    const myPendingRequest = pendingRequestForDoc(doc);
    return (
      <>
        {myPendingRequest && (
          <button
            onClick={() => handleOpenSignatureRequest(myPendingRequest)}
            title="Open your requested signature"
            className="px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white rounded text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <FileSignature className="w-3 h-3" /> Sign Request
          </button>
        )}
        {canRequestSignature && (
          <button
            onClick={() => requestSignatureForDoc(doc)}
            title="Request a signature from a staff member"
            className="px-2.5 py-1 bg-white border border-brand-gold/40 text-brand-blue hover:bg-brand-gold/10 rounded text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Send className="w-3 h-3" /> Request Signature
          </button>
        )}
      </>
    );
  };

  return (
    <div id="application-layout" className="min-h-screen flex text-slate-900 bg-slate-100 font-sans">
      
      {/* 1. SIDE NAVIGATION BAR */}
      <aside className={`bg-brand-blue text-slate-300 w-64 shrink-0 border-r border-brand-gold/10 flex flex-col justify-between transition-transform duration-300 fixed lg:relative z-30 h-full ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div>
          {/* Logo Brand Frame */}
          <div className="p-5 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-brand-gold/10 rounded border border-brand-gold/20">
                <Scale className="w-5 h-5 text-brand-gold" />
              </div>
              <div className="min-w-0">
                <span className="font-display font-bold tracking-wider text-[11px] text-white block truncate max-w-[160px]" title="Welcome to Kurumi Esendi Advocates">Welcome to Kurumi Esendi Advocates</span>
                <p className="text-[9px] font-mono text-brand-gold uppercase tracking-widest leading-none">Advocates suite</p>
              </div>
            </div>
            <button className="lg:hidden text-slate-400 hover:text-white" onClick={() => setSidebarOpen(false)}>
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Connected User Badge */}
          <div className="p-4 bg-brand-teal/40 border-b border-slate-800/60 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-brand-gold text-brand-blue font-bold flex items-center justify-center shrink-0 shadow-inner">
                {currentUser.name.split(" ").map(n => n[0]).join("")}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-white truncate">{currentUser.name}</p>
                <span className="text-[10px] text-brand-gold-light font-mono block tracking-tight">{formatRoleLabel(currentUser.role)}</span>
              </div>
            </div>
          </div>

          {/* Nav Items Menu list */}
          <nav className="p-3 space-y-1">
            <button 
              onClick={() => setActiveTab('dashboard')}
              style={{ display: canModule('dashboard') ? undefined : 'none' }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'dashboard' ? 'bg-brand-gold text-brand-blue block font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
            >
              <Briefcase className="w-4 h-4" />
              <span>Executive Panel</span>
            </button>

            {!isReceptionist && (
              <>
                <button 
                  onClick={() => { setActiveTab('cases'); systemInitLoad(); }}
                  style={{ display: canModule('cases') ? undefined : 'none' }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'cases' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
                >
                  <div className="flex items-center gap-3">
                    <Scale className="w-4 h-4" />
                    <span>Case Registries</span>
                  </div>
                  <span className="bg-slate-900/60 text-white rounded-full px-1.5 py-0.5 text-[10px] font-mono leading-none">{filteredCases.length}</span>
                </button>

                <button 
                  onClick={() => { setActiveTab('agreements'); systemInitLoad(); }}
                  style={{ display: canModule('agreements') ? undefined : 'none' }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'agreements' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
                >
                  <div className="flex items-center gap-3">
                    <FileSignature className="w-4 h-4" />
                    <span>Agreements</span>
                  </div>
                  <span className="bg-slate-900/60 text-white rounded-full px-1.5 py-0.5 text-[10px] font-mono leading-none">{filteredCases.filter(c => c.category === 'AGREEMENTS').length}</span>
                </button>

                {currentUser.role !== UserRole.CLIENT && canModule('clients') && (
                  <button 
                    onClick={() => { setActiveTab('clients'); systemInitLoad(); }}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'clients' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
                  >
                    <div className="flex items-center gap-3">
                      <Users className="w-4 h-4" />
                      <span>Clients & Banks</span>
                    </div>
                    <span className="bg-slate-900/60 text-white rounded-full px-1.5 py-0.5 text-[10px] font-mono leading-none">{clients.length}</span>
                  </button>
                )}

                {currentUser.role !== UserRole.CLIENT && canModule('documents') && (
                  <button 
                    onClick={() => { setActiveTab('documents'); systemInitLoad(); }}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'documents' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
                  >
                    <FileText className="w-4 h-4" />
                    <span>Document Vault</span>
                  </button>
                )}

              </>
            )}

            <button 
              onClick={() => { setActiveTab('billing'); systemInitLoad(); }}
              style={{ display: canModule('billing') ? undefined : 'none' }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'billing' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
            >
              <DollarSign className="w-4 h-4" />
              <span>Ledger &amp; Invoices</span>
            </button>

            {canManageMyCalendar && canModule('calendar') && (
              <button 
                onClick={() => { setActiveTab('calendar'); systemInitLoad(); }}
                className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'calendar' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
              >
                <div className="flex items-center gap-3">
                  <Calendar className="w-4 h-4" />
                  <span>My Calendar</span>
                </div>
                <span className="bg-slate-900/60 text-white rounded-full px-1.5 py-0.5 text-[10px] font-mono leading-none">{events.length}</span>
              </button>
            )}

            {!isReceptionist && canModule('ai') && (
              <button 
                onClick={() => setActiveTab('ai')}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'ai' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'bg-brand-gold/10 text-brand-gold-light hover:bg-brand-gold/20'}`}
              >
                <Bot className="w-4 h-4 shrink-0" />
                <span className="flex items-center gap-1.5 font-mono">
                  AI Legal Advisory
                  <span className="bg-brand-gold text-brand-blue text-[8px] px-1 rounded animate-pulse">LIVE</span>
                </span>
              </button>
            )}

            {currentUser.role !== UserRole.CLIENT && (
              <>
                <button 
                  onClick={() => { setActiveTab('performance'); systemInitLoad(); }}
                  style={{ display: canModule('performance') ? undefined : 'none' }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'performance' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
                >
                  <div className="flex items-center gap-3">
                    <ListTodo className="w-4 h-4 shrink-0 text-brand-gold-light" />
                    <span>Staff Tasks & Productivity</span>
                  </div>
                  {unreadTasksNotification.length > 0 && (
                    <span className="bg-emerald-500 text-slate-900 rounded-full px-1.5 py-0.5 text-[9px] font-mono font-bold leading-none animate-pulse">
                      {unreadTasksNotification.length}
                    </span>
                  )}
                </button>

                <button 
                  onClick={() => { setActiveTab('memos'); systemInitLoad(); }}
                  style={{ display: canModule('memos') ? undefined : 'none' }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'memos' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
                >
                  <div className="flex items-center gap-3">
                    <Megaphone className="w-4 h-4 shrink-0 text-brand-gold-light" />
                    <span>Memos & Announcements</span>
                  </div>
                  {communications.filter((c: any) => currentUser && !c.views.some((v: any) => v.userId === currentUser.id)).length > 0 && (
                    <span className="bg-red-550 text-white rounded-full px-1.5 py-0.5 text-[9.5px] font-mono font-bold leading-none animate-pulse bg-red-600">
                      {communications.filter((c: any) => currentUser && !c.views.some((v: any) => v.userId === currentUser.id)).length}
                    </span>
                  )}
                </button>

                {(() => {
                  const unreadMsgCount = messages.filter(m => m.receiverId === currentUser.id && !m.isRead).length;
                  return (
                    <button 
                      onClick={() => {
                        const firstUnread = messages.find(m => m.receiverId === currentUser.id && !m.isRead);
                        if (firstUnread) {
                          setChatRecipientId(firstUnread.senderId);
                          markConversationRead(firstUnread.senderId);
                        }
                        setActiveTab('messenger');
                      }}
                      style={{ display: canModule('messenger') ? undefined : 'none' }}
                      className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'messenger' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
                    >
                      <div className="flex items-center gap-3">
                        <Send className="w-4 h-4" />
                        <span>Team Messages</span>
                      </div>
                      {unreadMsgCount > 0 && (
                        <span className="bg-amber-500 text-brand-blue rounded-full px-1.5 py-0.5 text-[9.5px] font-mono font-bold leading-none animate-pulse">
                          {unreadMsgCount}
                        </span>
                      )}
                    </button>
                  );
                })()}

                <button 
                  onClick={() => { setActiveTab('leaves'); systemInitLoad(); }}
                  style={{ display: canModule('leaves') ? undefined : 'none' }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'leaves' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
                >
                  <div className="flex items-center gap-3">
                    <UserCheck className="w-4 h-4 text-brand-gold-light" />
                    <span>Leave & Day-Offs</span>
                  </div>
                  {leaves.filter(l => l.status === 'PENDING').length > 0 && (
                    <span className="bg-amber-500 text-brand-blue rounded-full px-1.5 py-0.5 text-[9.5px] font-mono font-bold leading-none animate-pulse">
                      {leaves.filter(l => l.status === 'PENDING').length}
                    </span>
                  )}
                </button>

                {!isReceptionist && (
                  <>
                    {canModule('audit') && (
                      <button 
                        onClick={() => setActiveTab('audit')}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'audit' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
                      >
                        <Activity className="w-4 h-4" />
                        <span>System Audit Logs</span>
                      </button>
                    )}

                    {canModule('settings') && (
                      <button 
                        onClick={() => setActiveTab('settings')}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'settings' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
                      >
                        <Sliders className="w-4 h-4" />
                        <span>Config & Rules</span>
                      </button>
                    )}

                    {canModule('staff') && currentUser.role === UserRole.SUPER_ADMIN && (
                      <button 
                        onClick={() => { setActiveTab('staff'); systemInitLoad(); }}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-colors ${activeTab === 'staff' ? 'bg-brand-gold text-brand-blue font-semibold shadow-md' : 'hover:bg-slate-800 hover:text-white'}`}
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>Staff &amp; Access Control</span>
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </nav>
        </div>

        {/* Footer brand info & logout button */}
        <div className="p-4 border-t border-slate-800 uppercase text-[9px] tracking-wider font-mono text-slate-500">
          <p className="mb-3 text-center">Co: Kurumi Esendi Advocates</p>
          <button 
            onClick={logout}
            className="w-full py-1.5 border border-red-500/30 hover:border-red-500 hover:bg-red-950/20 text-red-400 hover:text-white rounded text-[10px] flex items-center justify-center gap-2 transition-colors uppercase font-semibold"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Secure System Signout</span>
          </button>
        </div>
      </aside>

      {/* 2. CHUTE / MAIN CONTROLLER CONTAINER */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto">
        
        {/* BLINKING RED TOP-OF-PHONE / TOP-OF-SCREEN SCHEDULE PUSH NOTIFICATION FOR SUPER ADMIN KURUMI ESENDI */}
        {(currentUser.role === UserRole.SUPER_ADMIN || currentUser.id === 'usr_admin') && (() => {
          const pendingScheduleAlerts = scheduleAlerts.filter(a => !a.acknowledgedAt);
          if (pendingScheduleAlerts.length === 0) return null;
          const topAlert = pendingScheduleAlerts[0];

          return (
            <div
              role="alert"
              aria-live="assertive"
              className="sticky top-0 z-[70] w-full animate-red-alert-blink border-b-2 text-white px-3 py-2.5 sm:px-6 sm:py-3 shrink-0"
            >
              <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="relative mt-0.5 shrink-0 p-2 bg-white/15 border border-white/40 rounded-lg">
                    <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-white animate-ping"></span>
                    <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-200 border border-red-700"></span>
                    <Smartphone className="w-4 h-4 sm:w-5 sm:h-5 text-white animate-bounce" />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 bg-white text-red-700 rounded text-[10px] font-mono font-extrabold uppercase tracking-wider">
                        NEW ENGAGEMENT {topAlert.actionType} BY {topAlert.scheduledByName.toUpperCase()}
                      </span>
                      <span className="px-2 py-0.5 bg-red-950/60 border border-red-200/40 rounded text-[10px] font-mono font-bold uppercase">
                        {topAlert.activityLabel}
                      </span>
                      {pendingScheduleAlerts.length > 1 && (
                        <span className="px-2 py-0.5 bg-amber-300 text-red-950 rounded text-[10px] font-mono font-extrabold">
                          +{pendingScheduleAlerts.length - 1} MORE ALERT{pendingScheduleAlerts.length - 1 > 1 ? 'S' : ''}
                        </span>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm font-display font-extrabold text-white leading-snug">
                      {topAlert.title}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs font-mono text-red-50">
                      <span className="inline-flex items-center gap-1 font-bold bg-black/25 px-2 py-0.5 rounded">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{topAlert.dayOfWeek}, {topAlert.date}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold bg-black/25 px-2 py-0.5 rounded">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{topAlert.startTime}{topAlert.endTime ? ` – ${topAlert.endTime}` : ''}</span>
                      </span>
                      {topAlert.clientName && (
                        <span className="font-sans font-semibold">Client: {topAlert.clientName}</span>
                      )}
                      {topAlert.location && (
                        <span className="font-sans">Venue: {topAlert.location}</span>
                      )}
                    </div>

                    {topAlert.description && (
                      <p className="text-[11px] text-red-100 leading-snug line-clamp-2">
                        Engaging in: {topAlert.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 pl-9 lg:pl-0">
                  <button
                    onClick={() => openScheduleAlertInCalendar(topAlert)}
                    className="px-3 py-1.5 bg-white hover:bg-red-50 text-red-700 font-bold text-[11px] rounded-lg shadow transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Open on My Calendar</span>
                  </button>
                  <button
                    onClick={() => acknowledgeScheduleAlert(topAlert.id)}
                    className="px-3 py-1.5 bg-red-950/70 hover:bg-red-950 text-white border border-red-200/50 font-semibold text-[11px] rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Acknowledge</span>
                  </button>
                  {pendingScheduleAlerts.length > 1 && (
                    <button
                      onClick={acknowledgeAllScheduleAlerts}
                      className="px-2.5 py-1.5 bg-black/30 hover:bg-black/50 text-red-100 border border-red-200/30 font-mono text-[10px] rounded-lg transition-colors cursor-pointer"
                    >
                      Clear All ({pendingScheduleAlerts.length})
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Topbar Command Deck */}
        <header className="bg-brand-blue border-b border-brand-gold/15 px-6 py-4 flex items-center justify-between text-white shrink-0 shadow-sm relative z-20">
          <div className="flex items-center gap-4">
            <button className="lg:hidden text-slate-200" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <Menu className="w-6 h-6" />
            </button>
            <div>
              <span className="text-xs text-brand-gold font-mono uppercase tracking-widest block leading-tight">Kurumi Esendi Advocates</span>
              <h1 className="font-display font-bold text-lg select-none">KURUMI ESENDI ADVOCATES M.S</h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Quick Live System Health Badge */}
            <div className="hidden md:flex items-center gap-2 bg-brand-teal/40 px-3 py-1.5 border border-brand-gold/15 rounded text-xs font-mono text-brand-gold-light">
              <Database className="w-3.5 h-3.5 text-brand-gold animate-bounce" />
              <span>Cloud SQL Secure Live</span>
            </div>

            {/* Notification Center (Team Messages + Logged-in Email Alerts + Read Receipts) */}
            {(() => {
              const myUnreadMessages = messages.filter(m => m.receiverId === currentUser.id && !m.isRead);
              const myUnreadEmails = emailNotifications.filter(e => e.recipientId === currentUser.id && !e.openedAt);
              const myAllEmails = emailNotifications.filter(e => e.recipientId === currentUser.id);
              const myPendingSignatureRequests = signatureRequests.filter(r => r.signeeId === currentUser.id && r.status === "PENDING");
              const superAdminTrackedTasks = currentUser.role === UserRole.SUPER_ADMIN
                ? tasks.filter(t => t.assignedById === currentUser.id || Boolean(t.notificationSentAt)).slice().sort((a, b) => new Date(b.notificationSentAt || b.createdAt || 0).getTime() - new Date(a.notificationSentAt || a.createdAt || 0).getTime())
                : [];
              const staffNotifCount = unreadTasksNotification.length + myUnreadEmails.length + myUnreadMessages.filter(m => m.messageType !== "TASK_ALERT").length + myPendingSignatureRequests.length;
              const adminSeenPendingCount = superAdminTrackedTasks.filter(t => !t.seenByAssignee).length;
              const badgeCount = currentUser.role === UserRole.SUPER_ADMIN
                ? adminSeenPendingCount + myPendingSignatureRequests.length
                : staffNotifCount;

              return (
                <div className="relative">
                  <button
                    onClick={() => setNotifBellOpen(prev => !prev)}
                    title="Notifications, Email Alerts & Task Receipts"
                    className="relative p-1.5 rounded-lg hover:bg-brand-teal/60 border border-transparent hover:border-brand-gold/25 transition-colors cursor-pointer"
                  >
                    {badgeCount > 0 && (
                      <>
                        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-brand-gold rounded-full animate-ping"></span>
                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-brand-gold text-brand-blue rounded-full text-[9px] font-mono font-bold flex items-center justify-center">
                          {badgeCount}
                        </span>
                      </>
                    )}
                    <Bell className="w-5 h-5 text-slate-200" />
                  </button>

                  {notifBellOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white text-slate-800 rounded-xl shadow-2xl border border-slate-200 overflow-hidden z-50 animate-fade-in">
                      <div className="bg-brand-blue text-white px-4 py-3 flex items-center justify-between border-b border-brand-gold/20">
                        <div>
                          <span className="text-[9px] font-mono uppercase tracking-widest text-brand-gold block">
                            {currentUser.role === UserRole.SUPER_ADMIN ? "Staff Notification Telemetry" : "Task & Email Alerts"}
                          </span>
                          <h4 className="font-display font-bold text-xs">
                            {currentUser.role === UserRole.SUPER_ADMIN ? "Staff Task Read Receipts & Dispatches" : `Inbox for ${currentUser.email}`}
                          </h4>
                        </div>
                        <button
                          onClick={() => setNotifBellOpen(false)}
                          className="text-slate-300 hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="max-h-[400px] overflow-y-auto divide-y divide-slate-100 text-xs">
                        {myPendingSignatureRequests.length > 0 && (
                          <div className="p-3 bg-sky-50 space-y-2">
                            <span className="block font-mono text-[9px] font-bold uppercase text-sky-800">
                              Signature Requests For You ({myPendingSignatureRequests.length})
                            </span>
                            {myPendingSignatureRequests.map(req => (
                              <button
                                key={req.id}
                                onClick={() => {
                                  handleOpenSignatureRequest(req);
                                  setNotifBellOpen(false);
                                }}
                                className="w-full text-left p-2 bg-white hover:bg-sky-50 border border-sky-200 rounded-lg flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <strong className="text-brand-blue font-bold block truncate">{req.documentName}</strong>
                                  <span className="text-[10px] text-slate-500">Requested by {req.requesterName}</span>
                                </div>
                                <FileSignature className="w-4 h-4 text-sky-700 shrink-0" />
                              </button>
                            ))}
                          </div>
                        )}

                        {currentUser.role === UserRole.SUPER_ADMIN ? (
                          <>
                            <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[10px] font-mono">
                              <span className="text-emerald-700 font-bold">
                                ✓ Seen: {superAdminTrackedTasks.filter(t => t.seenByAssignee).length}
                              </span>
                              <span className="text-amber-700 font-bold">
                                Awaiting Read: {adminSeenPendingCount}
                              </span>
                            </div>

                            {superAdminTrackedTasks.length === 0 ? (
                              <p className="p-6 text-center text-slate-400 italic">No dispatched task notifications yet.</p>
                            ) : (
                              superAdminTrackedTasks.slice(0, 12).map(t => (
                                <div
                                  key={t.id}
                                  onClick={() => {
                                    setActiveTab('performance');
                                    setSelectedPerformanceTask(t);
                                    setNotifBellOpen(false);
                                  }}
                                  className="p-3 hover:bg-slate-50 cursor-pointer transition-colors space-y-1.5"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <strong className="text-brand-blue font-bold leading-snug">{t.title}</strong>
                                    {t.seenByAssignee ? (
                                      <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[9px] font-mono font-bold flex items-center gap-1">
                                        <CheckCheck className="w-3 h-3" /> SEEN
                                      </span>
                                    ) : (
                                      <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[9px] font-mono font-bold">
                                        UNSEEN
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono">
                                    <span>Staff: <strong className="text-slate-700">{t.assignedToName}</strong></span>
                                    {t.notificationEmailSentTo && <span>• Email: {t.notificationEmailSentTo}</span>}
                                  </div>
                                  {t.seenByAssignee && t.seenAt ? (
                                    <p className="text-[10px] text-emerald-700 font-medium">
                                      Seen by {t.assignedToName} on {new Date(t.seenAt).toLocaleString()} ({(t.seenVia || "TASK_CONSOLE").replace("_", " ")})
                                    </p>
                                  ) : (
                                    <p className="text-[10px] text-amber-700">
                                      Pushed to Team Messages &amp; {t.notificationEmailSentTo || "staff email"} — awaiting {t.assignedToName}
                                    </p>
                                  )}
                                </div>
                              ))
                            )}

                            {emailNotifications.length > 0 && (
                              <div className="p-3 bg-slate-50/70 space-y-2">
                                <span className="block font-mono text-[9px] font-bold uppercase text-slate-500">
                                  Recent Email Notifications Pushed ({emailNotifications.length})
                                </span>
                                {emailNotifications.slice(0, 5).map(em => (
                                  <button
                                    key={em.id}
                                    onClick={() => handleOpenEmailNotification(em)}
                                    className="w-full text-left p-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2 cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <span className="block font-semibold text-slate-800 truncate">{em.subject}</span>
                                      <span className="block text-[9.5px] font-mono text-slate-500 truncate">To: {em.recipientEmail}</span>
                                    </div>
                                    <span className={`shrink-0 text-[9px] font-mono px-1.5 py-0.5 rounded ${em.openedAt ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                                      {em.openedAt ? 'OPENED' : em.deliveryStatus}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            {/* Unread Team Messages */}
                            {myUnreadMessages.length > 0 && (
                              <div className="p-3 space-y-2 bg-amber-50/40">
                                <span className="block font-mono text-[9px] font-bold uppercase text-brand-blue">
                                  Team Messages Alerts ({myUnreadMessages.length})
                                </span>
                                {myUnreadMessages.slice(0, 5).map(msg => (
                                  <button
                                    key={msg.id}
                                    onClick={() => {
                                      setChatRecipientId(msg.senderId);
                                      setActiveTab('messenger');
                                      setNotifBellOpen(false);
                                      markConversationRead(msg.senderId);
                                    }}
                                    className="w-full text-left p-2.5 bg-white hover:bg-amber-50 border border-amber-200 rounded-lg space-y-1 cursor-pointer"
                                  >
                                    <div className="flex justify-between items-center text-[10px]">
                                      <strong className="text-brand-blue">{msg.senderName}</strong>
                                      <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded font-mono text-[8.5px] font-bold">
                                        {msg.messageType === "TASK_ALERT" ? "TASK ALERT" : "NEW MSG"}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-600 line-clamp-2">{msg.content}</p>
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Email Alerts pushed to user's logged-in email */}
                            <div className="p-3 space-y-2">
                              <span className="block font-mono text-[9px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
                                <Mail className="w-3 h-3 text-brand-gold" />
                                Email Alerts ({currentUser.email})
                              </span>
                              {myAllEmails.length === 0 ? (
                                <p className="text-[11px] text-slate-400 italic py-2">No email notifications dispatched to {currentUser.email}.</p>
                              ) : (
                                myAllEmails.slice(0, 6).map(em => (
                                  <button
                                    key={em.id}
                                    onClick={() => handleOpenEmailNotification(em)}
                                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                                      !em.openedAt
                                        ? 'bg-blue-50/70 border-blue-200 hover:bg-blue-50'
                                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <strong className="text-brand-blue truncate">{em.subject}</strong>
                                      <span className={`shrink-0 text-[8.5px] font-mono px-1.5 py-0.5 rounded font-bold ${
                                        !em.openedAt ? 'bg-brand-blue text-brand-gold' : 'bg-emerald-100 text-emerald-800'
                                      }`}>
                                        {!em.openedAt ? 'UNREAD EMAIL' : 'SEEN'}
                                      </span>
                                    </div>
                                    <span className="block text-[9.5px] font-mono text-slate-500">
                                      To: {em.recipientEmail} • {new Date(em.sentAt).toLocaleString()}
                                    </span>
                                  </button>
                                ))
                              )}
                            </div>

                            {/* Unseen Assigned Tasks */}
                            {unreadTasksNotification.length > 0 && (
                              <div className="p-3 space-y-2 bg-slate-50">
                                <span className="block font-mono text-[9px] font-bold uppercase text-slate-500">
                                  Tasks Awaiting Your Read Confirmation
                                </span>
                                {tasks
                                  .filter(t => unreadTasksNotification.includes(t.id))
                                  .map(t => (
                                    <button
                                      key={t.id}
                                      onClick={() => {
                                        setActiveTab('performance');
                                        setSelectedPerformanceTask(t);
                                        setNotifBellOpen(false);
                                        acknowledgeTaskNotification(t.id, "NOTIFICATION_BELL");
                                      }}
                                      className="w-full text-left p-2.5 bg-white hover:bg-amber-50 border border-brand-gold/30 rounded-lg flex items-center justify-between gap-2 cursor-pointer"
                                    >
                                      <div className="min-w-0">
                                        <strong className="block text-brand-blue truncate">{t.title}</strong>
                                        <span className="text-[9.5px] text-slate-500 font-mono">Due: {t.dueDate || "No deadline"}</span>
                                      </div>
                                      <span className="shrink-0 text-[9px] font-mono font-bold text-brand-blue bg-brand-gold px-2 py-0.5 rounded">
                                        Open
                                      </span>
                                    </button>
                                  ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Force Refresh Button */}
            <button 
              onClick={systemInitLoad}
              title="Synch Cloud Register"
              className="p-1 px-2.5 bg-brand-teal text-slate-200 hover:text-white rounded border border-brand-gold/25 text-xs flex items-center gap-1.5 transition-colors font-mono"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sync DB</span>
            </button>
          </div>
        </header>

        {/* 3. DYNAMIC WORKSPACE ROUTER */}
        <main className="flex-1 p-6 space-y-6 max-w-7xl w-full mx-auto animate-fade-in">
          
          {/* TAB 1: EXECUTIVE DASHBOARD */}
          {activeTab === 'dashboard' && canModule('dashboard') && (
            <div className="space-y-6">
              
              {/* Premium Hello Board Banner */}
              <div className="bg-gradient-to-r from-brand-blue to-brand-teal text-white p-6 rounded-xl border border-brand-gold/20 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-md">
                <div>
                  <h2 className="text-2xl font-display font-extrabold mb-1">
                    Good day, {currentUser.name.split(" ")[0]}
                  </h2>
                  <p className="text-xs text-slate-300 font-sans">
                    Welcome to your custom Kurumi Esendi Advocates console. Standard local time is **{new Date().toLocaleTimeString('en-GB', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit' })} EAT**. System integrity audit check: <span className="text-brand-gold font-mono font-bold">100% OK</span>.
                  </p>
                </div>
                {currentUser.role !== UserRole.CLIENT && !isReceptionist && (
                  <div className="flex flex-wrap gap-2">
                    <button 
                      onClick={() => setNewCaseModal(true)}
                      className="px-3 py-2 bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-bold text-xs rounded transition-colors flex items-center gap-1.5 shadow"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Register New Matter</span>
                    </button>
                    <button 
                      onClick={() => setNewDocModal(true)}
                      className="px-3 py-2 bg-brand-teal/80 hover:bg-brand-teal text-slate-200 hover:text-white border border-brand-gold/20 text-xs font-semibold rounded transition-colors flex items-center gap-1.5"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Quick filing</span>
                    </button>
                  </div>
                )}
                {isReceptionist && (
                  <span className="px-3 py-1.5 bg-amber-400/20 text-amber-200 border border-amber-300/30 rounded-lg text-[11px] font-mono font-semibold">
                    Front Desk Limited Access
                  </span>
                )}
              </div>

              {/* Bento statistical metrics row */}
              {isReceptionist ? (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono text-slate-500 uppercase">My Assigned Tasks</span>
                      <p className="text-2xl font-display font-extrabold text-brand-blue mt-1">{filteredTasks.length}</p>
                      <span className="text-[10.5px] text-slate-500 block mt-1">Front desk assignments</span>
                    </div>
                    <div className="p-3 bg-blue-50 text-brand-blue rounded-lg border border-blue-100">
                      <ListTodo className="w-5 h-5 text-brand-blue" />
                    </div>
                  </div>

                  <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono text-slate-500 uppercase">Upcoming Appearances</span>
                      <p className="text-2xl font-display font-extrabold text-brand-blue mt-1">{events.length}</p>
                      <span className="text-[10.5px] text-slate-500 block mt-1">Court & meeting schedule</span>
                    </div>
                    <div className="p-3 bg-amber-50 text-amber-600 rounded-lg border border-amber-100">
                      <Calendar className="w-5 h-5 text-amber-600" />
                    </div>
                  </div>

                  <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono text-slate-500 uppercase">Unread Firm Memos</span>
                      <p className="text-2xl font-display font-extrabold text-emerald-700 mt-1">
                        {communications.filter((c: any) => currentUser && !c.views.some((v: any) => v.userId === currentUser.id)).length}
                      </p>
                      <span className="text-[10.5px] text-emerald-600 font-semibold block mt-1">Circulars & notices</span>
                    </div>
                    <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-100">
                      <Megaphone className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono text-slate-500 uppercase">Active Staff Team</span>
                      <p className="text-2xl font-display font-extrabold text-brand-blue mt-1">
                        {users.filter(u => u.role !== UserRole.CLIENT).length}
                      </p>
                      <span className="text-[10.5px] text-slate-500 block mt-1">Chambers personnel</span>
                    </div>
                    <div className="p-3 bg-slate-100 text-brand-blue rounded-lg border border-slate-200">
                      <Users className="w-5 h-5" />
                    </div>
                  </div>
                </div>
              ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                
                <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-slate-500 uppercase">Interactive Legal Matters</span>
                    <p className="text-2xl font-display font-extrabold text-brand-blue mt-1">{filteredCases.length}</p>
                    <span className="text-[10.5px] text-green-650 font-semibold block mt-1">Open litigation profiles</span>
                  </div>
                  <div className="p-3 bg-blue-50 text-brand-blue rounded-lg border border-blue-100">
                    <Briefcase className="w-5 h-5 text-brand-blue" />
                  </div>
                </div>

                <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-slate-500 uppercase">Overdue / Escalated Tasks</span>
                    <p className="text-2xl font-display font-extrabold text-red-650 mt-1">{overdueTasksCount}</p>
                    <span className="text-[10.5px] text-slate-500 block mt-1">Requiring rapid attention</span>
                  </div>
                  <div className="p-3 bg-red-50 text-red-650 rounded-lg border border-red-100">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                  </div>
                </div>

                <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-slate-500 uppercase">Paid Retainers (KES)</span>
                    <p className="text-xl font-display font-extrabold text-emerald-700 mt-1">
                      {totalBilled.toLocaleString()}
                    </p>
                    <span className="text-[10.5px] text-emerald-600 font-semibold block mt-1">Processed successfully</span>
                  </div>
                  <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-100">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                </div>

                <div className="p-4 bg-white rounded-xl border border-slate-200/80 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-slate-500 uppercase">Unsettled Invoices (KES)</span>
                    <p className="text-xl font-display font-extrabold text-amber-650 mt-1">
                      {outstandingBilled.toLocaleString()}
                    </p>
                    <span className="text-[10.5px] text-amber-600 block mt-1">Awaiting client clearing</span>
                  </div>
                  <div className="p-3 bg-amber-50 text-amber-650 rounded-lg border border-amber-100">
                    <TrendingUp className="w-5 h-5 text-amber-600" />
                  </div>
                </div>

              </div>
              )}

              {/* Dashboard Quick Search Bar */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={dashboardSearchQuery}
                    onChange={(e) => setDashboardSearchQuery(e.target.value)}
                    placeholder="Quick search across engagements, upcoming hearings, and tasks..."
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                  />
                  {dashboardSearchQuery && (
                    <button
                      onClick={() => setDashboardSearchQuery("")}
                      title="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {dashboardSearchQuery.trim() && (
                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                    Filtering dashboard results
                  </span>
                )}
              </div>

              {/* Central multi-panel cockpit section */}
              {(() => {
                const dq = dashboardSearchQuery.trim().toLowerCase();
                const dashCases = !dq
                  ? filteredCases
                  : filteredCases.filter(c =>
                      c.title.toLowerCase().includes(dq) ||
                      c.caseNumber.toLowerCase().includes(dq) ||
                      c.clientName.toLowerCase().includes(dq) ||
                      c.category.toLowerCase().includes(dq) ||
                      (c.courtName || "").toLowerCase().includes(dq) ||
                      c.description.toLowerCase().includes(dq)
                    );
                const dashEvents = !dq
                  ? events.slice(0, 2)
                  : events.filter(ev =>
                      ev.title.toLowerCase().includes(dq) ||
                      ev.description.toLowerCase().includes(dq) ||
                      (ev.location || "").toLowerCase().includes(dq) ||
                      (ev.caseTitle || "").toLowerCase().includes(dq) ||
                      ev.type.toLowerCase().includes(dq)
                    );
                const dashTasks = !dq
                  ? filteredTasks
                  : filteredTasks.filter(t =>
                      t.title.toLowerCase().includes(dq) ||
                      t.description.toLowerCase().includes(dq) ||
                      (t.caseTitle || "").toLowerCase().includes(dq) ||
                      t.assignedToName.toLowerCase().includes(dq)
                    );

                return (
              <div className="grid lg:grid-cols-12 gap-6">
                
                {/* Cases and Hearings agenda overview panel (Col-8) */}
                <div className="lg:col-span-8 space-y-6">
                  
                  {/* Active Cases Grid list (hidden for Receptionist limited access) */}
                  {!isReceptionist && (
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-center mb-4">
                      <div>
                        <h3 className="font-display font-bold text-brand-blue">Current Legal Engagements</h3>
                        <p className="text-xs text-slate-500">Brief case files tracking outcomes, briefs and assigned counsel</p>
                      </div>
                      <button onClick={() => setActiveTab('cases')} className="text-brand-gold hover:text-brand-gold-light text-xs font-semibold flex items-center gap-1 font-mono uppercase">
                        <span>Registry View</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-3.5">
                      {dashCases.length === 0 ? (
                        <p className="text-xs text-slate-400 italic text-center py-6">No legal engagements match "{dashboardSearchQuery}".</p>
                      ) : dashCases.map(c => (
                        <div 
                          key={c.id} 
                          onClick={() => { setSelectedCase(c); setActiveTab('cases'); }}
                          className="group p-4 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-lg transition-all cursor-pointer relative"
                        >
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <div>
                              <span className="inline-block px-2 py-0.5 bg-brand-blue/10 border border-brand-blue/15 text-brand-blue rounded text-[10px] font-mono font-bold mb-1">
                                {c.caseNumber}
                              </span>
                              <h4 className="font-display font-bold text-slate-850 group-hover:text-brand-gold transition-colors text-sm">
                                {c.title}
                              </h4>
                            </div>
                            <span className={`px-2 py-0.5 rounded text-[10.5px] font-semibold tracking-wider font-mono ${
                              c.priority === "URGENT" || c.priority === "HIGH" ? 'bg-red-50 text-red-600 border border-red-200' : 'bg-slate-100 text-slate-600'
                            }`}>
                              {c.priority}
                            </span>
                          </div>

                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed mb-3">
                            {c.description}
                          </p>

                          {/* Case task percentage progress bar */}
                          {(() => {
                            const prog = getCaseProgress(c.id, c.status);
                            return (
                              <div id={`case-progress-dashboard-${c.id}`} className="mb-3">
                                <div className="flex justify-between items-center text-[10.5px] mb-1 font-sans">
                                  <span className="text-slate-500 font-medium">Case Progress</span>
                                  <span className={`font-semibold font-mono ${prog.completed ? 'text-emerald-600' : 'text-brand-blue'}`}>
                                    {prog.completed ? (
                                      <span className="flex items-center gap-1 text-emerald-600">
                                        <CheckCircle2 className="w-3.5 h-3.5 inline animate-pulse" /> Completed
                                      </span>
                                    ) : (
                                      prog.hasTasks ? `${prog.percentage}% (${prog.completedTasks}/${prog.totalTasks} Tasks)` : '0% (No Tasks)'
                                    )}
                                  </span>
                                </div>
                                <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                                  <div 
                                    className={`h-full rounded-full transition-all duration-500 ${prog.completed ? 'bg-emerald-500' : 'bg-brand-blue'}`}
                                    style={{ width: `${prog.percentage}%` }}
                                  ></div>
                                </div>
                              </div>
                            );
                          })()}

                          <div className="flex flex-wrap items-center justify-between border-t border-slate-200/50 pt-2.5 text-[10.5px] text-slate-500 font-sans">
                            <div>
                              <span>Client: <strong>{c.clientName}</strong></span>
                              <span className="mx-2">•</span>
                              <span>Venue: <strong>{c.courtName ? c.courtName.split(",")[0] : "Non-Court"}</strong></span>
                            </div>
                            <div className="mt-1 sm:mt-0 font-mono text-[10px] px-2 py-0.5 bg-slate-200/60 rounded">
                              Hearing: {c.nextHearingDate || "None"}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  )}

                  {/* Scheduled Hearings & mentions */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-center mb-4">
                      <div>
                        <h3 className="font-display font-bold text-brand-blue">Upcoming Registry Appearances</h3>
                        <p className="text-xs text-slate-500">Scheduled court dates, pre-trials, and arbitration briefings</p>
                      </div>
                      <button onClick={() => setActiveTab('calendar')} className="text-xs text-slate-500 hover:text-brand-blue font-semibold font-mono">
                        OPEN CALENDAR
                      </button>
                    </div>

                    {dashEvents.length === 0 ? (
                      <p className="text-xs text-slate-400 italic text-center py-6">No scheduled appearances match "{dashboardSearchQuery}".</p>
                    ) : (
                    <div className="grid sm:grid-cols-2 gap-4">
                      {dashEvents.map(ev => (
                        <div key={ev.id} className="p-3 bg-stone-50 border border-stone-200 rounded-lg">
                          <span className="text-[9px] font-mono font-bold tracking-wider px-2 py-0.5 rounded uppercase bg-brand-gold text-brand-blue">
                            {ev.type}
                          </span>
                          <h4 className="font-display font-bold text-xs text-brand-blue mt-2 leading-snug line-clamp-1">{ev.title}</h4>
                          <p className="text-[11px] text-slate-600 line-clamp-2 mt-1 mb-2 leading-relaxed">{ev.description}</p>
                          <div className="border-t border-slate-200/65 pt-2 text-[10px] text-slate-500 flex justify-between items-center">
                            <span>{ev.location?.split(",")[0]}</span>
                            <span className="font-mono text-[9px] bg-slate-200/60 px-1.5 py-0.5 rounded text-slate-700">
                              {ev.start.split("T")[0]}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                    )}
                  </div>

                </div>

                {/* Automation Rules triggers & Interactive Tasks feed sidebar (Col-4) */}
                <div className="lg:col-span-4 space-y-6">
                  
                  {/* AI Quick Advisory Agent Recommendation widget (hidden for Receptionist limited access) */}
                  {!isReceptionist && (
                  <div className="bg-gradient-to-br from-brand-blue to-teal-950 text-white p-4 rounded-xl border border-brand-gold/25 shadow">
                    <div className="flex items-center gap-2 mb-3">
                      <Sparkles className="w-5 h-5 text-brand-gold animate-pulse" />
                      <span className="font-mono font-bold text-xs text-brand-gold uppercase tracking-wider">AI Copilot Core Directive</span>
                    </div>
                    <div className="p-3 bg-slate-900/60 border border-brand-gold/15 rounded text-xs leading-relaxed text-slate-350">
                      <p className="mb-2"><strong>Recommended:</strong> Auto-file pre-written submissions in <em>KenGen energy commercial geothermal easement</em> immediately.</p>
                      <p className="text-[10px] text-brand-gold">Pre-emption trigger: coordinate verification finalized on Minister records.</p>
                    </div>
                    <button 
                      onClick={() => setActiveTab('ai')}
                      className="w-full mt-3 py-1.5 bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-bold text-[10.5px] rounded transition-colors text-center uppercase"
                    >
                      DRAFT DEMAND LETTER NOW
                    </button>
                  </div>
                  )}

                  {/* Active Tasks list */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="font-display font-bold text-brand-blue mb-1">Your Core Directives</h3>
                    <p className="text-xs text-slate-500 mb-4">Pending statutory deadlines assigned to your node</p>

                    <div className="space-y-3">
                      {dashTasks.length === 0 ? (
                        <p className="text-xs text-slate-400 italic text-center py-4">
                          {dq ? `No directives match "${dashboardSearchQuery}".` : "No pending assignments listed."}
                        </p>
                      ) : (
                        dashTasks.map(t => {
                          const isCompleted = t.status === "COMPLETED";
                          return (
                            <div key={t.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs relative flex items-start gap-2.5 hover:shadow-xs transition-shadow">
                              <input 
                                type="checkbox"
                                id={`checkbox-dash-task-${t.id}`}
                                checked={isCompleted}
                                onChange={() => handleToggleTaskStatus(t.id, t.status)}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-blue focus:ring-brand-blue cursor-pointer accent-emerald-500 shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-start gap-2 mb-1">
                                  <label 
                                    htmlFor={`checkbox-dash-task-${t.id}`}
                                    className={`font-bold pr-5 leading-snug cursor-pointer block ${isCompleted ? 'text-slate-400 line-through' : 'text-slate-900'}`}
                                  >
                                    {t.title}
                                  </label>
                                  <span className={`text-[9.5px] font-mono font-bold shrink-0 px-1.5 py-0.5 rounded leading-none ${
                                    isCompleted ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100/60 text-amber-700 border border-amber-300/30'
                                  }`}>
                                    {t.status}
                                  </span>
                                </div>
                                <p className={`text-[11px] line-clamp-2 leading-normal mb-2 ${isCompleted ? 'text-slate-400 line-through' : 'text-slate-600'}`}>
                                  {t.description}
                                </p>
                                
                                <div className="flex justify-between items-center text-[10px] text-slate-500 border-t border-slate-200/60 pt-2 font-sans">
                                  <span>Due: <strong className="font-mono">{t.dueDate}</strong></span>
                                  {t.automated && (
                                    <span className="inline-flex items-center gap-1 text-brand-gold font-mono uppercase text-[8.5px] shrink-0">
                                      <Zap className="w-2.5 h-2.5" /> Engine
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                </div>

              </div>
                );
              })()}

            </div>
          )}

          {/* RECEPTIONIST LIMITED ACCESS GUARD FOR RESTRICTED TABS */}
          {isReceptionist && ['cases', 'agreements', 'clients', 'documents', 'ai', 'audit', 'settings'].includes(activeTab) && (
            <div className="bg-white p-8 rounded-xl border border-amber-200 shadow-sm text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-brand-blue">Front Desk Limited Access</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                  This module is restricted to Advocates, Administration, and Accounting personnel. You have access to the Executive Panel, Ledger &amp; Invoices Client Enrollment, Your Assigned Tasks, Memos, Team Messages, and Leave Requests.
                </p>
              </div>
              <button
                onClick={() => setActiveTab('dashboard')}
                className="px-4 py-2 bg-brand-blue text-brand-gold font-bold text-xs rounded-lg cursor-pointer"
              >
                Return to Executive Panel
              </button>
            </div>
          )}

          {/* TAB 2: CASE REGISTRIES WORKSPACE */}
          {activeTab === 'cases' && !isReceptionist && canModule('cases') && (() => {
            const caseCategories: Array<{ key: "ALL" | Case['category']; label: string; badge: string }> = [
              { key: "ALL", label: "All Case Types", badge: "bg-slate-100 text-slate-700 border-slate-200" },
              { key: "LITIGATION", label: "Litigation", badge: "bg-indigo-50 text-indigo-700 border-indigo-200" },
              { key: "CONVEYANCING", label: "Conveyancing & Land", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
              { key: "EMPLOYMENT", label: "Employment & Labour (ELRC)", badge: "bg-orange-50 text-orange-700 border-orange-200" },
              { key: "FAMILY", label: "Family & Succession Law", badge: "bg-rose-50 text-rose-700 border-rose-200" },
              { key: "COMMERCIAL", label: "Commercial", badge: "bg-blue-50 text-blue-700 border-blue-200" },
              { key: "AGREEMENTS", label: "Agreements", badge: "bg-teal-50 text-teal-700 border-teal-200" },
              { key: "CRIMINAL", label: "Criminal / Anti-Corruption", badge: "bg-amber-50 text-amber-800 border-amber-200" },
              { key: "INTELLECTUAL_PROPERTY", label: "Intellectual Property", badge: "bg-violet-50 text-violet-700 border-violet-200" }
            ];

            const getCategoryLabel = (cat: Case['category']) =>
              caseCategories.find(c => c.key === cat)?.label || cat;
            const getCategoryBadge = (cat: Case['category']) =>
              caseCategories.find(c => c.key === cat)?.badge || "bg-slate-100 text-slate-700 border-slate-200";

            const cq = caseSearchQuery.trim().toLowerCase();
            const searchAndStatusFilteredCases = filteredCases.filter(c => {
              if (caseStatusFilter !== "ALL" && c.status !== caseStatusFilter) return false;
              if (cq) {
                const hay = [
                  c.caseNumber,
                  c.title,
                  c.clientName,
                  c.description,
                  c.opposingParty,
                  c.opposingCounsel || "",
                  c.courtName || "",
                  c.judgeName || "",
                  getCategoryLabel(c.category)
                ].join(" ").toLowerCase();
                if (!hay.includes(cq)) return false;
              }
              return true;
            });

            const displayedCases = searchAndStatusFilteredCases.filter(c =>
              caseCategoryFilter === "ALL" ? true : c.category === caseCategoryFilter
            );

            const specificPracticeTypes = caseCategories.filter(c => c.key !== "ALL") as Array<{
              key: Case['category'];
              label: string;
              badge: string;
            }>;

            const renderCaseDirectoryCard = (c: Case) => {
              const prog = getCaseProgress(c.id, c.status);
              return (
                <div 
                  key={c.id}
                  onClick={() => setSelectedCase(c)}
                  className={`p-3.5 rounded-lg border text-left cursor-pointer transition-all ${
                    selectedCase?.id === c.id 
                      ? 'border-brand-gold bg-brand-blue/10 shadow-sm' 
                      : 'border-slate-200 hover:bg-slate-50/80 bg-slate-50'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-brand-blue text-white leading-none">
                        {c.caseNumber}
                      </span>
                      <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border leading-none ${getCategoryBadge(c.category)}`}>
                        {getCategoryLabel(c.category)}
                      </span>
                    </div>
                    <span className={`text-[9.5px] font-mono leading-none shrink-0 ${
                      c.status === "OPEN" ? 'text-green-600 font-bold' : 'text-slate-500'
                    }`}>
                      {c.status}
                    </span>
                  </div>
                  <h4 className="font-display font-bold text-xs text-brand-blue line-clamp-1">
                    {c.title}
                  </h4>
                  <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed mt-1 mb-2.5">{c.description}</p>
                  
                  {/* Progress bar inside case management directory card */}
                  <div id={`case-progress-sidebar-${c.id}`} className="mb-2.5">
                    <div className="flex justify-between items-center text-[9.5px] mb-1 font-sans">
                      <span className="text-slate-500 font-medium font-sans">Progress</span>
                      <span className={`font-semibold font-mono ${prog.completed ? 'text-emerald-650 animate-pulse' : 'text-brand-blue'}`}>
                        {prog.completed ? 'Done' : prog.hasTasks ? `${prog.percentage}%` : '0%'}
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 h-1 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-300 ${prog.completed ? 'bg-emerald-500' : 'bg-brand-blue'}`}
                        style={{ width: `${prog.percentage}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between border-t border-slate-200/50 mt-2 pt-2 text-[10px] text-slate-500 font-sans">
                    <span>Venue: <strong>{c.courtName ? c.courtName.split(",")[0] : "Non-Court"}</strong></span>
                    <strong className="text-slate-700">
                      {c.valueAmount !== undefined && c.valueAmount !== null && c.valueAmount > 0
                        ? `KES ${c.valueAmount.toLocaleString()}`
                        : "Value: N/A"}
                    </strong>
                  </div>
                </div>
              );
            };

            return (
            <div className="space-y-5">
              {/* Practice-Area Separation Tabs */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display font-bold text-brand-blue">Case Registries by Practice Area</h3>
                    <p className="text-xs text-slate-500">Organized by Kenyan practice areas: Litigation, Conveyancing & Land, Employment (ELRC), Family & Succession, Commercial, Agreements, Criminal, and IP.</p>
                  </div>
                  {currentUser.role !== UserRole.CLIENT && (
                    <button 
                      onClick={() => {
                        if (caseCategoryFilter !== "ALL") {
                          setNewCaseData(prev => ({ ...prev, category: caseCategoryFilter }));
                        }
                        setNewCaseModal(true);
                      }}
                      className="px-3.5 py-2 text-xs bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-bold rounded-lg flex items-center gap-1.5 transition-all shadow-xs cursor-pointer self-start sm:self-auto"
                    >
                      <Plus className="w-3.5 h-3.5" /> Register {caseCategoryFilter !== "ALL" ? getCategoryLabel(caseCategoryFilter) : "Matter"}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  {caseCategories.map(cat => {
                    const count = cat.key === "ALL"
                      ? searchAndStatusFilteredCases.length
                      : searchAndStatusFilteredCases.filter(c => c.category === cat.key).length;
                    const active = caseCategoryFilter === cat.key;
                    return (
                      <button
                        key={cat.key}
                        onClick={() => setCaseCategoryFilter(cat.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-2 cursor-pointer ${
                          active
                            ? "bg-brand-blue text-white border-brand-blue shadow-xs"
                            : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        <span>{cat.label}</span>
                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                          active ? "bg-brand-gold text-brand-blue font-bold" : "bg-white text-slate-600 border border-slate-200"
                        }`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
              
              {/* Case directory panel side (Col-5) */}
              <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-sm h-fit space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="font-display font-bold text-sm text-brand-blue">
                    {caseCategoryFilter === "ALL" ? "Grouped Matters Directory" : `${getCategoryLabel(caseCategoryFilter)} Registry`}
                  </h4>
                  <span className="text-[11px] font-mono text-slate-500">
                    {displayedCases.length} {displayedCases.length === 1 ? "case" : "cases"}
                  </span>
                </div>

                {/* Case Search & Status Filter */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-8 relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={caseSearchQuery}
                      onChange={(e) => setCaseSearchQuery(e.target.value)}
                      placeholder="Search case #, title, client, court..."
                      className="w-full pl-8 pr-7 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                    />
                    {caseSearchQuery && (
                      <button
                        onClick={() => setCaseSearchQuery("")}
                        title="Clear case search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="sm:col-span-4">
                    <select
                      value={caseStatusFilter}
                      onChange={(e) => setCaseStatusFilter(e.target.value as "ALL" | Case['status'])}
                      aria-label="Filter cases by status"
                      className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-brand-gold"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="OPEN">Open</option>
                      <option value="UNDER_REVIEW">Under Review</option>
                      <option value="AWAITING_HEARING">Awaiting Hearing</option>
                      <option value="IN_COURT">In Court</option>
                      <option value="CLOSED">Closed</option>
                      <option value="ARCHIVED">Archived</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-4 max-h-[550px] overflow-y-auto pr-1 no-scrollbar">
                  {displayedCases.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-200 rounded-lg space-y-2">
                      <p className="text-xs font-semibold text-slate-600">
                        {cq || caseStatusFilter !== "ALL"
                          ? "No cases match your search or status filter."
                          : `No ${getCategoryLabel(caseCategoryFilter)} cases registered yet.`}
                      </p>
                      {(cq || caseStatusFilter !== "ALL") ? (
                        <button
                          onClick={() => { setCaseSearchQuery(""); setCaseStatusFilter("ALL"); }}
                          className="px-3 py-1 bg-white border border-slate-200 rounded text-[11px] font-semibold text-brand-blue hover:bg-slate-100 cursor-pointer"
                        >
                          Reset Search & Filter
                        </button>
                      ) : currentUser.role !== UserRole.CLIENT && (
                        <button
                          onClick={() => {
                            if (caseCategoryFilter !== "ALL") {
                              setNewCaseData(prev => ({ ...prev, category: caseCategoryFilter }));
                            }
                            setNewCaseModal(true);
                          }}
                          className="px-3 py-1.5 bg-brand-gold text-brand-blue rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Register {getCategoryLabel(caseCategoryFilter)} Case
                        </button>
                      )}
                    </div>
                  ) : caseCategoryFilter === "ALL" ? (
                    /* Separated sections by case type */
                    specificPracticeTypes.map(cat => {
                      const groupCases = displayedCases.filter(c => c.category === cat.key);
                      if (groupCases.length === 0) return null;
                      return (
                        <div key={cat.key} className="space-y-2">
                          <div className="flex items-center justify-between px-1 pt-1">
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${cat.badge}`}>
                              {cat.label}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {groupCases.length} {groupCases.length === 1 ? "matter" : "matters"}
                            </span>
                          </div>
                          <div className="space-y-2">
                            {groupCases.map(renderCaseDirectoryCard)}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="space-y-2.5">
                      {displayedCases.map(renderCaseDirectoryCard)}
                    </div>
                  )}
                </div>
              </div>

              {/* Case details workspace (Col-7) */}
              <div className="lg:col-span-7 space-y-6">
                {selectedCase ? (
                  <div className="space-y-6">
                    
                    {/* Header sheet banner */}
                    <div className="bg-brand-blue text-white p-5 rounded-xl border border-brand-gold/15 shadow-sm">
                      <div className="flex flex-wrap justify-between items-start gap-4 mb-3">
                        <div>
                          <span className="text-[10px] text-brand-gold font-mono uppercase tracking-wider block">{selectedCase.caseNumber}</span>
                          <h2 className="text-lg font-display font-bold text-white mt-1">{selectedCase.title}</h2>
                        </div>
                        <span className="px-2 py-0.5 bg-brand-gold text-brand-blue rounded text-[10.5px] font-mono font-bold uppercase shrink-0">
                          {selectedCase.category}
                        </span>
                      </div>

                      <p className="text-slate-350 text-xs leading-relaxed mb-4">{selectedCase.description}</p>

                      {/* Detail Case Progress bar */}
                      {(() => {
                        const prog = getCaseProgress(selectedCase.id, selectedCase.status);
                        return (
                          <div id={`selected-case-progress-${selectedCase.id}`} className="mb-4 p-3 bg-slate-900/40 border border-slate-800 rounded-lg">
                            <div className="flex justify-between items-center text-[11px] mb-1.5 font-sans">
                              <span className="text-slate-300">Overall Case Completion</span>
                              <span className={`font-mono font-bold ${prog.completed ? 'text-emerald-400' : 'text-brand-gold'}`}>
                                {prog.completed ? 'COMPLETED (100%)' : prog.hasTasks ? `${prog.percentage}% (${prog.completedTasks}/${prog.totalTasks} Tasks Completed)` : '0% (No Pending Tasks)'}
                              </span>
                            </div>
                            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden border border-slate-700/50">
                              <div 
                                className={`h-full rounded-full transition-all duration-500 ${prog.completed ? 'bg-emerald-400' : 'bg-brand-gold'}`}
                                style={{ width: `${prog.percentage}%` }}
                              ></div>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-800/80 pt-3.5 text-xs text-slate-300">
                        <div>
                          <span className="text-[10px] text-slate-450 block uppercase">Advocate on Record / Counterparty</span>
                          <strong className="text-white">{selectedCase.opposingCounsel || selectedCase.opposingParty || (selectedCase.courtName ? "In Person" : "N/A")}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-450 block uppercase">Presiding Judicial Officer</span>
                          <strong className="text-white">{selectedCase.judgeName || (selectedCase.courtName ? "Hon. Judge / Magistrate" : "Non-Court Matter")}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-450 block uppercase">Court / Tribunal Registry</span>
                          <strong className="text-white line-clamp-1">{selectedCase.courtName || "Non-Court / Out of Court"}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-450 block uppercase">Contested Capital Value</span>
                          <strong className="text-white">
                            {selectedCase.valueAmount !== undefined && selectedCase.valueAmount !== null && selectedCase.valueAmount > 0
                              ? `KES ${selectedCase.valueAmount.toLocaleString()}`
                              : "Optional / N/A"}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* Gemini AI Core Summary briefing area */}
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                      <div className="flex justify-between items-center mb-4">
                        <div className="flex items-center gap-2">
                          <Bot className="w-5 h-5 text-brand-gold animate-bounce" />
                          <h3 className="font-display font-bold text-brand-blue text-sm">Autonomous Client Counsel Summary</h3>
                        </div>
                        <button 
                          onClick={() => triggerAiCaseBriefing(selectedCase.id)}
                          disabled={aiGeneratingBrief}
                          className="px-3 py-1.5 bg-brand-teal text-brand-gold border border-brand-gold/30 rounded text-xs flex items-center gap-1.5 transition-all font-mono hover:bg-brand-teal/80 disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-brand-gold" />
                          <span>{aiGeneratingBrief ? "Synthesizing Brief..." : "Execute AI Brief"}</span>
                        </button>
                      </div>

                      {selectedCase.lastSummary ? (
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs leading-relaxed text-slate-700 whitespace-pre-wrap font-sans">
                          {selectedCase.lastSummary}
                        </div>
                      ) : (
                        <div className="text-center py-6 border border-dashed border-slate-200 rounded-lg bg-slate-50 text-slate-400 text-xs">
                          <p>Click “Execute AI Brief” to analyze pleadings, statutory timelines, and facts under the Constitution of Kenya (2010), Acts of Parliament, and eKLR precedents.</p>
                        </div>
                      )}
                    </div>

                    {/* Case Workflows & Tasks Checklist */}
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                      <div className="flex justify-between items-center mb-4 border-b border-slate-150 pb-3">
                        <div>
                          <h3 className="font-display font-bold text-brand-blue text-sm flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-brand-gold" /> Matter Activity & Statutory Checklist
                          </h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">Toggle statutory phases or process checks below</p>
                        </div>
                        <span className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-600 px-2.5 py-1 rounded-full font-sans font-medium">
                          {tasks.filter(t => t.caseId === selectedCase.id).length} Active Tasks
                        </span>
                      </div>
                      
                      {(() => {
                        const caseTasks = tasks.filter(t => t.caseId === selectedCase.id);
                        if (caseTasks.length === 0) {
                          return (
                            <div className="text-center py-6 border border-dashed border-slate-200 rounded-lg bg-slate-50 text-slate-400 text-xs">
                              <p>No statutory milestones assigned to this corporate matter.</p>
                            </div>
                          );
                        }
                        return (
                          <div className="space-y-3">
                            {caseTasks.map(t => {
                              const isCompleted = t.status === "COMPLETED";
                              return (
                                <div key={t.id} className="flex items-start gap-3 p-3 bg-slate-50/50 hover:bg-slate-50 border border-slate-200/60 rounded-lg transition-colors">
                                  <input 
                                    type="checkbox"
                                    id={`checkbox-case-task-${t.id}`}
                                    checked={isCompleted}
                                    onChange={() => handleToggleTaskStatus(t.id, t.status)}
                                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-blue focus:ring-brand-blue cursor-pointer accent-emerald-500 shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-start gap-2">
                                      <label 
                                        htmlFor={`checkbox-case-task-${t.id}`}
                                        className={`text-xs font-bold font-sans cursor-pointer ${isCompleted ? 'text-slate-450 line-through font-normal' : 'text-slate-800'}`}
                                      >
                                        {t.title}
                                      </label>
                                      <span className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded leading-none shrink-0 ${
                                        isCompleted ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                                      }`}>
                                        {t.status}
                                      </span>
                                    </div>
                                    <p className={`text-[11px] mt-0.5 leading-normal ${isCompleted ? 'text-slate-400 line-through' : 'text-slate-500'}`}>
                                      {t.description}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-2 text-[10px] text-slate-400 font-sans">
                                      <span>Assignee: <strong className="text-slate-500 font-medium">{t.assignedToName}</strong></span>
                                      <span>•</span>
                                      <span>Due Date: <strong className="text-slate-500 font-medium font-mono">{t.dueDate}</strong></span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Case Timeline Activity Log */}
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                      <h3 className="font-display font-bold text-brand-blue mb-4 text-sm">Chronological Legal Precedents & Event Log</h3>
                      
                      <div className="relative border-l-2 border-slate-200 pl-4 space-y-5">
                        {selectedCase.timeline.map((evt, idx) => (
                          <div key={evt.id || idx} className="relative">
                            {/* Pin icon on line */}
                            <span className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-brand-gold ring-4 ring-white"></span>
                            
                            <div className="text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-brand-blue">{evt.title}</span>
                                <time className="text-[10px] text-slate-400 font-mono">{new Date(evt.timestamp).toLocaleString()}</time>
                              </div>
                              <p className="text-slate-600 mt-1">{evt.description}</p>
                              <div className="text-[10px] text-brand-gold font-mono mt-1">Logged by: {evt.userName}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                  </div>
                ) : (
                  <div className="h-[400px] bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col justify-center items-center text-center p-6 text-slate-450">
                    <Scale className="w-12 h-12 text-slate-300 mb-3 animate-pulse" />
                    <h3 className="font-display font-bold text-slate-500">No Active Matter Selected</h3>
                    <p className="text-xs max-w-sm mt-1">Please select an engagement profile from the left corporate matters directory directory to review summaries, timelines, and files.</p>
                  </div>
                )}
              </div>

            </div>
            </div>
            );
          })()}

          {/* TAB 2B: DEDICATED AGREEMENTS SECTION */}
          {activeTab === 'agreements' && !isReceptionist && canModule('agreements') && (() => {
            const aq = agreementsSearchQuery.trim().toLowerCase();
            const agreementMatters = filteredCases.filter(c => {
              if (c.category !== 'AGREEMENTS') return false;
              if (agreementsStatusFilter !== "ALL" && c.status !== agreementsStatusFilter) return false;
              if (aq) {
                const hay = [
                  c.caseNumber,
                  c.title,
                  c.agreementType || "",
                  c.clientName,
                  c.opposingParty,
                  c.opposingCounsel || "",
                  c.description,
                  c.courtName || ""
                ].join(" ").toLowerCase();
                if (!hay.includes(aq)) return false;
              }
              return true;
            });

            const contractDocs = documents.filter(d => {
              if (d.category !== 'CONTRACT' && !d.agreementType) return false;
              if (!aq) return true;
              const hay = [d.name, d.caseTitle || "", d.agreementType || "", d.clientName || "", d.opposingParty || "", d.uploadedByName, ...d.tagList].join(" ").toLowerCase();
              return hay.includes(aq);
            });

            const activeAgreement = selectedAgreement && selectedAgreement.category === 'AGREEMENTS'
              ? agreementMatters.find(a => a.id === selectedAgreement.id) || selectedAgreement
              : agreementMatters[0] || null;

            return (
              <div className="space-y-5">
                {/* Agreements Header Banner */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <FileSignature className="w-5 h-5 text-brand-gold" />
                      <h3 className="font-display font-bold text-brand-blue text-base">Agreements & Contracts Section</h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Dedicated registry for non-court agreements, commercial contracts, leases, MoUs, NDAs, and settlements. Court venue and contested capital value are optional.
                    </p>
                  </div>
                  {currentUser.role !== UserRole.CLIENT && (
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setNewCaseData(prev => ({
                            ...prev,
                            category: 'AGREEMENTS',
                            agreementType: '',
                            courtName: '',
                            valueAmount: ''
                          }));
                          setNewCaseModal(true);
                        }}
                        className="px-3.5 py-2 text-xs bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-bold rounded-lg flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Register Agreement
                      </button>
                      <button
                        onClick={() => {
                          setNewDocFile(prev => ({
                            ...prev,
                            category: 'CONTRACT',
                            caseId: activeAgreement?.id || ''
                          }));
                          setNewDocModal(true);
                        }}
                        className="px-3.5 py-2 text-xs bg-brand-blue hover:bg-brand-blue/90 text-white font-semibold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-brand-gold" /> Upload Agreement File
                      </button>
                    </div>
                  )}
                </div>

                {/* Search & Status Toolbar */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={agreementsSearchQuery}
                      onChange={(e) => setAgreementsSearchQuery(e.target.value)}
                      placeholder="Search agreements by reference #, title, client, counterparty, or contract file..."
                      className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                    />
                    {agreementsSearchQuery && (
                      <button
                        onClick={() => setAgreementsSearchQuery("")}
                        title="Clear agreement search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <select
                    value={agreementsStatusFilter}
                    onChange={(e) => setAgreementsStatusFilter(e.target.value as "ALL" | Case['status'])}
                    aria-label="Filter agreements by status"
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-brand-gold sm:w-48"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="OPEN">Open / Active</option>
                    <option value="UNDER_REVIEW">Under Review</option>
                    <option value="CLOSED">Executed / Closed</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </div>

                <div className="grid lg:grid-cols-12 gap-6">
                  {/* Left: Agreements Directory + Contract Vault Files */}
                  <div className="lg:col-span-5 space-y-5">
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
                      <div className="flex justify-between items-center">
                        <h4 className="font-display font-bold text-sm text-brand-blue">Registered Agreements</h4>
                        <span className="text-[11px] font-mono text-slate-500">
                          {agreementMatters.length} {agreementMatters.length === 1 ? "agreement" : "agreements"}
                        </span>
                      </div>

                      {agreementMatters.length === 0 ? (
                        <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-200 rounded-lg space-y-2">
                          <FileSignature className="w-8 h-8 text-slate-300 mx-auto" />
                          <p className="text-xs font-semibold text-slate-600">
                            {aq || agreementsStatusFilter !== "ALL"
                              ? "No agreements match your search or filter."
                              : "No agreements registered yet."}
                          </p>
                          {(aq || agreementsStatusFilter !== "ALL") ? (
                            <button
                              onClick={() => { setAgreementsSearchQuery(""); setAgreementsStatusFilter("ALL"); }}
                              className="px-3 py-1 bg-white border border-slate-200 rounded text-[11px] font-semibold text-brand-blue hover:bg-slate-100 cursor-pointer"
                            >
                              Reset Filters
                            </button>
                          ) : currentUser.role !== UserRole.CLIENT && (
                            <button
                              onClick={() => {
                                setNewCaseData(prev => ({
                                  ...prev,
                                  category: 'AGREEMENTS',
                                  courtName: '',
                                  valueAmount: ''
                                }));
                                setNewCaseModal(true);
                              }}
                              className="px-3 py-1.5 bg-brand-gold text-brand-blue rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" /> Register First Agreement
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1 no-scrollbar">
                          {agreementMatters.map(ag => {
                            const prog = getCaseProgress(ag.id, ag.status);
                            const isSelected = activeAgreement?.id === ag.id;
                            return (
                              <div
                                key={ag.id}
                                onClick={() => setSelectedAgreement(ag)}
                                className={`p-3.5 rounded-lg border text-left cursor-pointer transition-all ${
                                  isSelected
                                    ? 'border-brand-gold bg-brand-blue/10 shadow-sm'
                                    : 'border-slate-200 hover:bg-slate-50/80 bg-slate-50'
                                }`}
                              >
                                <div className="flex justify-between items-start gap-2 mb-1.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-teal-700 text-white leading-none">
                                      {ag.caseNumber}
                                    </span>
                                    {ag.agreementType && (
                                      <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 leading-none">
                                        {ag.agreementType}
                                      </span>
                                    )}
                                  </div>
                                  <span className={`text-[9.5px] font-mono leading-none ${
                                    ag.status === "OPEN" ? 'text-green-600 font-bold' : 'text-slate-500'
                                  }`}>
                                    {ag.status}
                                  </span>
                                </div>
                                <h5 className="font-display font-bold text-xs text-brand-blue line-clamp-1">{ag.title}</h5>
                                <p className="text-[11px] text-slate-600 line-clamp-2 mt-1 mb-2">{ag.description}</p>
                                <div className="w-full bg-slate-200 h-1 rounded-full overflow-hidden mb-2">
                                  <div
                                    className={`h-full rounded-full ${prog.completed ? 'bg-emerald-500' : 'bg-brand-blue'}`}
                                    style={{ width: `${prog.percentage}%` }}
                                  ></div>
                                </div>
                                <div className="flex items-center justify-between text-[10px] text-slate-500 border-t border-slate-200/50 pt-2">
                                  <span className="truncate">Parties: <strong>{ag.clientName}{ag.opposingParty ? ` & ${ag.opposingParty}` : ""}</strong></span>
                                  <strong className="text-slate-700 shrink-0 ml-2">
                                    {ag.valueAmount && ag.valueAmount > 0 ? `KES ${ag.valueAmount.toLocaleString()}` : "Value: Optional"}
                                  </strong>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Contract Documents Quick List */}
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
                      <div className="flex justify-between items-center">
                        <h4 className="font-display font-bold text-sm text-brand-blue">Contract & Agreement Files</h4>
                        <span className="text-[11px] font-mono text-slate-500">{contractDocs.length} files</span>
                      </div>
                      {contractDocs.length === 0 ? (
                        <p className="text-xs text-slate-400 italic py-4 text-center">No contract or agreement documents match your search.</p>
                      ) : (
                        <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1 no-scrollbar">
                          {contractDocs.map(doc => (
                            <div key={doc.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="text-xs font-semibold text-brand-blue truncate">{doc.name}</p>
                                  {doc.agreementType && (
                                    <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 leading-none">
                                      {doc.agreementType}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-slate-500 truncate mt-0.5">
                                  {doc.clientName ? `${doc.clientName}${doc.opposingParty ? ` & ${doc.opposingParty}` : ""}` : (doc.caseTitle || "General Agreement Record")} • {formatDocSize(doc.size)}
                                </p>
                              </div>
                              <button
                                onClick={() => { setPreviewMode("FILE"); setSignatureRequestForSigning(null); setViewingDocSigningMode(false); setViewingDoc(doc); }}
                                className="px-2.5 py-1 bg-white border border-slate-200 hover:border-brand-gold rounded text-[10.5px] font-semibold text-brand-blue shrink-0 cursor-pointer"
                              >
                                View
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Selected Agreement Detail */}
                  <div className="lg:col-span-7 space-y-5">
                    {activeAgreement ? (
                      <div className="space-y-5">
                        <div className="bg-brand-blue text-white p-5 rounded-xl border border-brand-gold/15 shadow-sm">
                          <div className="flex flex-wrap justify-between items-start gap-4 mb-3">
                            <div>
                              <span className="text-[10px] text-brand-gold font-mono uppercase tracking-wider block">{activeAgreement.caseNumber}</span>
                              <h2 className="text-lg font-display font-bold text-white mt-1">{activeAgreement.title}</h2>
                            </div>
                            <span className="px-2.5 py-0.5 bg-teal-400/20 text-teal-200 border border-teal-300/30 rounded text-[10.5px] font-mono font-bold uppercase shrink-0">
                              {activeAgreement.agreementType || "AGREEMENT"}
                            </span>
                          </div>

                          <p className="text-slate-300 text-xs leading-relaxed mb-4">{activeAgreement.description}</p>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-800/80 pt-3.5 text-xs text-slate-300">
                            <div>
                              <span className="text-[10px] text-slate-400 block uppercase">Primary Client</span>
                              <strong className="text-white">{activeAgreement.clientName}</strong>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block uppercase">Counterparty</span>
                              <strong className="text-white">{activeAgreement.opposingParty || "Not Specified"}</strong>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block uppercase">Forum / Venue</span>
                              <strong className="text-white">{activeAgreement.courtName || "Out-of-Court / Private"}</strong>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block uppercase">Contract Value</span>
                              <strong className="text-white">
                                {activeAgreement.valueAmount && activeAgreement.valueAmount > 0
                                  ? `KES ${activeAgreement.valueAmount.toLocaleString()}`
                                  : "Optional / N/A"}
                              </strong>
                            </div>
                          </div>
                        </div>

                        {/* Linked Documents for this Agreement */}
                        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                          <div className="flex justify-between items-center mb-3">
                            <h3 className="font-display font-bold text-brand-blue text-sm">Linked Agreement Documents</h3>
                            {currentUser.role !== UserRole.CLIENT && (
                              <button
                                onClick={() => {
                                  setNewDocFile(prev => ({
                                    ...prev,
                                    category: 'CONTRACT',
                                    caseId: activeAgreement.id
                                  }));
                                  setNewDocModal(true);
                                }}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-brand-blue rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" /> Attach Agreement
                              </button>
                            )}
                          </div>
                          {(() => {
                            const linkedDocs = documents.filter(d => d.caseId === activeAgreement.id);
                            if (linkedDocs.length === 0) {
                              return (
                                <p className="text-xs text-slate-400 italic py-4 text-center border border-dashed border-slate-200 rounded-lg">
                                  No files attached to this agreement yet.
                                </p>
                              );
                            }
                            return (
                              <div className="space-y-2">
                                {linkedDocs.map(doc => (
                                  <div key={doc.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold text-brand-blue truncate">{doc.name}</p>
                                      <p className="text-[10.5px] text-slate-500">
                                        Uploaded by {doc.uploadedByName} • {new Date(doc.uploadedAt).toLocaleDateString()}
                                      </p>
                                    </div>
                                    <button
                                      onClick={() => { setPreviewMode("FILE"); setSignatureRequestForSigning(null); setViewingDocSigningMode(false); setViewingDoc(doc); }}
                                      className="px-3 py-1 bg-brand-blue text-white rounded text-[11px] font-semibold cursor-pointer shrink-0"
                                    >
                                      Preview
                                    </button>
                                  </div>
                                ))}
                              </div>
                            );
                          })()}
                        </div>

                        {/* AI Counsel Summary */}
                        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                          <div className="flex justify-between items-center mb-3">
                            <div className="flex items-center gap-2">
                              <Bot className="w-5 h-5 text-brand-gold" />
                              <h3 className="font-display font-bold text-brand-blue text-sm">Agreement Review Brief</h3>
                            </div>
                            <button
                              onClick={() => triggerAiCaseBriefing(activeAgreement.id)}
                              disabled={aiGeneratingBrief}
                              className="px-3 py-1.5 bg-brand-teal text-brand-gold border border-brand-gold/30 rounded text-xs flex items-center gap-1.5 font-mono hover:bg-brand-teal/80 disabled:opacity-50 cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-brand-gold" />
                              <span>{aiGeneratingBrief ? "Synthesizing..." : "Execute AI Brief"}</span>
                            </button>
                          </div>
                          {activeAgreement.lastSummary ? (
                            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                              {activeAgreement.lastSummary}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-400 text-center py-4 border border-dashed border-slate-200 rounded-lg">
                              Click “Execute AI Brief” to generate a review summary for this agreement.
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="h-[380px] bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col justify-center items-center text-center p-6 text-slate-450">
                        <FileSignature className="w-12 h-12 text-slate-300 mb-3" />
                        <h3 className="font-display font-bold text-slate-600">Select or Register an Agreement</h3>
                        <p className="text-xs max-w-sm mt-1 text-slate-400">
                          Use this separate section to manage leases, MoUs, NDAs, shareholder contracts, and settlements without requiring court venues or contested values.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 2C: CLIENTS & SEPARATE DOCUMENT BANKS WORKSPACE */}
          {activeTab === 'clients' && !isReceptionist && currentUser.role !== UserRole.CLIENT && canModule('clients') && (() => {
            const isSuperAdmin = currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.MANAGING_PARTNER;
            const filteredClients = clients.filter(client => {
              if (clientTypeFilter !== "ALL" && client.clientType !== clientTypeFilter) return false;
              if (clientSearchQuery.trim()) {
                const q = clientSearchQuery.toLowerCase();
                const matchName = client.name.toLowerCase().includes(q);
                const matchReg = (client.registrationOrIdNumber || "").toLowerCase().includes(q);
                const matchKra = (client.kraPin || "").toLowerCase().includes(q);
                const matchContact = (client.contactPerson || "").toLowerCase().includes(q);
                if (!matchName && !matchReg && !matchKra && !matchContact) return false;
              }
              return true;
            });

            const activeClientBank = selectedClientBank
              ? (clients.find(c => c.id === selectedClientBank.id) || filteredClients[0] || null)
              : (filteredClients[0] || null);

            const bankAllDocs = activeClientBank
              ? clientDocuments.filter(d => d.clientId === activeClientBank.id)
              : [];

            const bankFilteredDocs = bankAllDocs.filter(doc => {
              if (clientDocTypeFilter !== "ALL" && doc.docType !== clientDocTypeFilter) return false;
              if (clientDocSearchQuery.trim()) {
                const q = clientDocSearchQuery.toLowerCase();
                const typeLabel = (doc.docType === "OTHER" && doc.customDocType ? doc.customDocType : (CLIENT_DOC_TYPE_META[doc.docType]?.label || doc.docType)).toLowerCase();
                const matchesTitle = doc.title.toLowerCase().includes(q);
                const matchesFile = doc.fileName.toLowerCase().includes(q);
                const matchesRef = (doc.referenceNumber || "").toLowerCase().includes(q);
                const matchesNotes = (doc.notes || "").toLowerCase().includes(q);
                const matchesType = typeLabel.includes(q);
                if (!matchesTitle && !matchesFile && !matchesRef && !matchesNotes && !matchesType) return false;
              }
              return true;
            });

            return (
              <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
                  <div>
                    <h2 className="font-display font-bold text-2xl text-brand-blue">Clients &amp; Separate Document Banks</h2>
                    <p className="text-xs text-slate-500">
                      Each client maintains an isolated document bank for National IDs, Certificates of Incorporation, CR12s, KRA PINs, Title Deeds, and KYC records.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={() => openClientDocUploadModal(activeClientBank?.id)}
                      disabled={clients.length === 0}
                      className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-brand-blue font-bold text-xs rounded-lg flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-4 h-4 text-brand-gold" />
                      <span>Upload Client Document</span>
                    </button>
                    <button
                      onClick={() => setNewClientModal(true)}
                      className="px-4 py-2 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold font-bold text-xs rounded-lg flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Client Bank</span>
                    </button>
                  </div>
                </div>

                {/* Inline Notice */}
                {clientNotice.message && (
                  <div className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                    clientNotice.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-red-50 border-red-200 text-red-700"
                  }`}>
                    <div className="flex items-center gap-2">
                      {clientNotice.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                      <span className="font-medium">{clientNotice.message}</span>
                    </div>
                    <button onClick={() => setClientNotice({ type: "", message: "" })} className="text-current opacity-60 hover:opacity-100 cursor-pointer">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Summary Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-sans">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Client Banks</p>
                    <p className="text-2xl font-bold text-brand-blue mt-1">{clients.length}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Isolated client repositories</p>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Stored Client Files</p>
                    <p className="text-2xl font-bold text-indigo-700 mt-1">{clientDocuments.length}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">KYC, registration &amp; title records</p>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Corporate &amp; SMEs</p>
                    <p className="text-2xl font-bold text-amber-700 mt-1">
                      {clients.filter(c => c.clientType === "CORPORATE" || c.clientType === "SME").length}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Agencies, Ltd companies &amp; firms</p>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Active Bank</p>
                    <p className="text-sm font-bold text-emerald-700 mt-2 truncate">{activeClientBank?.name || "None Selected"}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{bankAllDocs.length} document{bankAllDocs.length === 1 ? "" : "s"} in bank</p>
                  </div>
                </div>

                {/* Search & Type Filter Bar */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between font-sans">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={clientSearchQuery}
                      onChange={(e) => setClientSearchQuery(e.target.value)}
                      placeholder="Search clients by name (e.g. Digital Moran Agency), Reg / ID No., KRA PIN, or contact..."
                      className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-brand-gold outline-none"
                    />
                    {clientSearchQuery && (
                      <button
                        onClick={() => setClientSearchQuery("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={clientTypeFilter}
                      onChange={(e) => setClientTypeFilter(e.target.value as "ALL" | ClientProfile['clientType'])}
                      className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 font-medium outline-none focus:ring-2 focus:ring-brand-gold"
                    >
                      <option value="ALL">All Client Types</option>
                      <option value="CORPORATE">Corporate / Agency</option>
                      <option value="SME">SME / Business</option>
                      <option value="INDIVIDUAL">Individual Client</option>
                      <option value="TRUST">Trust / Estate</option>
                    </select>
                  </div>
                </div>

                {/* Master-Detail Layout */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 font-sans">
                  {/* Left: Client Banks Directory */}
                  <div className="lg:col-span-4 space-y-3">
                    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                      <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                        <h3 className="font-bold text-xs text-brand-blue uppercase tracking-wider">
                          Client Document Banks ({filteredClients.length})
                        </h3>
                      </div>
                      <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                        {filteredClients.length === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-400">
                            No clients match your search criteria.
                          </div>
                        ) : (
                          filteredClients.map(client => {
                            const docCount = clientDocuments.filter(d => d.clientId === client.id).length;
                            const isSelected = activeClientBank?.id === client.id;
                            return (
                              <button
                                key={client.id}
                                onClick={() => {
                                  setSelectedClientBank(client);
                                  setClientDocSearchQuery("");
                                  setClientDocTypeFilter("ALL");
                                  setClientDeleteConfirmId(null);
                                }}
                                className={`w-full text-left p-4 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                                  isSelected
                                    ? "bg-brand-blue/5 border-l-4 border-l-brand-gold"
                                    : "hover:bg-slate-50 border-l-4 border-l-transparent"
                                }`}
                              >
                                <div className="min-w-0 space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${getClientTypeBadge(client.clientType)}`}>
                                      {client.clientType}
                                    </span>
                                    {client.registrationOrIdNumber && (
                                      <span className="text-[10px] font-mono text-slate-400 truncate">
                                        {client.registrationOrIdNumber}
                                      </span>
                                    )}
                                  </div>
                                  <p className="font-bold text-sm text-brand-blue truncate">{client.name}</p>
                                  {client.contactPerson && (
                                    <p className="text-[11px] text-slate-500 truncate">Contact: {client.contactPerson}</p>
                                  )}
                                </div>
                                <span className={`shrink-0 px-2 py-1 rounded-md text-[11px] font-bold font-mono ${
                                  isSelected ? "bg-brand-blue text-brand-gold" : "bg-slate-100 text-slate-600"
                                }`}>
                                  {docCount} {docCount === 1 ? "Doc" : "Docs"}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Selected Client's Separate Document Bank */}
                  <div className="lg:col-span-8">
                    {activeClientBank ? (
                      <div className="space-y-4">
                        {/* Client Bank Profile Card */}
                        <div className="bg-brand-blue text-white p-5 rounded-xl border border-brand-blue shadow-sm space-y-4">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] uppercase tracking-wider font-mono text-brand-gold bg-brand-gold/10 px-2 py-0.5 rounded border border-brand-gold/30">
                                  Separate Client Document Bank
                                </span>
                                <span className="text-[10px] uppercase font-mono bg-white/10 text-slate-200 px-2 py-0.5 rounded">
                                  {activeClientBank.clientType}
                                </span>
                              </div>
                              <h3 className="font-display font-bold text-xl text-white">{activeClientBank.name}</h3>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                onClick={() => openClientDocUploadModal(activeClientBank.id)}
                                className="px-3.5 py-2 bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-bold text-xs rounded-lg flex items-center gap-1.5 shadow-sm cursor-pointer"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>Upload to This Bank</span>
                              </button>
                              {isSuperAdmin && (
                                clientDeleteConfirmId === activeClientBank.id ? (
                                  <div className="flex items-center gap-1.5 bg-red-950/60 border border-red-400/40 px-2.5 py-1.5 rounded-lg">
                                    <span className="text-[11px] text-red-200">Delete bank?</span>
                                    <button
                                      onClick={() => handleDeleteClient(activeClientBank.id)}
                                      className="px-2 py-0.5 bg-red-600 text-white text-[11px] font-bold rounded cursor-pointer"
                                    >
                                      Yes
                                    </button>
                                    <button
                                      onClick={() => setClientDeleteConfirmId(null)}
                                      className="px-2 py-0.5 bg-white/10 text-white text-[11px] rounded cursor-pointer"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => setClientDeleteConfirmId(activeClientBank.id)}
                                    title="Remove client bank"
                                    className="p-2 bg-white/10 hover:bg-red-500/20 text-slate-300 hover:text-red-200 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-3 border-t border-white/10 text-xs">
                            <div>
                              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Reg / National ID No.</span>
                              <span className="font-mono text-slate-100">{activeClientBank.registrationOrIdNumber || "Not Recorded"}</span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">KRA PIN</span>
                              <span className="font-mono text-slate-100">{activeClientBank.kraPin || "Not Recorded"}</span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Contact Person</span>
                              <span className="text-slate-100">{activeClientBank.contactPerson || "Primary Signatory"}</span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Phone / Email</span>
                              <span className="text-slate-100 truncate block">
                                {[activeClientBank.phone, activeClientBank.email].filter(Boolean).join(" • ") || "Not Recorded"}
                              </span>
                            </div>
                            <div className="sm:col-span-2">
                              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Physical Address / Location</span>
                              <span className="text-slate-100">{activeClientBank.physicalAddress || "Nairobi, Kenya"}</span>
                            </div>
                          </div>

                          {activeClientBank.notes && (
                            <p className="text-[11px] text-slate-300 bg-white/5 border border-white/10 rounded-lg px-3 py-2">
                              {activeClientBank.notes}
                            </p>
                          )}
                        </div>

                        {/* Scoped Bank Document Search & Type Filter */}
                        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                          <div className="relative flex-1">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={clientDocSearchQuery}
                              onChange={(e) => setClientDocSearchQuery(e.target.value)}
                              placeholder={`Search inside ${activeClientBank.name}'s bank (title, ID, title deed, ref no.)...`}
                              className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-brand-gold outline-none"
                            />
                            {clientDocSearchQuery && (
                              <button
                                onClick={() => setClientDocSearchQuery("")}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <select
                            value={clientDocTypeFilter}
                            onChange={(e) => setClientDocTypeFilter(e.target.value as "ALL" | ClientDocumentType)}
                            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 font-medium outline-none focus:ring-2 focus:ring-brand-gold"
                          >
                            <option value="ALL">All Document Types ({bankAllDocs.length})</option>
                            {getSortedClientDocTypes().map(key => (
                              <option key={key} value={key}>{CLIENT_DOC_TYPE_META[key].label}</option>
                            ))}
                          </select>
                        </div>

                        {/* Documents List inside Selected Client Bank */}
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <FolderOpen className="w-4 h-4 text-brand-gold" />
                              <h4 className="font-bold text-xs text-brand-blue uppercase tracking-wider">
                                {activeClientBank.name} — Banked Documents ({bankFilteredDocs.length})
                              </h4>
                            </div>
                          </div>

                          {bankFilteredDocs.length === 0 ? (
                            <div className="p-10 text-center space-y-3">
                              <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
                              <div>
                                <p className="font-bold text-sm text-slate-700">
                                  {bankAllDocs.length === 0
                                    ? `No documents uploaded yet for ${activeClientBank.name}`
                                    : "No documents match your filter"}
                                </p>
                                <p className="text-xs text-slate-400 mt-1">
                                  Upload IDs, registration certificates, title deeds, CR12s, KRA PINs, or leases directly into this client's isolated bank.
                                </p>
                              </div>
                              <button
                                onClick={() => openClientDocUploadModal(activeClientBank.id)}
                                className="px-4 py-2 bg-brand-blue text-brand-gold font-bold text-xs rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>Upload Document to {activeClientBank.name}</span>
                              </button>
                            </div>
                          ) : (
                            <div className="divide-y divide-slate-100">
                              {bankFilteredDocs.map(doc => {
                                const docTypeMeta = CLIENT_DOC_TYPE_META[doc.docType] || CLIENT_DOC_TYPE_META.OTHER;
                                const typeLabel = doc.docType === "OTHER" && doc.customDocType ? doc.customDocType : docTypeMeta.label;
                                const extBadge = getFileExtensionBadge(doc.fileName, doc.fileType);
                                const canDelete = isSuperAdmin || doc.uploadedBy === currentUser.id;

                                return (
                                  <div key={doc.id} className="p-4 hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="min-w-0 space-y-1.5">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${docTypeMeta.badge}`}>
                                          {typeLabel}
                                        </span>
                                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${extBadge.style}`}>
                                          {extBadge.ext}
                                        </span>
                                        {doc.referenceNumber && (
                                          <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                                            Ref: {doc.referenceNumber}
                                          </span>
                                        )}
                                      </div>

                                      <h5 className="font-bold text-sm text-brand-blue">{doc.title}</h5>

                                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                                        <span className="truncate max-w-[220px]">{doc.fileName}</span>
                                        <span>•</span>
                                        <span>{formatDocSize(doc.size)}</span>
                                        <span>•</span>
                                        <span>By {doc.uploadedByName}</span>
                                        <span>•</span>
                                        <span>{doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : "N/A"}</span>
                                      </div>

                                      {doc.notes && (
                                        <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-100 rounded px-2.5 py-1.5">
                                          {doc.notes}
                                        </p>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        onClick={() => {
                                          setViewingClientDoc(doc);
                                          setClientDocPreviewMode(doc.contentUrl ? "FILE" : "SHEET");
                                        }}
                                        className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-brand-blue flex items-center gap-1.5 cursor-pointer"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>View</span>
                                      </button>
                                      <a
                                        href={doc.contentUrl || `data:text/plain;charset=utf-8,${encodeURIComponent(generateClientDocSheetText(doc))}`}
                                        download={doc.fileName}
                                        className="px-3 py-1.5 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                                      >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>Download</span>
                                      </a>
                                      {canDelete && (
                                        clientDocDeleteConfirmId === doc.id ? (
                                          <div className="flex items-center gap-1 bg-red-50 border border-red-200 px-2 py-1 rounded-lg">
                                            <button
                                              onClick={() => handleDeleteClientDoc(doc.id)}
                                              className="px-2 py-0.5 bg-red-600 text-white text-[11px] font-bold rounded cursor-pointer"
                                            >
                                              Delete
                                            </button>
                                            <button
                                              onClick={() => setClientDocDeleteConfirmId(null)}
                                              className="px-1.5 py-0.5 text-slate-600 text-[11px] cursor-pointer"
                                            >
                                              Cancel
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            onClick={() => setClientDocDeleteConfirmId(doc.id)}
                                            title="Delete document"
                                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </button>
                                        )
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="h-[380px] bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col justify-center items-center text-center p-6">
                        <Users className="w-12 h-12 text-slate-300 mb-3" />
                        <h3 className="font-display font-bold text-slate-700">Create or Select a Client Document Bank</h3>
                        <p className="text-xs max-w-sm mt-1 text-slate-400">
                          Maintain a separate, organized document repository for each client — from corporate agencies like Digital Moran Agency to individual conveyancing clients.
                        </p>
                        <button
                          onClick={() => setNewClientModal(true)}
                          className="mt-4 px-4 py-2 bg-brand-blue text-brand-gold font-bold text-xs rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add Client Bank</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 3: DOCUMENT SECURE VAULT */}
          {activeTab === 'documents' && !isReceptionist && canModule('documents') && (() => {
            const canSignDocs = currentUser.role === UserRole.SUPER_ADMIN;
            const signedCount = documents.filter(d => Boolean(d.digitalSignedBy)).length;
            const pendingCount = documents.length - signedCount;
            const linkedCasesCount = documents.filter(d => Boolean(d.caseId)).length;

            const hasActiveDocFilters =
              docSearchQuery.trim() !== "" ||
              docFilterCategory !== "ALL" ||
              docFilterCaseId !== "ALL" ||
              docFilterSigned !== "ALL";

            const filteredDocs = documents
              .filter(doc => {
                if (docFilterCategory !== "ALL" && doc.category !== docFilterCategory) return false;
                if (docFilterCaseId === "GENERAL" && doc.caseId) return false;
                if (docFilterCaseId !== "ALL" && docFilterCaseId !== "GENERAL" && doc.caseId !== docFilterCaseId) return false;
                if (docFilterSigned === "SIGNED" && !doc.digitalSignedBy) return false;
                if (docFilterSigned === "UNSIGNED" && doc.digitalSignedBy) return false;
                if (docSearchQuery.trim()) {
                  const q = docSearchQuery.toLowerCase();
                  const matchesName = doc.name.toLowerCase().includes(q);
                  const matchesCase = (doc.caseTitle || "General Firm Record").toLowerCase().includes(q);
                  const matchesUploader = doc.uploadedByName.toLowerCase().includes(q);
                  const matchesTags = doc.tagList.some(t => t.toLowerCase().includes(q));
                  if (!matchesName && !matchesCase && !matchesUploader && !matchesTags) return false;
                }
                return true;
              })
              .sort((a, b) => {
                if (docSortBy === "OLDEST") return new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime();
                if (docSortBy === "NAME") return a.name.localeCompare(b.name);
                if (docSortBy === "SIZE") return (b.size || 0) - (a.size || 0);
                return new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime();
              });

            const clearDocFilters = () => {
              setDocSearchQuery("");
              setDocFilterCategory("ALL");
              setDocFilterCaseId("ALL");
              setDocFilterSigned("ALL");
            };

            return (
              <div className="space-y-5">
                {/* Vault Header */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="font-display font-bold text-lg text-brand-blue">Document Vault</h3>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10.5px] font-mono font-semibold text-slate-600">
                        {documents.length} {documents.length === 1 ? 'File' : 'Files'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Upload, search, preview, digitally sign, and download case filings and firm records.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {currentUser.role === UserRole.SUPER_ADMIN && (
                      <button
                        onClick={() => setShowVaultSealPanel(prev => !prev)}
                        className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 text-brand-gold" />
                        <span>Stamp &amp; Signature Settings</span>
                        {showVaultSealPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setDocUploadError("");
                        setNewDocModal(true);
                      }}
                      className="px-4 py-2 bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Upload Document</span>
                    </button>
                  </div>
                </div>

                {/* Inline Status Notification */}
                {docFeedback.message && (
                  <div className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 animate-fade-in ${
                    docFeedback.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}>
                    <div className="flex items-center gap-2 font-medium">
                      {docFeedback.type === "success" ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <span>{docFeedback.message}</span>
                    </div>
                    <button
                      onClick={() => setDocFeedback({ type: "", message: "" })}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Request-based electronic signing queue */}
                {(() => {
                  const myRequests = signatureRequests.filter(r => r.signeeId === currentUser?.id && r.status === "PENDING");
                  const sentRequests = signatureRequests.filter(r => r.requesterId === currentUser?.id).slice(0, 8);
                  if (myRequests.length === 0 && sentRequests.length === 0) return null;
                  return (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      {myRequests.length > 0 && (
                        <div className="p-4 rounded-xl border border-sky-200 bg-sky-50/70 space-y-2">
                          <div className="flex items-center gap-2 text-sky-900 font-bold text-xs">
                            <FileSignature className="w-4 h-4 text-sky-700" />
                            <span>Signature Requests For You ({myRequests.length})</span>
                          </div>
                          <div className="space-y-2 max-h-52 overflow-y-auto pr-1 no-scrollbar">
                            {myRequests.map(req => (
                              <div key={req.id} className="p-2.5 bg-white border border-sky-100 rounded-lg flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-brand-blue truncate">{req.documentName}</p>
                                  <p className="text-[10px] text-slate-500 truncate">
                                    Requested by {req.requesterName}{req.message ? ` • ${req.message}` : ""}
                                  </p>
                                </div>
                                <button
                                  onClick={() => handleOpenSignatureRequest(req)}
                                  className="px-2.5 py-1 bg-brand-blue text-brand-gold rounded text-[10.5px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                                >
                                  <FileSignature className="w-3 h-3" /> Review &amp; Sign
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {sentRequests.length > 0 && (
                        <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                          <div className="flex items-center gap-2 text-brand-blue font-bold text-xs">
                            <Send className="w-4 h-4 text-brand-gold" />
                            <span>Signature Requests You Sent ({sentRequests.length})</span>
                          </div>
                          <div className="space-y-2 max-h-52 overflow-y-auto pr-1 no-scrollbar">
                            {sentRequests.map(req => (
                              <div key={req.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-brand-blue truncate">{req.documentName}</p>
                                  <p className="text-[10px] text-slate-500 truncate">
                                    To {req.signeeName} • <span className={req.status === "PENDING" ? "text-amber-700" : "text-emerald-700"}>{req.status}</span>
                                  </p>
                                </div>
                                {req.status === "PENDING" ? (
                                  <button
                                    onClick={() => handleCancelSignatureRequest(req)}
                                    className="px-2 py-1 bg-white border border-slate-200 text-slate-600 rounded text-[10px] font-semibold shrink-0 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleOpenSignatureRequest(req)}
                                    className="px-2 py-1 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded text-[10px] font-semibold shrink-0 cursor-pointer"
                                  >
                                    View
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Collapsible Super Admin Seal & Signature Console */}
                {showVaultSealPanel && renderAdminStampAndSignatureCard()}

                {/* Quick Interactive Summary Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    onClick={() => setDocFilterSigned("ALL")}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      docFilterSigned === "ALL"
                        ? "bg-brand-blue text-white border-brand-blue shadow-sm"
                        : "bg-white border-slate-200 hover:border-slate-300 text-slate-700"
                    }`}
                  >
                    <span className={`text-[10px] font-mono uppercase tracking-wider block ${docFilterSigned === "ALL" ? "text-brand-gold-light" : "text-slate-400"}`}>
                      All Vault Files
                    </span>
                    <span className="text-xl font-display font-bold mt-0.5 block">{documents.length}</span>
                  </button>

                  <button
                    onClick={() => setDocFilterSigned(prev => (prev === "SIGNED" ? "ALL" : "SIGNED"))}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      docFilterSigned === "SIGNED"
                        ? "bg-emerald-700 text-white border-emerald-700 shadow-sm"
                        : "bg-white border-slate-200 hover:border-emerald-300 text-slate-700"
                    }`}
                  >
                    <span className={`text-[10px] font-mono uppercase tracking-wider block ${docFilterSigned === "SIGNED" ? "text-emerald-100" : "text-slate-400"}`}>
                      Signed &amp; Stamped
                    </span>
                    <span className="text-xl font-display font-bold mt-0.5 block">{signedCount}</span>
                  </button>

                  <button
                    onClick={() => setDocFilterSigned(prev => (prev === "UNSIGNED" ? "ALL" : "UNSIGNED"))}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      docFilterSigned === "UNSIGNED"
                        ? "bg-amber-600 text-white border-amber-600 shadow-sm"
                        : "bg-white border-slate-200 hover:border-amber-300 text-slate-700"
                    }`}
                  >
                    <span className={`text-[10px] font-mono uppercase tracking-wider block ${docFilterSigned === "UNSIGNED" ? "text-amber-100" : "text-slate-400"}`}>
                      Pending Signature
                    </span>
                    <span className="text-xl font-display font-bold mt-0.5 block">{pendingCount}</span>
                  </button>

                  <div className="p-3.5 rounded-xl border bg-white border-slate-200 text-slate-700">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                      Linked to Cases
                    </span>
                    <span className="text-xl font-display font-bold mt-0.5 block text-brand-blue">{linkedCasesCount}</span>
                  </div>
                </div>

                {/* Search, Filter & View Controls */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                    {/* Search Input */}
                    <div className="md:col-span-4 relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={docSearchQuery}
                        onChange={(e) => setDocSearchQuery(e.target.value)}
                        placeholder="Search file name, matter, tag, or uploader..."
                        className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                      />
                      {docSearchQuery && (
                        <button
                          onClick={() => setDocSearchQuery("")}
                          title="Clear search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Category Filter */}
                    <div className="md:col-span-2">
                      <select
                        value={docFilterCategory}
                        onChange={(e) => setDocFilterCategory(e.target.value)}
                        aria-label="Filter by document category"
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-brand-gold"
                      >
                        <option value="ALL">All Categories</option>
                        {getSortedVaultCategories().map((key) => (
                          <option key={key} value={key}>{VAULT_CATEGORY_META[key].label}</option>
                        ))}
                      </select>
                    </div>

                    {/* Case Filter */}
                    <div className="md:col-span-3">
                      <select
                        value={docFilterCaseId}
                        onChange={(e) => setDocFilterCaseId(e.target.value)}
                        aria-label="Filter by linked case"
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-brand-gold"
                      >
                        <option value="ALL">All Matters & Records</option>
                        <option value="GENERAL">General Firm Records Only</option>
                        {cases.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.caseNumber} — {c.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Sort & Grid/List Toggle */}
                    <div className="md:col-span-3 flex items-center gap-2">
                      <select
                        value={docSortBy}
                        onChange={(e) => setDocSortBy(e.target.value as "NEWEST" | "OLDEST" | "NAME" | "SIZE")}
                        aria-label="Sort documents"
                        className="flex-1 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-brand-gold"
                      >
                        <option value="NEWEST">Newest First</option>
                        <option value="OLDEST">Oldest First</option>
                        <option value="NAME">Name (A–Z)</option>
                        <option value="SIZE">Largest Size</option>
                      </select>

                      <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
                        <button
                          onClick={() => setDocViewMode("grid")}
                          title="Grid View"
                          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                            docViewMode === "grid" ? "bg-white text-brand-blue shadow-xs" : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          <LayoutGrid className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDocViewMode("list")}
                          title="List View"
                          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                            docViewMode === "list" ? "bg-white text-brand-blue shadow-xs" : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          <List className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Active filter summary row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                    <span>
                      Showing <strong className="text-slate-800">{filteredDocs.length}</strong> of{" "}
                      <strong className="text-slate-800">{documents.length}</strong> documents
                    </span>
                    {hasActiveDocFilters && (
                      <button
                        onClick={clearDocFilters}
                        className="text-brand-blue hover:text-brand-gold font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" /> Reset all filters
                      </button>
                    )}
                  </div>
                </div>

                {/* Empty States */}
                {documents.length === 0 ? (
                  <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center space-y-3">
                    <FileText className="w-10 h-10 text-slate-300 mx-auto" />
                    <div>
                      <h4 className="font-display font-bold text-sm text-brand-blue">Your Document Vault is empty</h4>
                      <p className="text-xs text-slate-500 mt-1">Upload pleadings, contracts, evidence, or court orders to organize them by matter.</p>
                    </div>
                    <button
                      onClick={() => setNewDocModal(true)}
                      className="px-4 py-2 bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-bold text-xs rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" /> Upload First Document
                    </button>
                  </div>
                ) : filteredDocs.length === 0 ? (
                  <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
                    <Search className="w-9 h-9 text-slate-300 mx-auto" />
                    <div>
                      <h4 className="font-display font-bold text-sm text-brand-blue">No matching documents found</h4>
                      <p className="text-xs text-slate-500 mt-1">Try adjusting your search keywords or clearing your active category and status filters.</p>
                    </div>
                    <button
                      onClick={clearDocFilters}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : docViewMode === "grid" ? (
                  /* GRID VIEW */
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredDocs.map(doc => {
                      const catMeta = getDocCategoryMeta(doc.category);
                      const fileBadge = getFileExtensionBadge(doc.name, doc.fileType);
                      const canDelete = canSignDocs || doc.uploadedBy === currentUser.id;
                      const isConfirmingDelete = docDeleteConfirmId === doc.id;

                      return (
                        <div key={doc.id} className="p-4 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between hover:border-brand-gold/60 hover:shadow-md transition-all">
                          <div>
                            {/* Top badges row */}
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`px-1.5 py-0.5 border rounded text-[9.5px] font-mono font-bold ${fileBadge.style}`}>
                                  {fileBadge.ext}
                                </span>
                                <span className={`px-2 py-0.5 border rounded text-[10px] font-semibold ${catMeta.badge}`}>
                                  {catMeta.label}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] font-mono text-slate-400">v{doc.version}</span>
                                {doc.digitalSignedBy ? (
                                  <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[9.5px] font-semibold">
                                    Signed
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[9.5px] font-semibold">
                                    Unsigned
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* File Name */}
                            <button
                              onClick={() => handleLogOpen(doc)}
                              className="text-left w-full group cursor-pointer"
                              title={`Preview ${doc.name}`}
                            >
                              <h4 className="font-display font-bold text-sm text-brand-blue group-hover:text-amber-700 transition-colors line-clamp-1">
                                {doc.name}
                              </h4>
                            </button>

                            {/* Linked Matter */}
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1.5 mb-3">
                              <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{doc.caseTitle || "General Firm Record"}</span>
                            </div>

                            {/* Tags */}
                            {doc.tagList.length > 0 && (
                              <div className="flex flex-wrap gap-1 mb-3">
                                {doc.tagList.map((t, i) => (
                                  <span key={i} className="text-[10px] px-2 py-0.5 bg-slate-50 border border-slate-200 text-slate-600 rounded-full">
                                    #{t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="border-t border-slate-100 pt-3 flex flex-col gap-2.5 text-xs">
                            {/* Metadata */}
                            <div className="flex justify-between items-center text-[10.5px] text-slate-500">
                              <span className="truncate pr-2">
                                Uploaded by <strong className="text-slate-700 font-medium">{doc.uploadedByName}</strong>
                              </span>
                              <span className="font-mono shrink-0">
                                {formatDocSize(doc.size)} • {doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : "N/A"}
                              </span>
                            </div>

                            {/* Signature Info Banner */}
                            {doc.digitalSignedBy ? (
                              <div className="p-2 bg-emerald-50/70 border border-emerald-200 text-emerald-800 rounded-lg text-[10.5px] flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  <div className="min-w-0">
                                    <p className="font-semibold leading-tight">
                                      Signed &amp; Stamped{doc.stampLabel ? ` (${doc.stampLabel})` : ""}
                                    </p>
                                    <p className="text-[9.5px] text-emerald-700 truncate">
                                      By {doc.digitalSignedBy}{doc.digitalSignedAt ? ` • ${new Date(doc.digitalSignedAt).toLocaleDateString()}` : ""}
                                    </p>
                                  </div>
                                </div>
                                {canSignDocs && (
                                  <button
                                    onClick={() => handleOpenDocForSigning(doc)}
                                    className="px-2 py-1 bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 rounded text-[10px] font-bold shrink-0 cursor-pointer"
                                  >
                                    Place / Edit Stamp
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div className="p-2 bg-amber-50/50 border border-amber-200/70 text-amber-800 rounded-lg text-[10.5px] flex items-center justify-between gap-2">
                                <span>Awaiting Super Admin signature</span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {renderSignatureRequestActions(doc)}
                                  {canSignDocs && (
                                    <button
                                      onClick={() => handleOpenDocForSigning(doc)}
                                      className="px-2.5 py-1 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold rounded text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                                    >
                                      <FileSignature className="w-3 h-3" /> Sign &amp; Stamp
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Action Buttons */}
                            {isConfirmingDelete ? (
                              <div className="flex items-center justify-between gap-2 p-2 bg-rose-50 border border-rose-200 rounded-lg">
                                <span className="text-[10.5px] font-semibold text-rose-800">Delete this file?</span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => setDocDeleteConfirmId(null)}
                                    className="px-2 py-1 bg-white border border-slate-200 text-slate-600 rounded text-[10px] font-semibold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    onClick={() => handleDeleteDoc(doc)}
                                    className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleLogOpen(doc)}
                                  className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded-lg font-semibold text-[11px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 text-slate-500" /> Preview
                                </button>
                                <a
                                  href={doc.signedContentUrl || doc.contentUrl || `data:text/plain;charset=utf-8,${encodeURIComponent(generateMockDocText(doc))}`}
                                  download={doc.signedContentUrl && doc.contentUrl?.startsWith("data:image") ? doc.name.replace(/\.[^/.]+$/, "") + "_signed.png" : doc.name}
                                  onClick={() => handleLogDownload(doc)}
                                  className="flex-1 py-1.5 bg-brand-gold/15 hover:bg-brand-gold/25 border border-brand-gold/30 text-brand-blue rounded-lg font-semibold text-[11px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5 text-amber-700" /> {doc.signedContentUrl ? "Signed Copy" : "Download"}
                                </a>
                                {canDelete && (
                                  <button
                                    onClick={() => setDocDeleteConfirmId(doc.id)}
                                    title="Remove document"
                                    className="p-1.5 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* LIST / TABLE VIEW */
                  <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-mono uppercase text-slate-500">
                          <th className="py-3 px-4">Document</th>
                          <th className="py-3 px-3">Category</th>
                          <th className="py-3 px-3">Linked Matter</th>
                          <th className="py-3 px-3">Uploaded By</th>
                          <th className="py-3 px-3">Size / Ver</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredDocs.map(doc => {
                          const catMeta = getDocCategoryMeta(doc.category);
                          const fileBadge = getFileExtensionBadge(doc.name, doc.fileType);
                          const canDelete = canSignDocs || doc.uploadedBy === currentUser.id;
                          const isConfirmingDelete = docDeleteConfirmId === doc.id;

                          return (
                            <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3 px-4 max-w-[240px]">
                                <div className="flex items-center gap-2">
                                  <span className={`px-1.5 py-0.5 border rounded text-[9px] font-mono font-bold shrink-0 ${fileBadge.style}`}>
                                    {fileBadge.ext}
                                  </span>
                                  <button
                                    onClick={() => handleLogOpen(doc)}
                                    className="font-semibold text-brand-blue hover:text-amber-700 truncate text-left cursor-pointer"
                                    title={doc.name}
                                  >
                                    {doc.name}
                                  </button>
                                </div>
                                {doc.tagList.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {doc.tagList.slice(0, 3).map((t, i) => (
                                      <span key={i} className="text-[9.5px] text-slate-500">#{t}</span>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span className={`px-2 py-0.5 border rounded text-[10px] font-semibold ${catMeta.badge}`}>
                                  {catMeta.label}
                                </span>
                              </td>
                              <td className="py-3 px-3 max-w-[200px]">
                                <span className="truncate block text-slate-600">{doc.caseTitle || "General Firm Record"}</span>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                                <span className="block font-medium text-slate-700">{doc.uploadedByName}</span>
                                <span className="text-[10px] text-slate-400">
                                  {doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : "N/A"}
                                </span>
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-slate-500">
                                {formatDocSize(doc.size)} • v{doc.version}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                {doc.digitalSignedBy ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[10px] font-semibold">
                                    <CheckCircle2 className="w-3 h-3" /> {doc.digitalSignedBy}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[10px] font-semibold">
                                    Pending Signature
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap text-right">
                                {isConfirmingDelete ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      onClick={() => setDocDeleteConfirmId(null)}
                                      className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-[10px] font-semibold cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      onClick={() => handleDeleteDoc(doc)}
                                      className="px-2 py-1 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                                    >
                                      Confirm Delete
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      onClick={() => handleLogOpen(doc)}
                                      title="Preview"
                                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-semibold text-[10.5px] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Eye className="w-3 h-3" /> Preview
                                    </button>
                                    <a
                                      href={doc.signedContentUrl || doc.contentUrl || `data:text/plain;charset=utf-8,${encodeURIComponent(generateMockDocText(doc))}`}
                                      download={doc.signedContentUrl && doc.contentUrl?.startsWith("data:image") ? doc.name.replace(/\.[^/.]+$/, "") + "_signed.png" : doc.name}
                                      onClick={() => handleLogDownload(doc)}
                                      title="Download"
                                      className="px-2.5 py-1 bg-brand-gold/15 hover:bg-brand-gold/30 text-brand-blue rounded font-semibold text-[10.5px] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Download className="w-3 h-3" /> {doc.signedContentUrl ? "Signed Copy" : "Download"}
                                    </a>
                                    {renderSignatureRequestActions(doc)}
                                    {canSignDocs && (
                                      <button
                                        onClick={() => handleOpenDocForSigning(doc)}
                                        title="Open Document to Sign & Stamp"
                                        className="px-2.5 py-1 bg-brand-blue text-brand-gold rounded font-semibold text-[10.5px] inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <FileSignature className="w-3 h-3" /> {doc.digitalSignedBy ? "Edit Stamp" : "Sign & Stamp"}
                                      </button>
                                    )}
                                    {canDelete && (
                                      <button
                                        onClick={() => setDocDeleteConfirmId(doc.id)}
                                        title="Remove document"
                                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                )}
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
          })()}

          {/* TAB 4: LEDGERS & BILLINGS */}
          {activeTab === 'billing' && canModule('billing') && (() => {
            const bq = billingSearchQuery.trim().toLowerCase();
            const filteredBillings = billings.filter(bill => {
              if (billingStatusFilter !== "ALL" && bill.status !== billingStatusFilter) return false;
              if (bq) {
                const hay = [
                  bill.invoiceNumber,
                  bill.clientName,
                  bill.clientId,
                  bill.caseTitle || "",
                  bill.paymentReference || "",
                  bill.status
                ].join(" ").toLowerCase();
                if (!hay.includes(bq)) return false;
              }
              return true;
            });

            const canEnrollNewClient = currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.RECEPTIONIST;
            const bcq = billingClientSearch.trim().toLowerCase();
            const filteredEnrolledClients = clients.filter(c => {
              if (!bcq) return true;
              return [
                c.name,
                c.email || "",
                c.phone || "",
                c.clientType,
                c.assistanceBrief || "",
                c.notes || ""
              ].join(" ").toLowerCase().includes(bcq);
            });

            return (
            <div className="space-y-6">
              
              {/* Finance high performance indicator cards */}
              <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h3 className="font-display font-bold text-brand-blue">Ledger &amp; Invoices Desk</h3>
                  <p className="text-xs text-slate-500">Enroll new clients, record intake assistance briefs, and manage legal ledger invoices.</p>
                </div>
                {!isReceptionist && currentUser.role !== UserRole.CLIENT && (
                  <button 
                    onClick={() => setNewInvoiceModal(true)}
                    className="px-4 py-2 bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-bold text-xs rounded transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Draft Client Invoice
                  </button>
                )}
              </div>

              {/* Client Enrollment & Intake Records (Super Admin & Receptionist) */}
              {currentUser.role !== UserRole.CLIENT && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {canEnrollNewClient && (
                    <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                      <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                        <UserCheck className="w-5 h-5 text-brand-gold shrink-0" />
                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-brand-gold block">Client Intake Desk</span>
                          <h4 className="font-display font-bold text-sm text-brand-blue">Enroll New Client</h4>
                        </div>
                      </div>

                      {billingEnrollNotice.message && (
                        <div className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                          billingEnrollNotice.type === "success"
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                            : "bg-rose-50 border-rose-200 text-rose-800"
                        }`}>
                          <div className="flex items-center gap-2 font-medium">
                            {billingEnrollNotice.type === "success" ? (
                              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                            )}
                            <span>{billingEnrollNotice.message}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBillingEnrollNotice({ type: "", message: "" })}
                            className="text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <form onSubmit={handleEnrollClientInBilling} className="space-y-3.5 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Client Type *</label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setBillingEnrollForm(prev => ({ ...prev, clientType: "INDIVIDUAL" }))}
                              className={`py-2 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                                billingEnrollForm.clientType === "INDIVIDUAL"
                                  ? "bg-brand-blue text-brand-gold border-brand-blue"
                                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                              }`}
                            >
                              Individual
                            </button>
                            <button
                              type="button"
                              onClick={() => setBillingEnrollForm(prev => ({ ...prev, clientType: "CORPORATE" }))}
                              className={`py-2 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                                billingEnrollForm.clientType === "CORPORATE"
                                  ? "bg-brand-blue text-brand-gold border-brand-blue"
                                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                              }`}
                            >
                              Organization
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            {billingEnrollForm.clientType === "INDIVIDUAL" ? "Client Full Names *" : "Organization Name *"}
                          </label>
                          <input
                            type="text"
                            required
                            value={billingEnrollForm.name}
                            onChange={(e) => setBillingEnrollForm(prev => ({ ...prev, name: e.target.value }))}
                            placeholder={billingEnrollForm.clientType === "INDIVIDUAL" ? "e.g. Jane Wanjiku Mwangi" : "e.g. Digital Moran Agency Ltd"}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                            <input
                              type="email"
                              required
                              value={billingEnrollForm.email}
                              onChange={(e) => setBillingEnrollForm(prev => ({ ...prev, email: e.target.value }))}
                              placeholder="client@example.co.ke"
                              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
                            <input
                              type="tel"
                              required
                              value={billingEnrollForm.phone}
                              onChange={(e) => setBillingEnrollForm(prev => ({ ...prev, phone: e.target.value }))}
                              placeholder="+254 712 345 678"
                              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Brief of Assistance Seeking *
                          </label>
                          <textarea
                            rows={3}
                            required
                            value={billingEnrollForm.assistanceBrief}
                            onChange={(e) => setBillingEnrollForm(prev => ({ ...prev, assistanceBrief: e.target.value }))}
                            placeholder="Write a brief summary of the legal assistance or matter the client is seeking..."
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white leading-relaxed"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={billingEnrollSaving}
                          className="w-full py-2.5 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold font-bold rounded-lg text-xs uppercase font-mono transition-colors shadow-sm cursor-pointer disabled:opacity-60"
                        >
                          {billingEnrollSaving ? "Saving Client Record..." : "Enroll & Save for Records"}
                        </button>
                      </form>
                    </div>
                  )}

                  <div className={`${canEnrollNewClient ? "lg:col-span-7" : "lg:col-span-12"} bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col space-y-3`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-brand-gold block">Saved Firm Records</span>
                        <h4 className="font-display font-bold text-sm text-brand-blue">Enrolled Clients &amp; Assistance Briefs ({filteredEnrolledClients.length})</h4>
                      </div>
                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={billingClientSearch}
                          onChange={(e) => setBillingClientSearch(e.target.value)}
                          placeholder="Search enrolled clients..."
                          className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                        />
                        {billingClientSearch && (
                          <button
                            type="button"
                            onClick={() => setBillingClientSearch("")}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                      {filteredEnrolledClients.length === 0 ? (
                        <p className="text-xs text-slate-400 italic text-center py-8">
                          {billingClientSearch ? `No enrolled clients match "${billingClientSearch}".` : "No client records saved yet."}
                        </p>
                      ) : filteredEnrolledClients.map(client => (
                        <div key={client.id} className="p-3 bg-slate-50/80 border border-slate-200 rounded-lg space-y-1.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <strong className="text-brand-blue font-bold truncate">{client.name}</strong>
                              <span className={`px-2 py-0.5 text-[9.5px] font-mono font-bold rounded border ${
                                client.clientType === "INDIVIDUAL"
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-indigo-50 text-indigo-800 border-indigo-200"
                              }`}>
                                {client.clientType === "INDIVIDUAL" ? "INDIVIDUAL" : "ORGANIZATION"}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono text-slate-400">
                              {client.createdAt ? new Date(client.createdAt).toLocaleDateString() : ""}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-600 font-mono">
                            <span>Email: <strong className="text-slate-800 font-sans">{client.email || "N/A"}</strong></span>
                            <span>Phone: <strong className="text-slate-800 font-sans">{client.phone || "N/A"}</strong></span>
                          </div>
                          {(client.assistanceBrief || client.notes) && (
                            <p className="text-[11.5px] text-slate-700 bg-white border border-slate-100 rounded p-2 leading-relaxed">
                              <span className="font-mono text-[9px] uppercase text-slate-400 block mb-0.5">Assistance Seeking:</span>
                              {client.assistanceBrief || client.notes}
                            </p>
                          )}
                          {client.enrolledByName && (
                            <span className="block text-[9.5px] font-mono text-slate-400">
                              Enrolled by: {client.enrolledByName}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Search & Status Filter */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={billingSearchQuery}
                    onChange={(e) => setBillingSearchQuery(e.target.value)}
                    placeholder="Search invoice #, client name, or linked case..."
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                  />
                  {billingSearchQuery && (
                    <button
                      onClick={() => setBillingSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <select
                  value={billingStatusFilter}
                  onChange={(e) => setBillingStatusFilter(e.target.value)}
                  aria-label="Filter invoices by status"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-brand-gold"
                >
                  <option value="ALL">All Statuses ({billings.length})</option>
                  <option value="PAID">Paid</option>
                  <option value="SENT">Sent / Pending</option>
                  <option value="OVERDUE">Overdue</option>
                  <option value="DRAFT">Draft</option>
                </select>
              </div>

              {/* Invoices ledger list */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-mono tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3">Invoice ID</th>
                      <th className="px-5 py-3">Client</th>
                      <th className="px-5 py-3">Connected Case File</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Amount (KES)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBillings.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-8 text-center text-slate-400 italic">
                          No invoices match your search or status filter.
                        </td>
                      </tr>
                    ) : filteredBillings.map(bill => (
                      <tr key={bill.id} className="border-b border-slate-200 hover:bg-slate-50/60 font-sans">
                        <td className="px-5 py-3.5">
                          <span className="font-bold text-brand-blue">{bill.invoiceNumber}</span>
                          <span className="block text-[10px] text-slate-400">Issued: {bill.issuedDate}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <strong className="text-slate-800 block">{bill.clientName}</strong>
                          <span className="text-[10px] text-slate-500 font-mono">Reference: {bill.clientId}</span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600 truncate max-w-xs">{bill.caseTitle || "General Legal Counsel"}</td>
                        <td className="px-5 py-3.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold leading-none uppercase ${
                            bill.status === "PAID" ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {bill.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold text-brand-blue">
                          {bill.totalAmount.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            </div>
            );
          })()}

          {/* TAB 5: MY CALENDAR — ADVOCATE KURUMI ESENDI OFFICE & CLIENT SCHEDULES */}
          {activeTab === 'calendar' && canManageMyCalendar && canModule('calendar') && (() => {
            const calq = calendarSearchQuery.trim().toLowerCase();
            const getEventTypeMeta = (t: CalendarEvent['type']) => {
              switch (t) {
                case "CLIENT_MEETING":
                  return { label: "Client Schedule", badge: "bg-amber-50 text-amber-800 border-amber-200", pill: "bg-brand-gold text-brand-blue" };
                case "OFFICE_ACTIVITY":
                  return { label: "Office Activity", badge: "bg-emerald-50 text-emerald-800 border-emerald-200", pill: "bg-emerald-100 text-emerald-900" };
                case "INTERNAL_MEETING":
                  return { label: "Chambers Meeting", badge: "bg-indigo-50 text-indigo-800 border-indigo-200", pill: "bg-indigo-100 text-indigo-900" };
                case "EXTERNAL_ENGAGEMENT":
                  return { label: "External Engagement", badge: "bg-purple-50 text-purple-800 border-purple-200", pill: "bg-purple-100 text-purple-900" };
                default:
                  return { label: "Office Schedule", badge: "bg-slate-100 text-slate-700 border-slate-200", pill: "bg-slate-200 text-slate-800" };
              }
            };

            const filteredEvents = events.filter(ev => {
              if (calendarTypeFilter !== "ALL" && ev.type !== calendarTypeFilter) return false;
              if (selectedCalendarDate) {
                const evDate = (ev.start || "").split("T")[0];
                if (evDate !== selectedCalendarDate) return false;
              }
              if (calq) {
                const hay = [
                  ev.title,
                  ev.description,
                  ev.location || "",
                  ev.caseTitle || "",
                  ev.clientName || "",
                  ev.scheduledByName || "",
                  ev.type,
                  ev.start
                ].join(" ").toLowerCase();
                if (!hay.includes(calq)) return false;
              }
              return true;
            }).slice().sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

            const monthNames = [
              "January", "February", "March", "April", "May", "June",
              "July", "August", "September", "October", "November", "December"
            ];
            const firstDayOfWeek = new Date(calendarYear, calendarMonth, 1).getDay();
            const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
            const prevMonthDays = new Date(calendarYear, calendarMonth, 0).getDate();
            const todayStr = new Date().toISOString().split("T")[0];

            const calendarCells: Array<{ day: number; inMonth: boolean; dateStr: string }> = [];
            for (let i = firstDayOfWeek - 1; i >= 0; i--) {
              const d = prevMonthDays - i;
              const prevM = calendarMonth === 0 ? 11 : calendarMonth - 1;
              const prevY = calendarMonth === 0 ? calendarYear - 1 : calendarYear;
              const dateStr = `${prevY}-${String(prevM + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
              calendarCells.push({ day: d, inMonth: false, dateStr });
            }
            for (let d = 1; d <= daysInMonth; d++) {
              const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
              calendarCells.push({ day: d, inMonth: true, dateStr });
            }
            const remaining = (7 - (calendarCells.length % 7)) % 7;
            for (let d = 1; d <= remaining; d++) {
              const nextM = calendarMonth === 11 ? 0 : calendarMonth + 1;
              const nextY = calendarMonth === 11 ? calendarYear + 1 : calendarYear;
              const dateStr = `${nextY}-${String(nextM + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
              calendarCells.push({ day: d, inMonth: false, dateStr });
            }

            return (
            <div className="space-y-6 animate-fade-in">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex justify-between items-center flex-wrap gap-4">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-brand-gold block">
                    Advocate&apos;s Personal &amp; Office Schedule
                  </span>
                  <h3 className="font-display font-bold text-brand-blue text-lg">My Calendar — Advocate Kurumi Esendi</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Manage client schedules, office activities, meetings, and engagements. Managed by <strong>Kurumi Esendi</strong> (Advocate) and <strong>Claire</strong> (Assistant).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(currentUser.role === UserRole.SUPER_ADMIN || currentUser.id === 'usr_admin') &&
                    typeof window !== 'undefined' &&
                    'Notification' in window &&
                    Notification.permission === 'default' && (
                      <button
                        onClick={() => {
                          try {
                            Notification.requestPermission();
                          } catch {
                            // Ignore browser restrictions
                          }
                        }}
                        className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold text-xs rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Enable Phone Alerts</span>
                      </button>
                    )}
                  <button 
                    onClick={() => openScheduleModal()}
                    className="px-4 py-2 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold border border-brand-gold/30 font-bold text-xs rounded-lg transition-all flex items-center gap-1.5 shadow cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{currentUser.id === 'usr_advocate' || currentUser.role === UserRole.LAWYER ? "Slot Schedule for Advocate" : "Schedule Engagement"}</span>
                  </button>
                </div>
              </div>

              {/* Calendar Search & Engagement Type Filter */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={calendarSearchQuery}
                    onChange={(e) => setCalendarSearchQuery(e.target.value)}
                    placeholder="Search client schedules, office activities, meetings, clients, or venues..."
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                  />
                  {calendarSearchQuery && (
                    <button
                      onClick={() => setCalendarSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <select
                  value={calendarTypeFilter}
                  onChange={(e) => setCalendarTypeFilter(e.target.value)}
                  aria-label="Filter schedules by type"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-brand-gold"
                >
                  <option value="ALL">All Engagements ({events.length})</option>
                  <option value="CLIENT_MEETING">Client Schedules</option>
                  <option value="OFFICE_ACTIVITY">Office Activities</option>
                  <option value="INTERNAL_MEETING">Chambers Meetings</option>
                  <option value="EXTERNAL_ENGAGEMENT">External Engagements</option>
                </select>
                {selectedCalendarDate && (
                  <button
                    onClick={() => setSelectedCalendarDate("")}
                    className="px-3 py-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Day: {selectedCalendarDate}</span>
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Monthly Calendar & Schedules Split View */}
              <div className="grid lg:grid-cols-3 gap-6">
                
                {/* Left Column: Scheduled Engagements List */}
                <div className="lg:col-span-1 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono uppercase tracking-wider text-slate-500 font-semibold">
                      {selectedCalendarDate ? `Schedules on ${selectedCalendarDate}` : `Upcoming & Slotted Schedules (${filteredEvents.length})`}
                    </span>
                    {selectedCalendarDate && (
                      <button
                        onClick={() => openScheduleModal(selectedCalendarDate)}
                        className="text-[11px] font-bold text-brand-blue hover:text-amber-700 cursor-pointer"
                      >
                        + Add on {selectedCalendarDate.slice(5)}
                      </button>
                    )}
                  </div>

                  {filteredEvents.length === 0 ? (
                    <div className="p-6 bg-white border border-dashed border-slate-200 rounded-xl text-center space-y-2">
                      <p className="text-xs text-slate-400 italic">
                        {selectedCalendarDate
                          ? `No engagements slotted for ${selectedCalendarDate}.`
                          : "No schedules match your filter."}
                      </p>
                      <button
                        onClick={() => openScheduleModal(selectedCalendarDate || undefined)}
                        className="px-3 py-1.5 bg-brand-blue text-brand-gold rounded text-[11px] font-bold cursor-pointer"
                      >
                        + Slot Schedule
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[580px] overflow-y-auto pr-1">
                      {filteredEvents.map(ev => {
                        const meta = getEventTypeMeta(ev.type);
                        const dateOnly = (ev.start || "").split("T")[0];
                        const startHm = (ev.start || "").includes("T") ? ev.start.split("T")[1].slice(0, 5) : "";
                        const endHm = (ev.end || "").includes("T") ? ev.end.split("T")[1].slice(0, 5) : "";

                        return (
                          <div key={ev.id} className="p-4 bg-white border border-slate-200 rounded-xl shadow-sm relative overflow-hidden space-y-2.5">
                            <div className="absolute top-0 left-0 w-1.5 h-full bg-brand-gold"></div>
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className={`px-2 py-0.5 rounded border text-[9.5px] font-mono font-bold uppercase ${meta.badge}`}>
                                {meta.label}
                              </span>
                              <span className="text-[10.5px] text-slate-500 font-mono">
                                {dateOnly}{startHm ? ` • ${startHm}${endHm ? `–${endHm}` : ""}` : ""}
                              </span>
                            </div>

                            <div>
                              <h4 className="font-display font-bold text-brand-blue text-sm leading-snug">{ev.title}</h4>
                              {ev.clientName && (
                                <p className="text-[11px] text-amber-800 font-semibold mt-0.5">
                                  Client: {ev.clientName}
                                </p>
                              )}
                              {ev.description && (
                                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{ev.description}</p>
                              )}
                            </div>

                            <div className="flex flex-wrap justify-between items-center gap-2 text-[10.5px] text-slate-500 border-t border-slate-100 pt-2">
                              <span>Venue: <strong className="text-slate-700">{ev.location || "Advocate's Meeting"}</strong></span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {(() => {
                                  const matchedAlert = scheduleAlerts.find(a => a.eventId === ev.id);
                                  if (!matchedAlert) return null;
                                  return matchedAlert.acknowledgedAt ? (
                                    <span className="text-[9px] font-mono bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded text-emerald-700 font-semibold">
                                      Seen by Kurumi
                                    </span>
                                  ) : (
                                    <span className="text-[9px] font-mono bg-red-50 border border-red-200 px-1.5 py-0.5 rounded text-red-700 font-bold animate-pulse">
                                      Red Alert Pushed
                                    </span>
                                  );
                                })()}
                                {ev.scheduledByName && (
                                  <span className="text-[9.5px] font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                                    Slotted by: {ev.scheduledByName}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button
                                onClick={() => openScheduleModal(undefined, ev)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[10.5px] font-semibold cursor-pointer"
                              >
                                Edit / Reschedule
                              </button>
                              <button
                                onClick={() => handleDeleteEvent(ev.id)}
                                title="Remove schedule"
                                className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right 2 Columns: Interactive Monthly Office Calendar Grid */}
                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
                    <div>
                      <h4 className="font-display font-bold text-brand-blue text-base">
                        {monthNames[calendarMonth]} {calendarYear}
                      </h4>
                      <span className="text-[11px] text-slate-500 font-sans">
                        Click any date to filter or slot in an engagement for Advocate Kurumi Esendi
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          if (calendarMonth === 0) {
                            setCalendarMonth(11);
                            setCalendarYear(y => y - 1);
                          } else {
                            setCalendarMonth(m => m - 1);
                          }
                        }}
                        className="p-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-slate-700 cursor-pointer"
                        title="Previous month"
                      >
                        <ChevronRight className="w-4 h-4 rotate-180" />
                      </button>
                      <button
                        onClick={() => {
                          const now = new Date();
                          setCalendarMonth(now.getMonth());
                          setCalendarYear(now.getFullYear());
                          setSelectedCalendarDate("");
                        }}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-xs font-semibold text-brand-blue cursor-pointer"
                      >
                        Today
                      </button>
                      <button
                        onClick={() => {
                          if (calendarMonth === 11) {
                            setCalendarMonth(0);
                            setCalendarYear(y => y + 1);
                          } else {
                            setCalendarMonth(m => m + 1);
                          }
                        }}
                        className="p-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-slate-700 cursor-pointer"
                        title="Next month"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-mono font-semibold uppercase text-slate-400 mb-2">
                    <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
                  </div>

                  <div className="grid grid-cols-7 gap-2 text-xs">
                    {calendarCells.map((cell) => {
                      const dayEvents = events.filter(ev => {
                        if (calendarTypeFilter !== "ALL" && ev.type !== calendarTypeFilter) return false;
                        return (ev.start || "").split("T")[0] === cell.dateStr;
                      });
                      const isToday = cell.dateStr === todayStr;
                      const isSelected = cell.dateStr === selectedCalendarDate;

                      return (
                        <div
                          key={cell.dateStr}
                          onClick={() => setSelectedCalendarDate(prev => (prev === cell.dateStr ? "" : cell.dateStr))}
                          className={`min-h-[82px] p-1.5 rounded-lg border transition-all cursor-pointer flex flex-col justify-between ${
                            !cell.inMonth
                              ? "bg-slate-50/60 border-slate-100 text-slate-350"
                              : isSelected
                              ? "bg-amber-50 border-brand-gold ring-2 ring-brand-gold/40"
                              : isToday
                              ? "bg-brand-blue text-white border-brand-gold"
                              : "bg-white hover:bg-slate-50 border-slate-200 text-slate-800"
                          }`}
                        >
                          <div className="flex items-center justify-between px-0.5">
                            <span className={`font-mono font-bold text-[11px] ${isToday ? "text-brand-gold" : ""}`}>
                              {cell.day}
                            </span>
                            {cell.inMonth && (
                              <button
                                type="button"
                                title={`Slot schedule on ${cell.dateStr}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedCalendarDate(cell.dateStr);
                                  openScheduleModal(cell.dateStr);
                                }}
                                className={`w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold cursor-pointer ${
                                  isToday ? "bg-brand-gold text-brand-blue" : "bg-slate-100 hover:bg-brand-gold text-slate-600 hover:text-brand-blue"
                                }`}
                              >
                                +
                              </button>
                            )}
                          </div>

                          <div className="space-y-1 mt-1 overflow-hidden">
                            {dayEvents.slice(0, 2).map(ev => {
                              const meta = getEventTypeMeta(ev.type);
                              const timeLabel = (ev.start || "").includes("T") ? ev.start.split("T")[1].slice(0, 5) : "";
                              return (
                                <div
                                  key={ev.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openScheduleModal(undefined, ev);
                                  }}
                                  title={`${timeLabel ? timeLabel + " — " : ""}${ev.title}`}
                                  className={`px-1 py-0.5 rounded text-[9px] font-semibold truncate ${meta.pill}`}
                                >
                                  {timeLabel ? `${timeLabel} ` : ""}{ev.title}
                                </div>
                              );
                            })}
                            {dayEvents.length > 2 && (
                              <div className={`text-[9px] font-mono px-1 ${isToday ? "text-brand-gold-light" : "text-slate-500"}`}>
                                +{dayEvents.length - 2} more
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>

            </div>
            );
          })()}

          {/* TAB 6: AI CO-PILOT ADVISORY / RESEARCH SANDBOX */}
          {activeTab === 'ai' && !isReceptionist && canModule('ai') && (
            <div className="space-y-6">
              {renderAdminStampAndSignatureCard()}
              <div className="grid lg:grid-cols-12 gap-6">
              
              {/* Query sidebar templates panel (Col-4) */}
              <div className="lg:col-span-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-5 flex flex-col justify-between">
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                      <span className="text-[10px] font-mono font-bold text-amber-700 tracking-wider uppercase">Sovereign Legal Corpus</span>
                    </div>
                    <h3 className="font-display font-bold text-brand-blue">Kenyan Judicial Vault</h3>
                    <p className="text-[11px] text-slate-500">Fast presets to query the Constitution 2010, parliamentary acts, pleadings, and statutory instruments.</p>
                  </div>

                  {/* Fully Equipped Database Indicators */}
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5 text-[10px] font-mono text-slate-600">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-750 pb-1 mb-1 border-b border-slate-200">
                      <span>EQUIPPED SOURCE CODE</span>
                      <span className="text-teal-600 bg-teal-50 px-1 py-0.2 rounded border border-teal-100">ONLINE</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-teal-500">✔</span>
                      <span>Constitution of Kenya (2010) (Full)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-teal-500">✔</span>
                      <span>Civil Procedure Act & Rules (Cap 21)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-teal-500">✔</span>
                      <span>Land Act, LRA (2012) & LCB Act (Cap 302)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-teal-500">✔</span>
                      <span>Employment Act (2007) & ELRC Rules</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-teal-500">✔</span>
                      <span>Succession (Cap 160) & Matrimonial Act</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-teal-500">✔</span>
                      <span>Companies Act 2015 & Contract Act (Cap 23)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-teal-500">✔</span>
                      <span>Tax Procedures Act (No. 29 of 2015)</span>
                    </div>
                  </div>

                  {/* Search Templates & Statutes */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={aiPresetSearchQuery}
                      onChange={(e) => setAiPresetSearchQuery(e.target.value)}
                      placeholder="Search statutes & prompt presets..."
                      className="w-full pl-8 pr-7 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                    />
                    {aiPresetSearchQuery && (
                      <button
                        onClick={() => setAiPresetSearchQuery("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Prompt Presets Split */}
                  {(() => {
                    const pq = aiPresetSearchQuery.trim().toLowerCase();
                    const constitutionalPresets = [
                      {
                        icon: "⚖",
                        title: "Article 40 (Land):",
                        desc: "Compulsory Acquisition & ELC Remedies",
                        prompt: "Explain Article 40 of the Constitution of Kenya (2010) regarding prompt compensation for land parcel compulsory acquisition and the remedies available under ELC guidelines."
                      },
                      {
                        icon: "🛡",
                        title: "Article 41 & 47:",
                        desc: "Labour Rights & Fair Administrative Action",
                        prompt: "Analyze Article 41 (Labour Relations) and Article 47 (Fair Administrative Action) of the Constitution of Kenya (2010) in relation to statutory notice and fair hearing."
                      }
                    ].filter(p => !pq || `${p.title} ${p.desc} ${p.prompt}`.toLowerCase().includes(pq));

                    const parliamentaryPresets = [
                      {
                        icon: "🏡",
                        title: "Conveyancing (LRA 2012):",
                        desc: "Ardhi House Search, LCB Consent & Stamp Duty",
                        prompt: "Outline the Kenyan conveyancing completion checklist under the Land Registration Act (2012), Land Control Act (Cap 302), and Stamp Duty Act (Cap 480) including Ardhisasa searches, rates clearance, and transfer registration."
                      },
                      {
                        icon: "👷",
                        title: "Employment (Act 2007):",
                        desc: "Section 41 & 45 Unfair Termination (ELRC)",
                        prompt: "Draft a legal advisory on unfair termination under Sections 41, 43, and 45 of the Employment Act (2007) and remedies available at the Employment and Labour Relations Court (ELRC)."
                      },
                      {
                        icon: "👨🏾‍👩🏾‍👧🏾",
                        title: "Family Law (Cap 160):",
                        desc: "Succession Grant & Matrimonial Property",
                        prompt: "Explain the procedure for Petitioning for Grant of Letters of Administration Intestate under the Law of Succession Act (Cap 160), Kenya Gazette notice, and division under the Matrimonial Property Act (2013)."
                      },
                      {
                        icon: "📂",
                        title: "Cap 21 (Civil):",
                        desc: "Originating Summons & Chamber Draft",
                        prompt: "Draft a chamber summons/originating summons under Order 36 of Kenya's Civil Procedure Rules to enforce advocate fee or commercial agreements."
                      },
                      {
                        icon: "💸",
                        title: "Tax Act:",
                        desc: "KRA Objection & TAT Appeals",
                        prompt: "Outline KRA objection structures under Section 34 and Section 52 of the Tax Procedures Act in relation to retroactive commercial agricultural VAT."
                      }
                    ].filter(p => !pq || `${p.title} ${p.desc} ${p.prompt}`.toLowerCase().includes(pq));

                    return (
                  <div className="space-y-3">
                    {constitutionalPresets.length === 0 && parliamentaryPresets.length === 0 && (
                      <p className="text-[11px] text-slate-400 italic text-center py-3">No templates match "{aiPresetSearchQuery}".</p>
                    )}
                    {constitutionalPresets.length > 0 && (
                    <div>
                      <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold block mb-1.5 font-mono">🇰🇪 Constitutional Remedies</span>
                      <div className="space-y-2 text-xs">
                        {constitutionalPresets.map((p, idx) => (
                          <button 
                            key={idx}
                            onClick={() => setAiPrompt(p.prompt)}
                            className="w-full text-left p-2.5 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 border border-slate-200 rounded-lg text-slate-750 block flex items-start gap-1.5 transition-all text-[11px] cursor-pointer"
                          >
                            <span className="text-amber-600">{p.icon}</span>
                            <span><strong>{p.title}</strong> {p.desc}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    )}

                    {parliamentaryPresets.length > 0 && (
                    <div>
                      <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold block mb-1.5 font-mono">📜 Parliamentary Act Drafts</span>
                      <div className="space-y-2 text-xs">
                        {parliamentaryPresets.map((p, idx) => (
                          <button 
                            key={idx}
                            onClick={() => setAiPrompt(p.prompt)}
                            className="w-full text-left p-2.5 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 border border-slate-200 rounded-lg text-slate-705 block flex items-start gap-1.5 transition-all text-[11px] cursor-pointer"
                          >
                            <span className="text-teal-600">{p.icon}</span>
                            <span><strong>{p.title}</strong> {p.desc}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    )}
                  </div>
                    );
                  })()}
                </div>

                <div className="pt-3 border-t border-slate-200">
                  <div className="p-3 bg-brand-blue/5 rounded-lg border border-brand-blue/15 text-[10.5px] text-brand-blue leading-relaxed">
                    🗣 <strong>Chatbot Mode Active:</strong> You can converse freely with LexScript. It understands context, drafts court pleaders, and cross-references statutes automatically.
                  </div>
                </div>
              </div>

              {/* Chat console workspace (Col-8) */}
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col justify-between overflow-hidden h-[580px]">
                
                {/* Console header */}
                <div className="bg-brand-blue text-white p-4 border-b border-brand-gold/15 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-5 h-5 text-brand-gold animate-bounce" />
                    <div>
                      <span className="font-display font-medium text-xs text-brand-gold-light tracking-wide uppercase font-mono">Gemini AI Legal Copilot</span>
                      <h4 className="text-sm font-bold">LexScript Sovereign Counsel Engine</h4>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={aiHistorySearchQuery}
                        onChange={(e) => setAiHistorySearchQuery(e.target.value)}
                        placeholder="Search chat history..."
                        className="pl-8 pr-7 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-[11px] text-white placeholder-slate-400 focus:outline-none focus:border-brand-gold"
                      />
                      {aiHistorySearchQuery && (
                        <button
                          onClick={() => setAiHistorySearchQuery("")}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <span className="text-[10px] font-mono bg-slate-900 border border-brand-gold/25 text-brand-gold px-2 py-0.5 rounded uppercase">
                      v4.0 PRO
                    </span>
                  </div>
                </div>

                {/* Stream response history */}
                <div className="flex-1 p-5 space-y-4 overflow-y-auto no-scrollbar">
                  {(() => {
                    const hq = aiHistorySearchQuery.trim().toLowerCase();
                    const filteredHistory = !hq
                      ? aiHistory
                      : aiHistory.filter(item =>
                          item.prompt.toLowerCase().includes(hq) ||
                          item.answer.toLowerCase().includes(hq)
                        );
                    if (filteredHistory.length === 0) {
                      return (
                        <p className="text-xs text-slate-400 italic text-center py-10">
                          No legal queries or responses match "{aiHistorySearchQuery}".
                        </p>
                      );
                    }
                    return filteredHistory.map((item, id) => (
                      <div key={id} className="space-y-2.5 animate-fade-in text-xs">
                        {/* User side */}
                        <div className="flex justify-end">
                          <div className="p-3 bg-slate-100 border border-slate-200 text-slate-800 font-medium rounded-xl rounded-tr-none max-w-lg">
                            {item.prompt}
                          </div>
                        </div>

                        {/* AI Side */}
                        <div className="flex justify-start">
                          <div className="p-4 bg-brand-teal/10 border border-brand-gold/20 text-brand-blue rounded-xl rounded-tl-none max-w-xl whitespace-pre-wrap leading-relaxed font-sans">
                            {item.answer}
                          </div>
                        </div>
                      </div>
                    ));
                  })()}

                  {aiPending && (
                    <div className="flex gap-2 items-center text-xs text-slate-400 font-mono animate-pulse">
                      <Bot className="w-4 h-4 text-brand-gold shrink-0" />
                      <span>Synthesizing legal frameworks, referencing the Kenyan Constitution (2010), Cap 21 Civil Procedures, and Parliamentary Acts...</span>
                    </div>
                  )}
                </div>

                {/* Input prompt tray */}
                <div className="p-4 border-t border-slate-200 bg-slate-50 flex gap-2">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Ask a legal/constitutional question, request a draft, or chat (e.g., Article 40 remedies, Cap 21 plead)..."
                    className="flex-1 px-4 py-3 bg-white border border-slate-250 rounded-lg text-xs font-sans focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold"
                    onKeyDown={(e) => e.key === 'Enter' && submitAiCopilotQuery()}
                  />
                  <button 
                    onClick={submitAiCopilotQuery}
                    disabled={aiPending || !aiPrompt}
                    className="px-4 py-3 bg-brand-blue hover:bg-brand-blue/90 border border-brand-gold/25 rounded-lg text-brand-gold hover:text-white font-bold text-xs transition-colors shrink-0 flex items-center gap-1 uppercase font-mono"
                  >
                    <span>Execute AI</span>
                    <ArrowRight className="w-4 h-4 text-brand-gold" />
                  </button>
                </div>

              </div>

            </div>
          </div>
          )}

          {/* TAB 7: SECURE TEAM MESSENGER */}
          {activeTab === 'messenger' && canModule('messenger') && (() => {
            const staffQuery = messengerStaffSearch.trim().toLowerCase();
            const msgQuery = messengerMsgSearch.trim().toLowerCase();
            const filteredStaff = users
              .filter(u => u.id !== currentUser.id && u.role !== UserRole.CLIENT)
              .filter(usr => !staffQuery || usr.name.toLowerCase().includes(staffQuery) || usr.role.toLowerCase().includes(staffQuery) || formatRoleLabel(usr.role).toLowerCase().includes(staffQuery) || (usr.department || "").toLowerCase().includes(staffQuery));

            const activeConversationMessages = messages
              .filter(m =>
                (m.senderId === currentUser.id && m.receiverId === chatRecipientId) ||
                (m.senderId === chatRecipientId && m.receiverId === currentUser.id)
              )
              .filter(m => !msgQuery || m.content.toLowerCase().includes(msgQuery));

            return (
            <div className="grid lg:grid-cols-12 gap-6">
              
              {/* Recipient select panel (Col-4) */}
              <div className="lg:col-span-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
                <div>
                  <h3 className="font-display font-bold text-brand-blue mb-1">Corporate Directory Board</h3>
                  <p className="text-xs text-slate-500">Click to select secure encryption keys associated with internal officers.</p>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={messengerStaffSearch}
                    onChange={(e) => setMessengerStaffSearch(e.target.value)}
                    placeholder="Search staff by name or role..."
                    className="w-full pl-8 pr-7 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                  />
                  {messengerStaffSearch && (
                    <button
                      onClick={() => setMessengerStaffSearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="space-y-1.5 text-xs text-left">
                  {filteredStaff.length === 0 ? (
                    <p className="text-xs text-slate-400 italic text-center py-4">No staff members match "{messengerStaffSearch}".</p>
                  ) : filteredStaff.map(usr => {
                    const unreadFromUser = messages.filter(
                      m => m.senderId === usr.id && m.receiverId === currentUser.id && !m.isRead
                    ).length;
                    return (
                      <button
                        key={usr.id}
                        onClick={() => {
                          setChatRecipientId(usr.id);
                          if (unreadFromUser > 0) {
                            markConversationRead(usr.id);
                          }
                        }}
                        className={`w-full p-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          chatRecipientId === usr.id 
                            ? 'border-brand-gold bg-brand-blue/15 font-semibold text-brand-blue' 
                            : 'border-slate-200 hover:bg-slate-50 bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-brand-gold text-brand-blue font-bold flex items-center justify-center text-[10.5px] shrink-0">
                            {usr.name.split(" ").map(n => n[0]).join("")}
                          </div>
                          <div className="min-w-0">
                            <strong className="block truncate line-clamp-1">{usr.name}</strong>
                            <span className="text-[10px] text-slate-450 block uppercase tracking-tight truncate">{formatRoleLabel(usr.role)}</span>
                          </div>
                        </div>
                        {unreadFromUser > 0 && (
                          <span className="bg-amber-500 text-brand-blue rounded-full px-1.5 py-0.5 text-[9.5px] font-mono font-bold shrink-0 animate-pulse">
                            {unreadFromUser}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chat console (Col-8) */}
              <div className="lg:col-span-8 bg-white border border-slate-250 rounded-xl shadow-sm flex flex-col justify-between overflow-hidden h-[540px]">
                
                {/* Header info */}
                <div className="bg-brand-blue text-white p-4 border-b border-brand-gold/15 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Shield className="w-5 h-5 text-brand-gold" />
                    <div>
                      <span className="font-display font-medium text-xs text-brand-gold">{users.find(u => u.id === chatRecipientId)?.name || "Officer Board"}</span>
                      <h4 className="text-xs font-mono tracking-tight text-slate-350">Secure Hardware Encrypted Connection</h4>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={messengerMsgSearch}
                        onChange={(e) => setMessengerMsgSearch(e.target.value)}
                        placeholder="Search messages..."
                        className="pl-8 pr-7 py-1 bg-slate-900 border border-slate-700 rounded-lg text-[11px] text-white placeholder-slate-400 focus:outline-none focus:border-brand-gold"
                      />
                      {messengerMsgSearch && (
                        <button
                          onClick={() => setMessengerMsgSearch("")}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <span className="text-[9.5px] font-mono text-green-500 bg-slate-900 border border-green-500/20 px-2 py-0.5 rounded">
                      RSA-4096 COMPLIANT
                    </span>
                  </div>
                </div>

                {/* Messages stream area */}
                <div className="flex-1 p-5 space-y-3.5 overflow-y-auto no-scrollbar">
                  {activeConversationMessages.length === 0 ? (
                    <p className="text-xs text-slate-400 italic text-center py-10">
                      {msgQuery ? `No messages match "${messengerMsgSearch}".` : "No messages in this conversation yet."}
                    </p>
                  ) : activeConversationMessages.map(msg => {
                    const isMine = msg.senderId === currentUser.id;
                    const linkedTask = msg.taskId ? tasks.find(t => t.id === msg.taskId) : undefined;
                    return (
                    <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'} text-xs animate-fade-in`}>
                      <div className={`p-3 max-w-md rounded-xl ${
                        msg.messageType === "TASK_ALERT"
                          ? (isMine
                              ? 'bg-brand-blue text-slate-100 border border-brand-gold/40 rounded-tr-none'
                              : 'bg-amber-50 border border-brand-gold/50 text-slate-800 rounded-tl-none shadow-xs')
                          : (isMine
                              ? 'bg-brand-blue text-slate-200 rounded-tr-none' 
                              : 'bg-slate-100 border border-slate-200 text-slate-800 rounded-tl-none')
                      }`}>
                        {msg.messageType === "TASK_ALERT" && (
                          <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-brand-gold/25">
                            <span className={`inline-flex items-center gap-1 text-[9.5px] font-mono font-bold uppercase ${isMine ? 'text-brand-gold' : 'text-brand-blue'}`}>
                              <Bell className="w-3 h-3" /> Task Assignment Alert
                            </span>
                            {linkedTask && (
                              <button
                                onClick={() => {
                                  setActiveTab('performance');
                                  setSelectedPerformanceTask(linkedTask);
                                  if (linkedTask.assignedToId === currentUser.id && !linkedTask.seenByAssignee) {
                                    acknowledgeTaskNotification(linkedTask.id, "TEAMS_MESSAGES");
                                  }
                                }}
                                className="px-2 py-0.5 bg-brand-gold text-brand-blue hover:bg-brand-gold-light rounded text-[9px] font-mono font-bold uppercase cursor-pointer"
                              >
                                Open Task
                              </button>
                            )}
                          </div>
                        )}
                        <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                        <div className="flex items-center justify-end gap-2 mt-1.5">
                          <time className={`text-[9px] font-mono ${isMine ? 'text-slate-300' : 'text-slate-400'}`}>
                            {new Date(msg.timestamp).toLocaleTimeString()}
                          </time>
                          {isMine && (
                            <span className={`inline-flex items-center gap-0.5 text-[9px] font-mono ${msg.isRead ? 'text-emerald-300 font-bold' : 'text-slate-400'}`}>
                              {msg.isRead ? (
                                <>
                                  <CheckCheck className="w-3 h-3" />
                                  Seen{msg.seenByReceiverAt ? ` (${new Date(msg.seenByReceiverAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})` : ''}
                                </>
                              ) : (
                                <>
                                  <Check className="w-3 h-3" />
                                  Sent
                                </>
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>

                {/* Chat input form */}
                <div className="p-4 border-t border-slate-200 bg-slate-50 flex gap-2">
                  <input
                    type="text"
                    value={newMessageText}
                    onChange={(e) => setNewMessageText(e.target.value)}
                    placeholder="Type cryptographic message text..."
                    className="flex-1 px-4 py-2.5 bg-white border border-slate-250 rounded-lg text-xs font-sans focus:outline-none focus:border-brand-gold"
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  />
                  <button 
                    onClick={handleSendMessage}
                    disabled={!newMessageText}
                    className="px-4 py-2.5 bg-brand-blue hover:bg-brand-blue/90 border border-brand-gold/15 text-brand-gold hover:text-white rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 uppercase font-mono"
                  >
                    <span>Transmit</span>
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>

              </div>

            </div>
            );
          })()}

          {/* TAB 8: IMMUTABLE AUDIT LOGS */}
          {activeTab === 'audit' && !isReceptionist && canModule('audit') && (() => {
            const aq = auditSearchQuery.trim().toLowerCase();
            const filteredAuditLogs = auditLogs.filter(log => {
              if (auditModuleFilter !== "ALL" && log.module !== auditModuleFilter) return false;
              if (aq) {
                const hay = [
                  log.userName,
                  log.userRole || "",
                  log.action,
                  log.module,
                  log.details
                ].join(" ").toLowerCase();
                if (!hay.includes(aq)) return false;
              }
              return true;
            });

            return (
            <div className="space-y-6">
              
              {/* audit details panel description text */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex justify-between items-center flex-wrap gap-4">
                  <div>
                    <h3 className="font-display font-bold text-brand-blue">Security Auditing Framework</h3>
                    <p className="text-xs text-slate-500">Immutable ledger registering security logins, system initializations, case alterations, and document validations.</p>
                  </div>
                  <span className="text-xs font-mono font-bold bg-brand-blue text-brand-gold border border-brand-gold/30 px-3 py-1.5 rounded uppercase flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-brand-gold" /> System Integrity Audited
                  </span>
                </div>

                {/* Audit Search & Module Filter */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-3 border-t border-slate-100">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={auditSearchQuery}
                      onChange={(e) => setAuditSearchQuery(e.target.value)}
                      placeholder="Search audit logs by user, action, subsystem, or details..."
                      className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                    />
                    {auditSearchQuery && (
                      <button
                        onClick={() => setAuditSearchQuery("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <select
                    value={auditModuleFilter}
                    onChange={(e) => setAuditModuleFilter(e.target.value)}
                    aria-label="Filter audit logs by module"
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-brand-gold"
                  >
                    <option value="ALL">All Subsystems ({auditLogs.length})</option>
                    <option value="AUTH">Auth</option>
                    <option value="CASE">Case</option>
                    <option value="TASK">Task</option>
                    <option value="DOCUMENT">Document</option>
                    <option value="CLIENT">Client</option>
                    <option value="CALENDAR">Calendar</option>
                    <option value="FINANCE">Finance</option>
                    <option value="SETTINGS">Settings</option>
                    <option value="AI">AI</option>
                  </select>
                </div>
              </div>

              {/* Logs visual timeline list */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 font-mono text-slate-550 border-b border-slate-200 uppercase tracking-wider">
                    <tr>
                      <th className="px-5 py-3">Timestamp (UTC)</th>
                      <th className="px-5 py-3">Executor Identity</th>
                      <th className="px-5 py-3">Security Action</th>
                      <th className="px-5 py-3">Target Subsystem</th>
                      <th className="px-5 py-3">Audit Verification Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAuditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-8 text-center text-slate-400 italic">
                          No audit logs match your search or subsystem filter.
                        </td>
                      </tr>
                    ) : filteredAuditLogs.map(log => (
                      <tr key={log.id} className="border-b border-slate-200 hover:bg-slate-50/60 font-sans">
                        <td className="px-5 py-3.5 font-mono text-[11px] text-slate-450">{new Date(log.timestamp).toISOString().replace("T", " ").substring(0, 19)}</td>
                        <td className="px-5 py-3.5">
                          <strong className="text-slate-800 block">{log.userName}</strong>
                          <span className="text-[10px] text-brand-gold uppercase tracking-tight">{log.userRole?.replace("_", " ")}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono font-bold text-slate-700 text-[10px] uppercase">
                            {log.action}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="px-1.5 py-0.5 bg-brand-blue/10 border border-brand-blue/15 text-brand-blue font-mono font-bold text-[9.5px] rounded">
                            {log.module}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-650 max-w-sm font-sans text-xs select-all">
                          {log.details}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            </div>
            );
          })()}

          {/* TAB: INTERNAL COMMUNICATIONS & ANNOUNCEMENTS MATRIX */}
          {activeTab === 'memos' && canModule('memos') && (
            <div className="space-y-6">
              
              {/* Header Panel */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex justify-between items-center flex-wrap gap-4">
                  <div>
                    <h3 className="font-display font-medium text-[10px] text-brand-gold uppercase tracking-wider font-mono">Enterprise Communications</h3>
                    <h2 className="font-display font-bold text-lg text-brand-blue">Internal Memos & Staff Board</h2>
                    <p className="text-xs text-slate-500">Corporate notices, department circulars, and executive briefs with read-receipt audit guarantees.</p>
                  </div>
                  
                  {/* Create Button: Accessible only to SUPER_ADMIN & MANAGING_PARTNER */}
                  {(currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.MANAGING_PARTNER) && (
                    <button 
                      onClick={() => setMemoCreateModal(true)}
                      className="px-4 py-2 bg-brand-blue hover:bg-brand-blue/90 border border-brand-gold/20 text-brand-gold hover:text-white rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 uppercase font-mono shadow-md cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Broadcast Memo</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Filters & Search Toolbar */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between font-sans">
                {/* Search Input */}
                <div className="relative w-full md:max-w-md">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={memosSearchQuery}
                    onChange={(e) => setMemosSearchQuery(e.target.value)}
                    placeholder="Search communications, keywords, or senders..."
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-250 rounded-lg text-xs focus:outline-none focus:border-brand-gold focus:bg-white"
                  />
                </div>

                {/* Dropdown Select Filters */}
                <div className="flex items-center gap-3 w-full md:w-auto">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 w-full md:w-auto">
                    <span className="shrink-0 text-[11px] uppercase font-mono font-bold">Type:</span>
                    <select
                      value={memosFilterType}
                      onChange={(e) => setMemosFilterType(e.target.value)}
                      className="bg-slate-50 border border-slate-250 rounded-md px-2 py-1 text-xs focus:outline-none"
                    >
                      <option value="ALL">All Message Types</option>
                      <option value="MEMO">Official Memos</option>
                      <option value="ANNOUNCEMENT">Announcements</option>
                      <option value="URGENT_NOTICE">Urgent Notices</option>
                      <option value="GENERAL_COMM">General Notices</option>
                      <option value="DEPARTMENT_SPECIFIC">Department Specific</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-500 w-full md:w-auto">
                    <span className="shrink-0 text-[11px] uppercase font-mono font-bold">Priority:</span>
                    <select
                      value={memosFilterPriority}
                      onChange={(e) => setMemosFilterPriority(e.target.value)}
                      className="bg-slate-50 border border-slate-250 rounded-md px-2 py-1 text-xs focus:outline-none"
                    >
                      <option value="ALL">All Priorities</option>
                      <option value="URGENT">Urgent Messages Only</option>
                      <option value="HIGH">High Priority</option>
                      <option value="NORMAL">Normal Priority</option>
                      <option value="INFORMATIONAL">Informational Only</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Memos Layout: Pinned Priority Grid first, then standard lists */}
              <div className="space-y-6">
                
                {/* 1. PINNED & URGENT BROADCAST LANE */}
                {communications.some(c => c.isPinned || c.priority === "URGENT") && (
                  <div className="space-y-3">
                    <h3 className="text-xs uppercase tracking-wider text-brand-blue font-bold font-mono flex items-center gap-1.5">
                      <Pin className="w-3.5 h-3.5 text-brand-gold shrink-0 rotate-45" />
                      <span>Pinned & Critical Communications</span>
                    </h3>
                    <div className="grid md:grid-cols-2 gap-4">
                      {communications
                        .filter(c => c.isPinned || c.priority === "URGENT")
                        .filter(c => {
                          const matchesSearch = c.title.toLowerCase().includes(memosSearchQuery.toLowerCase()) || 
                                                c.content.toLowerCase().includes(memosSearchQuery.toLowerCase()) || 
                                                c.senderName.toLowerCase().includes(memosSearchQuery.toLowerCase());
                          const matchesType = memosFilterType === "ALL" || c.type === memosFilterType;
                          const matchesPriority = memosFilterPriority === "ALL" || c.priority === memosFilterPriority;
                          return matchesSearch && matchesType && matchesPriority;
                        })
                        .map(comm => {
                          const isUnread = !comm.views.some((v: any) => v.userId === currentUser.id);
                          return (
                            <div 
                              key={comm.id} 
                              onClick={() => handleViewMemo(comm)}
                              className={`rounded-xl border p-5 transition-all text-xs cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[170px] ${
                                isUnread 
                                  ? 'bg-amber-50/50 border-brand-gold shadow-md' 
                                  : 'bg-white border-slate-200 shadow-sm hover:border-slate-350'
                              }`}
                            >
                              {/* Left visual accent ribbon */}
                              <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${comm.priority === 'URGENT' ? 'bg-red-500' : 'bg-brand-gold'}`} />
                              
                              <div className="space-y-3 pl-2">
                                <div className="flex justify-between items-start gap-2">
                                  <div className="flex flex-wrap gap-1.5 items-center">
                                    <span className={`px-2 py-0.5 rounded-full text-[9px] uppercase font-mono font-bold border ${
                                      comm.priority === 'URGENT' 
                                        ? 'bg-red-100 border-red-300 text-red-700 animate-pulse'
                                        : comm.priority === 'HIGH'
                                        ? 'bg-amber-100 border-brand-gold/30 text-brand-blue'
                                        : comm.priority === 'NORMAL'
                                        ? 'bg-blue-100 border-blue-300 text-blue-700'
                                        : 'bg-emerald-100 border-emerald-300 text-emerald-700'
                                    }`}>
                                      {comm.priority}
                                    </span>
                                    <span className="text-[10px] text-slate-500 uppercase tracking-tight font-mono">
                                      {comm.type.replace("_", " ")}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    {comm.isPinned && <Pin className="w-3.5 h-3.5 text-brand-gold" />}
                                    {isUnread && (
                                      <span className="w-2.5 h-2.5 bg-red-500 rounded-full animate-ping" />
                                    )}
                                  </div>
                                </div>

                                <h4 className="font-display font-extrabold text-sm text-brand-blue hover:underline">
                                  {comm.title}
                                </h4>

                                <p className="text-slate-600 line-clamp-2 text-xs leading-relaxed font-sans">
                                  {comm.content}
                                </p>
                              </div>

                              <div className="pt-3 border-t border-slate-100 flex justify-between items-center text-[10px] text-slate-500 pl-2">
                                <div className="flex items-center gap-1.5">
                                  <div className="w-5 h-5 rounded-full bg-slate-200 text-[10px] flex items-center justify-center font-bold text-brand-blue font-mono">
                                    {comm.senderName[0]}
                                  </div>
                                  <span>By <strong className="text-slate-700">{comm.senderName}</strong></span>
                                </div>
                                <div className="text-right font-mono text-[9px]">
                                  <span>{new Date(comm.createdAt).toLocaleDateString()}</span>
                                  {comm.scheduledFor && (
                                    <span className="block text-amber-600">Sched: {new Date(comm.scheduledFor).toLocaleDateString()}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* 2. CHRONOLOGICAL MATRIX WIRE */}
                <div className="space-y-3">
                  <h3 className="text-xs uppercase tracking-wider text-slate-500 font-bold font-mono">
                    <span>Recent & Scheduled Stream</span>
                  </h3>
                  
                  {communications.filter(c => !c.isPinned && c.priority !== "URGENT").length === 0 ? (
                    <div className="p-8 text-center bg-white border border-dashed border-slate-200 rounded-xl text-slate-400">
                      No matching communications found in recent chronological wire registry.
                    </div>
                  ) : (
                    <div className="grid md:grid-cols-3 gap-4 font-sans">
                      {communications
                        .filter(c => !c.isPinned && c.priority !== "URGENT")
                        .filter(c => {
                          const matchesSearch = c.title.toLowerCase().includes(memosSearchQuery.toLowerCase()) || 
                                                c.content.toLowerCase().includes(memosSearchQuery.toLowerCase()) || 
                                                c.senderName.toLowerCase().includes(memosSearchQuery.toLowerCase());
                          const matchesType = memosFilterType === "ALL" || c.type === memosFilterType;
                          const matchesPriority = memosFilterPriority === "ALL" || c.priority === memosFilterPriority;
                          return matchesSearch && matchesType && matchesPriority;
                        })
                        .map(comm => {
                          const isUnread = !comm.views.some((v: any) => v.userId === currentUser.id);
                          const isFuture = comm.scheduledFor && new Date(comm.scheduledFor) > new Date();

                          return (
                            <div 
                              key={comm.id} 
                              onClick={() => handleViewMemo(comm)}
                              className={`rounded-xl border p-4 transition-all text-xs cursor-pointer relative flex flex-col justify-between min-h-[160px] ${
                                isUnread 
                                  ? 'bg-slate-50 border-slate-300 shadow-sm font-semibold' 
                                  : 'bg-white border-slate-200 shadow-xs hover:border-slate-350'
                              }`}
                            >
                              <div className="space-y-2.5">
                                <div className="flex justify-between items-center">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className={`px-1.5 py-0.5 rounded text-[8px] uppercase font-mono font-bold border ${
                                      comm.priority === 'HIGH'
                                        ? 'bg-amber-50 text-brand-gold border-brand-gold/20'
                                        : comm.priority === 'NORMAL'
                                        ? 'bg-blue-50 text-blue-600 border-blue-200'
                                        : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                                    }`}>
                                      {comm.priority}
                                    </span>
                                    <span className="text-[9px] text-slate-500 font-mono">
                                      {comm.type.replace("_", " ")}
                                    </span>
                                  </div>
                                  {isFuture && (
                                    <span className="bg-purple-100 text-purple-700 border border-purple-200 px-1 py-0.5 rounded text-[8px] font-mono">SCHEDULED</span>
                                  )}
                                </div>

                                <h4 className="font-display font-bold text-slate-900 group-hover:text-brand-blue">
                                  {comm.title}
                                </h4>

                                <p className="text-slate-500 line-clamp-3 text-xs leading-relaxed font-sans font-normal">
                                  {comm.content}
                                </p>
                              </div>

                              <div className="pt-2.5 mt-2 border-t border-slate-100 flex justify-between items-center text-[10px] text-slate-400">
                                <span className="truncate">Sender: <strong className="text-slate-650">{comm.senderName}</strong></span>
                                <span className="font-mono text-[9px] shrink-0">{new Date(comm.createdAt).toLocaleDateString()}</span>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}

                </div>

              </div>

            </div>
          )}

          {/* TAB 8: STAFF TASKS & PERFORMANCE MANAGEMENT MODULE */}
          {activeTab === 'performance' && canModule('performance') && (
            <div className="space-y-6 animate-fade-in font-sans">
              
              {/* Header Panel */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h3 className="font-display font-medium text-[10px] text-brand-gold uppercase tracking-wider font-mono">Operational Security & Directive Management</h3>
                  <h2 className="font-display font-bold text-lg text-brand-blue flex items-center gap-2">
                    <ListTodo className="w-5 h-5 text-brand-gold shrink-0" />
                    <span>Staff Tasks & Productivity Matrix</span>
                  </h2>
                  <p className="text-xs text-slate-500">Monitor corporate caseload execution velocity, log task completions, upload case works, and manage department priorities.</p>
                </div>
                
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <div className="bg-slate-100 p-0.5 rounded-lg border border-slate-200 flex">
                    <button 
                      onClick={() => setPerformanceViewMode('kanban')}
                      className={`px-3 py-1.5 rounded-md text-[11px] font-mono uppercase font-bold transition-all cursor-pointer ${performanceViewMode === 'kanban' ? 'bg-white text-brand-blue shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                    >
                      Kanban Board
                    </button>
                    <button 
                      onClick={() => setPerformanceViewMode('list')}
                      className={`px-3 py-1.5 rounded-md text-[11px] font-mono uppercase font-bold transition-all cursor-pointer ${performanceViewMode === 'list' ? 'bg-white text-brand-blue shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                    >
                      Caseload List
                    </button>
                  </div>

                  {(currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.MANAGING_PARTNER || currentUser.role === UserRole.LAWYER || currentUser.role === UserRole.ADVOCATE) && (
                    <button 
                      onClick={() => setTaskCreateModalOpen(true)}
                      className="px-4 py-2 bg-brand-blue text-brand-gold border border-brand-gold/30 hover:border-brand-gold hover:text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 uppercase font-mono cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Assign Directive
                    </button>
                  )}
                </div>
              </div>

              {/* Instant Alert Tray for active tasks */}
              {unreadTasksNotification.length > 0 && (
                <div className="bg-amber-50 border border-brand-gold/35 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-brand-gold/15 text-brand-blue rounded-lg shrink-0">
                      <Bell className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-bold text-brand-blue text-xs">New Task Directives Awaiting Your Read Confirmation</h4>
                      <p className="text-[11px] text-slate-650">
                        You have <strong className="text-brand-blue">{unreadTasksNotification.length}</strong> assigned task alert(s) pushed to your Team Messages and logged-in email (<span className="font-mono text-slate-700">{currentUser.email}</span>). Opening any task marks it as seen for the Super Admin.
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {tasks.filter(t => unreadTasksNotification.includes(t.id)).map(t => (
                          <button
                            key={t.id}
                            onClick={() => {
                              setSelectedPerformanceTask(t);
                              acknowledgeTaskNotification(t.id, "TASK_CONSOLE");
                            }}
                            className="px-2.5 py-1 bg-brand-blue text-brand-gold hover:text-white rounded text-[10px] font-mono font-bold cursor-pointer flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Open: {t.title}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                      unreadTasksNotification.forEach(tid => acknowledgeTaskNotification(tid, "TASK_CONSOLE"));
                    }}
                    className="px-3 py-1.5 bg-white hover:bg-slate-50 text-brand-blue border border-brand-gold/30 rounded text-[10px] uppercase font-mono font-bold transition-colors cursor-pointer shrink-0"
                  >
                    Mark All Seen
                  </button>
                </div>
              )}

              {/* STAFF PRODUCTIVITY & ANALYTICS INTERACTIVE DASHBOARD */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Visual stats and Leaderboard metrics (Col-5) */}
                <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-6">
                  <div>
                    <h3 className="font-display font-medium text-[10px] text-brand-gold uppercase tracking-wider font-mono">Performance Engine</h3>
                    <h4 className="font-display font-bold text-sm text-brand-blue">Personnel Output & Resolution Statistics</h4>
                    <p className="text-[11px] text-slate-450 mt-0.5">Firm-wide audit logs showing directive completion and efficiency levels.</p>
                  </div>

                  {/* Micro dashboard cards */}
                  {(() => {
                    const perfTasks = isReceptionist ? filteredTasks : tasks;
                    const resolvedCount = perfTasks.filter(t => t.status === "COMPLETED").length;
                    const overdueCountAll = perfTasks.filter(t => t.status === "OVERDUE" || (t.status !== "COMPLETED" && t.dueDate && new Date(t.dueDate) < new Date())).length;
                    return (
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl relative overflow-hidden">
                      <CheckCircle2 className="w-4 h-4 text-emerald-550 absolute top-3.5 right-3.5" />
                      <span className="text-slate-450 block text-[9px] uppercase font-mono font-bold tracking-tight">Resolved Mandates</span>
                      <span className="text-xl font-bold text-brand-blue block mt-1">
                        {resolvedCount}
                      </span>
                      <span className="text-[9px] font-mono text-emerald-650 bg-emerald-50 px-1 py-0.5 rounded mt-1.5 inline-block">
                        {perfTasks.length > 0 ? Math.round((resolvedCount / perfTasks.length) * 100) : 0}% Closeout Rate
                      </span>
                    </div>

                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl relative overflow-hidden">
                      <AlertTriangle className="w-4 h-4 text-rose-550 absolute top-3.5 right-3.5" />
                      <span className="text-slate-450 block text-[9px] uppercase font-mono font-bold tracking-tight">Overdue Checklist</span>
                      <span className="text-xl font-bold text-red-700 block mt-1">
                        {overdueCountAll}
                      </span>
                      <span className="text-[9px] font-mono text-rose-650 bg-rose-50 px-1 py-0.5 rounded mt-1.5 inline-block">
                        Require Prioritization
                      </span>
                    </div>
                  </div>
                    );
                  })()}

                  {/* Leaderboard panel */}
                  <div className="space-y-3.5 pt-2 border-t border-slate-100">
                    <div className="flex justify-between items-center">
                      <h4 className="font-display font-bold text-[11px] text-brand-blue uppercase font-mono tracking-tight flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-brand-gold" />
                        <span>{isReceptionist ? "My Front Desk Accountability" : "Personnel Speed & Accountability Board"}</span>
                      </h4>
                      <span className="text-[9px] font-mono text-slate-400">Total Caseload</span>
                    </div>

                    <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                      {(isReceptionist ? [currentUser] : users.filter(u => u.role !== UserRole.CLIENT)).map((staff, idx) => {
                        const staffTasks = tasks.filter(t => t.assignedToId === staff.id);
                        const completedCount = staffTasks.filter(t => t.status === "COMPLETED").length;
                        const pendingCount = staffTasks.filter(t => t.status === "PENDING").length;
                        const inProgressCount = staffTasks.filter(t => t.status === "IN_PROGRESS").length;
                        const reviewCount = staffTasks.filter(t => t.status === "UNDER_REVIEW").length;
                        const ratio = staffTasks.length > 0 ? Math.round((completedCount / staffTasks.length) * 100) : 0;
                        
                        // Overdue check
                        const overdueCount = staffTasks.filter(t => t.status !== "COMPLETED" && t.dueDate && new Date(t.dueDate) < new Date()).length;

                        let scoreBadge = "Active";
                        let badgeColor = "bg-slate-100 border-slate-250 text-slate-700";
                        if (ratio >= 80 && staffTasks.length > 0) {
                          scoreBadge = "Senior Exec";
                          badgeColor = "bg-emerald-50 border-emerald-250 text-emerald-800";
                        } else if (ratio >= 50 && staffTasks.length > 0) {
                          scoreBadge = "Mid Career";
                          badgeColor = "bg-indigo-50 border-indigo-250 text-indigo-800";
                        } else if (staffTasks.length === 0) {
                          scoreBadge = "Reserved";
                          badgeColor = "bg-slate-50 border-slate-200 text-slate-400";
                        } else if (overdueCount > 0) {
                          scoreBadge = "Caseload Warning";
                          badgeColor = "bg-amber-50 border-brand-gold/30 text-brand-blue";
                        }

                        return (
                          <div key={idx} className="p-2.5 bg-slate-50/70 hover:bg-slate-50 border border-slate-150 rounded-lg group text-xs text-slate-800">
                            <div className="flex justify-between items-start gap-2">
                              <div className="min-w-0">
                                <span className="font-bold text-slate-750 block truncate">{staff.name}</span>
                                <span className="text-[9.5px] text-slate-450 block font-mono font-medium mt-0.5">{formatRoleLabel(staff.role)} &bull; {staff.department || "All Matrix"}</span>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="font-mono font-bold block">{completedCount} / {staffTasks.length}</span>
                                <span className={`text-[8.5px] uppercase font-mono px-1.5 py-0.5 border rounded-sm tracking-tighter inline-block mt-1 ${badgeColor}`}>{scoreBadge}</span>
                              </div>
                            </div>

                            {/* Staff progress bar */}
                            <div className="mt-2 text-xs">
                              <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                                <div 
                                  className="bg-brand-blue h-full transition-all duration-500 rounded-full" 
                                  style={{ width: `${ratio}%` }}
                                />
                              </div>
                              <div className="flex justify-between items-center text-[9px] text-slate-450 mt-1 uppercase font-mono">
                                <span>{ratio}% resolve index</span>
                                <div className="flex gap-2.5">
                                  {inProgressCount > 0 && <span className="text-indigo-650">{inProgressCount} active</span>}
                                  {reviewCount > 0 && <span className="text-amber-650 font-bold">{reviewCount} reviews</span>}
                                  {overdueCount > 0 && <span className="text-red-650 font-bold">{overdueCount} late</span>}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Analytical Filter Console and Tasks views (Col-7) */}
                <div className="lg:col-span-7 space-y-4">
                  
                  {/* Filter and Search Console */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs text-xs font-sans">
                    <span className="font-mono text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Search Parameters & Meta Filters</span>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      <div className="md:col-span-2 relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
                        <input 
                          type="text"
                          value={performanceSearchQuery}
                          onChange={(e) => setPerformanceSearchQuery(e.target.value)}
                          placeholder="Search manual directives..."
                          className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold text-xs font-sans"
                        />
                      </div>

                      <div>
                        <select 
                          value={performanceFilterPriority}
                          onChange={(e) => setPerformanceFilterPriority(e.target.value)}
                          className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold text-xs font-sans font-medium"
                        >
                          <option value="ALL">All Priorities</option>
                          <option value="LOW">Low</option>
                          <option value="MEDIUM">Medium</option>
                          <option value="HIGH">High</option>
                          <option value="URGENT">Urgent</option>
                        </select>
                      </div>

                      <div>
                        <select 
                          value={performanceFilterAssignee}
                          onChange={(e) => setPerformanceFilterAssignee(e.target.value)}
                          className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold text-xs font-sans font-medium"
                        >
                          {!isReceptionist && <option value="ALL">All Personnel</option>}
                          {users.filter(u => u.role !== UserRole.CLIENT && (!isReceptionist || u.id === currentUser.id)).map(u => (
                            <option key={u.id} value={u.id}>{u.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* KANBAN VIEW CANVAS */}
                  {performanceViewMode === 'kanban' && (
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 h-full items-start overflow-x-auto min-w-[850px] pb-4">
                      
                      {/* Generates Kanban Columns for: PENDING, IN_PROGRESS, UNDER_REVIEW, COMPLETED, OVERDUE */}
                      {(['PENDING', 'IN_PROGRESS', 'UNDER_REVIEW', 'COMPLETED', 'OVERDUE'] as const).map((colStatus) => {
                        // Gather tasks that fall strictly into this column status
                        const taskSource = isReceptionist ? filteredTasks : tasks;
                        const colTasks = taskSource.filter(t => {
                          const isPastDue = t.dueDate && new Date(t.dueDate) < new Date();
                          if (colStatus === 'OVERDUE') {
                            return t.status !== 'COMPLETED' && isPastDue;
                          } else {
                            // If we filters for other status, do not include dynamically overdue on non-compls
                            if (t.status === 'COMPLETED' && colStatus === 'COMPLETED') return true;
                            if (isPastDue && t.status !== 'COMPLETED') return false; // falls into OVERDUE
                            return t.status === colStatus;
                          }
                        }).filter(t => {
                          const matchesSearch = performanceSearchQuery === "" || t.title.toLowerCase().includes(performanceSearchQuery.toLowerCase()) || t.description.toLowerCase().includes(performanceSearchQuery.toLowerCase());
                          const matchesPriority = performanceFilterPriority === "ALL" || t.priority === performanceFilterPriority;
                          const matchesAssignee = performanceFilterAssignee === "ALL" || t.assignedToId === performanceFilterAssignee;
                          return matchesSearch && matchesPriority && matchesAssignee;
                        });

                        const colColors: Record<string, { bg: string; title: string; border: string; text: string }> = {
                          PENDING: { bg: 'bg-slate-100', border: 'border-slate-350', title: 'Awaiting Actions', text: 'text-slate-800' },
                          IN_PROGRESS: { bg: 'bg-indigo-50/50', border: 'border-indigo-300', title: 'In Execution', text: 'text-indigo-800' },
                          UNDER_REVIEW: { bg: 'bg-amber-50/50', border: 'border-amber-300', title: 'Under Review', text: 'text-brand-blue' },
                          COMPLETED: { bg: 'bg-emerald-50/40', border: 'border-emerald-300', title: 'Resolved', text: 'text-emerald-800' },
                          OVERDUE: { bg: 'bg-red-50/50', border: 'border-red-300', title: 'Overdue Limits', text: 'text-red-700' }
                        };

                        const meta = colColors[colStatus];

                        return (
                          <div key={colStatus} className={`rounded-xl p-3 border ${meta.border} bg-white shadow-xs min-h-[450px] flex flex-col space-y-3`}>
                            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                              <div className="min-w-0">
                                <h4 className={`font-display font-black text-[10px] uppercase font-mono ${meta.text}`}>{meta.title}</h4>
                                <span className="text-[9px] text-slate-400 font-mono">Count: {colTasks.length}</span>
                              </div>
                              <span className="p-1 px-2 rounded-full font-mono text-[9px] bg-slate-100 border border-slate-200 text-slate-600 font-bold">{colTasks.length}</span>
                            </div>

                            <div className="space-y-3 overflow-y-auto max-h-[420px] pr-0.5 flex-1">
                              {colTasks.length === 0 ? (
                                <p className="text-[11px] text-slate-350 italic text-center py-12">No materials here</p>
                              ) : (
                                colTasks.map((task) => {
                                  // Determine priority colors
                                  const prioColors = task.priority === 'URGENT' 
                                    ? 'bg-rose-50 text-red-750 border-red-250 animate-pulse'
                                    : task.priority === 'HIGH'
                                    ? 'bg-amber-50 text-amber-850 border-brand-gold/30'
                                    : 'bg-slate-100 text-slate-700 border-slate-250';

                                  return (
                                    <div 
                                      key={task.id} 
                                      onClick={() => {
                                        setSelectedPerformanceTask(task);
                                        if (task.assignedToId === currentUser.id && !task.seenByAssignee) {
                                          acknowledgeTaskNotification(task.id, "TASK_CONSOLE");
                                        }
                                      }}
                                      className="p-3 bg-slate-50/80 hover:bg-slate-50 border border-slate-150 rounded-lg shadow-2xs hover:shadow-xs transition-all cursor-pointer text-xs flex flex-col space-y-2 group"
                                    >
                                      {/* Priority & Meta */}
                                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                        <span className={`px-1.5 py-0.2 rounded-sm text-[8.5px] font-mono tracking-tighter uppercase font-bold border ${prioColors}`}>
                                          {task.priority}
                                        </span>
                                        <span className="text-[9px] text-slate-450 font-mono text-right">{task.id}</span>
                                      </div>

                                      {/* Title */}
                                      <div className="min-w-0">
                                        <h5 className="font-bold text-slate-800 leading-tight group-hover:text-brand-blue transition-colors">{task.title}</h5>
                                        {task.caseTitle && (
                                          <p className="text-[9.5px] text-slate-450 truncate mt-1 font-sans">
                                            {task.caseId ? "Case:" : "Other:"} <strong className="text-slate-600">{task.caseTitle}</strong>
                                          </p>
                                        )}
                                      </div>

                                      {/* Seen / Notification Delivery Status */}
                                      {(task.notificationSentAt || task.assignedById) && (
                                        <div className="pt-1">
                                          {task.seenByAssignee ? (
                                            <span
                                              title={`Seen by ${task.assignedToName}${task.seenAt ? ` at ${new Date(task.seenAt).toLocaleString()}` : ''}${task.seenVia ? ` via ${task.seenVia}` : ''}`}
                                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[8.5px] font-mono font-bold"
                                            >
                                              <CheckCheck className="w-2.5 h-2.5" />
                                              Seen by {task.assignedToName.split(" ")[0]}
                                            </span>
                                          ) : (
                                            <span
                                              title={`Alert pushed to Team Messages & ${task.notificationEmailSentTo || 'staff email'} — awaiting ${task.assignedToName}`}
                                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[8.5px] font-mono font-bold"
                                            >
                                              <Bell className="w-2.5 h-2.5" />
                                              Unseen (Teams + Email)
                                            </span>
                                          )}
                                        </div>
                                      )}

                                      {/* Bottom metadata */}
                                      <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-[9px] font-mono select-none">
                                        <div className="flex items-center gap-1">
                                          <div className="w-4 h-4 rounded-full bg-brand-gold text-brand-blue font-bold text-[8px] flex items-center justify-center">
                                            {task.assignedToName.split(" ").map(n => n[0]).join("")}
                                          </div>
                                          <span className="text-slate-705 font-bold">{task.assignedToName.split(" ")[0]}</span>
                                        </div>
                                        {task.dueDate && (
                                          <span className={`flex items-center gap-0.5 shrink-0 ${colStatus === 'OVERDUE' ? 'text-rose-650 font-bold' : 'text-slate-450'}`}>
                                            <Clock className="w-3 h-3" />
                                            {task.startDate ? `${new Date(task.startDate).toLocaleDateString()} – ` : ""}{new Date(task.dueDate).toLocaleDateString()}
                                          </span>
                                        )}
                                      </div>

                                      {/* Quick transition control block layout for easy actions */}
                                      <div className="pt-1 select-none flex flex-wrap gap-1.5 border-t border-slate-100/50 mt-1">
                                        {task.assignedToId === currentUser.id && colStatus === 'PENDING' && (
                                          <button 
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleUpdateTaskStatus(task.id, 'IN_PROGRESS');
                                            }}
                                            className="w-full text-center py-1 bg-brand-blue text-brand-gold hover:text-white rounded text-[9px] font-mono uppercase font-bold cursor-pointer"
                                          >
                                            Begin execution
                                          </button>
                                        )}
                                        {task.assignedToId === currentUser.id && colStatus === 'IN_PROGRESS' && (
                                          <button 
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleUpdateTaskStatus(task.id, 'UNDER_REVIEW');
                                            }}
                                            className="w-full text-center py-1 bg-amber-600 text-white hover:bg-amber-700 rounded text-[9px] font-mono uppercase font-bold cursor-pointer"
                                          >
                                            Submit for Audit
                                          </button>
                                        )}
                                        {(currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.MANAGING_PARTNER || currentUser.role === UserRole.LAWYER || currentUser.role === UserRole.ADVOCATE) && colStatus === 'UNDER_REVIEW' && (
                                          <div className="flex gap-1 w-full">
                                            <button 
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleUpdateTaskStatus(task.id, 'COMPLETED');
                                              }}
                                              className="flex-1 text-center py-1 bg-emerald-600 text-white hover:bg-emerald-700 rounded text-[9px] font-mono uppercase font-bold cursor-pointer"
                                            >
                                              Approve
                                            </button>
                                            <button 
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleUpdateTaskStatus(task.id, 'IN_PROGRESS');
                                              }}
                                              className="flex-1 text-center py-1 bg-rose-600 text-white hover:bg-rose-700 rounded text-[9px] font-mono uppercase font-bold cursor-pointer"
                                            >
                                              Reject
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* DATA LIST VIEW TABLE */}
                  {performanceViewMode === 'list' && (
                    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-550 font-mono uppercase text-[9.5px]">
                              <th className="py-3 px-4">Directive Mandate</th>
                              <th className="py-3 px-3">Assignee</th>
                              <th className="py-3 px-3">Priority</th>
                              <th className="py-3 px-3">Status</th>
                              <th className="py-3 px-3">Due Date</th>
                              <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-150">
                            {(isReceptionist ? filteredTasks : tasks).filter(t => {
                              const matchesSearch = performanceSearchQuery === "" || t.title.toLowerCase().includes(performanceSearchQuery.toLowerCase()) || t.description.toLowerCase().includes(performanceSearchQuery.toLowerCase());
                              const matchesPriority = performanceFilterPriority === "ALL" || t.priority === performanceFilterPriority;
                              const matchesAssignee = performanceFilterAssignee === "ALL" || t.assignedToId === performanceFilterAssignee;
                              return matchesSearch && matchesPriority && matchesAssignee;
                            }).map((task) => {
                              const isPastDue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "COMPLETED";
                              const computedStatus = isPastDue ? "OVERDUE" : task.status;

                              const statColors: Record<string, string> = {
                                PENDING: 'bg-slate-100 border-slate-300 text-slate-700',
                                IN_PROGRESS: 'bg-indigo-50 border-indigo-200 text-indigo-800',
                                UNDER_REVIEW: 'bg-amber-50 border-indigo-100 text-brand-blue font-bold',
                                COMPLETED: 'bg-emerald-50 border-emerald-250 text-emerald-800',
                                OVERDUE: 'bg-rose-50 border-red-250 text-red-750 font-bold animate-pulse'
                              };

                              return (
                                <tr key={task.id} className="hover:bg-slate-50 transition-colors">
                                  <td className="py-3.5 px-4 max-w-[280px]">
                                    <span 
                                      onClick={() => {
                                        setSelectedPerformanceTask(task);
                                        if (task.assignedToId === currentUser.id && !task.seenByAssignee) {
                                          acknowledgeTaskNotification(task.id, "TASK_CONSOLE");
                                        }
                                      }}
                                      className="font-bold text-slate-850 hover:text-brand-blue cursor-pointer transition-colors block leading-tight"
                                    >
                                      {task.title}
                                    </span>
                                    {task.caseTitle && (
                                      <span className="text-[10px] text-slate-450 block truncate mt-1">
                                        {task.caseId ? "Case:" : "Other:"} {task.caseTitle}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-3 whitespace-nowrap font-medium text-slate-700">
                                    <span className="block">{task.assignedToName}</span>
                                    {(task.notificationSentAt || task.assignedById) && (
                                      <span className={`inline-flex items-center gap-1 text-[9px] font-mono mt-0.5 ${task.seenByAssignee ? 'text-emerald-700 font-bold' : 'text-amber-700'}`}>
                                        {task.seenByAssignee ? (
                                          <>
                                            <CheckCheck className="w-3 h-3" />
                                            Seen{task.seenAt ? ` • ${new Date(task.seenAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                                          </>
                                        ) : (
                                          <>
                                            <Bell className="w-3 h-3" />
                                            Unseen (Teams + Email)
                                          </>
                                        )}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-3">
                                    <span className="font-mono text-[9px] uppercase">{task.priority}</span>
                                  </td>
                                  <td className="py-3.5 px-3">
                                    <span className={`px-2 py-0.5 border text-[9px] rounded uppercase font-mono ${statColors[computedStatus]}`}>
                                      {computedStatus.replace("_", " ")}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-3 font-mono text-[10.5px] whitespace-nowrap text-slate-600">
                                    {task.startDate ? `${new Date(task.startDate).toLocaleDateString()} → ` : ""}{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'N/A'}
                                  </td>
                                  <td className="py-3.5 px-4 text-right">
                                    <button 
                                      onClick={() => {
                                        setSelectedPerformanceTask(task);
                                        if (task.assignedToId === currentUser.id && !task.seenByAssignee) {
                                          acknowledgeTaskNotification(task.id, "TASK_CONSOLE");
                                        }
                                      }}
                                      className="px-2.5 py-1 bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded text-[10px] uppercase font-mono font-bold cursor-pointer"
                                    >
                                      Console
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                </div>

              </div>

              {/* TASK CREATION MODAL VIEW */}
              {taskCreateModalOpen && (
                <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 text-xs">
                  <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full animate-fade-in overflow-hidden flex flex-col font-sans">
                    <div className="p-5 bg-brand-blue text-white flex justify-between items-center border-b border-slate-200 shrink-0">
                      <div className="flex items-center gap-2">
                        <ListTodo className="w-5 h-5 text-brand-gold animate-bounce" />
                        <div>
                          <h3 className="font-display font-medium text-[10px] uppercase font-mono tracking-widest text-brand-gold-light leading-none">WELCOME TO KURUMI ESENDI ADVOCATES</h3>
                          <h4 className="font-display font-bold text-sm">Assign Personnel Matter & Mandate</h4>
                        </div>
                      </div>
                      <button onClick={() => setTaskCreateModalOpen(false)} className="text-slate-350 hover:text-white cursor-pointer bg-transparent border-0">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <form onSubmit={handleCreatePerformanceTask} className="p-6 space-y-4 overflow-y-auto max-h-[80vh]">
                      
                      {/* 1. Select Existing Case OR Other */}
                      <div>
                        <label className="block text-slate-500 uppercase font-mono font-bold tracking-tight mb-1">
                          1. Select Existing Case or Other Task
                        </label>
                        <select
                          required
                          value={newPerformanceTaskData.caseId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewPerformanceTaskData(prev => ({
                              ...prev,
                              caseId: val,
                              existingTaskId: "",
                              ...(val === "OTHER" ? {} : { otherLabel: "" })
                            }));
                          }}
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold font-sans text-xs font-medium text-slate-800"
                        >
                          <option value="">-- Choose an existing case on the system or "Other" --</option>
                          {cases.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.caseNumber} — {c.title} ({c.category})
                            </option>
                          ))}
                          <option value="OTHER">Other — Write Custom / Non-Case Task</option>
                        </select>
                      </div>

                      {/* Existing Tasks on Selected Case */}
                      {newPerformanceTaskData.caseId && newPerformanceTaskData.caseId !== "OTHER" && (() => {
                        const caseExistingTasks = tasks.filter(t => t.caseId === newPerformanceTaskData.caseId);
                        return (
                          <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-lg space-y-2">
                            <label className="block text-brand-blue uppercase font-mono font-bold tracking-tight text-[10px]">
                              Existing Tasks on Selected Case ({caseExistingTasks.length})
                            </label>
                            <select
                              value={newPerformanceTaskData.existingTaskId}
                              onChange={(e) => {
                                const taskId = e.target.value;
                                if (!taskId) {
                                  setNewPerformanceTaskData(prev => ({
                                    ...prev,
                                    existingTaskId: "",
                                    title: "",
                                    description: "",
                                    status: "PENDING",
                                    priority: "MEDIUM",
                                    startDate: "",
                                    dueDate: ""
                                  }));
                                  return;
                                }
                                const matched = caseExistingTasks.find(t => t.id === taskId);
                                if (matched) {
                                  setNewPerformanceTaskData(prev => ({
                                    ...prev,
                                    existingTaskId: matched.id,
                                    title: matched.title,
                                    description: matched.description,
                                    assignedToId: matched.assignedToId,
                                    priority: matched.priority,
                                    status: matched.status,
                                    startDate: matched.startDate || "",
                                    dueDate: matched.dueDate || ""
                                  }));
                                }
                              }}
                              className="w-full px-3 py-2 bg-white border border-blue-200 rounded focus:outline-none focus:border-brand-gold font-sans text-xs"
                            >
                              <option value="">+ Create New Task for this Case</option>
                              {caseExistingTasks.map(t => (
                                <option key={t.id} value={t.id}>
                                  Assign/Update Existing: {t.title} [{t.status} • {t.assignedToName}]
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })()}

                      {/* Other Custom Category Label when OTHER is selected */}
                      {newPerformanceTaskData.caseId === "OTHER" && (
                        <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg space-y-2">
                          <label className="block text-amber-800 uppercase font-mono font-bold tracking-tight text-[10px]">
                            Other Task Category / Scope (Optional)
                          </label>
                          <input
                            type="text"
                            value={newPerformanceTaskData.otherLabel}
                            onChange={(e) => setNewPerformanceTaskData({ ...newPerformanceTaskData, otherLabel: e.target.value })}
                            placeholder="e.g. Law Firm Compliance, Client Follow-Up, Office Operations"
                            className="w-full px-3 py-2 bg-white border border-amber-200 rounded focus:outline-none focus:border-brand-gold font-sans text-xs"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-slate-500 uppercase font-mono font-bold tracking-tight mb-1">
                          {newPerformanceTaskData.caseId === "OTHER" ? "Write Other Task Title" : "Task Directive Title"}
                        </label>
                        <input 
                          type="text"
                          required
                          value={newPerformanceTaskData.title}
                          onChange={(e) => setNewPerformanceTaskData({ ...newPerformanceTaskData, title: e.target.value })}
                          placeholder={
                            newPerformanceTaskData.caseId === "OTHER"
                              ? "Write custom task title..."
                              : "e.g. Conduct Ardhisasa Search / Draft ELRC Memorandum of Claim"
                          }
                          className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold font-sans text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-500 uppercase font-mono font-bold tracking-tight mb-1">Detailed Instructions / Scope</label>
                        <textarea 
                          rows={3}
                          required
                          value={newPerformanceTaskData.description}
                          onChange={(e) => setNewPerformanceTaskData({ ...newPerformanceTaskData, description: e.target.value })}
                          placeholder="Describe task requirements, statutory deadlines, or expected deliverables..."
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold text-xs leading-relaxed"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-slate-500 uppercase font-mono font-bold tracking-tight mb-1">Assign Staff Officer</label>
                          <select 
                            required
                            value={newPerformanceTaskData.assignedToId}
                            onChange={(e) => setNewPerformanceTaskData({ ...newPerformanceTaskData, assignedToId: e.target.value })}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold font-sans text-xs"
                          >
                            <option value="">Choose staff...</option>
                            {users.filter(u => u.role !== UserRole.CLIENT).map((u) => (
                              <option key={u.id} value={u.id}>{u.name} ({formatRoleLabel(u.role)})</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-slate-500 uppercase font-mono font-bold tracking-tight mb-1">Task Status</label>
                          <select
                            value={newPerformanceTaskData.status}
                            onChange={(e) => setNewPerformanceTaskData({ ...newPerformanceTaskData, status: e.target.value })}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold font-sans text-xs"
                          >
                            <option value="PENDING">Pending (Awaiting Action)</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="UNDER_REVIEW">Under Review</option>
                            <option value="COMPLETED">Completed</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-slate-500 uppercase font-mono font-bold tracking-tight mb-1">Prioritized Urgency</label>
                          <select 
                            value={newPerformanceTaskData.priority}
                            onChange={(e) => setNewPerformanceTaskData({ ...newPerformanceTaskData, priority: e.target.value })}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold font-sans text-xs"
                          >
                            <option value="LOW">Low</option>
                            <option value="MEDIUM">Medium</option>
                            <option value="HIGH">High</option>
                            <option value="URGENT">Urgent Escalation</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-slate-500 uppercase font-mono font-bold tracking-tight mb-1">Timeline Start Date (Optional)</label>
                          <input 
                            type="date"
                            value={newPerformanceTaskData.startDate}
                            onChange={(e) => setNewPerformanceTaskData({ ...newPerformanceTaskData, startDate: e.target.value })}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold font-mono text-[11px]"
                          />
                        </div>

                        <div>
                          <label className="block text-slate-500 uppercase font-mono font-bold tracking-tight mb-1">Timeline Due Deadline</label>
                          <input 
                            type="date"
                            required
                            value={newPerformanceTaskData.dueDate}
                            onChange={(e) => setNewPerformanceTaskData({ ...newPerformanceTaskData, dueDate: e.target.value })}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold font-mono text-[11px]"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 select-none">
                        <button 
                          type="button"
                          onClick={() => setTaskCreateModalOpen(false)}
                          className="px-4 py-2 bg-slate-150 hover:bg-slate-200 text-slate-650 rounded hover:text-slate-800 transition-colors"
                        >
                          Cancel
                        </button>
                        <button 
                          type="submit"
                          className="px-5 py-2 bg-brand-blue border border-brand-gold/30 text-brand-gold font-bold hover:text-white rounded transition-all shadow-md cursor-pointer uppercase font-mono"
                        >
                          {newPerformanceTaskData.existingTaskId ? "Assign & Update Existing Task" : "Publish Task Assignment"}
                        </button>
                      </div>

                    </form>
                  </div>
                </div>
              )}

              {/* TASK SECTOR DETAIL CONSOLE OVERLAY */}
              {selectedPerformanceTask && (
                <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 text-xs font-sans">
                  <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full animate-fade-in overflow-hidden flex flex-col max-h-[90vh]">
                    
                    {/* Modal head */}
                    <div className="p-5 bg-brand-blue text-white flex justify-between items-center border-b border-slate-200 shrink-0">
                      <div className="flex items-center gap-3">
                        <div className="p-1.5 bg-brand-gold/10 text-brand-gold border border-brand-gold/25 rounded-lg shrink-0">
                          <CheckSquare className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-display font-bold text-xs uppercase tracking-widest text-brand-gold leading-none">Directive Case Console</h3>
                          <span className="text-[9.5px] font-mono text-brand-gold-light mt-0.5 inline-block">ID: {selectedPerformanceTask.id}</span>
                        </div>
                      </div>
                      <button onClick={() => { setSelectedPerformanceTask(null); systemInitLoad(); }} className="text-slate-350 hover:text-white cursor-pointer bg-transparent border-0 font-bold">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Modal content body */}
                    <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-700">
                      
                      {/* Meta stats banner */}
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap justify-between items-center gap-2">
                        <div className="flex gap-2.5 items-center">
                          <span className={`px-2 py-0.5 border text-[9px] font-mono uppercase font-bold rounded ${
                            selectedPerformanceTask.priority === 'URGENT' 
                              ? 'bg-rose-100 text-red-700 border-red-300' 
                              : selectedPerformanceTask.priority === 'HIGH'
                              ? 'bg-amber-100 text-amber-800 border-brand-gold/30'
                              : 'bg-blue-100 text-blue-700 border-blue-200'
                          }`}>
                            {selectedPerformanceTask.priority} Priority
                          </span>

                          <span className="font-mono text-[9.5px] uppercase text-slate-500 bg-slate-200 border border-slate-300 px-1.5 py-0.5 rounded">
                            {selectedPerformanceTask.status} Status
                          </span>
                        </div>

                        <div className="text-slate-450 text-[10.5px] font-mono text-right">
                          <p>Due: {selectedPerformanceTask.dueDate ? new Date(selectedPerformanceTask.dueDate).toLocaleDateString() : 'No Limit'}</p>
                          {selectedPerformanceTask.createdAt && <p className="text-[9px]">Issued: {new Date(selectedPerformanceTask.createdAt).toLocaleString()}</p>}
                        </div>
                      </div>

                      {/* Header Title Information */}
                      <div>
                        <h4 className="text-sm font-black text-brand-blue leading-tight">{selectedPerformanceTask.title}</h4>
                        <p className="text-[10px] text-slate-450 block mt-1">
                          Subject Case & Registry: <span className="text-slate-705 font-bold">{selectedPerformanceTask.caseTitle || "Unlinked Project Matters"}</span>
                        </p>
                      </div>

                      {/* Directive Body Content */}
                      <div className="p-4 bg-slate-50/60 border border-slate-200 rounded-xl leading-relaxed text-slate-800 font-sans whitespace-pre-wrap">
                        <span className="block font-mono text-[9px] font-extrabold text-slate-450 uppercase mb-2">Original Directive Mandate:</span>
                        {selectedPerformanceTask.description}
                      </div>

                      {/* Push Notification & Read Receipt Tracking */}
                      {(selectedPerformanceTask.notificationSentAt || selectedPerformanceTask.assignedById) && (
                        <div className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                          selectedPerformanceTask.seenByAssignee
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : 'bg-amber-50/70 border-amber-200'
                        }`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[9.5px] font-bold uppercase tracking-tight text-brand-blue flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-brand-gold" />
                              Notification Push &amp; Assignee Read Receipt
                            </span>
                            {selectedPerformanceTask.seenByAssignee ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-mono font-bold inline-flex items-center gap-1">
                                <CheckCheck className="w-3 h-3" />
                                SEEN BY {selectedPerformanceTask.assignedToName.toUpperCase()}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-amber-500 text-brand-blue text-[9px] font-mono font-bold">
                                AWAITING STAFF READ
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10.5px] font-mono text-slate-600">
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase">Team Messages Alert</span>
                              <span className="text-slate-800 font-semibold">
                                {selectedPerformanceTask.notificationSentAt
                                  ? `Pushed ${new Date(selectedPerformanceTask.notificationSentAt).toLocaleString()}`
                                  : "Queued"}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase">Logged-In Email Push</span>
                              <span className="text-slate-800 font-semibold">
                                {selectedPerformanceTask.notificationEmailSentTo || "N/A"} ({selectedPerformanceTask.notificationEmailStatus || "DISPATCHED"})
                              </span>
                            </div>
                          </div>
                          {selectedPerformanceTask.seenByAssignee ? (
                            <p className="text-[11px] text-emerald-800 font-medium pt-1 border-t border-emerald-200/80">
                              ✓ {selectedPerformanceTask.assignedToName} opened and viewed this task notification
                              {selectedPerformanceTask.seenAt ? ` on ${new Date(selectedPerformanceTask.seenAt).toLocaleString()}` : ""}
                              {selectedPerformanceTask.seenVia ? ` via ${String(selectedPerformanceTask.seenVia).replace(/_/g, " ")}` : ""}.
                            </p>
                          ) : (
                            <p className="text-[11px] text-amber-800 pt-1 border-t border-amber-200/80">
                              Notification has been pushed to {selectedPerformanceTask.assignedToName}&apos;s Team Messages and email ({selectedPerformanceTask.notificationEmailSentTo || "staff account"}). Super Admin will see confirmation once opened.
                            </p>
                          )}
                        </div>
                      )}

                      {/* Personnel Assignee re-assignment area */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                          <span className="block font-mono text-[9px] font-bold text-slate-400 uppercase tracking-tight mb-2">Assigned Legal Officer</span>
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-brand-gold text-brand-blue font-bold flex items-center justify-center shrink-0">
                              {selectedPerformanceTask.assignedToName.split(" ").map((n: string) => n[0]).join("")}
                            </div>
                            <div>
                              <strong className="text-slate-805 block">{selectedPerformanceTask.assignedToName}</strong>
                              <span className="text-[9px] text-slate-450 font-mono">Owner ID: {selectedPerformanceTask.assignedToId}</span>
                            </div>
                          </div>

                          {/* Reassign select widget shown only to corporate administrators/advocates */}
                          {(currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.MANAGING_PARTNER || currentUser.role === UserRole.LAWYER || currentUser.role === UserRole.ADVOCATE) && (
                            <div className="mt-4 pt-4 border-t border-slate-200 text-xs">
                              <label className="block text-[9px] text-slate-450 font-mono uppercase mb-1">Reassign Directive</label>
                              <select 
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleReassignTask(selectedPerformanceTask.id, e.target.value);
                                  }
                                }}
                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded focus:outline-none focus:border-brand-gold font-sans text-[11px]"
                              >
                                <option value="">Select target staff...</option>
                                {users.filter(u => u.role !== UserRole.CLIENT && u.id !== selectedPerformanceTask.assignedToId).map(u => (
                                  <option key={u.id} value={u.id}>{u.name} ({formatRoleLabel(u.role)})</option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        {/* WORK SUBMISSIONS & CHECKPOINT RESOLUTIONS (For Staff Members to complete their tasks) */}
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-3">
                          <span className="block font-mono text-[9px] font-bold text-slate-400 uppercase tracking-tight">Filing & Execution controls</span>
                          
                          {/* Display previously submitted work compile updates */}
                          {selectedPerformanceTask.workUpdate && (
                            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded text-emerald-850 space-y-1">
                              <span className="block font-mono text-[8px] font-bold uppercase text-emerald-600">Officer Work Submission Notes:</span>
                              <p className="text-[11px] leading-relaxed whitespace-pre-wrap">{selectedPerformanceTask.workUpdate}</p>
                            </div>
                          )}

                          {/* Allow Assigned User to update status directly */}
                          {selectedPerformanceTask.assignedToId === currentUser.id ? (
                            <div className="space-y-3 pt-1">
                              <label className="block text-[9.5px] uppercase font-mono font-bold text-slate-500">Update Caseload Status</label>
                              <div className="grid grid-cols-2 gap-2 select-none">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateTaskStatus(selectedPerformanceTask.id, 'IN_PROGRESS')}
                                  className={`py-1 rounded text-[10px] font-mono uppercase font-bold border cursor-pointer ${
                                    selectedPerformanceTask.status === 'IN_PROGRESS'
                                      ? 'bg-indigo-600 text-white border-indigo-750'
                                      : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
                                  }`}
                                >
                                  In Progress
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateTaskStatus(selectedPerformanceTask.id, 'UNDER_REVIEW')}
                                  className={`py-1 rounded text-[10px] font-mono uppercase font-bold border cursor-pointer ${
                                    selectedPerformanceTask.status === 'UNDER_REVIEW'
                                      ? 'bg-amber-600 text-white border-amber-700'
                                      : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
                                  }`}
                                >
                                  Submit Review
                                </button>
                              </div>

                              <div className="space-y-2 border-t border-slate-250 pt-3">
                                <span className="block font-mono text-[9px] uppercase font-bold text-slate-500">Upload Work Document & Remarks</span>
                                <textarea 
                                  rows={2}
                                  value={taskWorkUpdateText}
                                  onChange={(e) => setTaskWorkUpdateText(e.target.value)}
                                  placeholder="Type work description remarks, e.g. completed draft retainer copy with signatures..."
                                  className="w-full p-2 bg-white border border-slate-200 rounded text-[11px] focus:outline-none focus:border-brand-gold leading-relaxed"
                                />

                                <div className="p-2 bg-white border border-slate-200 rounded text-[11px] flex justify-between items-center bg-slate-50 shadow-2xs">
                                  <input 
                                    type="file"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (file) {
                                        setTaskUploadFileName(file.name);
                                        const reader = new FileReader();
                                        reader.onloadend = () => {
                                          setTaskUploadFileBase64(reader.result as string);
                                        };
                                        reader.readAsDataURL(file);
                                      }
                                    }}
                                    className="w-full text-[9px] cursor-pointer text-slate-500 file:mr-2 file:py-0.5 file:px-2 file:rounded file:border-0 file:text-[9.5px] file:font-semibold file:bg-brand-blue file:text-brand-gold"
                                  />
                                </div>
                                <button 
                                  type="button"
                                  onClick={() => handleUploadTaskWorkUpdate(selectedPerformanceTask.id)}
                                  className="w-full py-2 bg-slate-900 text-white hover:bg-black font-bold text-[10px] rounded uppercase font-mono shadow-xs cursor-pointer tracking-wider"
                                >
                                  Transmit Work Packet
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="p-3 text-center text-slate-400 italic bg-white border border-slate-150 rounded-lg">Filing transmission console accessible only to {selectedPerformanceTask.assignedToName}.</p>
                          )}
                        </div>
                      </div>

                      {/* Submitted work docs list */}
                      {selectedPerformanceTask.workAttachments && selectedPerformanceTask.workAttachments.length > 0 && (
                        <div className="space-y-2 border-t border-slate-100 pt-4">
                          <h5 className="font-mono text-[9.5px] font-bold text-slate-450 uppercase tracking-tight">Submitted Document Logs ({selectedPerformanceTask.workAttachments.length})</h5>
                          <div className="space-y-1.5">
                            {selectedPerformanceTask.workAttachments.map((att: any, attIdx: number) => (
                              <div key={attIdx} className="p-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg flex items-center justify-between gap-4">
                                <div className="flex items-center gap-2 min-w-0">
                                  <FileSpreadsheet className="w-4 h-4 text-emerald-650 shrink-0" />
                                  <div className="min-w-0">
                                    <span className="font-bold text-slate-705 block truncate">{att.name}</span>
                                    <span className="text-[8.5px] font-mono text-slate-400 block">Submitted by: {att.uploadedBy} &bull; {new Date(att.uploadedAt).toLocaleDateString()}</span>
                                  </div>
                                </div>
                                <a 
                                  href={att.contentUrl} 
                                  download={att.name}
                                  className="p-1 px-2.5 bg-white border border-slate-200 hover:border-slate-350 text-slate-600 rounded text-[9.5px] font-mono font-bold hover:text-brand-blue transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                                >
                                  <Download className="w-3 h-3 text-brand-gold" />
                                  Get File
                                </a>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Interactive Comments Logs & Audit Trail feed (Task discussion) */}
                      <div className="space-y-3.5 border-t border-slate-100 pt-4">
                        <span className="block font-mono text-[9px] font-bold text-slate-400 uppercase tracking-tight">Active Team Feedback & Directive Log</span>
                        
                        {/* comments feed list */}
                        <div className="space-y-2.5 max-h-[160px] overflow-y-auto pr-1">
                          {(!selectedPerformanceTask.comments || selectedPerformanceTask.comments.length === 0) ? (
                            <p className="py-6 text-center text-slate-400 italic bg-slate-50 rounded-xl border border-dashed border-slate-150">No directive comments or advisories added yet.</p>
                          ) : (
                            selectedPerformanceTask.comments.map((comm: any) => (
                              <div key={comm.id} className="p-3 bg-slate-50 border border-slate-150 rounded-xl space-y-1">
                                <div className="flex justify-between items-center text-[9px] font-mono select-none">
                                  <span className="font-bold text-slate-755">{comm.userName}</span>
                                  <span className="text-slate-400">{new Date(comm.timestamp).toLocaleString()}</span>
                                </div>
                                <p className="text-slate-800 leading-relaxed font-sans text-xs">{comm.comment}</p>
                              </div>
                            ))
                          )}
                        </div>

                        {/* Leave a critique comment */}
                        <div className="flex gap-2 text-xs">
                          <input 
                            type="text"
                            value={taskCommentText}
                            onChange={(e) => setTaskCommentText(e.target.value)}
                            placeholder="Add directive critiques, legal remarks, file notifications..."
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold text-xs font-sans"
                          />
                          <button 
                            type="button"
                            onClick={() => handleAddTaskComment(selectedPerformanceTask.id)}
                            className="px-4 py-2 bg-brand-blue text-brand-gold font-bold hover:text-white rounded transition-colors uppercase font-mono shadow-xs shrink-0 cursor-pointer"
                          >
                            Reply
                          </button>
                        </div>
                      </div>

                    </div>

                    {/* Modal bottom */}
                    <div className="p-4 border-t border-slate-150 bg-slate-50 flex justify-between select-none shrink-0">
                      <div>
                        {/* Corporate administrator approve/re-activate controls directly from details panel */}
                        {(currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.MANAGING_PARTNER || currentUser.role === UserRole.LAWYER || currentUser.role === UserRole.ADVOCATE) && (
                          <div className="flex gap-1.5">
                            {selectedPerformanceTask.status !== 'COMPLETED' ? (
                              <button 
                                onClick={() => handleUpdateTaskStatus(selectedPerformanceTask.id, 'COMPLETED')}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-[10.5px] uppercase font-mono tracking-tight cursor-pointer"
                              >
                                Resolve & Close File
                              </button>
                            ) : (
                              <button 
                                onClick={() => handleUpdateTaskStatus(selectedPerformanceTask.id, 'IN_PROGRESS')}
                                className="px-3 py-1.5 bg-slate-750 hover:bg-slate-800 text-slate-200 font-bold rounded text-[10.5px] uppercase font-mono tracking-tight cursor-pointer"
                              >
                                Re-Open Matter
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      
                      <button 
                        onClick={() => { setSelectedPerformanceTask(null); systemInitLoad(); }}
                        className="px-4 py-2 bg-slate-200 hover:bg-slate-350 text-slate-800 font-bold rounded font-mono uppercase text-xs transition-colors cursor-pointer"
                      >
                        Exit detail console
                      </button>
                    </div>

                  </div>
                </div>
              )}

            </div>
          )}

          {/* TAB 11: LEAVE & AVAILABILITY WORKSPACE */}
          {activeTab === 'leaves' && canModule('leaves') && (
            <div className="space-y-6">
              {/* Header section with legal description and action button */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm transition-all hover:shadow-md">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <CalendarOff className="w-5 h-5 text-brand-gold" />
                    <h2 className="font-display font-bold text-brand-blue tracking-tight">Staff Leave & Availability System</h2>
                  </div>
                  <p className="text-xs text-slate-500 max-w-xl">
                    Administrative panel to file rest/off-days, view cumulative firm availability matrices, and approve vacation or sick petitions.
                  </p>
                </div>
                
                <button
                  onClick={() => setLeaveModalOpen(true)}
                  className="px-4 py-2.5 bg-brand-blue hover:bg-slate-800 text-brand-gold hover:text-white font-mono font-bold uppercase text-[11px] tracking-wide rounded-lg flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  <Coffee className="w-4 h-4 shrink-0 text-brand-gold-light" />
                  File Leave Petition
                </button>
              </div>

              {/* Dynamic Overview Stats Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm text-slate-800">
                  <div className="flex items-center justify-between mb-2 select-none">
                    <span className="text-[10px] font-mono uppercase font-bold text-slate-450 tracking-wider">Leave Entitlement</span>
                    <span className="p-1.5 bg-sky-50 text-sky-600 rounded-lg"><UserCheck className="w-4 h-4" /></span>
                  </div>
                  <h3 className="text-2xl font-display font-bold text-slate-900 tracking-tight">21 Days</h3>
                  <p className="text-[10.5px] text-slate-400 mt-1">Standard annual allowance per staff member.</p>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm text-slate-800">
                  <div className="flex items-center justify-between mb-2 select-none">
                    <span className="text-[10px] font-mono uppercase font-bold text-slate-450 tracking-wider">My Approved Days</span>
                    <span className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg"><Coffee className="w-4 h-4" /></span>
                  </div>
                  <h3 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
                    {leaves
                      .filter(l => l.userId === currentUser?.id && l.status === 'APPROVED' && l.leaveType === 'ANNUAL')
                      .reduce((sum, current) => {
                        const s = new Date(current.startDate);
                        const e = new Date(current.endDate);
                        if (isNaN(s.getTime()) || isNaN(e.getTime())) return sum;
                        const diff = Math.ceil(Math.abs(e.getTime() - s.getTime()) / (1000 * 3600 * 24)) + 1;
                        return sum + diff;
                      }, 0)} Days
                  </h3>
                  <p className="text-[10.5px] text-slate-400 mt-1">
                    Remaining entitlement: <strong className="text-brand-gold-light">{21 - leaves
                      .filter(l => l.userId === currentUser?.id && l.status === 'APPROVED' && l.leaveType === 'ANNUAL')
                      .reduce((sum, current) => {
                        const s = new Date(current.startDate);
                        const e = new Date(current.endDate);
                        if (isNaN(s.getTime()) || isNaN(e.getTime())) return sum;
                        const diff = Math.ceil(Math.abs(e.getTime() - s.getTime()) / (1000 * 3600 * 24)) + 1;
                        return sum + diff;
                      }, 0)} Days</strong>
                  </p>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm text-slate-850">
                  <div className="flex items-center justify-between mb-2 select-none">
                    <span className="text-[10px] font-mono uppercase font-bold text-slate-450 tracking-wider">Currently Out-of-Office</span>
                    <span className="p-1.5 bg-indigo-50 text-indigo-650 rounded-lg"><CalendarOff className="w-4 h-4" /></span>
                  </div>
                  <h3 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
                    {leaves.filter(l => {
                      const todayStr = new Date().toISOString().split('T')[0];
                      return l.status === 'APPROVED' && todayStr >= l.startDate && todayStr <= l.endDate;
                    }).length} Staff
                  </h3>
                  <p className="text-[10.5px] text-slate-400 mt-1">Active rest periods in effect today.</p>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm text-slate-800">
                  <div className="flex items-center justify-between mb-2 select-none">
                    <span className="text-[10px] font-mono uppercase font-bold text-slate-450 tracking-wider">Pending Action</span>
                    <span className="p-1.5 bg-amber-50 text-amber-600 rounded-lg"><Activity className="w-4 h-4 text-amber-500" /></span>
                  </div>
                  <h3 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
                    {leaves.filter(l => l.status === 'PENDING').length} Petitions
                  </h3>
                  <p className="text-[10.5px] text-slate-400 mt-1">Pending Management reviews & determinations.</p>
                </div>
              </div>

              {/* Main Content Pane Split: Calendar + Submissions Panel */}
              <div className="grid lg:grid-cols-12 gap-6">
                {/* Left 8 Cols - Calendar Board + Table */}
                <div className="lg:col-span-8 space-y-6">
                  {/* Interactive Calendar Board */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-display font-bold text-brand-blue">Interactive Leave Calendar</h3>
                        <p className="text-[10.5px] text-slate-400">Approved staff absences and off days schedule board.</p>
                      </div>
                      
                      {/* Month Switcher Controls */}
                      <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-1 text-xs">
                        <button
                          onClick={() => {
                            if (leaveCalendarMonth === 0) {
                              setLeaveCalendarMonth(11);
                              setLeaveCalendarYear(prev => prev - 1);
                            } else {
                              setLeaveCalendarMonth(prev => prev - 1);
                            }
                          }}
                          className="p-1.5 hover:bg-slate-200 rounded text-slate-600 font-bold transition-all"
                        >
                          &larr;
                        </button>
                        <span className="px-2 font-mono font-bold text-slate-850">
                          {[
                            "January", "February", "March", "April", "May", "June", 
                            "July", "August", "September", "October", "November", "December"
                          ][leaveCalendarMonth]} {leaveCalendarYear}
                        </span>
                        <button
                          onClick={() => {
                            if (leaveCalendarMonth === 11) {
                              setLeaveCalendarMonth(0);
                              setLeaveCalendarYear(prev => prev + 1);
                            } else {
                              setLeaveCalendarMonth(prev => prev + 1);
                            }
                          }}
                          className="p-1.5 hover:bg-slate-200 rounded text-slate-600 font-bold transition-all"
                        >
                          &rarr;
                        </button>
                      </div>
                    </div>

                    {/* Calendar grid view */}
                    <div className="border border-slate-150 rounded-xl overflow-hidden shadow-xs bg-slate-50">
                      {/* Day of Week Headers */}
                      <div className="grid grid-cols-7 bg-slate-900 py-2 border-b border-slate-700 text-center text-[10px] font-mono uppercase text-slate-450 tracking-wider">
                        <div>Sun</div>
                        <div>Mon</div>
                        <div>Tue</div>
                        <div>Wed</div>
                        <div>Thu</div>
                        <div>Fri</div>
                        <div>Sat</div>
                      </div>

                      {/* Day Cells Grid */}
                      <div className="grid grid-cols-7 gap-px bg-slate-200">
                        {(() => {
                          const daysInMonthCount = new Date(leaveCalendarYear, leaveCalendarMonth + 1, 0).getDate();
                          const firstDayOfWeekIdx = new Date(leaveCalendarYear, leaveCalendarMonth, 1).getDay();
                          
                          const cells = [];
                          // Blank days before month starts
                          for (let i = 0; i < firstDayOfWeekIdx; i++) {
                            cells.push(<div key={`blank-${i}`} className="bg-slate-50/50 min-h-[75px] p-1.5" />);
                          }
                          // Days of month
                          for (let d = 1; d <= daysInMonthCount; d++) {
                            const dStr = `${leaveCalendarYear}-${String(leaveCalendarMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                            
                            // Find approved leaves covering this date
                            const activeLeavesOnDay = leaves.filter(l => {
                              return l.status === 'APPROVED' && dStr >= l.startDate && dStr <= l.endDate;
                            });

                            cells.push(
                              <div key={`day-${d}`} className="bg-white min-h-[75px] p-1.5 flex flex-col justify-between hover:bg-slate-50/80 transition-all border-r border-b border-slate-150 relative">
                                <span className={`text-[11px] font-mono select-none font-bold ${
                                  new Date().toISOString().split('T')[0] === dStr 
                                    ? 'bg-brand-gold text-brand-blue rounded-full w-5 h-5 flex items-center justify-center font-bold shadow-sm'
                                    : 'text-slate-700'
                                }`}>
                                  {d}
                                </span>

                                <div className="space-y-1 mt-1">
                                  {activeLeavesOnDay.map(al => (
                                    <div
                                      key={al.id}
                                      onClick={() => setSelectedLeave(al)}
                                      className={`text-[9px] px-1 py-0.5 rounded font-bold truncate cursor-pointer transition-all hover:brightness-95 ${
                                        al.leaveType === 'SICK' ? 'bg-red-50 text-red-700 border-l-2 border-red-550' :
                                        al.leaveType === 'EMERGENCY' ? 'bg-orange-50 text-orange-700 border-l-2 border-orange-550' :
                                        al.leaveType === 'OFF_DAY' ? 'bg-amber-50 text-amber-700 border-l-2 border-amber-600' :
                                        'bg-blue-50 text-blue-700 border-l-2 border-blue-600'
                                      }`}
                                      title={`${al.userName} (${al.leaveType})`}
                                    >
                                      {al.userName.split(' ')[0]}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          }
                          return cells;
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* Leave Board Table (Registry) */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                      <div>
                        <h3 className="font-display font-bold text-brand-blue">Leave Petitions Ledger</h3>
                        <p className="text-[10.5px] text-slate-400">Complete historical archive of staff leave applications and outcomes.</p>
                      </div>

                      {/* Filter Actions */}
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={leaveFilterType}
                          onChange={(e) => setLeaveFilterType(e.target.value)}
                          className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[11px] font-mono focus:outline-none"
                        >
                          <option value="ALL">All Types</option>
                          <option value="ANNUAL">Annual Leaves</option>
                          <option value="SICK">Sick Leaves</option>
                          <option value="EMERGENCY">Emergency</option>
                          <option value="OFF_DAY">Off days</option>
                        </select>

                        <select
                          value={leaveFilterStatus}
                          onChange={(e) => setLeaveFilterStatus(e.target.value)}
                          className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[11px] font-mono focus:outline-none"
                        >
                          <option value="ALL">All Status</option>
                          <option value="PENDING">Pending Approval</option>
                          <option value="APPROVED">Approved</option>
                          <option value="REJECTED">Rejected</option>
                          <option value="CANCELLED">Cancelled</option>
                        </select>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-150">
                      <table className="w-full text-left border-collapse font-sans text-xs">
                        <thead>
                          <tr className="bg-slate-900 text-slate-350 border-b border-slate-700 uppercase font-mono text-[9px] select-none">
                            <th className="px-4 py-3 font-semibold">Staff Member</th>
                            <th className="px-4 py-3 font-semibold">Petition Type</th>
                            <th className="px-4 py-3 font-semibold">Duration Period</th>
                            <th className="px-4 py-3 font-semibold text-center">Span</th>
                            <th className="px-4 py-3 font-semibold">Reason Context</th>
                            <th className="px-4 py-3 font-semibold text-right">Review status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-150">
                          {leaves
                            .filter(l => {
                              const matchesSearch = l.userName.toLowerCase().includes(leaveSearchQuery.toLowerCase()) || 
                                                    l.reason.toLowerCase().includes(leaveSearchQuery.toLowerCase()) ||
                                                    (l.department || '').toLowerCase().includes(leaveSearchQuery.toLowerCase());
                              const matchesType = leaveFilterType === "ALL" || l.leaveType === leaveFilterType;
                              const matchesStatus = leaveFilterStatus === "ALL" || l.status === leaveFilterStatus;
                              return matchesSearch && matchesType && matchesStatus;
                            })
                            .map((l) => {
                              const s = new Date(l.startDate);
                              const e = new Date(l.endDate);
                              let dCount = 0;
                              if (!isNaN(s.getTime()) && !isNaN(e.getTime())) {
                                dCount = Math.ceil(Math.abs(e.getTime() - s.getTime()) / (1000 * 3600 * 24)) + 1;
                              }

                              return (
                                <tr
                                  key={l.id}
                                  onClick={() => setSelectedLeave(l)}
                                  className="hover:bg-slate-50 cursor-pointer transition-colors"
                                >
                                  <td className="px-4 py-3.5">
                                    <div className="font-bold text-slate-800">{l.userName}</div>
                                    <div className="text-[10px] font-mono text-slate-400 uppercase tracking-tight">{l.userRole} &bull; {l.department}</div>
                                  </td>
                                  <td className="px-4 py-3.5">
                                    <span className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] ${
                                      l.leaveType === 'SICK' ? 'bg-red-100 text-red-700' :
                                      l.leaveType === 'EMERGENCY' ? 'bg-orange-100 text-orange-700' :
                                      l.leaveType === 'OFF_DAY' ? 'bg-amber-100 text-amber-700' :
                                      'bg-blue-100 text-blue-700'
                                    }`}>
                                      {l.leaveType}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3.5 font-mono text-slate-600 text-[11px]">
                                    {l.startDate} to {l.endDate}
                                  </td>
                                  <td className="px-4 py-3.5 text-center font-mono font-bold">
                                    {dCount} day{dCount > 1 ? 's' : ''}
                                  </td>
                                  <td className="px-4 py-3.5 max-w-[200px] truncate text-slate-500" title={l.reason}>
                                    {l.reason}
                                  </td>
                                  <td className="px-4 py-3.5 text-right select-none">
                                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide font-sans ${
                                      l.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' :
                                      l.status === 'PENDING' ? 'bg-amber-100 text-amber-800 animate-pulse' :
                                      l.status === 'REJECTED' ? 'bg-rose-100 text-rose-800' :
                                      'bg-slate-100 text-slate-500'
                                    }`}>
                                      {l.status}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}

                          {leaves.length === 0 && (
                            <tr>
                              <td colSpan={6} className="py-8 text-center text-slate-400 italic bg-slate-50 rounded-xl border border-dashed border-slate-150">
                                No registered leave requests in memory.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Right 4 Cols - Department availability matrix + personal balance tracker */}
                <div className="lg:col-span-4 space-y-6">
                  {/* Department Presence Tracker */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-teal-500 animate-ping" />
                          <h4 className="font-display font-bold text-brand-blue flex items-center gap-1.5">
                            Teal-Time Presence Matrix
                          </h4>
                        </div>
                        <p className="text-[10.5px] text-slate-400 mt-0.5">Active operation availability synchronized with leave approvals.</p>
                      </div>
                      <span className="px-2 py-0.5 bg-teal-50 text-teal-700 font-mono text-[10px] uppercase font-bold rounded-full border border-teal-150">
                        {leaves.filter(l => {
                          const todayStr = new Date().toISOString().split('T')[0];
                          return l.status === 'APPROVED' && todayStr >= l.startDate && todayStr <= l.endDate;
                        }).length} Out Today
                      </span>
                    </div>

                    {/* Occupancy Indicator Banner */}
                    <div className="grid grid-cols-2 gap-2 bg-gradient-to-br from-teal-500 to-teal-700 p-3 rounded-lg text-white select-none">
                      <div>
                        <p className="text-[9px] uppercase tracking-wider text-teal-100 font-mono font-bold leading-none">Firm Availability Ratio</p>
                        <h5 className="text-lg font-display font-black tracking-tight mt-1">
                          {(() => {
                            const todayStr = new Date().toISOString().split('T')[0];
                            const activeOpsStaff = users.filter(u => u.role !== UserRole.CLIENT).length || 4;
                            const absentStaff = leaves.filter(l => l.status === 'APPROVED' && todayStr >= l.startDate && todayStr <= l.endDate).length;
                            const ratio = Math.max(0, activeOpsStaff - absentStaff);
                            return `${Math.round((ratio / activeOpsStaff) * 100)}% Available`;
                          })()}
                        </h5>
                      </div>
                      <div className="text-right flex flex-col justify-end">
                        <span className="text-[9px] text-teal-100 block font-mono">Active Strength:</span>
                        <span className="font-display text-sm font-bold">
                          {(() => {
                            const todayStr = new Date().toISOString().split('T')[0];
                            const activeOpsStaff = users.filter(u => u.role !== UserRole.CLIENT).length || 4;
                            const absentStaff = leaves.filter(l => l.status === 'APPROVED' && todayStr >= l.startDate && todayStr <= l.endDate).length;
                            const ratio = Math.max(0, activeOpsStaff - absentStaff);
                            return `${ratio} of ${activeOpsStaff} Present`;
                          })()}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-4 font-sans">
                      {(() => {
                        const dynamicDepts = Array.from(
                          new Set(
                            users
                              .filter(u => u.role !== UserRole.CLIENT && u.department)
                              .map(u => u.department as string)
                          )
                        );
                        const deptsList = dynamicDepts.length > 0
                          ? dynamicDepts
                          : ["Admin & Lead Advocacy", "Legal & Litigation", "Finance & Accounting", "Front Desk & Reception"];
                        const todayStr = new Date().toISOString().split('T')[0];

                        return deptsList.map((deptName) => {
                          const deptUsers = users.filter(u => u.department === deptName && u.role !== UserRole.CLIENT);
                          const totalDepartmentStaff = deptUsers.length || 1;
                          
                          // Active approved leaves today
                          const absentDepartmentUsers = leaves.filter(l => 
                            l.department === deptName && 
                            l.status === 'APPROVED' && 
                            todayStr >= l.startDate && 
                            todayStr <= l.endDate
                          );
                          const absentCount = absentDepartmentUsers.length;

                          const presenceRatio = Math.max(0, totalDepartmentStaff - absentCount);
                          const presencePercent = totalDepartmentStaff > 0 ? (presenceRatio / totalDepartmentStaff) * 100 : 100;

                          return (
                            <div key={deptName} className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200 hover:border-teal-300 transition-all">
                              <div className="flex justify-between items-center text-xs">
                                <span className="font-bold text-slate-755 font-display truncate max-w-[150px]" title={deptName}>{deptName}</span>
                                <span className={`font-mono font-bold text-[10px] px-1.5 py-0.5 rounded ${
                                  presencePercent === 100 ? 'bg-teal-50 text-teal-700 border border-teal-100' :
                                  presencePercent > 0 ? 'bg-indigo-50 text-indigo-700' :
                                  'bg-rose-50 text-rose-700'
                                }`}>
                                  {presenceRatio}/{totalDepartmentStaff} Active
                                </span>
                              </div>
                              <div className="w-full bg-slate-200 rounded-full h-1.5">
                                <div 
                                  className={`h-1.5 rounded-full transition-all ${
                                    presencePercent >= 80 ? 'bg-teal-500' :
                                    presencePercent >= 50 ? 'bg-indigo-500' :
                                    'bg-rose-450'
                                  }`} 
                                  style={{ width: `${presencePercent}%` }}
                                />
                              </div>
                              
                              {/* Display staff names out of office or in-office status dynamically */}
                              {absentCount > 0 ? (
                                <div className="pt-1.5 border-t border-dashed border-slate-200">
                                  <p className="text-[9px] font-mono text-rose-500 uppercase tracking-wider font-extrabold mb-1">● Out-of-Office Today</p>
                                  <div className="space-y-1">
                                    {absentDepartmentUsers.map((l) => (
                                      <div key={l.id} className="flex justify-between items-center text-[10px] font-medium text-slate-700 bg-red-50/50 p-1.5 rounded border border-red-100/60">
                                        <span className="font-display font-medium truncate max-w-[110px]" title={l.userName}>✈  {l.userName}</span>
                                        <span className="font-mono text-[9px] text-slate-500 underline decoration-red-200">
                                          Ends {l.endDate.split('-').slice(1).join('/')}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ) : (
                                <div className="text-[9px] font-mono text-teal-600 flex items-center gap-1 font-bold">
                                  <span>✔</span>
                                  <span>Dynamic operations at full capacity.</span>
                                </div>
                              )}
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>

                  {/* My Leave Activity Feed Log */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
                    <div>
                      <h4 className="font-display font-bold text-brand-blue">My Personal Rest Records</h4>
                      <p className="text-[10.5px] text-slate-400">Current active or historic leave requests filed by you.</p>
                    </div>

                    <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
                      {leaves.filter(l => l.userId === currentUser?.id).length === 0 ? (
                        <p className="py-8 text-center text-slate-400 italic bg-slate-50 border border-dashed border-slate-150 rounded-xl">
                          No rest requests filed yet. Use "File Leave Petition" to begin.
                        </p>
                      ) : (
                        leaves
                          .filter(l => l.userId === currentUser?.id)
                          .map((l) => (
                            <div 
                              key={l.id} 
                              onClick={() => setSelectedLeave(l)}
                              className="p-3 bg-slate-50 border border-slate-150 rounded-xl space-y-2 hover:bg-slate-100/50 transition-colors cursor-pointer"
                            >
                              <div className="flex justify-between items-center text-[10.5px]">
                                <span className="font-mono font-bold text-slate-550">{l.startDate} to {l.endDate}</span>
                                <span className={`px-2 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wide font-sans ${
                                  l.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' :
                                  l.status === 'PENDING' ? 'bg-amber-100 text-amber-800' :
                                  l.status === 'REJECTED' ? 'bg-rose-100 text-rose-800' :
                                  'bg-slate-100 text-slate-500'
                                }`}>
                                  {l.status}
                                </span>
                              </div>
                              <p className="text-slate-800 text-xs font-sans line-clamp-2">{l.reason}</p>
                              
                              {l.comments && (
                                <div className="border-t border-slate-200/60 pt-1.5 text-[10px] text-slate-500 italic font-mono flex gap-1 items-start bg-slate-100/50 p-1.5 rounded">
                                  <span className="font-bold text-brand-blue uppercase not-italic">HR:</span>
                                  <span>{l.comments}</span>
                                </div>
                              )}
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* DETAILS AND ADJUDICATION MODAL (SIDE SHEET / DRAWER ACTION) */}
              {selectedLeave && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex justify-end transition-opacity select-none font-sans">
                  <div className="w-full max-w-lg bg-white h-full shadow-2xl p-6 flex flex-col justify-between overflow-y-auto">
                    
                    <div className="space-y-6">
                      {/* Modal Header */}
                      <div className="flex justify-between items-start border-b border-slate-150 pb-4">
                        <div>
                          <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-brand-gold/10 text-brand-gold">PETITION ID: {selectedLeave.id}</span>
                          <h4 className="font-display font-bold text-brand-blue text-lg mt-1">{selectedLeave.userName}</h4>
                          <p className="text-[11px] font-mono text-slate-400 uppercase tracking-wide">{selectedLeave.userRole} &bull; {selectedLeave.department}</p>
                        </div>
                        <button
                          onClick={() => setSelectedLeave(null)}
                          className="p-1 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-500 font-bold text-xs"
                        >
                          &times; Close
                        </button>
                      </div>

                      {/* Info Panel Details */}
                      <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 border border-slate-200 rounded-xl text-xs">
                        <div>
                          <span className="block font-mono text-[9px] text-slate-400 uppercase">Leave Period</span>
                          <strong className="block font-mono text-slate-800 mt-0.5">{selectedLeave.startDate} to {selectedLeave.endDate}</strong>
                        </div>
                        <div>
                          <span className="block font-mono text-[9px] text-slate-400 uppercase">Request Code (Type)</span>
                          <span className={`inline-block px-2 py-0.5 rounded font-mono font-bold text-[9.5px] mt-0.5 ${
                            selectedLeave.leaveType === 'SICK' ? 'bg-red-100 text-red-700' :
                            selectedLeave.leaveType === 'EMERGENCY' ? 'bg-orange-100 text-orange-700' :
                            selectedLeave.leaveType === 'OFF_DAY' ? 'bg-amber-100 text-amber-700' :
                            'bg-blue-100 text-blue-700'
                          }`}>
                            {selectedLeave.leaveType}
                          </span>
                        </div>
                      </div>

                      {/* Reason context area */}
                      <div className="space-y-2">
                        <span className="block font-mono text-[9px] text-slate-450 uppercase tracking-wider font-bold">Statement of Reason / Cause</span>
                        <div className="p-4 bg-slate-50 border border-slate-150 rounded-xl text-slate-750 leading-relaxed text-xs italic">
                          "{selectedLeave.reason}"
                        </div>
                      </div>

                      {/* Supporting Document attachment logs (Downloads directly) */}
                      {selectedLeave.attachmentName && (
                        <div className="space-y-2">
                          <span className="block font-mono text-[9px] text-slate-450 uppercase tracking-wider font-bold">Attached Supporting Evidence</span>
                          <div className="p-3 bg-slate-50 border border-slate-150 rounded-xl flex items-center justify-between gap-4">
                            <div className="flex items-center gap-2 overflow-hidden min-w-0">
                              <FileText className="w-5 h-5 text-brand-gold shrink-0" />
                              <div className="overflow-hidden">
                                <span className="font-bold text-slate-750 block truncate text-xs">{selectedLeave.attachmentName}</span>
                                <span className="text-[9px] font-mono text-slate-400 block">Supporting File Document</span>
                              </div>
                            </div>
                            <a 
                              href={selectedLeave.attachmentUrl} 
                              download={selectedLeave.attachmentName}
                              className="px-2.5 py-1.5 bg-white border border-slate-200 hover:border-slate-350 text-slate-700 hover:text-brand-blue rounded text-[10.5px] font-mono font-bold shrink-0 transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download File
                            </a>
                          </div>
                        </div>
                      )}

                      {/* Feed back dialog or log history if approved */}
                      {selectedLeave.comments && (
                        <div className="space-y-2">
                          <span className="block font-mono text-[9px] text-slate-450 uppercase tracking-wider font-bold">HR/Head Administrator Feedback Remarks</span>
                          <p className="p-3.5 bg-sky-50 text-slate-750 text-xs border border-sky-100 rounded-xl font-mono leading-normal">
                            {selectedLeave.comments}
                          </p>
                        </div>
                      )}

                      {/* Management comments panel input if status is pending */}
                      {selectedLeave.status === 'PENDING' && (currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.MANAGING_PARTNER) && (
                        <div className="space-y-2 border-t border-slate-100 pt-4">
                          <span className="block font-mono text-[9px] text-slate-450 uppercase tracking-wider font-bold">Adjudication Advisory & Comments</span>
                          <textarea
                            value={leaveCommentText}
                            onChange={(e) => setLeaveCommentText(e.target.value)}
                            placeholder="Add legal backup tasks delegation records, medical certificate reception context or coverage notes here..."
                            rows={3}
                            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-brand-gold"
                          />
                        </div>
                      )}
                    </div>

                    {/* Operational controls at bottom */}
                    <div className="border-t border-slate-150 pt-4 mt-6">
                      {selectedLeave.status === 'PENDING' && (currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.MANAGING_PARTNER) ? (
                        <div className="flex gap-2.5">
                          <button
                            onClick={() => handleUpdateLeaveStatus(selectedLeave.id, 'APPROVED', leaveCommentText)}
                            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-mono font-bold uppercase rounded-lg text-xs tracking-wider cursor-pointer transition-colors shadow-sm"
                          >
                            Grant Leave Decree
                          </button>
                          <button
                            onClick={() => handleUpdateLeaveStatus(selectedLeave.id, 'REJECTED', leaveCommentText)}
                            className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-mono font-bold uppercase rounded-lg text-xs tracking-wider cursor-pointer transition-colors shadow-sm"
                          >
                            Reject Leave
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setSelectedLeave(null)}
                          className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-mono font-bold uppercase text-xs tracking-wider rounded-lg transition-colors cursor-pointer"
                        >
                          Return to Board
                        </button>
                      )}
                    </div>

                  </div>
                </div>
              )}

              {/* FILING LEAVE PETITION MODAL DIALOG CONTAINER */}
              {leaveModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto select-none font-sans">
                  <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-250 flex flex-col justify-between overflow-hidden">
                    
                    {/* Head */}
                    <div className="bg-slate-900 text-white p-5 flex justify-between items-center select-none">
                      <div>
                        <h4 className="font-display font-bold text-brand-gold text-base">File REST, Leave or Day-Off Petition</h4>
                        <p className="text-[10px] font-mono text-slate-400">File a petition for absence or emergency relief context to Senior Management.</p>
                      </div>
                      <button
                        onClick={() => setLeaveModalOpen(false)}
                        className="text-slate-400 hover:text-white font-bold text-lg cursor-pointer font-mono"
                      >
                        &times;
                      </button>
                    </div>

                    {/* Form body */}
                    <form onSubmit={handleCreateLeaveRequest} className="p-6 space-y-4 text-xs">
                      <div className="grid grid-cols-2 gap-4">
                        {/* Selector */}
                        <div className="space-y-1">
                          <label className="block text-slate-550 font-bold uppercase tracking-wider text-[9px] font-mono">Select Petition Type</label>
                          <select
                            value={newLeaveData.leaveType}
                            onChange={(e) => setNewLeaveData(prev => ({ ...prev, leaveType: e.target.value as LeaveType }))}
                            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-sans focus:outline-none focus:border-brand-gold"
                          >
                            <option value="ANNUAL">ANNUAL VACATION</option>
                            <option value="OFF_DAY">OFF-DAY REQUEST</option>
                            <option value="EMERGENCY">EMERGENCY LEAVE</option>
                            <option value="SICK">SICK LEAVE REPRIEVE</option>
                          </select>
                        </div>

                        {/* Supporting file upload */}
                        <div className="space-y-1">
                          <label className="block text-slate-550 font-bold uppercase tracking-wider text-[9px] font-mono">Upload Support File (Medical cert, death notification...)</label>
                          <div className="relative border border-dashed border-slate-300 rounded-lg py-1.5 px-3 bg-slate-50 hover:bg-slate-100 transition-colors flex items-center justify-center gap-1.5 cursor-pointer max-h-[36px] overflow-hidden">
                            <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                            <span className="text-[10px] text-slate-600 truncate max-w-[120px]">{newLeaveData.attachmentName || "Select document"}</span>
                            <input
                              type="file"
                              onChange={handleLeaveDocChange}
                              className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Date bounds */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="block text-slate-550 font-bold uppercase tracking-wider text-[9px] font-mono">Leave Start Date *</label>
                          <input
                            type="date"
                            required
                            value={newLeaveData.startDate}
                            onChange={(e) => setNewLeaveData(prev => ({ ...prev, startDate: e.target.value }))}
                            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-brand-gold"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="block text-slate-550 font-bold uppercase tracking-wider text-[9px] font-mono">Leave End Date *</label>
                          <input
                            type="date"
                            required
                            value={newLeaveData.endDate}
                            onChange={(e) => setNewLeaveData(prev => ({ ...prev, endDate: e.target.value }))}
                            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:border-brand-gold"
                          />
                        </div>
                      </div>

                      {/* Reason context */}
                      <div className="space-y-1">
                        <label className="block text-slate-550 font-bold uppercase tracking-wider text-[9px] font-mono">Reason context for administrative review *</label>
                        <textarea
                          required
                          value={newLeaveData.reason}
                          onChange={(e) => setNewLeaveData(prev => ({ ...prev, reason: e.target.value }))}
                          placeholder="Provide descriptive reason of absence context. E.g. Undergoing dentist clinical extraction appointment Milimani hospital..."
                          rows={4}
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-brand-gold line-clamp-4"
                        />
                      </div>

                      {/* Submission button */}
                      <div className="flex gap-2 items-center justify-end border-t border-slate-150 pt-4 uppercase text-[10px] font-mono tracking-tight select-none">
                        <button
                          type="button"
                          onClick={() => setLeaveModalOpen(false)}
                          className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-850 font-bold rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2.5 bg-brand-blue hover:bg-slate-800 text-brand-gold font-bold rounded-lg cursor-pointer"
                        >
                          Submit Petition
                        </button>
                      </div>
                    </form>

                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 9: SYSTEM CONFIG & WORKFLOW RULES ENGINE */}
          {activeTab === 'settings' && !isReceptionist && canModule('settings') && (
            <div className="space-y-6">
              {renderAdminStampAndSignatureCard()}
              <div className="grid lg:grid-cols-12 gap-6">

              {/* Left Column configurations (Col-6) */}
              <div className="lg:col-span-6 bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-6">
                <div>
                  <h3 className="font-display font-bold text-brand-blue mb-1">Kurumi Esendi Advocates Automative Rules Engine</h3>
                  <p className="text-xs text-slate-500">Autonomous workflow matrices associated with incoming legal cases.</p>
                </div>

                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Zap className="w-5 h-5 text-brand-gold animate-pulse" />
                      <h4 className="font-display font-extrabold text-brand-blue text-xs uppercase font-mono">Trigger Rule #1 (Litigation)</h4>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed mb-3">When a new litigation matter registers in the system, automatically dispatch:</p>
                    <ul className="text-xs space-y-1.5 text-slate-500 list-disc list-inside">
                      <li>Case precedent research & eKLR index assigned to <strong>Claire (Lawyer)</strong></li>
                      <li>Statement of Facts & primary affidavits review assigned to <strong>Kurumi Esendi (Admin & Advocate)</strong></li>
                      <li>Filing fee & retainer ledger preparation allocated to <strong>Macharia (Accountant)</strong></li>
                    </ul>
                  </div>

                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Zap className="w-5 h-5 text-brand-gold" />
                      <h4 className="font-display font-extrabold text-brand-blue text-xs uppercase font-mono">Trigger Rule #2 (Conveyancing)</h4>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed mb-3">When a new Kenyan conveyancing matter is registered on the system, automatically dispatch:</p>
                    <ul className="text-xs space-y-1.5 text-slate-500 list-disc list-inside">
                      <li>Ardhisasa / Ardhi House official search & LCB consent allocated to <strong>Claire (Lawyer)</strong></li>
                      <li>Stamp-duty & Advocates Remuneration Order fee note generated to <strong>Macharia (Accountant)</strong></li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Right Column configurations - User directory listing (Col-6) */}
              <div className="lg:col-span-6 bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                <div>
                  <h3 className="font-display font-bold text-brand-blue mb-1">Corporate Officer Directory</h3>
                  <p className="text-xs text-slate-500">Firm personnel with access keys to this ledger system.</p>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={settingsOfficerSearch}
                    onChange={(e) => setSettingsOfficerSearch(e.target.value)}
                    placeholder="Search officers by name, role, phone, or email..."
                    className="w-full pl-8 pr-7 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-brand-gold focus:bg-white"
                  />
                  {settingsOfficerSearch && (
                    <button
                      onClick={() => setSettingsOfficerSearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                  {(() => {
                    const oq = settingsOfficerSearch.trim().toLowerCase();
                    const filteredOfficers = users.filter(usr =>
                      !oq ||
                      usr.name.toLowerCase().includes(oq) ||
                      usr.role.toLowerCase().includes(oq) ||
                      formatRoleLabel(usr.role).toLowerCase().includes(oq) ||
                      (usr.email || "").toLowerCase().includes(oq) ||
                      (usr.phone || "").toLowerCase().includes(oq)
                    );
                    if (filteredOfficers.length === 0) {
                      return <p className="text-xs text-slate-400 italic text-center py-6">No officers match "{settingsOfficerSearch}".</p>;
                    }
                    return filteredOfficers.map(usr => (
                    <div key={usr.id} className="p-3 bg-stone-50 border border-stone-150 rounded-lg flex justify-between items-center text-xs">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-brand-blue text-brand-gold font-bold flex items-center justify-center font-sans tracking-tight">
                          {usr.name.split(" ").map(n => n[0]).join("")}
                        </div>
                        <div>
                          <strong className="block text-brand-blue font-bold">{usr.name}</strong>
                          <span className="text-[10px] text-slate-450 uppercase">{formatRoleLabel(usr.role)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 font-mono text-[10px]">
                        {usr.mfaEnabled ? (
                          <span className="px-2 py-0.5 bg-green-50 text-green-700 border border-green-200 rounded">
                            2FA ACTIVE
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-500 border border-slate-200 rounded">
                            STANDARD
                          </span>
                        )}
                        <span className="text-slate-400 font-mono">{usr.phone}</span>
                      </div>
                    </div>
                  ));
                  })()}
                </div>
              </div>

              </div>
              
              {/* Google Workspace Calendar Synchronization Portal */}
              {renderGoogleCalendarSyncSubsystem()}
              
            </div>
          )}

          {/* TAB 10: STAFF & ROLE MODULE ACCESS CONTROL */}
          {activeTab === 'staff' && currentUser.role === UserRole.SUPER_ADMIN && canModule('staff') && (
            <StaffAccessManager
              currentUser={currentUser}
              users={users}
              onUsersChanged={systemInitLoad}
              onPermissionsChange={setRolePermissions}
            />
          )}

        </main>
      </div>

      {/* ========================================== */}
      {/* DIALOG SHEET WIZARDS & MODALS COMPONENT CORE */}
      {/* ========================================== */}

      {/* 1. New litigation matter registry creation wizard popup */}
      {newCaseModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-350 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto animate-fade-in font-sans">
            <div className="p-5 border-b border-slate-200/80 bg-brand-blue text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                {activeTab === 'agreements' ? <FileSignature className="w-5 h-5 text-brand-gold" /> : <Scale className="w-5 h-5 text-brand-gold" />}
                <h3 className="font-display font-bold">{activeTab === 'agreements' ? "Register Agreement" : "Register Corporate Matter File"}</h3>
              </div>
              <button onClick={() => setNewCaseModal(false)} className="text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-500 uppercase tracking-wider text-[10px] font-semibold mb-1.5">
                    {activeTab === 'agreements' ? "Agreement Title" : "Matter Case Title"}
                  </label>
                  <input 
                    type="text"
                    value={newCaseData.title}
                    onChange={(e) => setNewCaseData({ ...newCaseData, title: e.target.value })}
                    placeholder={activeTab === 'agreements' ? "E.g., Joint Venture Agreement / Commercial Lease / NDA" : "E.g., Estate of Late Mutiso / Transfer of LR No. 209/4582 / ELRC Cause"}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 uppercase tracking-wider text-[10px] font-semibold mb-1.5">Client Full Identifiers</label>
                  <input 
                    type="text"
                    value={newCaseData.clientName}
                    onChange={(e) => setNewCaseData({ ...newCaseData, clientName: e.target.value })}
                    placeholder="Amani Agro Ltd / Wanjiku Njoroge"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-500 uppercase tracking-wider text-[10px] font-semibold mb-1.5">
                  {activeTab === 'agreements' ? "Agreement Scope / Key Terms" : "Brief facts / Contested Issues"}
                </label>
                <textarea 
                  value={newCaseData.description}
                  onChange={(e) => setNewCaseData({ ...newCaseData, description: e.target.value })}
                  placeholder={activeTab === 'agreements' ? "Summarize contract parties, deliverables, governing law (Cap 23), Stamp Duty, or execution terms..." : "Summarize material facts, Land Reference (LR) / Title details, Employment Act claims, Succession details, or statutory provisions..."}
                  rows={3}
                  className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-slate-500 uppercase tracking-wider text-[10px] font-semibold mb-1.5">
                    {activeTab === 'agreements' ? "Type of Agreement" : "Case Category Sector"}
                  </label>
                  {activeTab === 'agreements' ? (
                    <>
                      <input
                        type="text"
                        list="agreementTypeSuggestions"
                        value={newCaseData.agreementType}
                        onChange={(e) => setNewCaseData({ ...newCaseData, category: 'AGREEMENTS', agreementType: e.target.value })}
                        placeholder="Type kind of agreement (e.g. Lease, Sale, NDA, SLA)..."
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold focus:bg-white text-slate-800"
                      />
                      <datalist id="agreementTypeSuggestions">
                        <option value="Commercial Lease Agreement" />
                        <option value="Sale Agreement" />
                        <option value="Shareholders Agreement" />
                        <option value="Service Level Agreement (SLA)" />
                        <option value="Non-Disclosure Agreement (NDA)" />
                        <option value="Joint Venture Agreement" />
                        <option value="Employment Contract" />
                        <option value="Memorandum of Understanding (MoU)" />
                        <option value="Motor Vehicle Sale Agreement" />
                        <option value="Machinery Lease / Hire Agreement" />
                      </datalist>
                    </>
                  ) : (
                    <select 
                      value={newCaseData.category}
                      onChange={(e) => setNewCaseData({ ...newCaseData, category: e.target.value as Case['category'] })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold"
                    >
                      <option value="LITIGATION">Civil & Constitutional Litigation</option>
                      <option value="CONVEYANCING">Conveyancing & Land (Ardhi House / ELC)</option>
                      <option value="EMPLOYMENT">Employment & Labour (ELRC / Act 2007)</option>
                      <option value="FAMILY">Family & Succession (Cap 160 / Marriage Act)</option>
                      <option value="COMMERCIAL">Commercial & Corporate (Companies Act 2015)</option>
                      <option value="AGREEMENTS">Agreements & Contracts (Cap 23)</option>
                      <option value="CRIMINAL">Criminal / Anti-Corruption (Cap 63)</option>
                      <option value="INTELLECTUAL_PROPERTY">Intellectual Property (KIPI)</option>
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-slate-500 uppercase tracking-wider text-[10px] font-semibold mb-1.5">Matter Priority Escalation</label>
                  <select 
                    value={newCaseData.priority}
                    onChange={(e) => setNewCaseData({ ...newCaseData, priority: e.target.value as Case['priority'] })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold"
                  >
                    <option value="LOW">Routine (Low)</option>
                    <option value="MEDIUM">Standard (Medium)</option>
                    <option value="HIGH">Critical (High)</option>
                    <option value="URGENT">Emergency (Urgent)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-500 uppercase tracking-wider text-[10px] font-semibold mb-1.5">
                    Contested Capital value (KES) <span className="text-slate-400 font-normal normal-case">(Optional)</span>
                  </label>
                  <input 
                    type="number"
                    value={newCaseData.valueAmount}
                    onChange={(e) => setNewCaseData({ ...newCaseData, valueAmount: e.target.value })}
                    placeholder="Optional (leave blank if N/A)"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-500 uppercase tracking-wider text-[10px] font-semibold mb-1.5">Opposing / Counterparty Name</label>
                  <input 
                    type="text"
                    value={newCaseData.opposingParty}
                    onChange={(e) => setNewCaseData({ ...newCaseData, opposingParty: e.target.value })}
                    placeholder="E.g., KRA, Employer, Beneficiary, or Counterparty"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 uppercase tracking-wider text-[10px] font-semibold mb-1.5">
                    Presiding Judicial Bench venue <span className="text-slate-400 font-normal normal-case">(Optional)</span>
                  </label>
                  <input 
                    type="text"
                    value={newCaseData.courtName}
                    onChange={(e) => setNewCaseData({ ...newCaseData, courtName: e.target.value })}
                    placeholder="Optional — e.g., Milimani ELC, ELRC, Family Division"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded"
                  />
                </div>
              </div>

              <div className="p-3 bg-brand-gold/10 border border-brand-gold/20 rounded text-slate-700 text-xs leading-normal">
                <span className="font-bold flex items-center gap-1.5 mb-1 text-brand-blue uppercase font-mono tracking-wider">
                  <Zap className="w-4 h-4 text-brand-gold shrink-0" /> Autonomous Rules trigger pre-empt:
                </span>
                <p>Registering this folder will instantly launch trigger action parameters matching **{newCaseData.category}** rules, generating automated action requests for the Super Admin, Admin & Advocate, Lawyers, and Accounting.</p>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  onClick={() => setNewCaseModal(false)}
                  className="px-4 py-2 bg-slate-150 hover:bg-slate-200 text-slate-700 font-semibold rounded text-xs transition-colors"
                >
                  Discard wizard
                </button>
                <button 
                  onClick={handleCreateCase}
                  disabled={!newCaseData.title || !newCaseData.clientName}
                  className="px-5 py-2 bg-brand-blue hover:bg-brand-blue/90 border border-brand-gold/25 text-brand-gold font-bold rounded text-xs transition-colors"
                >
                  Confirm registration
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Request Signature Modal */}
      {requestSignatureDoc && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-[65] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden font-sans">
            <div className="px-5 py-4 bg-brand-blue text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Send className="w-4 h-4 text-brand-gold shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold truncate">Request Electronic Signature</h3>
                  <p className="text-[10px] text-slate-300 truncate">{requestSignatureDoc.name}</p>
                </div>
              </div>
              <button
                onClick={() => setRequestSignatureDoc(null)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1.5">Signee</label>
                <select
                  value={signatureSigneeId}
                  onChange={(e) => setSignatureSigneeId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-brand-blue outline-none focus:ring-2 focus:ring-brand-gold cursor-pointer"
                >
                  <option value="">Select a staff member...</option>
                  {users.filter(u => u.status === "ACTIVE").map(u => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {u.role.replace("_", " ")} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1.5">
                  Message to signee (optional)
                </label>
                <textarea
                  value={signatureRequestMessage}
                  onChange={(e) => setSignatureRequestMessage(e.target.value)}
                  rows={3}
                  placeholder="Please review and sign at your earliest convenience."
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-brand-gold resize-none"
                />
              </div>

              <div className="p-3 bg-sky-50 border border-sky-200 rounded-lg text-[11px] text-sky-900 leading-relaxed">
                The signee will receive an in-app notification and a direct signing link. They must sign in with their own staff credentials before they can sign.
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setRequestSignatureDoc(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSendSignatureRequest}
                  disabled={!signatureSigneeId || requestSignatureBusy}
                  className="px-4 py-2 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold font-bold rounded text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {requestSignatureBusy ? "Sending..." : "Send Signature Request"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Document Viewer & Super Admin Signing Studio */}
      {viewingDoc && (
        <DocumentSignerModal
          key={`${viewingDoc.id}-${signatureRequestForSigning?.id || "direct"}`}
          doc={viewingDoc}
          currentUser={currentUser}
          firmSettings={firmSettings}
          onUpdateFirmSettings={handleUpdateFirmSettings}
          initialSigningMode={viewingDocSigningMode}
          signatureRequest={signatureRequestForSigning}
          onSignatureRequestSigned={(updatedDoc, request) => {
            setViewingDoc(updatedDoc);
            setDocuments(prev => prev.map(d => (d.id === updatedDoc.id ? updatedDoc : d)));
            setSignatureRequestForSigning(null);
            showDocNotice("success", `Your signature was submitted for "${updatedDoc.name}" (${request.status}).`);
            systemInitLoad();
          }}
          onClose={() => {
            setViewingDoc(null);
            setViewingDocSigningMode(false);
            setSignatureRequestForSigning(null);
          }}
          onSaved={(updatedDoc) => {
            setViewingDoc(updatedDoc);
            setDocuments(prev => prev.map(d => (d.id === updatedDoc.id ? updatedDoc : d)));
            showDocNotice("success", `Signature and stamp placements saved onto "${updatedDoc.name}".`);
            systemInitLoad();
          }}
          onLogDownload={handleLogDownload}
          formatDocSize={formatDocSize}
          getDocCategoryLabel={(cat) => getDocCategoryMeta(cat).label}
          decodeTextDataUrl={decodeTextDataUrl}
          generateMockDocText={generateMockDocText}
        />
      )}

      {/* 2. Upload Document modal */}
      {newDocModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className={`bg-white rounded-xl shadow-2xl ${activeTab === 'agreements' ? 'max-w-2xl' : 'max-w-lg'} w-full animate-fade-in font-sans overflow-hidden`}>
            <div className="p-5 border-b border-slate-200 bg-brand-blue text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-brand-gold" />
                <div>
                  <h3 className="font-display font-bold text-sm">{activeTab === 'agreements' ? "Upload Agreement File" : "Upload Document to Vault"}</h3>
                  <p className="text-[10.5px] text-slate-300">
                    {activeTab === 'agreements'
                      ? "Attach an agreement file, specify or type the agreement details, and optionally link it to a registered agreement."
                      : "Attach a file, set its category, and optionally link it to a case."}
                  </p>
                </div>
              </div>
              <button onClick={resetUploadModal} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
              {docUploadError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg flex items-center gap-2 font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{docUploadError}</span>
                </div>
              )}

              {/* Step 1: Drag & Drop File Selector */}
              <div className="space-y-1.5">
                <label className="block text-slate-600 uppercase text-[10.5px] font-semibold">1. Select File</label>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDocDragActive(true);
                  }}
                  onDragLeave={() => setDocDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDocDragActive(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleSelectVaultFile(file);
                  }}
                  className={`relative border-2 border-dashed p-5 rounded-xl text-center flex flex-col items-center justify-center transition-colors ${
                    docDragActive
                      ? "border-brand-gold bg-amber-50/70"
                      : selectedUploadFile
                      ? "border-emerald-300 bg-emerald-50/40"
                      : "border-slate-300 bg-slate-50 hover:bg-slate-100"
                  }`}
                >
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.csv,.png,.jpg,.jpeg,.svg"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleSelectVaultFile(file);
                    }}
                  />
                  {selectedUploadFile ? (
                    <>
                      <CheckCircle2 className="w-7 h-7 text-emerald-600 mb-1.5" />
                      <span className="text-xs font-bold text-brand-blue truncate max-w-full block">
                        {selectedUploadFile.name}
                      </span>
                      <span className="text-[10.5px] text-emerald-700 block mt-0.5">
                        {formatDocSize(selectedUploadFile.size)} • File attached and ready
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedUploadFile(null);
                          setUploadFileBase64("");
                        }}
                        className="mt-2 relative z-10 px-2.5 py-1 bg-white border border-slate-200 rounded text-[10.5px] font-semibold text-slate-600 hover:text-rose-600 cursor-pointer"
                      >
                        Remove file
                      </button>
                    </>
                  ) : (
                    <>
                      <Upload className="w-7 h-7 text-brand-gold mb-1.5" />
                      <span className="text-xs font-bold text-brand-blue">
                        Click to browse or drag & drop a file here
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Supports PDF, DOCX, TXT, CSV, PNG, JPG, SVG
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Step 2: Document / Agreement Title (& Client Name when uploading an Agreement) */}
              {activeTab === 'agreements' ? (
                <>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">
                        2. Agreement Title <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={newDocFile.name}
                        onChange={(e) => {
                          setDocUploadError("");
                          setNewDocFile({ ...newDocFile, name: e.target.value });
                        }}
                        placeholder="E.g., Joint Venture Agreement / Commercial Lease / NDA"
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">Client Full Identifiers</label>
                      <input
                        type="text"
                        value={newDocFile.clientName}
                        onChange={(e) => setNewDocFile({ ...newDocFile, clientName: e.target.value })}
                        placeholder="Amani Agro Ltd / Wanjiku Njoroge"
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">Agreement Scope / Key Terms</label>
                    <textarea
                      value={newDocFile.description}
                      onChange={(e) => setNewDocFile({ ...newDocFile, description: e.target.value })}
                      placeholder="Summarize contract parties, deliverables, governing law (Cap 23), Stamp Duty, or execution terms..."
                      rows={2}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold focus:bg-white"
                    />
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">Type of Agreement</label>
                      <input
                        type="text"
                        list="uploadAgreementTypeSuggestions"
                        value={newDocFile.agreementType}
                        onChange={(e) => setNewDocFile({ ...newDocFile, agreementType: e.target.value })}
                        placeholder="Select or type agreement type..."
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold focus:bg-white text-slate-800"
                      />
                      <datalist id="uploadAgreementTypeSuggestions">
                        <option value="Commercial Lease Agreement" />
                        <option value="Sale Agreement" />
                        <option value="Shareholders Agreement" />
                        <option value="Service Level Agreement (SLA)" />
                        <option value="Non-Disclosure Agreement (NDA)" />
                        <option value="Joint Venture Agreement" />
                        <option value="Employment Contract" />
                        <option value="Memorandum of Understanding (MoU)" />
                        <option value="Motor Vehicle Sale Agreement" />
                        <option value="Machinery Lease / Hire Agreement" />
                      </datalist>
                    </div>

                    <div>
                      <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">Priority Escalation</label>
                      <select
                        value={newDocFile.priority}
                        onChange={(e) => setNewDocFile({ ...newDocFile, priority: e.target.value as Case['priority'] })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold"
                      >
                        <option value="LOW">Routine (Low)</option>
                        <option value="MEDIUM">Standard (Medium)</option>
                        <option value="HIGH">Critical (High)</option>
                        <option value="URGENT">Emergency (Urgent)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">
                        Capital Value (KES) <span className="text-slate-400 font-normal normal-case">(Opt.)</span>
                      </label>
                      <input
                        type="number"
                        value={newDocFile.valueAmount}
                        onChange={(e) => setNewDocFile({ ...newDocFile, valueAmount: e.target.value })}
                        placeholder="Optional (N/A)"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">Opposing / Counterparty Name</label>
                      <input
                        type="text"
                        value={newDocFile.opposingParty}
                        onChange={(e) => setNewDocFile({ ...newDocFile, opposingParty: e.target.value })}
                        placeholder="E.g., Landlord, Vendor, Partner, or Counterparty"
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">
                        Presiding Judicial Bench Venue <span className="text-slate-400 font-normal normal-case">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={newDocFile.courtName}
                        onChange={(e) => setNewDocFile({ ...newDocFile, courtName: e.target.value })}
                        placeholder="Optional — e.g., Milimani Commercial, Arbitration"
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold focus:bg-white"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">
                    2. Document Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newDocFile.name}
                    onChange={(e) => {
                      setDocUploadError("");
                      setNewDocFile({ ...newDocFile, name: e.target.value });
                    }}
                    placeholder="e.g. Appeal_Exhibits_VAT.pdf"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold focus:bg-white"
                  />
                </div>
              )}

              {/* Step 3: Category & Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">3. Document Category</label>
                  <select
                    value={newDocFile.category}
                    onChange={(e) => setNewDocFile({ ...newDocFile, category: e.target.value as Document['category'] })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold"
                  >
                    {getSortedVaultCategories().map((key) => (
                      <option key={key} value={key}>{VAULT_CATEGORY_META[key].label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">Tags (comma-separated)</label>
                  <input
                    type="text"
                    value={newDocFile.tags}
                    onChange={(e) => setNewDocFile({ ...newDocFile, tags: e.target.value })}
                    placeholder={activeTab === 'agreements' ? "e.g. Lease, Cap 23, Executed" : "e.g. Tax, Appeal, VAT"}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold focus:bg-white"
                  />
                </div>
              </div>

              {/* Step 4: Link Case / Agreement */}
              <div>
                <label className="block text-slate-600 uppercase text-[10.5px] font-semibold mb-1">
                  {activeTab === 'agreements' ? "4. Link to Agreement (Optional)" : "4. Link to Case / Matter (Optional)"}
                </label>
                <select
                  value={newDocFile.caseId}
                  onChange={(e) => setNewDocFile({ ...newDocFile, caseId: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-gold"
                >
                  <option value="">
                    {activeTab === 'agreements'
                      ? "General Agreement Record (No specific agreement)"
                      : "General Firm Record (No specific case)"}
                  </option>
                  {(activeTab === 'agreements' ? cases.filter(c => c.category === 'AGREEMENTS') : cases).map(c => (
                    <option key={c.id} value={c.id}>{c.caseNumber} — {c.title}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  onClick={resetUploadModal}
                  disabled={docUploading}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUploadDoc}
                  disabled={docUploading || !newDocFile.name.trim()}
                  className="px-5 py-2 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold border border-brand-gold/30 font-bold rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {docUploading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload to Vault</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. New Invoice wizards modal popup */}
      {newInvoiceModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full animate-fade-in font-sans">
            <div className="p-5 border-b border-slate-200 bg-brand-blue text-white flex justify-between items-center">
              <h3 className="font-display font-bold">Draft Legal Retainer statement</h3>
              <button onClick={() => setNewInvoiceModal(false)} className="text-slate-350 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-500 uppercase mb-1 font-semibold">Payee client selection</label>
                <select 
                  value={newInvoiceData.clientId}
                  onChange={(e) => {
                    const matchedUser = users.find(u => u.id === e.target.value);
                    const matchedClient = clients.find(c => c.id === e.target.value);
                    setNewInvoiceData({ 
                      ...newInvoiceData, 
                      clientId: e.target.value,
                      clientName: matchedUser ? matchedUser.name : (matchedClient ? matchedClient.name : "Amani Agro Ltd")
                    });
                  }}
                  className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded text-slate-700"
                >
                  <optgroup label="Client Portal Accounts">
                    {users.filter(u => u.role === UserRole.CLIENT).map(usr => (
                      <option key={usr.id} value={usr.id}>{usr.name} ({usr.email})</option>
                    ))}
                  </optgroup>
                  {clients.length > 0 && (
                    <optgroup label="Enrolled Clients">
                      {clients.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.clientType === "INDIVIDUAL" ? "Individual" : "Organization"}{c.email ? ` • ${c.email}` : ""})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-slate-500 uppercase mb-1 font-semibold">Billing Narrative item</label>
                <input 
                  type="text"
                  value={newInvoiceData.lineItemDesc}
                  onChange={(e) => setNewInvoiceData({ ...newInvoiceData, lineItemDesc: e.target.value })}
                  placeholder="Conveyancing search physical fees"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 uppercase mb-1 font-semibold">Total Rates (KES)</label>
                  <input 
                    type="number"
                    value={newInvoiceData.lineItemRate}
                    onChange={(e) => setNewInvoiceData({ ...newInvoiceData, lineItemRate: Number(e.target.value) })}
                    placeholder="250000"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 uppercase mb-1 font-semibold">Tax Bracket Allocation</label>
                  <div className="p-2.5 bg-slate-100 border border-slate-200 text-slate-500 font-mono text-[11px] rounded text-center">
                    +16% VAT Standard
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-500 uppercase mb-1 font-semibold">Firm bank routing notes</label>
                <input 
                  type="text"
                  value={newInvoiceData.notes}
                  onChange={(e) => setNewInvoiceData({ ...newInvoiceData, notes: e.target.value })}
                  placeholder="Kenya Commercial Bank Corporate routing No..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-4">
                <button 
                  onClick={() => setNewInvoiceModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded text-slate-650"
                >
                  Discard draft
                </button>
                <button 
                  onClick={handleCreateInvoice}
                  className="px-5 py-2 bg-brand-blue text-brand-gold border border-brand-gold/30 font-bold rounded"
                >
                  Publish & Mail Payee
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Schedule / Edit Advocate Engagement Modal */}
      {newEventModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full animate-fade-in font-sans overflow-hidden">
            <div className="p-5 border-b border-slate-200 bg-brand-blue text-white flex justify-between items-center">
              <div>
                <span className="text-[9.5px] font-mono uppercase tracking-widest text-brand-gold block">
                  Kurumi Esendi • My Calendar
                </span>
                <h3 className="font-display font-bold text-sm">
                  {editingEventId ? "Reschedule / Update Engagement" : "Schedule Advocate Engagement"}
                </h3>
              </div>
              <button
                onClick={() => {
                  setNewEventModal(false);
                  setEditingEventId(null);
                }}
                className="text-slate-350 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-600 uppercase mb-1 font-semibold">Engagement Category *</label>
                <select 
                  value={newEventData.type}
                  onChange={(e) => setNewEventData({ ...newEventData, type: e.target.value as CalendarEvent['type'] })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold"
                >
                  <option value="CLIENT_MEETING">Client Schedule / Consultation</option>
                  <option value="OFFICE_ACTIVITY">Office Activity / Deliverable</option>
                  <option value="INTERNAL_MEETING">Chambers / Staff Meeting</option>
                  <option value="EXTERNAL_ENGAGEMENT">External Engagement / Briefing</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 uppercase mb-1 font-semibold">Engagement Title *</label>
                <input 
                  type="text"
                  value={newEventData.title}
                  onChange={(e) => setNewEventData({ ...newEventData, title: e.target.value })}
                  placeholder="e.g. Client Consultation — Digital Moran Agency"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-slate-600 uppercase mb-1 font-semibold font-mono text-[10px]">Date</label>
                  <input 
                    type="date"
                    value={newEventData.date}
                    onChange={(e) => setNewEventData({ ...newEventData, date: e.target.value })}
                    className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 uppercase mb-1 font-semibold font-mono text-[10px]">Start Time</label>
                  <input 
                    type="time"
                    value={newEventData.startTime}
                    onChange={(e) => setNewEventData({ ...newEventData, startTime: e.target.value })}
                    className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 uppercase mb-1 font-semibold font-mono text-[10px]">End Time</label>
                  <input 
                    type="time"
                    value={newEventData.endTime}
                    onChange={(e) => setNewEventData({ ...newEventData, endTime: e.target.value })}
                    className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 uppercase mb-1 font-semibold">Client Name (Optional)</label>
                  <input
                    type="text"
                    list="enrolledClientsDatalist"
                    value={newEventData.clientName}
                    onChange={(e) => setNewEventData({ ...newEventData, clientName: e.target.value })}
                    placeholder="Select or type client..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                  <datalist id="enrolledClientsDatalist">
                    {clients.map(c => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-slate-600 uppercase mb-1 font-semibold">Meeting Venue *</label>
                  <select
                    value={
                      (newEventData.location === "Advocate's Meeting" || newEventData.location === "Claire's Office" || newEventData.location === "Boardroom")
                        ? newEventData.location
                        : "Advocate's Meeting"
                    }
                    onChange={(e) => setNewEventData({ ...newEventData, location: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold"
                  >
                    <option value="Advocate's Meeting">Advocate&apos;s Meeting</option>
                    <option value="Claire's Office">Claire&apos;s Office</option>
                    <option value="Boardroom">Boardroom</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 uppercase mb-1 font-semibold">Related Matter / Agreement (Optional)</label>
                <select 
                  value={newEventData.caseId}
                  onChange={(e) => setNewEventData({ ...newEventData, caseId: e.target.value })}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="">General Office / No Linked File</option>
                  {cases.map(c => (
                    <option key={c.id} value={c.id}>{c.caseNumber} - {c.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-600 uppercase mb-1 font-semibold">Agenda / Activity Notes</label>
                <textarea
                  rows={2}
                  value={newEventData.description}
                  onChange={(e) => setNewEventData({ ...newEventData, description: e.target.value })}
                  placeholder="Write agenda points, office preparation notes, or client instructions..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg leading-relaxed"
                />
              </div>

              {currentUser && currentUser.role !== UserRole.SUPER_ADMIN && currentUser.id !== 'usr_admin' && (
                <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-[11px] text-red-800 flex items-start gap-2">
                  <Bell className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>
                    Saving this slot will push a <strong>blinking red notification</strong> to the top of <strong>Kurumi Esendi&apos;s</strong> phone &amp; screen showing the exact date, day, time, and activity details.
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button 
                  onClick={() => {
                    setNewEventModal(false);
                    setEditingEventId(null);
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-650 cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleBookEvent}
                  className="px-5 py-2 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold border border-brand-gold/30 font-bold rounded-lg cursor-pointer"
                >
                  {editingEventId ? "Save Changes" : "Save to My Calendar"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Selected Memo overlay reader and tracker */}
      {selectedMemo && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full animate-fade-in font-sans overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-200 bg-brand-blue text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-brand-gold" />
                <div>
                  <h3 className="font-display font-bold text-sm">Internal Communication Detail</h3>
                  <span className="text-[10px] text-brand-gold-light uppercase tracking-wider font-mono">ID: {selectedMemo.id}</span>
                </div>
              </div>
              <button onClick={() => setSelectedMemo(null)} className="text-slate-350 hover:text-white cursor-pointer border-0 bg-transparent">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto text-xs flex-1">
              {/* Priority & Meta badging */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div className="flex gap-2 items-center">
                  <span className={`px-2.5 py-0.5 rounded text-[9px] uppercase font-mono font-bold border ${
                    selectedMemo.priority === 'URGENT' 
                      ? 'bg-red-100 border-red-300 text-red-700 animate-pulse'
                      : selectedMemo.priority === 'HIGH'
                      ? 'bg-amber-100 border-brand-gold/30 text-brand-blue'
                      : selectedMemo.priority === 'NORMAL'
                      ? 'bg-blue-100 border-blue-300 text-blue-700'
                      : 'bg-emerald-100 border-emerald-300 text-emerald-700'
                  }`}>
                    {selectedMemo.priority} PRIORITY
                  </span>
                  <span className="bg-slate-200 border border-slate-300 px-2 py-0.5 rounded text-[9px] font-mono uppercase">
                    TYPE: {selectedMemo.type.replace("_", " ")}
                  </span>
                </div>
                <div className="text-slate-500 font-mono text-[10px] text-right">
                  <p>Published: {new Date(selectedMemo.createdAt).toLocaleString()}</p>
                  {selectedMemo.scheduledFor && <p className="text-amber-650">Release: {new Date(selectedMemo.scheduledFor).toLocaleString()}</p>}
                </div>
              </div>

              {/* Title & Author */}
              <div>
                <h2 className="text-lg font-bold text-brand-blue leading-snug">{selectedMemo.title}</h2>
                <p className="text-[10px] text-slate-505 mt-1 uppercase tracking-tight">
                  Dispatched by <strong className="text-slate-705">{selectedMemo.senderName}</strong> ({selectedMemo.senderRole?.replace("_", " ")}) &bull; Target: {selectedMemo.targetDepartment} Department
                </p>
              </div>

              {/* Memo Main Body Content */}
              <div className="p-4 bg-slate-50/50 border border-slate-150 rounded-xl text-slate-800 text-sm leading-relaxed whitespace-pre-wrap font-sans">
                {selectedMemo.content}
              </div>

              {/* Attachments Section */}
              {selectedMemo.attachments && selectedMemo.attachments.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <h4 className="font-mono text-[10px] uppercase text-slate-500 font-bold">Attached Circular Documents ({selectedMemo.attachments.length})</h4>
                  <div className="space-y-1.5">
                    {selectedMemo.attachments.map((att: any, i: number) => (
                      <a 
                        key={i} 
                        href={att.contentUrl} 
                        download={att.name}
                        onClick={() => {
                          fetch('/api/audit', {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                              'x-user-id': currentUser?.id || 'usr_anonymous'
                            },
                            body: JSON.stringify({
                              action: 'CIRCULAR_DOWNLOAD',
                              module: 'SETTINGS',
                              details: `User ${currentUser?.name || 'Staff'} downloaded attached document "${att.name}" from Memo "${selectedMemo.title}"`
                            })
                          }).catch(() => {});
                        }}
                        className="flex items-center gap-2 p-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-brand-blue hover:text-brand-blue-dark transition-all"
                      >
                        <FileText className="w-4 h-4 text-brand-gold shrink-0" />
                        <span className="font-mono text-xs hover:underline flex-1 truncate">{att.name}</span>
                        <Download className="w-4 h-4 text-slate-400 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Electronic delivery receipt warning */}
              <div className="p-2 bg-emerald-50 border border-emerald-250 rounded text-emerald-800 text-[10px] uppercase font-mono tracking-tight flex items-center gap-1.5 leading-none">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Electronic view receipt securely registered and locked for audit-trail validation.</span>
              </div>

              {/* View Receipts tracker block for Super Admin & managing partner */}
              {(currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.MANAGING_PARTNER) && (
                <div className="space-y-2 border-t border-slate-150 pt-3 font-sans">
                  <div className="flex justify-between items-center">
                    <h4 className="font-mono text-[10px] uppercase text-slate-500 font-bold">Management audit panel: Read Receipts Tracker</h4>
                    <span className="text-[10px] font-mono bg-blue-100 border border-blue-200 px-1.5 py-0.5 rounded text-blue-705">Views: {selectedMemo.views?.length || 0}</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg overflow-y-auto max-h-[140px] p-2 divide-y divide-slate-100 text-[11px]">
                    {(!selectedMemo.views || selectedMemo.views.length === 0) ? (
                      <p className="p-3 text-center text-slate-400 italic">No views recorded yet.</p>
                    ) : (
                      selectedMemo.views.map((v: any, index: number) => (
                        <div key={index} className="py-2 px-1 flex justify-between items-center text-xs">
                          <span className="font-bold text-slate-700">{v.userName}</span>
                          <span className="font-mono text-slate-450">{new Date(v.viewedAt).toLocaleDateString()} &bull; {new Date(v.viewedAt).toLocaleTimeString()}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-150 bg-slate-50 flex justify-between items-center shrink-0">
              {/* Senior management withdraw capability */}
              {(currentUser.role === UserRole.SUPER_ADMIN || currentUser.role === UserRole.MANAGING_PARTNER) ? (
                <button 
                  onClick={() => handleDeleteMemo(selectedMemo.id)}
                  className="px-3 py-1.5 bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 rounded text-xs font-bold transition-all flex items-center justify-center gap-1.5 uppercase font-mono cursor-pointer"
                >
                  Withdraw Notice
                </button>
              ) : (
                <div />
              )}
              <button 
                onClick={() => setSelectedMemo(null)}
                className="px-4 py-2 bg-brand-blue hover:bg-brand-blue/90 border border-brand-gold/15 text-brand-gold hover:text-white rounded-lg text-xs font-bold transition-all uppercase font-mono cursor-pointer"
              >
                Close Memo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Memo/Announcement Broadcasting modal wizard */}
      {memoCreateModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 font-sans">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full animate-fade-in overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-200 bg-brand-blue text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-brand-gold" />
                <h3 className="font-display font-bold">Broadcast Internal Communication</h3>
              </div>
              <button onClick={() => setMemoCreateModal(false)} className="text-slate-350 hover:text-white cursor-pointer border-0 bg-transparent">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMemo} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-500 uppercase mb-1.5 font-mono font-bold tracking-tight">Classification Type</label>
                  <select 
                    value={newMemoData.type}
                    onChange={(e) => setNewMemoData({ ...newMemoData, type: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold text-xs font-sans"
                  >
                    <option value="MEMO">Official Circular / Memo</option>
                    <option value="ANNOUNCEMENT">Pinboard Announcement</option>
                    <option value="URGENT_NOTICE">Urgent alert announcement</option>
                    <option value="GENERAL_COMM">General staff notice</option>
                    <option value="DEPARTMENT_SPECIFIC">Department Target specific</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-500 uppercase mb-1.5 font-mono font-bold tracking-tight">Priority Escalation</label>
                  <select 
                    value={newMemoData.priority}
                    onChange={(e) => setNewMemoData({ ...newMemoData, priority: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold text-xs font-sans"
                  >
                    <option value="NORMAL">Normal (Informative)</option>
                    <option value="INFORMATIONAL">Informational (Low Notice)</option>
                    <option value="HIGH">High (Action Required)</option>
                    <option value="URGENT">Urgent (Immediate review)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-500 uppercase mb-1.5 font-mono font-bold tracking-tight text-xs">Title directive</label>
                <input 
                  type="text"
                  required
                  value={newMemoData.title}
                  onChange={(e) => setNewMemoData({ ...newMemoData, title: e.target.value })}
                  placeholder="e.g. Mandatory system update regarding tax bracket filing changes..."
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold text-xs font-sans"
                />
              </div>

              <div>
                <label className="block text-slate-500 uppercase mb-1.5 font-mono font-bold tracking-tight text-xs">Circular Body / Payload</label>
                <textarea 
                  required
                  rows={5}
                  value={newMemoData.content}
                  onChange={(e) => setNewMemoData({ ...newMemoData, content: e.target.value })}
                  placeholder="Type official communication payload text. Markdown formatting and line breaks are fully supported."
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold text-xs leading-relaxed font-sans"
                />
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-500 uppercase mb-1.5 font-mono font-bold tracking-tight">Target Department</label>
                  <select 
                    value={newMemoData.targetDepartment}
                    onChange={(e) => setNewMemoData({ ...newMemoData, targetDepartment: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold text-xs font-sans"
                  >
                    <option value="ALL">All Departments (Firmwide)</option>
                    <option value="Litigation">Litigation Department</option>
                    <option value="Conveyancing">Conveyancing Department</option>
                    <option value="Commercial">Commercial Department</option>
                    <option value="Finance">Finance Department</option>
                    <option value="Clerks">Clerical & Registry</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-500 uppercase mb-1.5 font-mono font-bold tracking-tight">Scheduled Publication (Optional)</label>
                  <input 
                    type="datetime-local"
                    value={newMemoData.scheduledFor}
                    onChange={(e) => setNewMemoData({ ...newMemoData, scheduledFor: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-brand-gold font-mono text-[11px]"
                  />
                </div>
              </div>

              {/* Pin Option */}
              <div className="flex items-center gap-2 py-1 select-none">
                <input 
                  type="checkbox"
                  id="isPinned"
                  checked={newMemoData.isPinned}
                  onChange={(e) => setNewMemoData({ ...newMemoData, isPinned: e.target.checked })}
                  className="w-4 h-4 border border-slate-350 rounded text-brand-blue focus:ring-0 cursor-pointer"
                />
                <label htmlFor="isPinned" className="text-slate-650 cursor-pointer font-semibold uppercase font-mono tracking-tight text-[10px]">
                  Pin this announcement prominently at top board
                </label>
              </div>

              {/* Attachment Input */}
              <div className="border border-dashed border-slate-200 rounded-lg p-4 bg-slate-50 space-y-3 font-sans text-xs">
                <span className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Affix Circular files & Attachment papers</span>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[9px] text-slate-400 mb-1">Attachment Label</label>
                    <input 
                      type="text"
                      value={memoAttachmentName}
                      onChange={(e) => setMemoAttachmentName(e.target.value)}
                      placeholder="e.g. schedule_circular.pdf"
                      className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded text-[11px] font-sans"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-400 mb-1">Attach File</label>
                    <input 
                      type="file"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setMemoAttachmentName(file.name);
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            setMemoAttachmentBase64(reader.result as string);
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                      className="w-full text-[10px] text-slate-500 file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-[10px] file:font-semibold file:bg-brand-blue file:text-brand-gold cursor-pointer font-sans"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button"
                  onClick={() => setMemoCreateModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-605 rounded text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-5 py-2 bg-brand-blue text-brand-gold border border-brand-gold/30 font-bold rounded text-xs hover:text-white transition-all shadow-md cursor-pointer"
                >
                  Publish & Broadcast Matrix
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Client Document Bank Modal */}
      {newClientModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-[65] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto font-sans">
            <div className="p-4 border-b border-slate-200 bg-brand-blue text-white flex justify-between items-center rounded-t-xl">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-brand-gold" />
                <div>
                  <span className="text-[10px] text-brand-gold uppercase tracking-wider font-mono block">Client Repository</span>
                  <h4 className="text-sm font-bold">Add Separate Client Document Bank</h4>
                </div>
              </div>
              <button onClick={() => setNewClientModal(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClient} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Client / Organization Name *</label>
                <input
                  type="text"
                  required
                  value={newClientForm.name}
                  onChange={(e) => setNewClientForm({ ...newClientForm, name: e.target.value })}
                  placeholder="e.g. Digital Moran Agency or Beatrice Mutiso"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Client Category</label>
                  <select
                    value={newClientForm.clientType}
                    onChange={(e) => setNewClientForm({ ...newClientForm, clientType: e.target.value as ClientProfile['clientType'] })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                  >
                    <option value="CORPORATE">Corporate / Agency</option>
                    <option value="SME">SME / Business</option>
                    <option value="INDIVIDUAL">Individual Client</option>
                    <option value="TRUST">Trust / Estate</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reg No. / National ID</label>
                  <input
                    type="text"
                    value={newClientForm.registrationOrIdNumber}
                    onChange={(e) => setNewClientForm({ ...newClientForm, registrationOrIdNumber: e.target.value })}
                    placeholder="e.g. PVT-2021-88412 or 29481022"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">KRA PIN</label>
                  <input
                    type="text"
                    value={newClientForm.kraPin}
                    onChange={(e) => setNewClientForm({ ...newClientForm, kraPin: e.target.value })}
                    placeholder="e.g. P051948271Q"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={newClientForm.contactPerson}
                    onChange={(e) => setNewClientForm({ ...newClientForm, contactPerson: e.target.value })}
                    placeholder="e.g. Samuel Moran"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={newClientForm.phone}
                    onChange={(e) => setNewClientForm({ ...newClientForm, phone: e.target.value })}
                    placeholder="e.g. +254 722 418 900"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={newClientForm.email}
                    onChange={(e) => setNewClientForm({ ...newClientForm, email: e.target.value })}
                    placeholder="e.g. legal@digitalmoran.co.ke"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Physical Address</label>
                <input
                  type="text"
                  value={newClientForm.physicalAddress}
                  onChange={(e) => setNewClientForm({ ...newClientForm, physicalAddress: e.target.value })}
                  placeholder="e.g. Westlands Business Park, 4th Floor, Nairobi"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={newClientForm.notes}
                  onChange={(e) => setNewClientForm({ ...newClientForm, notes: e.target.value })}
                  placeholder="Optional retention or compliance instructions..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setNewClientModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold font-bold rounded-lg shadow-sm cursor-pointer"
                >
                  Create Client Bank
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Document to Client Bank Modal */}
      {clientDocUploadModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-[65] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto font-sans">
            <div className="p-4 border-b border-slate-200 bg-brand-blue text-white flex justify-between items-center rounded-t-xl">
              <div className="flex items-center gap-2">
                <Upload className="w-5 h-5 text-brand-gold" />
                <div>
                  <span className="text-[10px] text-brand-gold uppercase tracking-wider font-mono block">Client KYC &amp; Asset Archive</span>
                  <h4 className="text-sm font-bold">Upload Document to Client Bank</h4>
                </div>
              </div>
              <button onClick={resetClientDocUploadModal} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadClientDoc} className="p-5 space-y-4 text-xs">
              {clientDocError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{clientDocError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Client Bank *</label>
                <select
                  value={newClientDocForm.clientId}
                  onChange={(e) => setNewClientDocForm({ ...newClientDocForm, clientId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none bg-white"
                >
                  <option value="">-- Select Client Document Bank --</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.clientType})</option>
                  ))}
                </select>
              </div>

              {/* File Picker / Dropzone */}
              <div
                onDragOver={(e) => { e.preventDefault(); setClientDocDragActive(true); }}
                onDragLeave={() => setClientDocDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setClientDocDragActive(false);
                  const droppedFile = e.dataTransfer.files?.[0];
                  if (droppedFile) handleSelectClientDocFile(droppedFile);
                }}
                className={`border-2 border-dashed rounded-xl p-4 text-center transition-colors ${
                  clientDocDragActive ? "border-brand-gold bg-brand-gold/5" : "border-slate-200 bg-slate-50"
                }`}
              >
                <Upload className="w-6 h-6 text-brand-gold mx-auto mb-1.5" />
                {clientDocFile ? (
                  <div className="space-y-1">
                    <p className="font-bold text-brand-blue text-xs">{clientDocFile.name}</p>
                    <p className="text-[11px] text-slate-500">{formatDocSize(clientDocFile.size)}</p>
                  </div>
                ) : (
                  <p className="text-slate-600 text-xs">
                    Drag &amp; drop a PDF, image, or Word scan here, or choose a file below
                  </p>
                )}
                <label className="mt-2.5 inline-block px-3.5 py-1.5 bg-brand-blue text-brand-gold font-semibold rounded-lg text-[11px] cursor-pointer">
                  <span>{clientDocFile ? "Change File" : "Browse File"}</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleSelectClientDocFile(f);
                    }}
                  />
                </label>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Document Title *</label>
                <input
                  type="text"
                  required
                  value={newClientDocForm.title}
                  onChange={(e) => setNewClientDocForm({ ...newClientDocForm, title: e.target.value })}
                  placeholder="e.g. Certificate of Incorporation, Director National ID, L.R. No. Title Deed"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Document Type *</label>
                  <select
                    value={newClientDocForm.docType}
                    onChange={(e) => setNewClientDocForm({ ...newClientDocForm, docType: e.target.value as ClientDocumentType })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none bg-white"
                  >
                    {getSortedClientDocTypes().map(key => (
                      <option key={key} value={key}>{CLIENT_DOC_TYPE_META[key].label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reference / Title / ID No.</label>
                  <input
                    type="text"
                    value={newClientDocForm.referenceNumber}
                    onChange={(e) => setNewClientDocForm({ ...newClientDocForm, referenceNumber: e.target.value })}
                    placeholder="e.g. L.R. 209/14822 or ID 28491033"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                  />
                </div>
              </div>

              {newClientDocForm.docType === "OTHER" && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Specify Custom Document Type *</label>
                  <input
                    type="text"
                    required
                    value={newClientDocForm.customDocType}
                    onChange={(e) => setNewClientDocForm({ ...newClientDocForm, customDocType: e.target.value })}
                    placeholder="e.g. County Business Permit, Official Search Certificate"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={newClientDocForm.notes}
                  onChange={(e) => setNewClientDocForm({ ...newClientDocForm, notes: e.target.value })}
                  placeholder="Optional verification or custody notes..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-gold outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={resetClientDocUploadModal}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={clientDocUploading}
                  className="px-5 py-2 bg-brand-blue hover:bg-brand-blue/90 text-brand-gold font-bold rounded-lg shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {clientDocUploading ? "Uploading..." : "Save to Client Bank"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Client Document Preview Modal */}
      {viewingClientDoc && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-xs z-[70] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[88vh] overflow-hidden font-sans flex flex-col">
            <div className="p-4 border-b border-slate-200 bg-brand-blue text-white flex justify-between items-center gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <FolderOpen className="w-5 h-5 text-brand-gold shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] text-brand-gold uppercase tracking-wider font-mono">
                      {viewingClientDoc.clientName} Bank
                    </span>
                    <span className="text-[10px] bg-white/10 px-1.5 py-0.5 rounded font-mono">
                      {viewingClientDoc.docType === "OTHER" && viewingClientDoc.customDocType
                        ? viewingClientDoc.customDocType
                        : (CLIENT_DOC_TYPE_META[viewingClientDoc.docType]?.label || viewingClientDoc.docType)}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold truncate">{viewingClientDoc.title}</h4>
                </div>
              </div>
              <button onClick={() => setViewingClientDoc(null)} className="text-slate-300 hover:text-white cursor-pointer shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>

            {viewingClientDoc.contentUrl && (
              <div className="px-5 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 text-xs shrink-0">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setClientDocPreviewMode("FILE")}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                      clientDocPreviewMode === "FILE" ? "bg-brand-blue text-white" : "bg-white text-slate-600 border border-slate-200"
                    }`}
                  >
                    Uploaded File
                  </button>
                  <button
                    onClick={() => setClientDocPreviewMode("SHEET")}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                      clientDocPreviewMode === "SHEET" ? "bg-brand-blue text-white" : "bg-white text-slate-600 border border-slate-200"
                    }`}
                  >
                    Client Bank Record Sheet
                  </button>
                </div>
                <span className="text-[11px] text-slate-500 font-mono">{formatDocSize(viewingClientDoc.size)}</span>
              </div>
            )}

            <div className="p-6 overflow-y-auto space-y-4 flex-1 bg-slate-50">
              {viewingClientDoc.contentUrl && clientDocPreviewMode === "FILE" ? (
                viewingClientDoc.contentUrl.startsWith("data:image") ? (
                  <div className="bg-white border border-slate-200 rounded-lg p-4 text-center shadow-sm">
                    <img
                      src={viewingClientDoc.contentUrl}
                      alt={viewingClientDoc.title}
                      className="max-h-[460px] mx-auto rounded object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ) : viewingClientDoc.contentUrl.startsWith("data:application/pdf") ? (
                  <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                    <iframe
                      src={viewingClientDoc.contentUrl}
                      className="w-full h-[460px] border-0"
                      title={viewingClientDoc.title}
                    />
                  </div>
                ) : viewingClientDoc.contentUrl.startsWith("data:text/") ? (
                  <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
                    <pre className="font-mono text-[11px] text-slate-700 whitespace-pre-wrap break-words max-h-[420px] overflow-y-auto">
                      {decodeTextDataUrl(viewingClientDoc.contentUrl)}
                    </pre>
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3 shadow-sm">
                    <FileText className="w-10 h-10 text-brand-gold mx-auto" />
                    <div>
                      <h4 className="font-display font-bold text-sm text-brand-blue">{viewingClientDoc.fileName}</h4>
                      <p className="text-xs text-slate-500 mt-1">
                        Inline browser preview is unavailable for this file format ({viewingClientDoc.fileType || "Binary file"}). Download the file to open it locally.
                      </p>
                    </div>
                  </div>
                )
              ) : (
                <div className="bg-white border border-slate-200 shadow-lg p-8 rounded-md max-w-xl mx-auto space-y-5 font-serif">
                  <div className="text-center border-b pb-4 border-slate-200 font-sans">
                    <h2 className="font-display font-black text-brand-blue text-base tracking-wide">Kurumi Esendi Advocates</h2>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wider">Client Document Bank Custody Record</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs font-sans border-b border-slate-100 pb-4">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase block">Client Bank</span>
                      <strong className="text-brand-blue">{viewingClientDoc.clientName}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase block">Document Type</span>
                      <strong className="text-slate-800">
                        {viewingClientDoc.docType === "OTHER" && viewingClientDoc.customDocType
                          ? viewingClientDoc.customDocType
                          : (CLIENT_DOC_TYPE_META[viewingClientDoc.docType]?.label || viewingClientDoc.docType)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase block">Reference / Title / ID No.</span>
                      <strong className="text-slate-800 font-mono">{viewingClientDoc.referenceNumber || "N/A"}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase block">Original File Name</span>
                      <strong className="text-slate-800">{viewingClientDoc.fileName}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase block">Uploaded By</span>
                      <strong className="text-slate-800">{viewingClientDoc.uploadedByName}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase block">Date Archived</span>
                      <strong className="text-slate-800">
                        {viewingClientDoc.uploadedAt ? new Date(viewingClientDoc.uploadedAt).toLocaleDateString() : "N/A"}
                      </strong>
                    </div>
                  </div>
                  <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
                    <p><strong>Document Title:</strong> {viewingClientDoc.title}</p>
                    {viewingClientDoc.notes && <p><strong>Custody Notes:</strong> {viewingClientDoc.notes}</p>}
                    <p className="text-[11px] text-slate-500 pt-2">
                      Held in {viewingClientDoc.clientName}&apos;s isolated client bank under Advocate-Client privilege pursuant to Section 134 of the Evidence Act (Cap 80, Laws of Kenya).
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-100 flex flex-wrap justify-between items-center gap-3 shrink-0 font-sans text-xs">
              <button
                onClick={() => window.print()}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>

              <div className="flex items-center gap-2.5">
                <a
                  href={viewingClientDoc.contentUrl || `data:text/plain;charset=utf-8,${encodeURIComponent(generateClientDocSheetText(viewingClientDoc))}`}
                  download={viewingClientDoc.fileName}
                  className="px-4 py-2 bg-brand-gold hover:bg-brand-gold-light text-brand-blue font-bold rounded-lg flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download File</span>
                </a>
                <button
                  onClick={() => setViewingClientDoc(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-lg cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EMAIL NOTIFICATION PREVIEW MODAL */}
      {selectedEmailAlert && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 text-xs font-sans">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full overflow-hidden flex flex-col animate-fade-in">
            <div className="p-4 bg-brand-blue text-white flex items-center justify-between border-b border-brand-gold/20">
              <div className="flex items-center gap-2.5">
                <Mail className="w-5 h-5 text-brand-gold" />
                <div>
                  <span className="text-[9px] font-mono uppercase tracking-widest text-brand-gold block">System Email Alert Dispatch</span>
                  <h4 className="font-display font-bold text-sm">{selectedEmailAlert.subject}</h4>
                </div>
              </div>
              <button
                onClick={() => setSelectedEmailAlert(null)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-slate-700">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1 text-[11px] font-mono">
                <div><span className="text-slate-400">From:</span> <strong className="text-slate-800">{selectedEmailAlert.senderName} &lt;noreply@kurumiesendi.com&gt;</strong></div>
                <div><span className="text-slate-400">To:</span> <strong className="text-brand-blue">{selectedEmailAlert.recipientName} &lt;{selectedEmailAlert.recipientEmail}&gt;</strong></div>
                <div><span className="text-slate-400">Sent At:</span> <span className="text-slate-700">{new Date(selectedEmailAlert.sentAt).toLocaleString()}</span></div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Delivery Status:</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[9.5px]">
                    {selectedEmailAlert.deliveryStatus}
                  </span>
                  {selectedEmailAlert.openedAt && (
                    <span className="text-emerald-700 font-bold">
                      • Opened {new Date(selectedEmailAlert.openedAt).toLocaleString()}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 bg-white border border-slate-200 rounded-lg leading-relaxed whitespace-pre-wrap text-xs text-slate-800">
                {selectedEmailAlert.body}
              </div>

              {selectedEmailAlert.recipientId === currentUser.id && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] text-emerald-800 flex items-center gap-2">
                  <CheckCheck className="w-4 h-4 shrink-0" />
                  <span>Read receipt recorded — Kurumi Esendi (Super Admin) can now see that you opened this task notification.</span>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5">
              {selectedEmailAlert.taskId && (() => {
                const linkedTask = tasks.find(t => t.id === selectedEmailAlert.taskId);
                if (!linkedTask) return null;
                return (
                  <button
                    onClick={() => {
                      setSelectedEmailAlert(null);
                      setActiveTab('performance');
                      setSelectedPerformanceTask(linkedTask);
                      if (linkedTask.assignedToId === currentUser.id && !linkedTask.seenByAssignee) {
                        acknowledgeTaskNotification(linkedTask.id, "EMAIL_ALERT");
                      }
                    }}
                    className="px-4 py-2 bg-brand-blue text-brand-gold hover:text-white rounded-lg font-mono font-bold text-xs uppercase cursor-pointer"
                  >
                    Open Task in Staff Productivity
                  </button>
                );
              })()}
              <button
                onClick={() => setSelectedEmailAlert(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
