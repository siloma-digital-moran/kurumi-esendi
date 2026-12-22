/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum UserRole {
  SUPER_ADMIN = "SUPER_ADMIN",
  MANAGING_PARTNER = "MANAGING_PARTNER",
  ADVOCATE = "ADVOCATE",
  LAWYER = "LAWYER",
  ACCOUNTANT = "ACCOUNTANT",
  RECEPTIONIST = "RECEPTIONIST",
  PARALEGAL = "PARALEGAL",
  CLERK = "CLERK",
  CLIENT = "CLIENT"
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarUrl?: string;
  status: "ACTIVE" | "INACTIVE";
  mfaEnabled: boolean;
  mfaSecret?: string;
  phone?: string;
  barNumber?: string; // For advocates
  department?: string;
  password?: string;
  createdAt: string;
}

export type ModuleKey =
  | "dashboard"
  | "cases"
  | "agreements"
  | "clients"
  | "documents"
  | "billing"
  | "calendar"
  | "ai"
  | "messenger"
  | "memos"
  | "performance"
  | "leaves"
  | "audit"
  | "settings"
  | "staff";

export type RolePermissions = Record<string, Record<ModuleKey, boolean>>;

export type CaseStatus = "OPEN" | "UNDER_REVIEW" | "AWAITING_HEARING" | "IN_COURT" | "CLOSED" | "ARCHIVED";
export type CasePriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface Case {
  id: string;
  caseNumber: string;
  title: string;
  description: string;
  clientName: string;
  clientId: string;
  opposingParty: string;
  opposingCounsel?: string;
  courtName?: string;
  judgeName?: string;
  status: CaseStatus;
  priority: CasePriority;
  category: "LITIGATION" | "COMMERCIAL" | "FAMILY" | "CONVEYANCING" | "EMPLOYMENT" | "CRIMINAL" | "INTELLECTUAL_PROPERTY" | "AGREEMENTS";
  agreementType?: string;
  valueAmount?: number;
  assignedAdvocateId: string;
  assignedParalegalId?: string;
  dateFiled: string;
  nextHearingDate?: string;
  lastSummary?: string;
  timeline: TimelineEvent[];
  createdAt: string;
}

export interface TimelineEvent {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  userId: string;
  userName: string;
  type: "HEARING" | "DOCUMENT_UPLOAD" | "TASK_COMPLETED" | "STATUS_CHANGE" | "NOTE_ADDED";
}

export interface Task {
  id: string;
  caseId: string;
  caseTitle: string;
  title: string;
  description: string;
  assignedToId: string;
  assignedToName: string;
  startDate?: string;
  dueDate: string;
  status: "PENDING" | "IN_PROGRESS" | "UNDER_REVIEW" | "COMPLETED" | "OVERDUE" | "ESCALATED";
  priority: CasePriority;
  automated?: boolean;
  isOtherTask?: boolean;
  escalationLevel?: number;
  assignedById?: string;
  assignedByName?: string;
  notificationMessageId?: string;
  notificationSentAt?: string;
  notificationEmailSentTo?: string;
  notificationEmailStatus?: "SENT" | "DISPATCHED" | "FAILED";
  seenByAssignee?: boolean;
  seenAt?: string;
  seenVia?: "TEAMS_MESSAGES" | "EMAIL_ALERT" | "NOTIFICATION_BELL" | "TASK_CONSOLE";
  completedAt?: string;
  createdAt: string;
}

export interface StampPreset {
  id: string;
  label: string;
  imageUrl: string;
  uploadedAt: string;
}

export interface DocumentPlacement {
  id: string;
  kind: "SIGNATURE" | "STAMP";
  label?: string;
  imageUrl: string;
  page: number;
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
  signerId?: string;
  signerName?: string;
}

export interface FirmSettings {
  stampUrl: string;
  signatureUrl: string;
  advocateName: string;
  stamps?: StampPreset[];
}

export interface Document {
  id: string;
  caseId?: string;
  caseTitle?: string;
  name: string;
  category: "CONTRACT" | "PLEADING" | "EVIDENCE" | "COURT_ORDER" | "INVOICE" | "OPINION" | "RECEIPT" | "TITLE" | "MARRIAGE" | "BIRTH_CERTIFICATE" | "DEATH_CERTIFICATE" | "SUCCESSION_DOCUMENT" | "GAZETTE_NOTICE" | "ALLOTMENT" | "LAND_SHARE_DOCUMENT";
  fileType: string;
  size: number; // in bytes
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: string;
  version: number;
  tagList: string[];
  digitalSignedBy?: string;
  digitalSignedAt?: string;
  stampLabel?: string;
  placements?: DocumentPlacement[];
  signedContentUrl?: string;
  contentUrl?: string; // or base64 data
  agreementType?: string;
  clientName?: string;
  opposingParty?: string;
  description?: string;
  priority?: CasePriority;
  valueAmount?: number;
  courtName?: string;
}

export type SignatureRequestStatus = "PENDING" | "COMPLETED" | "CANCELLED" | "DECLINED" | "EXPIRED";

export interface SignatureRequest {
  id: string;
  token: string;
  documentId: string;
  documentName: string;
  requesterId: string;
  requesterName: string;
  signeeId: string;
  signeeName: string;
  signeeEmail: string;
  status: SignatureRequestStatus;
  message?: string;
  signUrl: string;
  createdAt: string;
  expiresAt?: string;
  signedAt?: string | null;
  cancelledAt?: string;
  document?: Document | null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  start: string; // ISO String
  end: string;   // ISO String
  type: "CLIENT_MEETING" | "OFFICE_ACTIVITY" | "INTERNAL_MEETING" | "EXTERNAL_ENGAGEMENT" | "HEARING" | "TASK_DEADLINE";
  caseId?: string;
  caseTitle?: string;
  clientName?: string;
  attendeeIds: string[];
  location?: string;
  remindersSent: boolean;
  scheduledById?: string;
  scheduledByName?: string;
  ownerName?: string;
  status?: "SCHEDULED" | "COMPLETED" | "CANCELLED";
}

export interface ScheduleAlert {
  id: string;
  eventId: string;
  title: string;
  description?: string;
  activityType: CalendarEvent['type'];
  activityLabel: string;
  clientName?: string;
  location?: string;
  date: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  actionType: "SCHEDULED" | "RESCHEDULED";
  scheduledById: string;
  scheduledByName: string;
  recipientId: string;
  createdAt: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  caseId?: string;
  caseTitle?: string;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  status: "DRAFT" | "SENT" | "PAID" | "OVERDUE" | "CANCELLED";
  paymentMethod?: "M-PESA" | "BANK_TRANSFER" | "CASH" | "CHEQUE";
  paymentReference?: string;
  issuedDate: string;
  dueDate: string;
  paidDate?: string;
  lineItems: InvoiceItem[];
  notes?: string;
}

export interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  module: "AUTH" | "CASE" | "TASK" | "DOCUMENT" | "CLIENT" | "CALENDAR" | "FINANCE" | "SETTINGS" | "AI";
  details: string;
  ipAddress?: string;
}

export interface ClientNote {
  id: string;
  clientId: string;
  writerName: string;
  content: string;
  createdAt: string;
}

export interface SecureMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  receiverId: string;
  receiverName: string;
  content: string;
  timestamp: string;
  isRead: boolean;
  taskId?: string;
  messageType?: "CHAT" | "TASK_ALERT";
  seenByReceiverAt?: string;
}

export interface EmailNotification {
  id: string;
  taskId: string;
  taskTitle: string;
  recipientId: string;
  recipientName: string;
  recipientEmail: string;
  senderName: string;
  subject: string;
  body: string;
  deliveryChannel: "SMTP_EMAIL" | "SYSTEM_EMAIL_DISPATCH";
  status: string;
  sentAt: string;
  openedAt?: string;
}

export type LeaveType = "ANNUAL" | "OFF_DAY" | "EMERGENCY" | "SICK";
export type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface LeaveRequest {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  department?: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  comments?: string;
  attachmentName?: string;
  attachmentUrl?: string; // base64 or description
  createdAt: string;
}

export interface GoogleSyncSettings {
  syncEnabled: boolean;
  sharedCalendarId: string;
  defaultReminderTiming: string; // "5" | "15" | "30" | "60" | "1440"
  syncHearings: boolean;
  syncMeetings: boolean;
  syncTasks: boolean;
  syncLeaves: boolean;
  syncBilling: boolean;
}

export interface GoogleAccountToken {
  userId: string;
  userEmail: string;
  accessToken: string;
  refreshToken?: string;
  expiryDate: number;
  syncStatus: "CONNECTED" | "DISCONNECTED" | "ERROR";
  lastSyncedAt?: string;
}

export interface SyncLog {
  id: string;
  timestamp: string;
  eventType: string; // e.g. "COURT_HEARING", "LEAVE_APPROVED", "TASK_DEADLINE"
  itemName: string;
  status: "SUCCESS" | "FAILURE";
  details: string;
  operatorId: string;
  operatorName: string;
}

export type ClientDocumentType =
  | "NATIONAL_ID"
  | "PASSPORT"
  | "REGISTRATION_CERTIFICATE"
  | "CR12"
  | "KRA_PIN"
  | "TITLE_DEED"
  | "LEASE_AGREEMENT"
  | "POWER_OF_ATTORNEY"
  | "SHARE_CERTIFICATE"
  | "TAX_COMPLIANCE"
  | "BOARD_RESOLUTION"
  | "MOTOR_VEHICLE"
  | "MACHINERY"
  | "MOTOR_VEHICLE_MACHINERY"
  | "CONVEYANCING"
  | "LEASES"
  | "AGREEMENTS"
  | "OTHER";

export interface ClientProfile {
  id: string;
  name: string;
  clientType: "CORPORATE" | "INDIVIDUAL" | "SME" | "TRUST";
  registrationOrIdNumber?: string;
  kraPin?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  physicalAddress?: string;
  assistanceBrief?: string;
  enrolledBy?: string;
  enrolledByName?: string;
  notes?: string;
  createdAt: string;
}

export interface ClientDocument {
  id: string;
  clientId: string;
  clientName: string;
  title: string;
  docType: ClientDocumentType;
  customDocType?: string;
  referenceNumber?: string;
  fileName: string;
  fileType: string;
  size: number;
  contentUrl?: string;
  notes?: string;
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: string;
}

