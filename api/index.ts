/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import { neon } from "@neondatabase/serverless";
type UserRole = "SUPER_ADMIN" | "LAWYER" | "ACCOUNTANT" | "RECEPTIONIST" | "STAFF";
type CaseStatus = "OPEN" | "UNDER_REVIEW" | "AWAITING_HEARING" | "IN_COURT" | "CLOSED" | "ARCHIVED";
type CasePriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

dotenv.config();

export const app = express();
const PORT = Number(process.env.PORT || 3000);
const DB_FILE = path.join(process.cwd(), "database.json");
const DATABASE_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL || "";
const sqlDb = DATABASE_URL ? neon(DATABASE_URL) : null;
let dbWriteQueue: Promise<void> = Promise.resolve();
let dbReady: Promise<void> | null = null;

app.use(express.json({ limit: "50mb" }));

// Vercel rewrite sends nested /api paths to /api with the original path in a
// query parameter so Express can dispatch them normally.
app.use((req, _res, next) => {
  const original = (req.query as any)?.original;
  if (typeof original === "string" && original.startsWith("/api/")) {
    const [pathname, search] = original.split("?");
    req.url = pathname + (search ? "?" + search : "");
  }
  next();
});

// Ensure DB is ready for API requests (required for Vercel serverless cold starts)
app.use("/api", async (_req, _res, next) => {
  try {
    await ensureDbReady();
    next();
  } catch (e) {
    next(e);
  }
});

// Initialize Gemini Client safely
let ai: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

// Ensure database exists with baseline high-quality seed content
function buildInitialData() {

  const initialData = {
    users: [
      {
        id: "usr_admin",
        email: "info@digitalmoran.africa",
        name: "Digital Moran",
        role: "SUPER_ADMIN",
        status: "ACTIVE",
        mfaEnabled: false,
        password: "1234",
        phone: "+254 711 000111",
        department: "Super Admin",
        createdAt: new Date().toISOString()
      },
      {
        id: "usr_advocate",
        email: "admin@kurumiesendi.com",
        name: "Kurumi Esendi",
        role: "ADVOCATE",
        status: "ACTIVE",
        mfaEnabled: false,
        password: "1234",
        phone: "+254 733 000333",
        barNumber: "LSK/2012/10492",
        department: "Admin & Advocate",
        createdAt: new Date().toISOString()
      }
    ],
    cases: [
      {
        id: "case_001",
        caseNumber: "KSCA/CIVIL/2026/042",
        title: "Amani Agro Ltd vs. Kenya Revenue Authority",
        description: "Tax Appeal contesting VAT assessment on imported agricultural inputs. Argued under Section 34 of the Tax Procedures Act.",
        clientName: "Amani Agro Ltd",
        clientId: "usr_client",
        opposingParty: "Kenya Revenue Authority (KRA)",
        opposingCounsel: "KRA Legal Services Dept",
        courtName: "Tax Appeals Tribunal, Nairobi",
        judgeName: "Hon. Commissioner Muriithi",
        status: "OPEN",
        priority: "HIGH",
        category: "LITIGATION",
        valueAmount: 18500000,
        assignedAdvocateId: "usr_admin",
        dateFiled: "2026-03-12",
        nextHearingDate: "2026-06-18",
        lastSummary: "Awaiting final written submissions from the appellant regarding industrial designation of the classified machinery parts.",
        timeline: [
          {
            id: "tl_1",
            title: "Petition Drafted",
            description: "Initial Statement of Facts drafted by the legal team and reviewed by Kurumi Esendi (Admin & Advocate).",
            timestamp: "2026-03-10T10:00:00Z",
            userId: "usr_advocate",
            userName: "Claire",
            type: "NOTE_ADDED"
          },
          {
            id: "tl_2",
            title: "Appeal Filed",
            description: "Kurumi Esendi and Claire filed the Statement of Appeal at the Tax Appeals Tribunal; filing fees reconciled by Accountant Macharia.",
            timestamp: "2026-03-12T14:30:00Z",
            userId: "usr_admin",
            userName: "Kurumi Esendi",
            type: "STATUS_CHANGE"
          }
        ],
        createdAt: "2026-03-10T09:00:00Z"
      },
      {
        id: "case_002",
        caseNumber: "LKC/COMM/2026/089",
        title: "Commercial Lease Agreement - KenGen Energy",
        description: "Drafting, reviewing, and negotiation of a 99-year commercial lease for the geothermal exploration buffer zones.",
        clientName: "KenGen Energy Solutions",
        clientId: "usr_client",
        opposingParty: "Naivasha Community Land Trust",
        opposingCounsel: "Kamau & Partners Advocates",
        courtName: "N/A - Conveyancing Registry",
        status: "UNDER_REVIEW",
        priority: "MEDIUM",
        category: "CONVEYANCING",
        valueAmount: 450000000,
        assignedAdvocateId: "usr_admin",
        dateFiled: "2026-04-05",
        lastSummary: "KenGen legal committee has approved draft version 3. Land Registry coordinate validation is underway by Maasai buffer surveyors.",
        timeline: [
          {
            id: "tl_3",
            title: "Deed Search Done",
            description: "Official registry searches retrieved from Ministry of Lands showing clean title parcel 8943/Naivasha.",
            timestamp: "2026-04-06T11:20:00Z",
            userId: "usr_advocate",
            userName: "Claire",
            type: "DOCUMENT_UPLOAD"
          }
        ],
        createdAt: "2026-04-05T08:00:00Z"
      },
      {
        id: "case_003",
        caseNumber: "MILIMANI/CR/2026/1102",
        title: "State vs. Alfred Njoroge (Director of Baraka Real Estate)",
        description: "Misappropriation of escrow fund allegations. Client maintains funds were locked in planning holdback.",
        clientName: "Alfred Njoroge",
        clientId: "usr_client",
        opposingParty: "State (DPP Prosecution)",
        courtName: "Milimani Anti-Corruption Court No. 4",
        judgeName: "Hon. Chief Magistrate Wandere",
        status: "IN_COURT",
        priority: "URGENT",
        category: "CRIMINAL",
        valueAmount: 12000000,
        assignedAdvocateId: "usr_admin",
        dateFiled: "2026-05-18",
        nextHearingDate: "2026-06-12",
        lastSummary: "Cross examination of prosecuting bank examiner scheduled. Bail conditions met. Advocate is preparing client briefs.",
        timeline: [
          {
            id: "tl_4",
            title: "Bail Approved",
            description: "Court approved cash bail of Kes 1,000,000. Court receipt No. MIL-590214 logged with Finance (Macharia).",
            timestamp: "2026-05-19T09:00:00Z",
            userId: "usr_admin",
            userName: "Kurumi Esendi",
            type: "HEARING"
          }
        ],
        createdAt: "2026-05-18T10:00:00Z"
      },
      {
        id: "case_004",
        caseNumber: "KEA/ELRC/2026/214",
        title: "Wanjiku Njoroge vs. Rift Valley Logistics Ltd",
        description: "Claim for unfair termination, unpaid terminal dues, and failure to conduct a Section 41 disciplinary hearing under the Employment Act (2007) and Article 41 of the Constitution of Kenya.",
        clientName: "Wanjiku Njoroge",
        clientId: "usr_client",
        opposingParty: "Rift Valley Logistics Ltd",
        opposingCounsel: "Ochieng & Associates Advocates",
        courtName: "Employment & Labour Relations Court (ELRC), Milimani Nairobi",
        judgeName: "Hon. Lady Justice Wasilwa",
        status: "AWAITING_HEARING",
        priority: "HIGH",
        category: "EMPLOYMENT",
        valueAmount: 3450000,
        assignedAdvocateId: "usr_admin",
        dateFiled: "2026-05-22",
        nextHearingDate: "2026-07-09",
        lastSummary: "Memorandum of Claim and Verifying Affidavit filed on Judiciary CTS. Computation of 12 months' gross salary compensation under Section 49(1)(c) Employment Act prepared.",
        timeline: [
          {
            id: "tl_5",
            title: "ELRC Cause Filed",
            description: "Memorandum of Claim filed via Judiciary CTS under Section 41 & 45 of the Employment Act (2007).",
            timestamp: "2026-05-22T11:15:00Z",
            userId: "usr_advocate",
            userName: "Claire",
            type: "STATUS_CHANGE"
          }
        ],
        createdAt: "2026-05-22T10:30:00Z"
      },
      {
        id: "case_005",
        caseNumber: "KEA/FAM/2026/118",
        title: "In the Matter of the Estate of the Late Ezekiel Mutiso (Succession Cause)",
        description: "Petition for Grant of Letters of Administration Intestate under the Law of Succession Act (Cap 160) covering matrimonial home and agricultural parcels in Machakos and Nairobi.",
        clientName: "Beatrice Mutiso (Widow & Petitioner)",
        clientId: "usr_client",
        opposingParty: "Public / Objector Estate Notice",
        courtName: "High Court Family Division, Milimani Law Courts",
        judgeName: "Hon. Justice Mugure Thande",
        status: "OPEN",
        priority: "MEDIUM",
        category: "FAMILY",
        assignedAdvocateId: "usr_admin",
        dateFiled: "2026-05-28",
        nextHearingDate: "2026-07-21",
        lastSummary: "Forms P&A 80, P&A 5, and Chief's Letter lodged at the Family Division Registry. Awaiting expiry of the 30-day Kenya Gazette objection period.",
        timeline: [
          {
            id: "tl_6",
            title: "Petition & Chief's Letter Lodged",
            description: "Submitted Petition for Letters of Administration Intestate (Cap 160) and awaited Kenya Gazette publication.",
            timestamp: "2026-05-28T09:45:00Z",
            userId: "usr_advocate",
            userName: "Claire",
            type: "NOTE_ADDED"
          }
        ],
        createdAt: "2026-05-28T09:00:00Z"
      },
      {
        id: "case_006",
        caseNumber: "KEA/AGREE/2026/051",
        title: "Joint Venture & Shareholders Agreement - Savannah FinTech Ltd",
        description: "Drafting, statutory vetting, and execution of Shareholders Agreement and IP Licensing Deed under the Law of Contract Act (Cap 23) and Companies Act (2015).",
        clientName: "Savannah FinTech Holdings Ltd",
        clientId: "usr_client",
        opposingParty: "Lakeview Capital Partners",
        opposingCounsel: "Muthoni & Karanja Advocates",
        status: "OPEN",
        priority: "MEDIUM",
        category: "AGREEMENTS",
        assignedAdvocateId: "usr_admin",
        dateFiled: "2026-06-01",
        lastSummary: "Pre-emption rights, drag-along clauses, and Nairobi Centre for International Arbitration (NCIA) dispute clause vetted under Kenyan corporate law.",
        timeline: [
          {
            id: "tl_7",
            title: "Draft Vetted Under Cap 23",
            description: "Counterparty redlines reviewed against Companies Act (2015) and Stamp Duty Act requirements.",
            timestamp: "2026-06-02T14:00:00Z",
            userId: "usr_advocate",
            userName: "Claire",
            type: "DOCUMENT_UPLOAD"
          }
        ],
        createdAt: "2026-06-01T11:00:00Z"
      }
    ],
    tasks: [
      {
        id: "tsk_1",
        caseId: "case_001",
        caseTitle: "Amani Agro Ltd vs. Kenya Revenue Authority",
        title: "Prepare Tribunal Submissions Paper",
        description: "Summarize decisions of the East African Court of Justice concerning VAT classifications on bio-fertilizer imports.",
        assignedToId: "usr_advocate",
        assignedToName: "Claire",
        dueDate: "2026-06-10",
        status: "PENDING",
        priority: "HIGH",
        automated: true,
        createdAt: new Date().toISOString()
      },
      {
        id: "tsk_2",
        caseId: "case_001",
        caseTitle: "Amani Agro Ltd vs. Kenya Revenue Authority",
        title: "Approve & Sign Final Written Submissions",
        description: "Final Super Admin review and execution prior to filing at the Tax Tribunal registry.",
        assignedToId: "usr_admin",
        assignedToName: "Kurumi Esendi",
        dueDate: "2026-06-15",
        status: "PENDING",
        priority: "HIGH",
        automated: false,
        createdAt: new Date().toISOString()
      },
      {
        id: "tsk_3",
        caseId: "case_003",
        caseTitle: "State vs. Alfred Njoroge (Baraka)",
        title: "Review Prosecution Witness Statements",
        description: "Compare bank audit examiner's affidavits with private accounting ledger timestamps to highlight logical discrepancies.",
        assignedToId: "usr_advocate",
        assignedToName: "Claire",
        dueDate: "2026-06-08",
        status: "IN_PROGRESS",
        priority: "URGENT",
        automated: true,
        createdAt: new Date().toISOString()
      },
      {
        id: "tsk_4",
        caseId: "case_002",
        caseTitle: "Commercial Lease Agreement - KenGen Energy",
        title: "Assess Stamp Duty & Issue Fee Note",
        description: "Compute Stamp Duty (Cap 480) and Advocates Remuneration Order fees for the KenGen commercial lease.",
        assignedToId: "usr_accountant",
        assignedToName: "Macharia",
        dueDate: "2026-06-25",
        status: "PENDING",
        priority: "MEDIUM",
        automated: true,
        createdAt: new Date().toISOString()
      },
      {
        id: "tsk_5",
        caseId: "",
        caseTitle: "Other: Front Desk Operations",
        title: "Confirm Client Consultation Appointments & Dispatch Receipts",
        description: "Confirm upcoming client reception slots on the Court & Chambers calendar and log courier deliveries.",
        assignedToId: "usr_receptionist",
        assignedToName: "Yvonne",
        dueDate: "2026-06-12",
        status: "PENDING",
        priority: "MEDIUM",
        automated: false,
        createdAt: new Date().toISOString()
      }
    ],
    documents: [
      {
        id: "doc_1",
        caseId: "case_001",
        caseTitle: "Amani Agro Ltd vs. Kenya Revenue Authority",
        name: "Appeal_KRA_Agrobiologicals.pdf",
        category: "PLEADING",
        fileType: "application/pdf",
        size: 2450122,
        uploadedBy: "usr_advocate",
        uploadedByName: "Claire",
        uploadedAt: "2026-03-12T11:15:00Z",
        version: 1,
        tagList: ["VAT", "TaxAppeal", "BioImports"],
        digitalSignedBy: "Kurumi Esendi",
        digitalSignedAt: "2026-03-12T12:00:00Z"
      },
      {
        id: "doc_2",
        caseId: "case_002",
        caseTitle: "Commercial Lease Agreement - KenGen Energy",
        name: "KenGen_Buffer_Lease_Draft_V3.docx",
        category: "CONTRACT",
        fileType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        size: 894320,
        uploadedBy: "usr_advocate",
        uploadedByName: "Claire",
        uploadedAt: "2026-04-18T16:04:00Z",
        version: 3,
        tagList: ["Lease", "KenGen", "Naivasha"]
      },
      {
        id: "doc_3",
        caseId: "case_003",
        caseTitle: "State vs. Alfred Njoroge (Baraka)",
        name: "MIL-590214_BailReceipt.pdf",
        category: "RECEIPT",
        fileType: "application/pdf",
        size: 512000,
        uploadedBy: "usr_accountant",
        uploadedByName: "Macharia",
        uploadedAt: "2026-05-19T09:45:00Z",
        version: 1,
        tagList: ["Bail", "Receipt", "Finance"]
      }
    ],
    billing: [
      {
        id: "inv_001",
        invoiceNumber: "LEX-2026-015",
        clientId: "usr_client",
        clientName: "Amani Agro Ltd",
        caseId: "case_001",
        caseTitle: "Amani Agro Ltd vs. Kenya Revenue Authority",
        amount: 350000,
        taxAmount: 56000,
        totalAmount: 406000,
        status: "PAID",
        paymentMethod: "M-PESA",
        paymentReference: "MPASA_RG89045K4",
        issuedDate: "2026-05-02",
        dueDate: "2026-05-16",
        paidDate: "2026-05-05T10:14:00Z",
        lineItems: [
          {
            id: "li_1",
            description: "Litigation Retainer Fee - Q2 2026",
            quantity: 1,
            rate: 250000,
            amount: 250000
          },
          {
            id: "li_2",
            description: "Tax Advisory Consultation Hours",
            quantity: 5,
            rate: 20000,
            amount: 100000
          }
        ],
        notes: "M-Pesa payment processed successfully. Thank you for doing business with Kurumi Esendi Advocates."
      },
      {
        id: "inv_002",
        invoiceNumber: "LEX-2026-024",
        clientId: "usr_client",
        clientName: "KenGen Energy Solutions",
        caseId: "case_002",
        caseTitle: "Commercial Lease Agreement - KenGen Energy",
        amount: 850000,
        taxAmount: 136000,
        totalAmount: 986000,
        status: "SENT",
        issuedDate: "2026-05-25",
        dueDate: "2026-06-25",
        lineItems: [
          {
            id: "li_3",
            description: "Conveyancing Draft Review & Title Search Advisory",
            quantity: 1,
            rate: 500000,
            amount: 500000
          },
          {
            id: "li_4",
            description: "Negotiation Meetings & Escrow Legal Handling",
            quantity: 7,
            rate: 50000,
            amount: 350000
          }
        ],
        notes: "Fee outline for Stage 1 lease filing."
      }
    ],
    events: [
      {
        id: "ev_1",
        title: "Client Consultation ΓÇö Digital Moran Agency",
        description: "Review agency retainer deliverables, brand protection filings, and commercial contract instructions.",
        start: "2026-11-16T09:30:00Z",
        end: "2026-11-16T11:00:00Z",
        type: "CLIENT_MEETING",
        clientName: "Digital Moran Agency",
        attendeeIds: ["usr_admin", "usr_advocate"],
        location: "Boardroom",
        scheduledById: "usr_advocate",
        scheduledByName: "Claire",
        ownerName: "Kurumi Esendi",
        status: "SCHEDULED",
        remindersSent: true
      },
      {
        id: "ev_2",
        title: "Conveyancing Completion & Deed Execution Activity",
        description: "Internal chambers activity: review KenGen commercial lease schedules, engrossment checks, and client signing prep.",
        start: "2026-11-18T11:00:00Z",
        end: "2026-11-18T12:30:00Z",
        type: "OFFICE_ACTIVITY",
        caseId: "case_002",
        caseTitle: "Commercial Lease Agreement - KenGen Energy",
        clientName: "KenGen Energy",
        attendeeIds: ["usr_admin", "usr_advocate"],
        location: "Advocate's Meeting",
        scheduledById: "usr_advocate",
        scheduledByName: "Claire",
        ownerName: "Kurumi Esendi",
        status: "SCHEDULED",
        remindersSent: true
      },
      {
        id: "ev_3",
        title: "Weekly Chambers Strategy & Office Schedule Meeting",
        description: "Office coordination meeting with Claire and Macharia on weekly client consultations, active deliverables, and billing milestones.",
        start: "2026-11-20T14:00:00Z",
        end: "2026-11-20T15:30:00Z",
        type: "INTERNAL_MEETING",
        attendeeIds: ["usr_admin", "usr_advocate", "usr_accountant"],
        location: "Claire's Office",
        scheduledById: "usr_admin",
        scheduledByName: "Kurumi Esendi",
        ownerName: "Kurumi Esendi",
        status: "SCHEDULED",
        remindersSent: false
      }
    ],
    audit: [
      {
        id: "aud_1",
        timestamp: "2026-06-05T09:00:00Z",
        userId: "usr_admin",
        userName: "Kurumi Esendi",
        userRole: "SUPER_ADMIN",
        action: "SYSTEM_INITIALIZATION",
        module: "SETTINGS",
        details: "Kurumi Esendi Advocates successfully booted. Cryptographic escrow modules initialized on database.json.",
        ipAddress: "192.168.10.10"
      },
      {
        id: "aud_2",
        timestamp: "2026-06-05T10:45:00Z",
        userId: "usr_admin",
        userName: "Kurumi Esendi",
        userRole: "SUPER_ADMIN",
        action: "DOCUMENT_APPROVE",
        module: "DOCUMENT",
        details: "Approved VAT Appeal petition and placed digital stamp of authority for Case KSCA/CIVIL/2026/042.",
        ipAddress: "192.168.10.12"
      }
    ],
    messages: [
      {
        id: "msg_1",
        senderId: "usr_advocate",
        senderName: "Claire",
        senderRole: "LAWYER",
        receiverId: "usr_admin",
        receiverName: "Kurumi Esendi",
        content: "Hi Kurumi, could you review the agricultural import classifications for Amani Agro? KRA is challenging the Category B exemptions.",
        timestamp: "2026-06-05T08:15:00Z",
        isRead: true
      },
      {
        id: "msg_2",
        senderId: "usr_admin",
        senderName: "Kurumi Esendi",
        senderRole: "SUPER_ADMIN",
        receiverId: "usr_advocate",
        receiverName: "Claire",
        content: "Reviewed and signed off. Let us finalize the Tax Appeals Tribunal submissions before the June 18 mention.",
        timestamp: "2026-06-05T08:30:00Z",
        isRead: false
      }
    ],
    automationRules: [
      {
        id: "rule_1",
        trigger: "CASE_CREATED",
        category: "LITIGATION",
        actions: [
          { type: "CREATE_TASK", role: "LAWYER", title: "Precedent Research & Statement of Facts", daysToDue: 5, description: "Check Kenya Law (eKLR) precedent cases and draft the primary affidavits." },
          { type: "CREATE_TASK", role: "SUPER_ADMIN", title: "Advocate Strategy & Final Approval", daysToDue: 8, description: "Approve final pleadings, strategy, and sign with official chamber stamp." },
          { type: "CREATE_TASK", role: "ACCOUNTANT", title: "Filing Fees & Retainer Ledger", daysToDue: 10, description: "Assess judiciary CTS filing fees and prepare client fee ledger." }
        ]
      },
      {
        id: "rule_2",
        trigger: "CASE_CREATED",
        category: "CONVEYANCING",
        actions: [
          { type: "CREATE_TASK", role: "LAWYER", title: "Ardhisasa Search & Sale Agreement (LRA 2012)", daysToDue: 3, description: "Conduct official title search (CR12 / Green Card), draft Sale Agreement under LRA (2012), and process LCB Consent (Cap 302)." },
          { type: "CREATE_TASK", role: "SUPER_ADMIN", title: "Title Execution & Stamp Duty Sign-Off", daysToDue: 6, description: "Verify clearances (Rates, Land Rent, CGT) and execute transfer instrument." },
          { type: "CREATE_TASK", role: "ACCOUNTANT", title: "Generate Advocates Remuneration Order Fee Note", daysToDue: 1, description: "Issue Schedule 1 conveyancing fee note and Stamp Duty (Cap 480) assessment." }
        ]
      },
      {
        id: "rule_3",
        trigger: "CASE_CREATED",
        category: "EMPLOYMENT",
        actions: [
          { type: "CREATE_TASK", role: "LAWYER", title: "Section 41 & 45 Employment Act Audit & Claim", daysToDue: 5, description: "Review termination notice, show-cause minutes, NSSF/SHIF remittances, and prepare ELRC Memorandum of Claim." },
          { type: "CREATE_TASK", role: "ACCOUNTANT", title: "Terminal Dues & Compensation Computation", daysToDue: 3, description: "Compute unpaid salary, notice pay, accrued leave, and Section 49 compensation figures." }
        ]
      },
      {
        id: "rule_4",
        trigger: "CASE_CREATED",
        category: "FAMILY",
        actions: [
          { type: "CREATE_TASK", role: "LAWYER", title: "Succession / Family Cause Forms & Petition", daysToDue: 5, description: "Prepare Form P&A 80, Chief's introductory letter, and Family Division / Cap 160 filings and track 30-day Kenya Gazette window." },
          { type: "CREATE_TASK", role: "SUPER_ADMIN", title: "Advocate Review of Succession Petition", daysToDue: 7, description: "Review beneficiary consents (P&A 38) and asset schedule before registry filing." }
        ]
      },
      {
        id: "rule_5",
        trigger: "CASE_CREATED",
        category: "AGREEMENTS",
        actions: [
          { type: "CREATE_TASK", role: "LAWYER", title: "Contract Vetting under Law of Contract Act (Cap 23)", daysToDue: 3, description: "Review execution clauses, governing law (Kenya), NCIA arbitration clause, and statutory attestation." },
          { type: "CREATE_TASK", role: "ACCOUNTANT", title: "Stamp Duty & Engagement Billing Check", daysToDue: 5, description: "Assess nominal/ad valorem stamp duty at iTax and issue retainer fee note." }
        ]
      }
    ],
    communications: [],
    clients: [
      {
        id: "cli_digital_moran",
        name: "Digital Moran Agency",
        clientType: "CORPORATE",
        registrationOrIdNumber: "PVT-2023-88412",
        kraPin: "P051948271K",
        contactPerson: "Brian Lemayian (Managing Director)",
        email: "legal@digitalmoran.co.ke",
        phone: "+254 722 418900",
        physicalAddress: "Westlands Commercial Centre, 4th Floor, Nairobi",
        notes: "Corporate retainers, IP & branding contracts, and Nairobi land/office lease conveyancing.",
        createdAt: "2026-04-10T09:00:00Z"
      },
      {
        id: "cli_amani_agro",
        name: "Amani Agro Ltd",
        clientType: "CORPORATE",
        registrationOrIdNumber: "CPR/2018/310492",
        kraPin: "P051442019M",
        contactPerson: "Director ΓÇö Amani Agro Ltd",
        email: "client@amanianagroltd.com",
        phone: "+254 700 999888",
        physicalAddress: "Industrial Area, Enterprise Road, Nairobi",
        notes: "Active VAT agricultural inputs appeal and corporate compliance.",
        createdAt: "2026-03-10T09:00:00Z"
      },
      {
        id: "cli_kengen_solutions",
        name: "KenGen Energy Solutions",
        clientType: "CORPORATE",
        registrationOrIdNumber: "C.149208",
        kraPin: "P051109382R",
        contactPerson: "Legal & Lands Secretariat",
        email: "lands@kengensolutions.co.ke",
        phone: "+254 711 552100",
        physicalAddress: "Stima Plaza, Kolobot Road, Parklands, Nairobi",
        notes: "Geothermal buffer zone conveyancing and commercial lease instruments.",
        createdAt: "2026-04-05T08:00:00Z"
      },
      {
        id: "cli_beatrice_mutiso",
        name: "Beatrice Mutiso",
        clientType: "INDIVIDUAL",
        registrationOrIdNumber: "ID-22849104",
        kraPin: "A004918273L",
        contactPerson: "Beatrice Mutiso",
        email: "b.mutiso@gmail.com",
        phone: "+254 721 630411",
        physicalAddress: "Syokimau, Machakos County",
        notes: "Succession & Family Division estate administration (Cap 160).",
        createdAt: "2026-05-28T09:00:00Z"
      }
    ],
    clientDocuments: [
      {
        id: "cdoc_1",
        clientId: "cli_digital_moran",
        clientName: "Digital Moran Agency",
        title: "Certificate of Incorporation ΓÇö Digital Moran Agency Ltd",
        docType: "REGISTRATION_CERTIFICATE",
        referenceNumber: "PVT-2023-88412",
        fileName: "DigitalMoran_Certificate_of_Incorporation.pdf",
        fileType: "application/pdf",
        size: 1240500,
        notes: "Certified copy issued by Registrar of Companies (BRS eCitizen).",
        uploadedBy: "usr_admin",
        uploadedByName: "Kurumi Esendi",
        uploadedAt: "2026-05-02T10:15:00Z"
      },
      {
        id: "cdoc_2",
        clientId: "cli_digital_moran",
        clientName: "Digital Moran Agency",
        title: "Director National ID ΓÇö Brian Lemayian",
        docType: "NATIONAL_ID",
        referenceNumber: "29481033",
        fileName: "Brian_Lemayian_National_ID.pdf",
        fileType: "application/pdf",
        size: 482100,
        notes: "Verified KYC identity card for company signatory.",
        uploadedBy: "usr_advocate",
        uploadedByName: "Claire",
        uploadedAt: "2026-05-02T10:25:00Z"
      },
      {
        id: "cdoc_3",
        clientId: "cli_digital_moran",
        clientName: "Digital Moran Agency",
        title: "Title Deed ΓÇö Kajiado/Kaputiei-North/48192",
        docType: "TITLE_DEED",
        referenceNumber: "KJD/KAPUTIEI-NORTH/48192",
        fileName: "DigitalMoran_TitleDeed_Kajiado48192.pdf",
        fileType: "application/pdf",
        size: 3120400,
        notes: "Original freehold title deed deposited for charge/conveyancing verification.",
        uploadedBy: "usr_admin",
        uploadedByName: "Kurumi Esendi",
        uploadedAt: "2026-05-14T14:20:00Z"
      },
      {
        id: "cdoc_4",
        clientId: "cli_amani_agro",
        clientName: "Amani Agro Ltd",
        title: "KRA Tax Compliance & PIN Certificate",
        docType: "KRA_PIN",
        referenceNumber: "P051442019M",
        fileName: "AmaniAgro_KRA_PIN_Cert.pdf",
        fileType: "application/pdf",
        size: 615000,
        notes: "iTax PIN & active TCC for Tax Appeals Tribunal matter.",
        uploadedBy: "usr_accountant",
        uploadedByName: "Macharia",
        uploadedAt: "2026-03-11T09:30:00Z"
      },
      {
        id: "cdoc_5",
        clientId: "cli_kengen_solutions",
        clientName: "KenGen Energy Solutions",
        title: "Official CR12 & Board Resolution",
        docType: "CR12",
        referenceNumber: "CR12-2026-09142",
        fileName: "KenGen_CR12_2026.pdf",
        fileType: "application/pdf",
        size: 940200,
        notes: "Current shareholding & directors confirmation from BRS.",
        uploadedBy: "usr_advocate",
        uploadedByName: "Claire",
        uploadedAt: "2026-04-06T12:10:00Z"
      },
      {
        id: "cdoc_6",
        clientId: "cli_beatrice_mutiso",
        clientName: "Beatrice Mutiso",
        title: "Petitioner National ID & Title Copy (Machakos/881)",
        docType: "TITLE_DEED",
        referenceNumber: "MKS/SYOKIMAU/881",
        fileName: "Mutiso_Estate_Title_And_ID.pdf",
        fileType: "application/pdf",
        size: 1850000,
        notes: "Deposited for Succession Cause Form P&A 80 filing.",
        uploadedBy: "usr_advocate",
        uploadedByName: "Claire",
        uploadedAt: "2026-05-28T11:00:00Z"
      }
    ]
  };

  return initialData;
}

async function loadDatabase() {
  if (sqlDb) {
    try {
      await (sqlDb as any)`CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
      const rows: any[] = await (sqlDb as any)`SELECT data FROM app_state WHERE id = 'main' LIMIT 1` as any;
      const row = rows && rows[0];
      if (row && row.data && row.data.users && row.data.cases) {
        console.log("[DB] Loaded state from Neon Postgres.");
        return row.data;
      }
      const seeded = buildInitialData();
      await (sqlDb as any)`INSERT INTO app_state (id, data, updated_at) VALUES ('main', ${JSON.stringify(seeded)}::jsonb, NOW())
        ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`;
      console.log("[DB] Seeded Neon Postgres with initial state.");
      return seeded;
    } catch (e: any) {
      console.error("[DB] Neon init failed, falling back to local file:", (e as any)?.message || e);
    }
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
      if (data.users && data.cases) return data;
    } catch (e) {
      console.error("Failed to parse database.json, resetting to default...", e);
    }
  }
  const initialData = buildInitialData();
  try { fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), "utf-8"); } catch {}
  return initialData;
}

let db: any = buildInitialData();

async function ensureDbReady() {
  if (!dbReady) {
    dbReady = (async () => {
      db = await loadDatabase();
      await runMigrations();
    })().catch((e) => {
      dbReady = null;
      throw e;
    });
  }
  return dbReady;
}

const DEFAULT_ROLE_PERMISSIONS: any = {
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

function sanitizeUser(u: any) {
  if (!u) return u;
  const { password, ...rest } = u;
  return rest;
}
function sanitizeUsers(arr: any[]) {
  return (arr || []).map(sanitizeUser);
}

async function ensureRolePermissionsAndPasswords() {
  let changed = false;
  if (!db.rolePermissions || typeof db.rolePermissions !== "object") {
    db.rolePermissions = JSON.parse(JSON.stringify(DEFAULT_ROLE_PERMISSIONS));
    changed = true;
  }
  for (const role of Object.keys(DEFAULT_ROLE_PERMISSIONS)) {
    const defaults = DEFAULT_ROLE_PERMISSIONS[role];
    const existing = db.rolePermissions[role] || {};
    const merged = { ...defaults, ...existing };
    if (Object.keys(merged).some((key) => existing[key] !== merged[key])) changed = true;
    db.rolePermissions[role] = merged;
  }
  db.users = (db.users || []).map((u: any) => {
    if (!u.password) {
      changed = true;
      return { ...u, password: "secure-password" };
    }
    return u;
  });
  if (!Array.isArray(db.signatureRequests)) {
    db.signatureRequests = [];
    changed = true;
  }
  if (!Array.isArray(db.emailNotifications)) {
    db.emailNotifications = [];
    changed = true;
  }
  if (changed) { await saveDatabase(); }
}

async function runMigrations() {
  await ensureRolePermissionsAndPasswords();

  if (!db.communications) {
  db.communications = [
    {
      id: "comm_1",
      senderId: "usr_admin",
      senderName: "Kurumi Esendi",
      senderRole: "SUPER_ADMIN",
      title: "Mandatory Upgrade: Digital Security & Single Key Cryptography Protocol",
      content: "All staff members are hereby notified that pursuant to our chambers protocol, any official filing, pleading or deed registry must include the digitally verified corporate stamp. Lead Counsel Kurumi Esendi manages the Stamp & Signature Console in the System configuration panel.",
      type: "MEMO",
      priority: "HIGH",
      targetDepartment: "ALL",
      isPinned: true,
      scheduledFor: null,
      createdAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
      views: [
        { userId: "usr_admin", userName: "Kurumi Esendi", viewedAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString() },
        { userId: "usr_advocate", userName: "Claire", viewedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString() }
      ],
      attachments: []
    },
    {
      id: "comm_2",
      senderId: "usr_admin",
      senderName: "Kurumi Esendi",
      senderRole: "SUPER_ADMIN",
      title: "Urgent: Milimani Courtroom Re-allocation & Case Ref: MILIMANI/CR/2026/1102",
      content: "Litigation Division: Note that the trial session for State vs. Alfred Njoroge (Scheduled for June 12th) has been moved from Courtroom Room 4 to High Court Commercial Annex Hall B. Claire and Macharia, ensure brief binders and escrow account ledgers are finalized by June 10th.",
      type: "URGENT_NOTICE",
      priority: "URGENT",
      targetDepartment: "Legal & Litigation",
      isPinned: false,
      scheduledFor: null,
      createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      views: [
        { userId: "usr_admin", userName: "Kurumi Esendi", viewedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString() }
      ],
      attachments: []
    }
  ];
  await saveDatabase();
}

if (!db.leaveRequests) {
  db.leaveRequests = [
    {
      id: "leave_1",
      userId: "usr_receptionist",
      userName: "Yvonne",
      userRole: "RECEPTIONIST",
      department: "Front Desk & Reception",
      leaveType: "SICK",
      startDate: "2026-06-01",
      endDate: "2026-06-03",
      reason: "Dental extraction procedure and medical rest.",
      status: "APPROVED",
      comments: "Front desk reception coverage coordinated during rest period, approved.",
      createdAt: "2026-05-31T08:00:00Z"
    },
    {
      id: "leave_2",
      userId: "usr_advocate",
      userName: "Claire",
      userRole: "LAWYER",
      department: "Legal & Litigation",
      leaveType: "ANNUAL",
      startDate: "2026-06-15",
      endDate: "2026-06-20",
      reason: "Family travel leave during judicial recess.",
      status: "PENDING",
      comments: "",
      createdAt: "2026-06-02T10:30:00Z"
    },
    {
      id: "leave_3",
      userId: "usr_accountant",
      userName: "Macharia",
      userRole: "ACCOUNTANT",
      department: "Finance & Accounting",
      leaveType: "EMERGENCY",
      startDate: "2026-06-08",
      endDate: "2026-06-09",
      reason: "Family bereavement travel to Eldoret.",
      status: "PENDING",
      comments: "",
      createdAt: "2026-06-05T09:00:00Z"
    }
  ];
  await saveDatabase();
}

if (!db.firmSettings) {
  db.firmSettings = {
    stampUrl: "",
    signatureUrl: "",
    advocateName: "Kurumi Esendi, Senior Counsel",
    stamps: []
  };
  await saveDatabase();
} else if (!Array.isArray(db.firmSettings.stamps)) {
  db.firmSettings.stamps = [];
  await saveDatabase();
}

if (!db.googleCalendarSettings) {
  db.googleCalendarSettings = {
    syncEnabled: true,
    sharedCalendarId: "primary",
    defaultReminderTiming: "30",
    syncHearings: true,
    syncMeetings: true,
    syncTasks: true,
    syncLeaves: true,
    syncBilling: true
  };
  await saveDatabase();
}

if (!db.googleTokens) {
  db.googleTokens = [];
  await saveDatabase();
}

if (!db.syncLogs) {
  db.syncLogs = [
    {
      id: "syncl_1",
      timestamp: new Date().toISOString(),
      eventType: "SYSTEM_BOOT",
      itemName: "Google Calendar Coordination System",
      status: "SUCCESS",
      details: "Google Calendar synchronization loop successfully established.",
      operatorId: "usr_admin",
      operatorName: "Kurumi Esendi"
    }
  ];
  await saveDatabase();
}

if (!db.clients) {
  db.clients = [
    {
      id: "cli_digital_moran",
      name: "Digital Moran Agency",
      clientType: "CORPORATE",
      registrationOrIdNumber: "PVT-2023-88412",
      kraPin: "P051948271K",
      contactPerson: "Brian Lemayian (Managing Director)",
      email: "legal@digitalmoran.co.ke",
      phone: "+254 722 418900",
      physicalAddress: "Westlands Commercial Centre, 4th Floor, Nairobi",
      notes: "Corporate retainers, IP & branding contracts, and Nairobi land/office lease conveyancing.",
      createdAt: "2026-04-10T09:00:00Z"
    },
    {
      id: "cli_amani_agro",
      name: "Amani Agro Ltd",
      clientType: "CORPORATE",
      registrationOrIdNumber: "CPR/2018/310492",
      kraPin: "P051442019M",
      contactPerson: "Director ΓÇö Amani Agro Ltd",
      email: "client@amanianagroltd.com",
      phone: "+254 700 999888",
      physicalAddress: "Industrial Area, Enterprise Road, Nairobi",
      notes: "Active VAT agricultural inputs appeal and corporate compliance.",
      createdAt: "2026-03-10T09:00:00Z"
    },
    {
      id: "cli_kengen_solutions",
      name: "KenGen Energy Solutions",
      clientType: "CORPORATE",
      registrationOrIdNumber: "C.149208",
      kraPin: "P051109382R",
      contactPerson: "Legal & Lands Secretariat",
      email: "lands@kengensolutions.co.ke",
      phone: "+254 711 552100",
      physicalAddress: "Stima Plaza, Kolobot Road, Parklands, Nairobi",
      notes: "Geothermal buffer zone conveyancing and commercial lease instruments.",
      createdAt: "2026-04-05T08:00:00Z"
    },
    {
      id: "cli_beatrice_mutiso",
      name: "Beatrice Mutiso",
      clientType: "INDIVIDUAL",
      registrationOrIdNumber: "ID-22849104",
      kraPin: "A004918273L",
      contactPerson: "Beatrice Mutiso",
      email: "b.mutiso@gmail.com",
      phone: "+254 721 630411",
      physicalAddress: "Syokimau, Machakos County",
      notes: "Succession & Family Division estate administration (Cap 160).",
      createdAt: "2026-05-28T09:00:00Z"
    }
  ];
  await saveDatabase();
}

if (!db.clientDocuments) {
  db.clientDocuments = [
    {
      id: "cdoc_1",
      clientId: "cli_digital_moran",
      clientName: "Digital Moran Agency",
      title: "Certificate of Incorporation ΓÇö Digital Moran Agency Ltd",
      docType: "REGISTRATION_CERTIFICATE",
      referenceNumber: "PVT-2023-88412",
      fileName: "DigitalMoran_Certificate_of_Incorporation.pdf",
      fileType: "application/pdf",
      size: 1240500,
      notes: "Certified copy issued by Registrar of Companies (BRS eCitizen).",
      uploadedBy: "usr_admin",
      uploadedByName: "Kurumi Esendi",
      uploadedAt: "2026-05-02T10:15:00Z"
    },
    {
      id: "cdoc_2",
      clientId: "cli_digital_moran",
      clientName: "Digital Moran Agency",
      title: "Director National ID ΓÇö Brian Lemayian",
      docType: "NATIONAL_ID",
      referenceNumber: "29481033",
      fileName: "Brian_Lemayian_National_ID.pdf",
      fileType: "application/pdf",
      size: 482100,
      notes: "Verified KYC identity card for company signatory.",
      uploadedBy: "usr_advocate",
      uploadedByName: "Claire",
      uploadedAt: "2026-05-02T10:25:00Z"
    },
    {
      id: "cdoc_3",
      clientId: "cli_digital_moran",
      clientName: "Digital Moran Agency",
      title: "Title Deed ΓÇö Kajiado/Kaputiei-North/48192",
      docType: "TITLE_DEED",
      referenceNumber: "KJD/KAPUTIEI-NORTH/48192",
      fileName: "DigitalMoran_TitleDeed_Kajiado48192.pdf",
      fileType: "application/pdf",
      size: 3120400,
      notes: "Original freehold title deed deposited for charge/conveyancing verification.",
      uploadedBy: "usr_admin",
      uploadedByName: "Kurumi Esendi",
      uploadedAt: "2026-05-14T14:20:00Z"
    },
    {
      id: "cdoc_4",
      clientId: "cli_amani_agro",
      clientName: "Amani Agro Ltd",
      title: "KRA Tax Compliance & PIN Certificate",
      docType: "KRA_PIN",
      referenceNumber: "P051442019M",
      fileName: "AmaniAgro_KRA_PIN_Cert.pdf",
      fileType: "application/pdf",
      size: 615000,
      notes: "iTax PIN & active TCC for Tax Appeals Tribunal matter.",
      uploadedBy: "usr_accountant",
      uploadedByName: "Macharia",
      uploadedAt: "2026-03-11T09:30:00Z"
    },
    {
      id: "cdoc_5",
      clientId: "cli_kengen_solutions",
      clientName: "KenGen Energy Solutions",
      title: "Official CR12 & Board Resolution",
      docType: "CR12",
      referenceNumber: "CR12-2026-09142",
      fileName: "KenGen_CR12_2026.pdf",
      fileType: "application/pdf",
      size: 940200,
      notes: "Current shareholding & directors confirmation from BRS.",
      uploadedBy: "usr_advocate",
      uploadedByName: "Claire",
      uploadedAt: "2026-04-06T12:10:00Z"
    },
    {
      id: "cdoc_6",
      clientId: "cli_beatrice_mutiso",
      clientName: "Beatrice Mutiso",
      title: "Petitioner National ID & Title Copy (Machakos/881)",
      docType: "TITLE_DEED",
      referenceNumber: "MKS/SYOKIMAU/881",
      fileName: "Mutiso_Estate_Title_And_ID.pdf",
      fileType: "application/pdf",
      size: 1850000,
      notes: "Deposited for Succession Cause Form P&A 80 filing.",
      uploadedBy: "usr_advocate",
      uploadedByName: "Claire",
      uploadedAt: "2026-05-28T11:00:00Z"
    }
  ];
  await saveDatabase();
}

if (!db.emailNotifications) {
  db.emailNotifications = [];
  await saveDatabase();
}

if (!Array.isArray(db.scheduleAlerts)) {
  db.scheduleAlerts = [];
  await saveDatabase();
}

// Replace legacy court-calendar demo seed events with Kurumi Esendi's Advocate & Office Engagements
if (Array.isArray(db.events)) {
  const hasLegacyCourtSeed =
    db.events.some((e: any) => e.id === "ev_1" && e.type === "HEARING" && String(e.title || "").includes("Pre-trial Conference")) &&
    db.events.some((e: any) => e.id === "ev_2" && e.type === "HEARING" && String(e.title || "").includes("VAT Classification"));
  if (hasLegacyCourtSeed) {
    db.events = [
      {
        id: "ev_1",
        title: "Client Consultation ΓÇö Digital Moran Agency",
        description: "Review agency retainer deliverables, brand protection filings, and commercial contract instructions.",
        start: "2026-11-16T09:30:00Z",
        end: "2026-11-16T11:00:00Z",
        type: "CLIENT_MEETING",
        clientName: "Digital Moran Agency",
        attendeeIds: ["usr_admin", "usr_advocate"],
        location: "Boardroom",
        scheduledById: "usr_advocate",
        scheduledByName: "Claire",
        ownerName: "Kurumi Esendi",
        status: "SCHEDULED",
        remindersSent: true
      },
      {
        id: "ev_2",
        title: "Conveyancing Completion & Deed Execution Activity",
        description: "Internal chambers activity: review KenGen commercial lease schedules, engrossment checks, and client signing prep.",
        start: "2026-11-18T11:00:00Z",
        end: "2026-11-18T12:30:00Z",
        type: "OFFICE_ACTIVITY",
        caseId: "case_002",
        caseTitle: "Commercial Lease Agreement - KenGen Energy",
        clientName: "KenGen Energy",
        attendeeIds: ["usr_admin", "usr_advocate"],
        location: "Advocate's Meeting",
        scheduledById: "usr_advocate",
        scheduledByName: "Claire",
        ownerName: "Kurumi Esendi",
        status: "SCHEDULED",
        remindersSent: true
      },
      {
        id: "ev_3",
        title: "Weekly Chambers Strategy & Office Schedule Meeting",
        description: "Office coordination meeting with Claire and Macharia on weekly client consultations, active deliverables, and billing milestones.",
        start: "2026-11-20T14:00:00Z",
        end: "2026-11-20T15:30:00Z",
        type: "INTERNAL_MEETING",
        attendeeIds: ["usr_admin", "usr_advocate", "usr_accountant"],
        location: "Claire's Office",
        scheduledById: "usr_admin",
        scheduledByName: "Kurumi Esendi",
        ownerName: "Kurumi Esendi",
        status: "SCHEDULED",
        remindersSent: false
      }
    ];
    await saveDatabase();
  }

  // Ensure all calendar venues adhere strictly to the 3 permitted locations
  const allowedVenues = ["Advocate's Meeting", "Claire's Office", "Boardroom"];
  let migratedVenues = false;
  db.events.forEach((e: any) => {
    if (!allowedVenues.includes(e.location)) {
      const lower = String(e.location || "").toLowerCase();
      if (lower.includes("boardroom") || lower.includes("conference")) {
        e.location = "Boardroom";
      } else if (lower.includes("claire")) {
        e.location = "Claire's Office";
      } else {
        e.location = "Advocate's Meeting";
      }
      migratedVenues = true;
    }
  });
  if (migratedVenues) { await saveDatabase(); }
  }
}

async function saveDatabase() {
  const payload = JSON.stringify(db);
  if (sqlDb) {
    dbWriteQueue = dbWriteQueue.then(async () => {
      await (sqlDb as any)`INSERT INTO app_state (id, data, updated_at) VALUES ('main', ${payload}::jsonb, NOW())
        ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`;
    }).catch((e: any) => {
      console.error("[DB] Neon save failed:", (e as any)?.message || e);
      try { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8"); } catch {}
    });
    return dbWriteQueue;
  }
  try { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8"); } catch (e) { console.error("DB file save failed:", e); }
}

const smtpTransporter =
  process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      })
    : null;

async function dispatchTaskAssignmentNotifications(task: any, assigner: any, recipient: any) {
  if (!task || !assigner || !recipient) return;
  const nowIso = new Date().toISOString();

  // 1. Push alert message to recipient's Team Messages
  const alertMessage = {
    id: "msg_tsk_" + Math.random().toString(36).substring(2, 9),
    senderId: assigner.id,
    senderName: assigner.name,
    senderRole: assigner.role,
    receiverId: recipient.id,
    receiverName: recipient.name,
    taskId: task.id,
    messageType: "TASK_ALERT",
    content: [
      `NEW TASK ASSIGNMENT ALERT`,
      `Task: ${task.title}`,
      task.caseTitle ? `Matter / Scope: ${task.caseTitle}` : null,
      `Priority: ${task.priority || "MEDIUM"} | Status: ${task.status || "PENDING"}`,
      task.dueDate ? `Timeline: ${task.startDate ? `${task.startDate} to ` : ""}${task.dueDate}` : null,
      `Instructions: ${task.description || "Open Staff Tasks & Productivity to view details."}`
    ]
      .filter(Boolean)
      .join("\n"),
    timestamp: nowIso,
    isRead: false
  };

  if (!Array.isArray(db.messages)) db.messages = [];
  db.messages.push(alertMessage);

  // 2. Push notification to the staff member's logged-in email address
  const emailEntry: any = {
    id: "eml_" + Math.random().toString(36).substring(2, 9),
    taskId: task.id,
    taskTitle: task.title,
    recipientId: recipient.id,
    recipientName: recipient.name,
    recipientEmail: recipient.email,
    senderName: assigner.name,
    subject: `[Kurumi Esendi Advocates] New Task Assigned: ${task.title}`,
    body: [
      `Hello ${recipient.name},`,
      ``,
      `Super Admin ${assigner.name} has assigned a task to you on the Kurumi Esendi Advocates system:`,
      ``,
      `ΓÇó Task Title: ${task.title}`,
      `ΓÇó Case / Scope: ${task.caseTitle || "General / Other Directive"}`,
      `ΓÇó Priority: ${task.priority || "MEDIUM"}`,
      `ΓÇó Current Status: ${task.status || "PENDING"}`,
      `ΓÇó Timeline: ${task.startDate ? `${task.startDate} to ` : ""}${task.dueDate || "Not specified"}`,
      `ΓÇó Instructions: ${task.description || "Please review in Staff Tasks & Productivity."}`,
      ``,
      `Log in using your system email (${recipient.email}) and open this notification to confirm you have seen the task.`
    ].join("\n"),
    deliveryChannel: smtpTransporter ? "SMTP_EMAIL" : "SYSTEM_EMAIL_DISPATCH",
    status: smtpTransporter ? "PENDING_SMTP" : "DELIVERED_TO_INBOX",
    sentAt: nowIso
  };

  if (!Array.isArray(db.emailNotifications)) db.emailNotifications = [];
  db.emailNotifications.unshift(emailEntry);

  // 3. Link notification & reset seen-receipt status on the Task
  task.assignedById = assigner.id;
  task.assignedByName = assigner.name;
  task.notificationMessageId = alertMessage.id;
  task.notificationSentAt = nowIso;
  task.notificationEmailSentTo = recipient.email;
  task.notificationEmailStatus = smtpTransporter ? "SENT" : "DISPATCHED";
  task.seenByAssignee = false;
  task.seenAt = undefined;
  task.seenVia = undefined;

  await saveDatabase();

  if (smtpTransporter && recipient.email) {
    smtpTransporter
      .sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: recipient.email,
        subject: emailEntry.subject,
        text: emailEntry.body
      })
      .then(async () => {
        emailEntry.status = "SENT_SMTP";
        task.notificationEmailStatus = "SENT";
        await saveDatabase();
      })
      .catch(async (mailErr: any) => {
        console.error("SMTP task notification delivery warning:", mailErr?.message || mailErr);
        emailEntry.status = "DELIVERED_TO_INBOX";
        await saveDatabase();
      });
  }

  await logAction(
    assigner.id,
    "TASK_NOTIFY",
    "TASK",
    `Pushed Team Message alert & Email notification (${recipient.email}) to ${recipient.name} for task "${task.title}".`
  );
}

function getCalendarActivityLabel(type: string): string {
  switch (type) {
    case "CLIENT_MEETING":
      return "Client Schedule";
    case "OFFICE_ACTIVITY":
      return "Office Activity";
    case "INTERNAL_MEETING":
      return "Chambers Meeting";
    case "EXTERNAL_ENGAGEMENT":
      return "External Engagement";
    default:
      return "Advocate Engagement";
  }
}

async function dispatchAssistantScheduleAlert(ev: any, operatorUser: any, actionType: "SCHEDULED" | "RESCHEDULED") {
  if (!ev || !operatorUser) return;
  // Push alert to Super Admin Kurumi Esendi whenever her assistant (Claire / non-Super-Admin) schedules her
  if (operatorUser.id === "usr_admin" || operatorUser.role === "SUPER_ADMIN") return;

  const kurumi = db.users?.find((u: any) => u.id === "usr_admin" || u.role === "SUPER_ADMIN");
  if (!kurumi) return;

  const startStr = String(ev.start || "");
  const endStr = String(ev.end || "");
  const datePart = startStr.includes("T") ? startStr.split("T")[0] : startStr.slice(0, 10) || new Date().toISOString().split("T")[0];
  const startTime = startStr.includes("T") ? startStr.split("T")[1].slice(0, 5) : "09:00";
  const endTime = endStr.includes("T") ? endStr.split("T")[1].slice(0, 5) : "";

  let dayOfWeek = "Scheduled Day";
  try {
    const parsedDay = new Date(`${datePart}T12:00:00Z`);
    if (!Number.isNaN(parsedDay.getTime())) {
      dayOfWeek = parsedDay.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
    }
  } catch {
    dayOfWeek = "Scheduled Day";
  }

  const activityLabel = getCalendarActivityLabel(ev.type);
  const nowIso = new Date().toISOString();

  if (!Array.isArray(db.scheduleAlerts)) db.scheduleAlerts = [];
  // Replace any unacknowledged alert for the same event so updates show the latest slot cleanly
  db.scheduleAlerts = db.scheduleAlerts.filter((a: any) => !(a.eventId === ev.id && !a.acknowledgedAt));

  const alertEntry = {
    id: "salert_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
    eventId: ev.id,
    title: ev.title,
    description: ev.description || "",
    activityType: ev.type || "CLIENT_MEETING",
    activityLabel,
    clientName: ev.clientName || "",
    location: ev.location || "Advocate's Meeting",
    date: datePart,
    dayOfWeek,
    startTime,
    endTime,
    actionType,
    scheduledById: operatorUser.id,
    scheduledByName: operatorUser.name,
    recipientId: kurumi.id,
    createdAt: nowIso
  };

  db.scheduleAlerts.unshift(alertEntry);

  // Also push an alert message to Kurumi Esendi's Team Messages for mobile/desktop record
  if (!Array.isArray(db.messages)) db.messages = [];
  db.messages.push({
    id: "msg_cal_" + Math.random().toString(36).substring(2, 9),
    senderId: operatorUser.id,
    senderName: operatorUser.name,
    senderRole: operatorUser.role,
    receiverId: kurumi.id,
    receiverName: kurumi.name,
    messageType: "TASK_ALERT",
    content: [
      `≡ƒôà ADVOCATE CALENDAR ${actionType} BY ${operatorUser.name.toUpperCase()}`,
      `Engagement: ${ev.title} (${activityLabel})`,
      `Day & Date: ${dayOfWeek}, ${datePart}`,
      `Time: ${startTime}${endTime ? ` ΓÇô ${endTime}` : ""}`,
      ev.clientName ? `Client: ${ev.clientName}` : null,
      ev.location ? `Venue: ${ev.location}` : null,
      ev.description ? `Brief: ${ev.description}` : null
    ].filter(Boolean).join("\n"),
    timestamp: nowIso,
    isRead: false
  });

  await saveDatabase();
  await logAction(
    operatorUser.id,
    "CALENDAR_PUSH_ALERT",
    "CALENDAR",
    `Pushed blinking red calendar alert to ${kurumi.name} for "${ev.title}" on ${dayOfWeek}, ${datePart} at ${startTime}${endTime ? `ΓÇô${endTime}` : ""}.`
  );
}

// logHelper automatically records log info to state and saves it.
async function logAction(userId: string, action: string, moduleName: "AUTH" | "CASE" | "TASK" | "DOCUMENT" | "CLIENT" | "CALENDAR" | "FINANCE" | "SETTINGS" | "AI", details: string, ip: string = "127.0.0.1") {
  const user = db.users.find((u: any) => u.id === userId);
  const newAudit = {
    id: "aud_" + Date.now(),
    timestamp: new Date().toISOString(),
    userId: userId || "SYSTEM",
    userName: user ? user.name : "System Task Engine",
    userRole: user ? user.role : "SUPER_ADMIN",
    action,
    module: moduleName,
    details,
    ipAddress: ip
  };
  if (!db.audit) {
    db.audit = [];
  }
  db.audit.unshift(newAudit);
  await saveDatabase();
}

// TASK AUTOMATION WORKFLOW TRIGGER ENGINE
async function triggerWorkflowsForNewCase(newCase: any, createdByUserId: string) {
  const rule = db.automationRules.find((r: any) => r.category === newCase.category);
  if (!rule) return;

  rule.actions.forEach((act: any) => {
    // Find staff member with this role
    const staff = db.users.find((u: any) => u.role === act.role && u.status === "ACTIVE");
    const assignedId = staff ? staff.id : createdByUserId;
    const assignedName = staff ? staff.name : "System Assignee";

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + act.daysToDue);

    const newTask = {
      id: "tsk_" + Math.random().toString(36).substring(2, 9),
      caseId: newCase.id,
      caseTitle: newCase.title,
      title: act.title,
      description: act.description,
      assignedToId: assignedId,
      assignedToName: assignedName,
      dueDate: dueDate.toISOString().split("T")[0],
      status: "PENDING",
      priority: "MEDIUM",
      automated: true,
      createdAt: new Date().toISOString()
    };

    db.tasks.push(newTask);
  });

  await saveDatabase();
  await logAction(createdByUserId || "SYSTEM", "TRIGGER_AUTOMATED_WORKFLOW", "TASK", `Autonomous rules triggered for case category ${newCase.category}. Created ${rule.actions.length} automated tasks.`);
}

// REST APIs
// 1. Authentication
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  
  const user = db.users.find((u: any) => u.email.toLowerCase() === String(email || "").toLowerCase());
  
  if (!user) {
    return res.status(401).json({ error: "Invalid email or credentials." });
  }
  if (user.status === "INACTIVE") {
    return res.status(403).json({ error: "This account has been disconnected. Contact the Super Admin." });
  }
  const storedPassword = user.password || "secure-password";
  if (String(password || "") !== String(storedPassword)) {
    await logAction(user.id, "LOGIN_FAILED", "AUTH", `Failed login attempt for ${user.name} (invalid password).`, req.ip);
    return res.status(401).json({ error: "Invalid email or credentials." });
  }

  // Record audit log
  await logAction(user.id, "LOGIN_ATTEMPT", "AUTH", `User ${user.name} authenticated successfully.`, req.ip);

  res.json({
    user: sanitizeUser(user),
    token: `mock-jwt-token-for-${user.id}`,
    mfaRequired: false
  });
});

app.post("/api/auth/mfa-verify", async (req, res) => {
  const { userId, code } = req.body;
  const user = db.users.find((u: any) => u.id === userId);
  if (!user) return res.status(404).json({ error: "User not found" });

  if (code === "123456" || code?.length === 6) {
    await logAction(user.id, "MFA_VERIFIED", "AUTH", `MFA security token verified for ${user.name}`, req.ip);
    return res.json({ success: true, user });
  }
  res.status(400).json({ error: "Invalid authenticator pin code." });
});

const isReceptionistOperator = (operatorId?: string) => {
  if (!operatorId) return false;
  const u = db.users.find((x: any) => x.id === operatorId);
  return u?.role === "RECEPTIONIST";
};

app.get("/api/users", async (req, res) => {
  // Never expose passwords to frontend
  res.json(sanitizeUsers(db.users));
});

app.post("/api/users", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role !== "SUPER_ADMIN") {
    return res.status(403).json({ error: "Access denied. Only Super Admin can create staff accounts." });
  }
  const email = String(req.body?.email || "").trim().toLowerCase();
  if (!email) return res.status(400).json({ error: "Email is required." });
  if (db.users.some((u: any) => String(u.email || "").toLowerCase() === email)) {
    return res.status(409).json({ error: "A user with this email already exists." });
  }
  const newUser = {
    id: "usr_" + Math.random().toString(36).substring(2, 9),
    status: "ACTIVE",
    mfaEnabled: false,
    createdAt: new Date().toISOString(),
    name: String(req.body?.name || "").trim() || "New Staff",
    email,
    role: req.body?.role || "LAWYER",
    phone: req.body?.phone || "",
    department: req.body?.department || "",
    barNumber: req.body?.barNumber || "",
    password: String(req.body?.password || "secure-password")
  };
  db.users.push(newUser);
  await saveDatabase();
  await logAction(operator, "USER_CREATE", "SETTINGS", `Created user ${newUser.name} with role ${newUser.role}`);
  res.status(201).json(sanitizeUser(newUser));
});

app.put("/api/users/:id", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role !== "SUPER_ADMIN") {
    return res.status(403).json({ error: "Access denied. Only Super Admin can update staff accounts." });
  }
  const { id } = req.params;
  const index = db.users.findIndex((u: any) => u.id === id);
  if (index === -1) return res.status(404).json({ error: "User not found" });
  const existing = db.users[index];
  const nextEmail = req.body?.email ? String(req.body.email).trim().toLowerCase() : existing.email;
  if (nextEmail !== String(existing.email).toLowerCase() && db.users.some((u: any) => u.id !== id && String(u.email || "").toLowerCase() === nextEmail)) {
    return res.status(409).json({ error: "Another user already uses this email." });
  }
  const updated = {
    ...existing,
    name: req.body?.name !== undefined ? String(req.body.name).trim() : existing.name,
    email: nextEmail,
    role: req.body?.role ?? existing.role,
    phone: req.body?.phone ?? existing.phone,
    department: req.body?.department ?? existing.department,
    barNumber: req.body?.barNumber ?? existing.barNumber,
    status: req.body?.status ?? existing.status,
    password: req.body?.password ? String(req.body.password) : existing.password
  };
  db.users[index] = updated;
  await saveDatabase();
  await logAction(operator, "USER_UPDATE", "SETTINGS", `Updated user ${updated.name} (${updated.role}, ${updated.status})`);
  res.json(sanitizeUser(updated));
});

app.patch("/api/users/:id/status", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role !== "SUPER_ADMIN") {
    return res.status(403).json({ error: "Access denied. Only Super Admin can manage staff access." });
  }
  const { id } = req.params;
  const index = db.users.findIndex((u: any) => u.id === id);
  if (index === -1) return res.status(404).json({ error: "User not found" });
  if (id === operator) return res.status(400).json({ error: "You cannot disconnect your own account." });
  const status = req.body?.status === "INACTIVE" ? "INACTIVE" : "ACTIVE";
  db.users[index] = { ...db.users[index], status };
  await saveDatabase();
  await logAction(operator, status === "INACTIVE" ? "USER_DISCONNECT" : "USER_REACTIVATE", "SETTINGS", `${status === "INACTIVE" ? "Disconnected" : "Reactivated"} user ${db.users[index].name}`);
  res.json(sanitizeUser(db.users[index]));
});

app.delete("/api/users/:id", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role !== "SUPER_ADMIN") {
    return res.status(403).json({ error: "Access denied. Only Super Admin can delete user accounts." });
  }
  const { id } = req.params;
  const index = db.users.findIndex((u: any) => u.id === id);
  if (index === -1) return res.status(404).json({ error: "User not found" });
  
  const removed = db.users[index];
  db.users.splice(index, 1);
  await saveDatabase();
  
  await logAction(operator, "USER_DELETE", "SETTINGS", `Deleted user account for ${removed.name}`);
  res.json({ success: true });
});

app.get("/api/role-permissions", async (req, res) => {
  await ensureRolePermissionsAndPasswords();
  res.json(db.rolePermissions || DEFAULT_ROLE_PERMISSIONS);
});

app.put("/api/role-permissions", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role !== "SUPER_ADMIN") {
    return res.status(403).json({ error: "Access denied. Only Super Admin can configure role access." });
  }
  const incoming = req.body?.rolePermissions;
  if (!incoming || typeof incoming !== "object") {
    return res.status(400).json({ error: "rolePermissions object is required." });
  }
  const next: any = JSON.parse(JSON.stringify(DEFAULT_ROLE_PERMISSIONS));
  for (const role of Object.keys(next)) {
    if (incoming[role] && typeof incoming[role] === "object") {
      for (const mod of Object.keys(next[role])) {
        if (typeof incoming[role][mod] === "boolean") next[role][mod] = incoming[role][mod];
      }
    }
  }
  // Keep super admin fully enabled to avoid lockout
  next.SUPER_ADMIN = { ...next.SUPER_ADMIN, dashboard: true, settings: true };
  for (const k of Object.keys(next.SUPER_ADMIN)) next.SUPER_ADMIN[k] = true;
  db.rolePermissions = next;
  await saveDatabase();
  await logAction(operator, "ROLE_PERMISSIONS_UPDATE", "SETTINGS", "Updated role-to-module access matrix.");
  res.json(db.rolePermissions);
});

// 2. Cases API
app.get("/api/cases", async (req, res) => {
  const operator = req.headers["x-user-id"] as string;
  if (isReceptionistOperator(operator)) {
    return res.json([]);
  }
  res.json(db.cases);
});

app.post("/api/cases", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (userObj?.role === "RECEPTIONIST" || userObj?.role === "CLIENT") {
    return res.status(403).json({ error: "Access denied. Receptionist has limited front-desk access." });
  }

  const parsedValueAmount =
    req.body.valueAmount !== undefined &&
    req.body.valueAmount !== null &&
    req.body.valueAmount !== "" &&
    !Number.isNaN(Number(req.body.valueAmount))
      ? Number(req.body.valueAmount)
      : undefined;

  const trimmedCourtName =
    typeof req.body.courtName === "string" && req.body.courtName.trim() !== ""
      ? req.body.courtName.trim()
      : undefined;

  const trimmedAgreementType =
    typeof req.body.agreementType === "string" && req.body.agreementType.trim() !== ""
      ? req.body.agreementType.trim()
      : undefined;

  const newCase = {
    id: "case_" + Math.random().toString(36).substring(2, 9),
    caseNumber: `KEA/${req.body.category || "GEN"}/${new Date().getFullYear()}/${Math.floor(Math.random() * 900) + 100}`,
    timeline: [
      {
        id: "tl_" + Date.now(),
        title: "Case Created",
        description: `Case file registered on the system by ${userObj?.name || 'Authorized Staff'}.`,
        timestamp: new Date().toISOString(),
        userId: operator,
        userName: userObj?.name || "Authorized Staff",
        type: "STATUS_CHANGE"
      }
    ],
    createdAt: new Date().toISOString(),
    ...req.body,
    agreementType: trimmedAgreementType,
    courtName: trimmedCourtName,
    valueAmount: parsedValueAmount
  };

  db.cases.unshift(newCase);
  await saveDatabase();

  await logAction(operator, "CASE_CREATE", "CASE", `Registered case file ${newCase.caseNumber}: ${newCase.title}`);
  
  // Trigger autonomous task automation
  await triggerWorkflowsForNewCase(newCase, operator);

  res.status(201).json(newCase);
});

app.patch("/api/cases/:id", async (req, res) => {
  const { id } = req.params;
  const caseItem = db.cases.find((c: any) => c.id === id);
  if (!caseItem) return res.status(404).json({ error: "Case not found" });

  const operator = req.headers["x-user-id"] as string || "usr_advocate";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (userObj?.role === "RECEPTIONIST" || userObj?.role === "CLIENT") {
    return res.status(403).json({ error: "Access denied. Receptionist cannot modify legal cases." });
  }

  const changes: string[] = [];
  if (req.body.status && req.body.status !== caseItem.status) {
    changes.push(`Status changed from ${caseItem.status} to ${req.body.status}`);
    caseItem.timeline.unshift({
      id: "tl_" + Date.now(),
      title: "Status Updated",
      description: `Case status set to ${req.body.status} matches court directives.`,
      timestamp: new Date().toISOString(),
      userId: operator,
      userName: userObj?.name || "Advocate Office",
      type: "STATUS_CHANGE"
    });
  }

  // Update fields
  Object.assign(caseItem, req.body);
  await saveDatabase();

  await logAction(operator, "CASE_UPDATE", "CASE", `Updated case file ${caseItem.caseNumber}. Changes: ${changes.join(", ")}`);
  res.json(caseItem);
});

// Case summary AI Assistant API
app.post("/api/cases/:id/ai-summary", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_advocate";
  if (isReceptionistOperator(operator)) {
    return res.status(403).json({ error: "Access denied. AI Legal Advisory is restricted for Receptionist." });
  }
  const { id } = req.params;
  const caseItem = db.cases.find((c: any) => c.id === id);
  if (!caseItem) return res.status(404).json({ error: "Case not found" });

  const docs = db.documents.filter((d: any) => d.caseId === id);
  const tasks = db.tasks.filter((t: any) => t.caseId === id);

  if (!ai) {
    // Generate simulated fallback summary grounded in Kenyan statutory law
    const categoryGuidance: Record<string, string> = {
      CONVEYANCING: "Land Registration Act (2012), Land Control Act (Cap 302), Stamp Duty Act (Cap 480), and Ardhisasa / Ardhi House Registry protocols",
      EMPLOYMENT: "Article 41 of the Constitution of Kenya (2010), Sections 35, 41, 45 & 49 of the Employment Act (2007), and ELRC Procedure Rules",
      FAMILY: "Law of Succession Act (Cap 160), Marriage Act (2014), Matrimonial Property Act (2013), and Children Act (2022)",
      AGREEMENTS: "Law of Contract Act (Cap 23), Companies Act (2015), and Commissioner for Oaths attestation standards",
      LITIGATION: "Constitution of Kenya (2010), Civil Procedure Act (Cap 21) & Rules, and applicable eKLR judicial precedents",
      CRIMINAL: "Criminal Procedure Code (Cap 75), Penal Code (Cap 63), and Article 50 Fair Hearing safeguards",
      COMMERCIAL: "Companies Act (2015), Insolvency Act, and Competition Act (Cap 504)",
      INTELLECTUAL_PROPERTY: "Industrial Property Act (Cap 509), Trade Marks Act (Cap 506), and KIPI registration standards"
    };
    const statutoryRef = categoryGuidance[caseItem.category] || "Laws of Kenya and Constitution of Kenya (2010)";
    caseItem.lastSummary = `[KENYAN LEGAL COUNSEL BRIEF] Matter ${caseItem.caseNumber} (${caseItem.category}) registered ${caseItem.courtName ? `before ${caseItem.courtName}` : 'as an out-of-court / transactional engagement'}.\n\nApplicable Kenyan Statutory Framework: ${statutoryRef}.\n\nAssessment: Based on the current filings and instructions, counsel should ensure strict compliance with statutory timelines, verify all authenticated supporting documents in the Vault, and advance the immediate checklist items. Next key date: ${caseItem.nextHearingDate || 'To be confirmed / Non-Court Milestone'}.`;
    await saveDatabase();
    return res.json({ summary: caseItem.lastSummary, isMock: true });
  }

  try {
    const promptString = `You are a legal technology assistant for Kurumi Esendi Advocates.
Please analyze this legal case and compile a concise, professional executive briefing (approx. 200 words) using Markdown:
Title: ${caseItem.title}
Category: ${caseItem.category}
Status: ${caseItem.status}
Court / Venue: ${caseItem.courtName || "Non-Court / Out of Court Matter"}
Description: ${caseItem.description}
Connected Documents: ${docs.map((d: any) => `${d.name} (${d.category})`).join(", ")}
Open Tasks: ${tasks.map((t: any) => `${t.title} assigned to ${t.assignedToName}`).join(", ")}

Highlight core legal risks, recommend the immediate next step, and suggest a hearing strategy. Do not return preamble, start directly with the summaries.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptString,
    });

    const summaryText = response.text || "Failed to generate briefing document.";
    caseItem.lastSummary = summaryText;
    await saveDatabase();

    const operator = req.headers["x-user-id"] as string || "usr_advocate";
    await logAction(operator, "CASE_AI_SUMMARY", "AI", `Generated smart case brief for ${caseItem.caseNumber}`);

    res.json({ summary: summaryText });
  } catch (err: any) {
    console.error("Gemini AI API Error:", err);
    res.status(500).json({ error: "Gemini server could not process briefing report: " + err.message });
  }
});

// 3. Tasks API
app.get("/api/tasks", async (req, res) => {
  const operator = req.headers["x-user-id"] as string;
  if (isReceptionistOperator(operator)) {
    return res.json(db.tasks.filter((t: any) => t.assignedToId === operator));
  }
  res.json(db.tasks);
});

app.post("/api/tasks", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || (userObj.role !== "SUPER_ADMIN" && userObj.role !== "MANAGING_PARTNER" && userObj.role !== "LAWYER" && userObj.role !== "ADVOCATE")) {
    return res.status(403).json({ error: "Access denied. Only the Super Admin, Admin & Advocate, or Lawyers can assign new tasks." });
  }

  const recipient = db.users.find((u: any) => u.id === req.body.assignedToId);

  const newTask: any = {
    id: "tsk_" + Math.random().toString(36).substring(2, 9),
    assignedToName: recipient ? recipient.name : "Unassigned Staff",
    status: "PENDING",
    createdAt: new Date().toISOString(),
    ...req.body
  };

  db.tasks.unshift(newTask);

  if (userObj.role === "SUPER_ADMIN" && recipient) {
    await dispatchTaskAssignmentNotifications(newTask, userObj, recipient);
  } else {
    await saveDatabase();
  }

  syncToGoogleCalendar("TASK_DEADLINE", newTask, "UPSERT", operator, userObj?.name);

  await logAction(operator, "TASK_CREATE", "TASK", `Assigned task "${newTask.title}" to ${newTask.assignedToName}`);
  res.status(201).json(newTask);
});

app.patch("/api/tasks/:id", async (req, res) => {
  const { id } = req.params;
  const task = db.tasks.find((t: any) => t.id === id);
  if (!task) return res.status(404).json({ error: "Task not found" });

  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);

  if (userObj?.role === "RECEPTIONIST" && task.assignedToId !== operator) {
    return res.status(403).json({ error: "Access denied. Receptionist can only update her own assigned tasks." });
  }

  const prevAssignedToId = task.assignedToId;
  const { notifyAssignee, ...restBody } = req.body || {};

  if (restBody.status === "COMPLETED" && task.status !== "COMPLETED") {
    task.completedAt = new Date().toISOString();
  }

  let recipient: any = null;
  if (restBody.assignedToId) {
    recipient = db.users.find((u: any) => u.id === restBody.assignedToId);
    if (recipient) {
      restBody.assignedToName = recipient.name;
    }
  }

  Object.assign(task, restBody);

  const shouldNotifyStaff =
    userObj?.role === "SUPER_ADMIN" &&
    recipient &&
    (restBody.assignedToId !== prevAssignedToId || Boolean(notifyAssignee));

  if (shouldNotifyStaff) {
    await dispatchTaskAssignmentNotifications(task, userObj, recipient);
  } else {
    await saveDatabase();
  }

  // If completed, let's clean up from Google Calendar, otherwise update
  syncToGoogleCalendar("TASK_DEADLINE", task, task.status === "COMPLETED" ? "DELETE" : "UPSERT", operator, userObj?.name);

  await logAction(operator, "TASK_UPDATE", "TASK", `Modified task "${task.title}". Status: ${task.status}.`);
  res.json(task);
});

// Mark assigned task notification as seen/opened by the assigned staff member
app.post("/api/tasks/:id/acknowledge", async (req, res) => {
  const { id } = req.params;
  const task = db.tasks.find((t: any) => t.id === id);
  if (!task) return res.status(404).json({ error: "Task not found." });

  const operator = req.headers["x-user-id"] as string || "";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj) return res.status(401).json({ error: "Unauthorized." });

  if (task.assignedToId !== operator) {
    return res.json({ task, acknowledged: false });
  }

  const nowIso = new Date().toISOString();
  const via = req.body?.via || "TASK_CONSOLE";

  if (!task.seenByAssignee) {
    task.seenByAssignee = true;
    task.seenAt = nowIso;
    task.seenVia = via;
    await logAction(operator, "TASK_SEEN", "TASK", `${userObj.name} opened & saw assigned task "${task.title}" (via ${via}).`);
  }

  if (Array.isArray(db.messages)) {
    db.messages.forEach((m: any) => {
      if (m.taskId === task.id && m.receiverId === operator) {
        m.isRead = true;
        if (!m.seenByReceiverAt) m.seenByReceiverAt = nowIso;
      }
    });
  }

  if (Array.isArray(db.emailNotifications)) {
    db.emailNotifications.forEach((e: any) => {
      if (e.taskId === task.id && e.recipientId === operator && !e.openedAt) {
        e.openedAt = nowIso;
      }
    });
  }

  await saveDatabase();
  res.json({ task, acknowledged: true });
});

// 4. Documents API
app.get("/api/documents", async (req, res) => {
  const operator = req.headers["x-user-id"] as string;
  if (isReceptionistOperator(operator)) {
    return res.json([]);
  }
  res.json(db.documents);
});

app.post("/api/documents", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (userObj?.role === "RECEPTIONIST") {
    return res.status(403).json({ error: "Access denied. Document Vault upload is restricted for Receptionist." });
  }

  let caseText = "General Documents";
  if (req.body.caseId) {
    const caseObj = db.cases.find((c: any) => c.id === req.body.caseId);
    if (caseObj) {
      caseText = `Case ${caseObj.caseNumber}`;
      req.body.caseTitle = caseObj.title;

      // Add timeline note
      caseObj.timeline.unshift({
        id: "tl_" + Date.now(),
        title: "Document Uploaded",
        description: `New ${req.body.category} filed: ${req.body.name}`,
        timestamp: new Date().toISOString(),
        userId: operator,
        userName: userObj?.name || "Advocate Staff",
        type: "DOCUMENT_UPLOAD"
      });
    }
  }

  const parsedDocValue =
    req.body.valueAmount !== undefined &&
    req.body.valueAmount !== null &&
    req.body.valueAmount !== "" &&
    !Number.isNaN(Number(req.body.valueAmount))
      ? Number(req.body.valueAmount)
      : undefined;

  const newDoc = {
    id: "doc_" + Math.random().toString(36).substring(2, 9),
    version: 1,
    uploadedBy: operator,
    uploadedByName: userObj?.name || "Advocate Staff",
    uploadedAt: new Date().toISOString(),
    tagList: req.body.tags || [],
    ...req.body,
    agreementType: typeof req.body.agreementType === "string" && req.body.agreementType.trim() ? req.body.agreementType.trim() : undefined,
    clientName: typeof req.body.clientName === "string" && req.body.clientName.trim() ? req.body.clientName.trim() : undefined,
    opposingParty: typeof req.body.opposingParty === "string" && req.body.opposingParty.trim() ? req.body.opposingParty.trim() : undefined,
    description: typeof req.body.description === "string" && req.body.description.trim() ? req.body.description.trim() : undefined,
    courtName: typeof req.body.courtName === "string" && req.body.courtName.trim() ? req.body.courtName.trim() : undefined,
    valueAmount: parsedDocValue
  };

  db.documents.unshift(newDoc);
  await saveDatabase();

  await logAction(operator, "DOCUMENT_UPLOAD", "DOCUMENT", `NOTIFICATION FOR SUPER ADMIN: User ${userObj?.name || 'Advocate Staff'} (${userObj?.role || 'Staff'}) uploaded file "${newDoc.name}"${newDoc.agreementType ? ` (${newDoc.agreementType})` : ''} into directory: ${caseText}`);
  res.status(201).json(newDoc);
});

// Document open log endpoint
app.post("/api/documents/:id/log-open", async (req, res) => {
  const { id } = req.params;
  const doc = db.documents.find((d: any) => d.id === id);
  if (!doc) return res.status(404).json({ error: "Document not found." });

  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);

  const executorName = userObj ? userObj.name : "Unknown User";
  const executorRole = userObj ? userObj.role : "Unknown Role";

  await logAction(operator, "DOCUMENT_OPEN", "DOCUMENT", `NOTIFICATION FOR SUPER ADMIN: User ${executorName} (${executorRole}) opened/viewed file "${doc.name}" in LexScript vault.`);
  res.json({ success: true });
});

// Document download log endpoint
app.post("/api/documents/:id/log-download", async (req, res) => {
  const { id } = req.params;
  const doc = db.documents.find((d: any) => d.id === id);
  if (!doc) return res.status(404).json({ error: "Document not found." });

  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);

  const executorName = userObj ? userObj.name : "Unknown User";
  const executorRole = userObj ? userObj.role : "Unknown Role";

  await logAction(operator, "DOCUMENT_DOWNLOAD", "DOCUMENT", `NOTIFICATION FOR SUPER ADMIN: User ${executorName} (${executorRole}) downloaded file "${doc.name}" from LexScript vault.`);
  res.json({ success: true });
});

// Digital signature & manual stamp placement endpoint (SUPER_ADMIN only)
app.post("/api/documents/:id/sign", async (req, res) => {
  const { id } = req.params;
  const doc = db.documents.find((d: any) => d.id === id);
  if (!doc) return res.status(404).json({ error: "Document not found." });

  const operator = req.headers["x-user-id"] as string || "";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role !== "SUPER_ADMIN") {
    return res.status(403).json({ error: "Access denied. Only the Super Admin can sign and stamp documents." });
  }

  const { placements, stampLabel, signedContentUrl } = req.body || {};
  if (!Array.isArray(placements) || placements.length === 0) {
    return res.status(400).json({ error: "Please upload and position at least one signature or stamp on the document before saving." });
  }

  const hasNonPngPlacement = placements.some(
    (p: any) => typeof p?.imageUrl === "string" && p.imageUrl.trim() !== "" && !p.imageUrl.startsWith("data:image/png")
  );
  if (hasNonPngPlacement) {
    return res.status(400).json({ error: "Only PNG (.png) format is accepted for signatures and stamps." });
  }

  doc.placements = placements;
  doc.stampLabel = typeof stampLabel === "string" ? stampLabel.trim() : (placements.find((p: any) => p.kind === "STAMP")?.label || "");
  if (typeof signedContentUrl === "string" && signedContentUrl) {
    doc.signedContentUrl = signedContentUrl;
  }
  doc.digitalSignedBy = userObj.name || "Kurumi Esendi";
  doc.digitalSignedAt = new Date().toISOString();
  doc.version += 1;
  await saveDatabase();

  const stampSummary = doc.stampLabel ? ` with "${doc.stampLabel}" stamp` : "";
  await logAction(operator, "DOCUMENT_SIGN", "DOCUMENT", `Super Admin ${userObj.name} manually placed signature/stamp${stampSummary} (${placements.length} placement${placements.length === 1 ? "" : "s"}) on: ${doc.name}`);
  res.json(doc);
});

// ---------------------------------------------------------------------------
// Request-based signing (DocuSign-style)
// A privileged user requests a signature; the named signee signs on request.
// ---------------------------------------------------------------------------
const SIGNATURE_REQUEST_ROLES = ["SUPER_ADMIN", "ADVOCATE", "MANAGING_PARTNER", "LAWYER", "PARALEGAL"];
const APP_BASE_URL = process.env.APP_URL || "https://kurumi-esendi.vercel.app";

const signatureRequestToken = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`;

const canViewSignatureRequest = (request: any, user: any) =>
  Boolean(user && (user.role === "SUPER_ADMIN" || request.signeeId === user.id || request.requesterId === user.id));

app.post("/api/documents/:id/signature-requests", async (req, res) => {
  const { id } = req.params;
  const operator = req.headers["x-user-id"] as string || "";
  const requester = db.users.find((u: any) => u.id === operator);
  if (!requester || requester.status === "INACTIVE") {
    return res.status(403).json({ error: "Your account is not authorized to request signatures." });
  }
  if (!SIGNATURE_REQUEST_ROLES.includes(requester.role)) {
    return res.status(403).json({ error: "Only Super Admin, Admin & Advocate, or authorised legal staff can request signatures." });
  }

  const doc = db.documents.find((d: any) => d.id === id);
  if (!doc) return res.status(404).json({ error: "Document not found." });

  const signeeId = String(req.body?.signeeId || "");
  const signee = db.users.find((u: any) => u.id === signeeId && u.status === "ACTIVE");
  if (!signee) return res.status(400).json({ error: "Choose an active staff member to sign this document." });

  const nowIso = new Date().toISOString();
  const token = signatureRequestToken();
  const signUrl = `${APP_BASE_URL}/sign/${token}`;
  const message = String(req.body?.message || "").trim();

  if (!Array.isArray(db.signatureRequests)) db.signatureRequests = [];
  // Replace an older pending request for the same signee and document.
  db.signatureRequests = db.signatureRequests.filter(
    (r: any) => !(r.documentId === doc.id && r.signeeId === signee.id && r.status === "PENDING")
  );

  const request = {
    id: "sigreq_" + Date.now(),
    token,
    documentId: doc.id,
    documentName: doc.name,
    requesterId: requester.id,
    requesterName: requester.name,
    signeeId: signee.id,
    signeeName: signee.name,
    signeeEmail: signee.email,
    status: "PENDING",
    message,
    signUrl,
    createdAt: nowIso,
    expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    signedAt: null
  };
  db.signatureRequests.unshift(request);

  if (!Array.isArray(db.emailNotifications)) db.emailNotifications = [];
  const notificationId = "notif_sig_" + Date.now();
  db.emailNotifications.unshift({
    id: notificationId,
    taskId: request.id,
    taskTitle: `Signature requested: ${doc.name}`,
    recipientId: signee.id,
    recipientName: signee.name,
    recipientEmail: signee.email,
    senderName: requester.name,
    subject: `[Kurumi Esendi Advocates] Signature Requested: ${doc.name}`,
    body: [
      `Hello ${signee.name},`,
      ``,
      `${requester.name} has requested your electronic signature on "${doc.name}".`,
      message ? `` : null,
      message || null,
      ``,
      `Open the Document Vault or use this direct signing link:`,
      signUrl,
      ``,
      `Sign in with your staff credentials to review and sign the document.`
    ].filter((line) => line !== null).join("\n"),
    deliveryChannel: smtpTransporter ? "SMTP_EMAIL" : "SYSTEM_EMAIL_DISPATCH",
    status: smtpTransporter ? "PENDING_SMTP" : "DELIVERED_TO_INBOX",
    sentAt: nowIso
  });

  await saveDatabase();
  await logAction(requester.id, "SIGNATURE_REQUESTED", "DOCUMENT", `${requester.name} requested ${signee.name}'s signature on: ${doc.name}`);

  if (smtpTransporter && signee.email) {
    smtpTransporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: signee.email,
      subject: `[Kurumi Esendi Advocates] Signature Requested: ${doc.name}`,
      text: `${requester.name} requested your signature on "${doc.name}".\n\nSign in and open: ${signUrl}`
    }).catch((e: any) => console.error("Signature request email failed:", e?.message || e));
  }

  res.status(201).json({ ...request, document: doc, signUrl });
});

app.get("/api/signature-requests", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "";
  const user = db.users.find((u: any) => u.id === operator);
  if (!user) return res.status(401).json({ error: "Authentication required." });

  const requests = (Array.isArray(db.signatureRequests) ? db.signatureRequests : [])
    .filter((r: any) => canViewSignatureRequest(r, user))
    .map((r: any) => ({
      ...r,
      document: db.documents.find((d: any) => d.id === r.documentId) || null
    }));
  res.json(requests);
});

app.get("/api/signature-requests/token/:token", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "";
  const user = db.users.find((u: any) => u.id === operator);
  if (!user) return res.status(401).json({ error: "Sign in to review this signature request." });

  const request = (Array.isArray(db.signatureRequests) ? db.signatureRequests : [])
    .find((r: any) => r.token === req.params.token);
  if (!request) return res.status(404).json({ error: "Signature request not found." });
  if (!canViewSignatureRequest(request, user)) {
    return res.status(403).json({ error: "This signature request was not addressed to you." });
  }

  res.json({ ...request, document: db.documents.find((d: any) => d.id === request.documentId) || null });
});

app.post("/api/signature-requests/:id/cancel", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "";
  const user = db.users.find((u: any) => u.id === operator);
  const request = (Array.isArray(db.signatureRequests) ? db.signatureRequests : [])
    .find((r: any) => r.id === req.params.id);
  if (!request) return res.status(404).json({ error: "Signature request not found." });
  if (!user || (user.role !== "SUPER_ADMIN" && request.requesterId !== user.id)) {
    return res.status(403).json({ error: "Only the requester or Super Admin can cancel this signature request." });
  }
  if (request.status !== "PENDING") {
    return res.status(400).json({ error: "Only pending requests can be cancelled." });
  }

  request.status = "CANCELLED";
  request.cancelledAt = new Date().toISOString();
  await saveDatabase();
  await logAction(operator, "SIGNATURE_REQUEST_CANCELLED", "DOCUMENT", `${user.name} cancelled the signature request for: ${request.documentName}`);
  res.json(request);
});

app.post("/api/signature-requests/token/:token/sign", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "";
  const signer = db.users.find((u: any) => u.id === operator);
  if (!signer || signer.status === "INACTIVE") {
    return res.status(403).json({ error: "Sign in with an active staff account to sign this document." });
  }

  const request = (Array.isArray(db.signatureRequests) ? db.signatureRequests : [])
    .find((r: any) => r.token === req.params.token);
  if (!request) return res.status(404).json({ error: "Signature request not found." });
  if (request.signeeId !== signer.id) {
    return res.status(403).json({ error: "This signature request was addressed to a different staff member." });
  }
  if (request.status !== "PENDING") {
    return res.status(409).json({ error: `This signature request is already ${String(request.status).toLowerCase()}.` });
  }

  const doc = db.documents.find((d: any) => d.id === request.documentId);
  if (!doc) return res.status(404).json({ error: "The requested document no longer exists in the vault." });

  const { placements, signedContentUrl } = req.body || {};
  if (!Array.isArray(placements) || placements.length === 0) {
    return res.status(400).json({ error: "Place your signature on the document before submitting." });
  }
  const signaturePlacements = placements.filter((p: any) => p?.kind === "SIGNATURE");
  if (signaturePlacements.length === 0) {
    return res.status(400).json({ error: "This request requires your electronic signature." });
  }
  const hasNonPngPlacement = signaturePlacements.some(
    (p: any) => typeof p?.imageUrl === "string" && p.imageUrl.trim() !== "" && !p.imageUrl.startsWith("data:image/png")
  );
  if (hasNonPngPlacement) {
    return res.status(400).json({ error: "Only PNG (.png) signature images are accepted." });
  }

  const nowIso = new Date().toISOString();
  const existingPlacements = Array.isArray(doc.placements) ? doc.placements : [];
  const preserved = existingPlacements.filter((p: any) => p?.signerId !== signer.id);
  const signedPlacements = signaturePlacements.map((p: any) => ({
    ...p,
    kind: "SIGNATURE",
    signerId: signer.id,
    signerName: signer.name,
    label: `${signer.name} Signature`
  }));

  doc.placements = [...preserved, ...signedPlacements];
  if (typeof signedContentUrl === "string" && signedContentUrl) doc.signedContentUrl = signedContentUrl;
  doc.digitalSignedBy = signer.name;
  doc.digitalSignedAt = nowIso;
  doc.version = Number(doc.version || 1) + 1;

  request.status = "COMPLETED";
  request.signedAt = nowIso;
  request.placements = signedPlacements;
  if (typeof signedContentUrl === "string" && signedContentUrl) request.signedContentUrl = signedContentUrl;

  await saveDatabase();
  await logAction(signer.id, "DOCUMENT_SIGN_REQUEST", "DOCUMENT", `${signer.name} electronically signed the requested document: ${doc.name}`);

  res.json({ request, document: doc });
});

app.delete("/api/documents/:id", async (req, res) => {
  const { id } = req.params;
  const docIndex = db.documents.findIndex((d: any) => d.id === id);
  if (docIndex === -1) return res.status(404).json({ error: "Document not found." });

  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  const doc = db.documents[docIndex];

  const isPrivileged = userObj?.role === "SUPER_ADMIN" || userObj?.role === "MANAGING_PARTNER";
  if (!isPrivileged && doc.uploadedBy !== operator) {
    return res.status(403).json({ error: "Only Admin Counsel or the original uploader can remove this document." });
  }

  db.documents.splice(docIndex, 1);
  await saveDatabase();

  await logAction(operator, "DOCUMENT_DELETE", "DOCUMENT", `Removed document "${doc.name}" from Document Vault.`);
  res.json({ success: true, id });
});

// 4a. Clients & Client Document Banks API
app.get("/api/clients", async (req, res) => {
  const operator = req.headers["x-user-id"] as string;
  const userObj = db.users.find((u: any) => u.id === operator);
  if (userObj?.role === "CLIENT") {
    return res.json([]);
  }
  res.json(db.clients || []);
});

app.post("/api/clients", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role === "CLIENT") {
    return res.status(403).json({ error: "Access denied. Authorized firm staff only." });
  }

  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!name) {
    return res.status(400).json({ error: "Client or organization name is required." });
  }

  if (!db.clients) db.clients = [];
  const assistanceBrief = typeof req.body.assistanceBrief === "string" ? req.body.assistanceBrief.trim() : "";
  const newClient = {
    id: "cli_" + Math.random().toString(36).substring(2, 9),
    name,
    clientType: req.body.clientType || "CORPORATE",
    registrationOrIdNumber: req.body.registrationOrIdNumber || "",
    kraPin: req.body.kraPin || "",
    contactPerson: req.body.contactPerson || "",
    email: typeof req.body.email === "string" ? req.body.email.trim() : "",
    phone: typeof req.body.phone === "string" ? req.body.phone.trim() : "",
    physicalAddress: req.body.physicalAddress || "",
    assistanceBrief,
    enrolledBy: operator,
    enrolledByName: userObj.name,
    notes: req.body.notes || assistanceBrief || "",
    createdAt: new Date().toISOString()
  };

  db.clients.unshift(newClient);
  await saveDatabase();

  await logAction(operator, "CLIENT_CREATE", "CLIENT", `Enrolled client "${newClient.name}" (${newClient.clientType}) into firm records by ${userObj.name}.`);
  res.status(201).json(newClient);
});

app.patch("/api/clients/:id", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role === "RECEPTIONIST" || userObj.role === "CLIENT") {
    return res.status(403).json({ error: "Access denied. Authorized firm staff only." });
  }

  const client = (db.clients || []).find((c: any) => c.id === req.params.id);
  if (!client) return res.status(404).json({ error: "Client bank not found." });

  Object.assign(client, req.body);
  if (req.body.name && Array.isArray(db.clientDocuments)) {
    db.clientDocuments.forEach((doc: any) => {
      if (doc.clientId === client.id) {
        doc.clientName = client.name;
      }
    });
  }
  await saveDatabase();

  await logAction(operator, "CLIENT_UPDATE", "CLIENT", `Updated client bank details for "${client.name}".`);
  res.json(client);
});

app.delete("/api/clients/:id", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || (userObj.role !== "SUPER_ADMIN" && userObj.role !== "MANAGING_PARTNER")) {
    return res.status(403).json({ error: "Access denied. Only Super Admin can remove a client bank." });
  }

  const idx = (db.clients || []).findIndex((c: any) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Client bank not found." });

  const [removed] = db.clients.splice(idx, 1);
  if (Array.isArray(db.clientDocuments)) {
    db.clientDocuments = db.clientDocuments.filter((d: any) => d.clientId !== removed.id);
  }
  await saveDatabase();

  await logAction(operator, "CLIENT_DELETE", "CLIENT", `Deleted client bank "${removed.name}" and its archived records.`);
  res.json({ success: true, id: removed.id });
});

app.get("/api/client-documents", async (req, res) => {
  const operator = req.headers["x-user-id"] as string;
  const userObj = db.users.find((u: any) => u.id === operator);
  if (isReceptionistOperator(operator) || userObj?.role === "CLIENT") {
    return res.json([]);
  }
  const clientId = req.query.clientId as string | undefined;
  const list = db.clientDocuments || [];
  if (clientId) {
    return res.json(list.filter((d: any) => d.clientId === clientId));
  }
  res.json(list);
});

app.post("/api/client-documents", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role === "RECEPTIONIST" || userObj.role === "CLIENT") {
    return res.status(403).json({ error: "Access denied. Authorized firm staff only." });
  }

  const { clientId, title, docType, customDocType, referenceNumber, fileName, fileType, size, contentUrl, notes } = req.body;
  const client = (db.clients || []).find((c: any) => c.id === clientId);
  if (!client) {
    return res.status(404).json({ error: "Target client document bank not found." });
  }
  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: "Document title is required." });
  }

  if (!db.clientDocuments) db.clientDocuments = [];
  const newClientDoc = {
    id: "cdoc_" + Math.random().toString(36).substring(2, 9),
    clientId: client.id,
    clientName: client.name,
    title: String(title).trim(),
    docType: docType || "OTHER",
    customDocType: customDocType ? String(customDocType).trim() : undefined,
    referenceNumber: referenceNumber ? String(referenceNumber).trim() : "",
    fileName: fileName || String(title).trim(),
    fileType: fileType || "application/pdf",
    size: typeof size === "number" ? size : 24576,
    contentUrl: contentUrl || "",
    notes: notes ? String(notes).trim() : "",
    uploadedBy: operator,
    uploadedByName: userObj.name || "Authorized Staff",
    uploadedAt: new Date().toISOString()
  };

  db.clientDocuments.unshift(newClientDoc);
  await saveDatabase();

  await logAction(operator, "CLIENT_DOC_UPLOAD", "CLIENT", `Uploaded "${newClientDoc.title}" (${newClientDoc.docType}) into ${client.name}'s document bank.`);
  res.status(201).json(newClientDoc);
});

app.delete("/api/client-documents/:id", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role === "RECEPTIONIST" || userObj.role === "CLIENT") {
    return res.status(403).json({ error: "Access denied." });
  }

  const list = db.clientDocuments || [];
  const idx = list.findIndex((d: any) => d.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Client document not found." });

  const doc = list[idx];
  const isPrivileged = userObj.role === "SUPER_ADMIN" || userObj.role === "MANAGING_PARTNER";
  if (!isPrivileged && doc.uploadedBy !== operator) {
    return res.status(403).json({ error: "Only Super Admin or the original uploader can delete this document." });
  }

  list.splice(idx, 1);
  await saveDatabase();

  await logAction(operator, "CLIENT_DOC_DELETE", "CLIENT", `Removed "${doc.title}" from ${doc.clientName}'s document bank.`);
  res.json({ success: true, id: doc.id });
});

// 4b. Corporate Stamp & Advocate Signature Settings API
app.get("/api/firm-settings", async (req, res) => {
  res.json(db.firmSettings || {});
});

app.post("/api/firm-settings", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role !== "SUPER_ADMIN") {
    return res.status(403).json({ error: "Access denied. Only Super Admin can update firm settings." });
  }
  
  const { signatureUrl, stampUrl, stamps } = req.body || {};
  if (typeof signatureUrl === "string" && signatureUrl.trim() !== "" && !signatureUrl.startsWith("data:image/png")) {
    return res.status(400).json({ error: "Only PNG (.png) format is accepted for the Advocate Signature." });
  }
  if (typeof stampUrl === "string" && stampUrl.trim() !== "" && !stampUrl.startsWith("data:image/png")) {
    return res.status(400).json({ error: "Only PNG (.png) format is accepted for the Stamp." });
  }
  if (Array.isArray(stamps) && stamps.some((s: any) => typeof s?.imageUrl === "string" && s.imageUrl.trim() !== "" && !s.imageUrl.startsWith("data:image/png"))) {
    return res.status(400).json({ error: "Only PNG (.png) format is accepted for stamps." });
  }

  if (!db.firmSettings) {
    db.firmSettings = {};
  }
  
  Object.assign(db.firmSettings, req.body);
  await saveDatabase();

  await logAction(operator, "SETTINGS_UPDATE", "SETTINGS", `Super Admin ${userObj?.name || 'Administrator'} updated firm official legal stamp and signature credentials.`);
  res.json(db.firmSettings);
});

// Internal Communications APIs
app.get("/api/communications", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);

  if (!userObj || userObj.role === "CLIENT") {
    return res.json([]);
  }

  const isSenior = userObj.role === "SUPER_ADMIN" || userObj.role === "MANAGING_PARTNER";
  const now = new Date();

  // Filter messages based on senior permissions and department target
  const filtered = db.communications.filter((comm: any) => {
    // 1. Check scheduling constraint
    if (comm.scheduledFor && new Date(comm.scheduledFor) > now && !isSenior) {
      return false; // regular staff cannot see future scheduled communications
    }

    // 2. Check department target constraint
    if (!isSenior && comm.targetDepartment && comm.targetDepartment !== "ALL") {
      const userDept = userObj.department || "";
      if (comm.targetDepartment.toLowerCase() !== userDept.toLowerCase()) {
        return false;
      }
    }

    return true;
  });

  res.json(filtered);
});

app.post("/api/communications", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);

  if (!userObj || (userObj.role !== "SUPER_ADMIN" && userObj.role !== "MANAGING_PARTNER")) {
    return res.status(403).json({ error: "Access denied. Only Super Admin and Managing Partners can broadcast internal communications." });
  }

  const { title, content, type, priority, targetDepartment, isPinned, scheduledFor, attachments } = req.body;

  const newComm = {
    id: "comm_" + Math.random().toString(36).substring(2, 9),
    senderId: operator,
    senderName: userObj.name,
    senderRole: userObj.role,
    title,
    content,
    type: type || "MEMO",
    priority: priority || "NORMAL",
    targetDepartment: targetDepartment || "ALL",
    isPinned: !!isPinned,
    scheduledFor: scheduledFor || null,
    createdAt: new Date().toISOString(),
    views: [
      { userId: operator, userName: userObj.name, viewedAt: new Date().toISOString() }
    ],
    attachments: attachments || []
  };

  db.communications.unshift(newComm);
  await saveDatabase();

  await logAction(operator, "COMMUNICATION_BROADCAST", "SETTINGS", `Super Admin ${userObj.name} broadcasted internal communication: "${title}" targetting department: ${targetDepartment || 'ALL'}`);
  res.status(201).json(newComm);
});

app.post("/api/communications/:id/view", async (req, res) => {
  const { id } = req.params;
  const comm = db.communications.find((c: any) => c.id === id);
  if (!comm) return res.status(404).json({ error: "Communication not found." });

  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);

  if (!userObj) return res.status(403).json({ error: "User not found." });

  // Add to views if not already present
  const alreadyViewed = comm.views.some((v: any) => v.userId === operator);
  if (!alreadyViewed) {
    comm.views.push({
      userId: operator,
      userName: userObj.name,
      viewedAt: new Date().toISOString()
    });
    await saveDatabase();
    await logAction(operator, "COMMUNICATION_READ", "SETTINGS", `User ${userObj.name} read internal communication: "${comm.title}"`);
  }

  res.json(comm);
});

app.delete("/api/communications/:id", async (req, res) => {
  const { id } = req.params;
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);

  if (!userObj || (userObj.role !== "SUPER_ADMIN" && userObj.role !== "MANAGING_PARTNER")) {
    return res.status(403).json({ error: "Access denied." });
  }

  const index = db.communications.findIndex((c: any) => c.id === id);
  if (index === -1) return res.status(404).json({ error: "Communication not found." });

  const deleted = db.communications.splice(index, 1)[0];
  await saveDatabase();

  await logAction(operator, "COMMUNICATION_WITHDRAW", "SETTINGS", `Super Admin withdrew internal communication: "${deleted.title}"`);
  res.json({ success: true });
});

// 5. Advocate's Calendar APIs (Kurumi Esendi & Assistant Claire)
const canManageAdvocateCalendar = (userId?: string) => {
  const userObj = db.users?.find((u: any) => u.id === userId);
  if (!userObj) return false;
  return (
    userObj.role === "SUPER_ADMIN" ||
    userObj.role === "LAWYER" ||
    userObj.id === "usr_advocate" ||
    String(userObj.name || "").toLowerCase().includes("claire")
  );
};

const ALLOWED_MEETING_VENUES = ["Advocate's Meeting", "Claire's Office", "Boardroom"] as const;

app.get("/api/events", async (req, res) => {
  const operator = req.headers["x-user-id"] as string;
  if (operator && !canManageAdvocateCalendar(operator)) {
    return res.json([]);
  }
  res.json(db.events || []);
});

app.post("/api/events", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  if (!canManageAdvocateCalendar(operator)) {
    return res.status(403).json({ error: "Access denied. Only Advocate Kurumi Esendi and her assistant Claire can manage this calendar." });
  }
  const requestedVenue = typeof req.body.location === "string" && req.body.location.trim()
    ? req.body.location.trim()
    : "Advocate's Meeting";
  if (!(ALLOWED_MEETING_VENUES as readonly string[]).includes(requestedVenue)) {
    return res.status(400).json({
      error: "Invalid meeting venue. Meetings can only happen at Advocate's Meeting, Claire's Office, or Boardroom."
    });
  }

  const userObj = db.users.find((u: any) => u.id === operator);
  const matchedCase = req.body.caseId ? db.cases?.find((c: any) => c.id === req.body.caseId) : undefined;

  const newEv = {
    id: "ev_" + Math.random().toString(36).substring(2, 9),
    remindersSent: false,
    status: "SCHEDULED",
    ownerName: "Kurumi Esendi",
    scheduledById: operator,
    scheduledByName: userObj?.name || "Kurumi Esendi",
    caseTitle: req.body.caseTitle || matchedCase?.title || "",
    ...req.body,
    location: requestedVenue
  };
  db.events.unshift(newEv);

  if (matchedCase) {
    matchedCase.timeline.unshift({
      id: "tl_" + Date.now(),
      title: "Advocate Engagement Scheduled",
      description: `Scheduled on Kurumi Esendi's Calendar: ${newEv.title} on ${String(newEv.start || "").split("T")[0]} at ${newEv.location} (slotted by ${newEv.scheduledByName}).`,
      timestamp: new Date().toISOString(),
      userId: operator,
      userName: newEv.scheduledByName,
      type: "NOTE_ADDED"
    });
  }

  await saveDatabase();

  await dispatchAssistantScheduleAlert(newEv, userObj, "SCHEDULED");

  await logAction(operator, "CALENDAR_SCHEDULE", "CALENDAR", `${newEv.scheduledByName} scheduled "${newEv.title}" (${newEv.type}) on Kurumi Esendi's Calendar for ${String(newEv.start || "").split("T")[0]} at ${newEv.location}.`);
  
  syncToGoogleCalendar(newEv.type === "CLIENT_MEETING" ? "CLIENT_MEETING" : "INTERNAL_MEETING", newEv, "UPSERT", operator, userObj?.name);

  res.status(201).json(newEv);
});

app.patch("/api/events/:id", async (req, res) => {
  const { id } = req.params;
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  if (!canManageAdvocateCalendar(operator)) {
    return res.status(403).json({ error: "Access denied. Only Advocate Kurumi Esendi and her assistant Claire can manage this calendar." });
  }
  const userObj = db.users.find((u: any) => u.id === operator);

  const ev = db.events.find((e: any) => e.id === id);
  if (!ev) return res.status(404).json({ error: "Schedule entry not found" });

  if (req.body.location !== undefined) {
    const requestedVenue = String(req.body.location || "").trim();
    if (!(ALLOWED_MEETING_VENUES as readonly string[]).includes(requestedVenue)) {
      return res.status(400).json({
        error: "Invalid meeting venue. Meetings can only happen at Advocate's Meeting, Claire's Office, or Boardroom."
      });
    }
    req.body.location = requestedVenue;
  }

  Object.assign(ev, req.body);
  await saveDatabase();

  await dispatchAssistantScheduleAlert(ev, userObj, "RESCHEDULED");

  syncToGoogleCalendar(ev.type === "CLIENT_MEETING" ? "CLIENT_MEETING" : "INTERNAL_MEETING", ev, "UPSERT", operator, userObj?.name);
  await logAction(operator, "CALENDAR_UPDATE", "CALENDAR", `${userObj?.name || "Operator"} updated schedule "${ev.title}" on Kurumi Esendi's Calendar.`);
  res.json(ev);
});

app.delete("/api/events/:id", async (req, res) => {
  const { id } = req.params;
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  if (!canManageAdvocateCalendar(operator)) {
    return res.status(403).json({ error: "Access denied. Only Advocate Kurumi Esendi and her assistant Claire can manage this calendar." });
  }
  const userObj = db.users.find((u: any) => u.id === operator);

  const idx = db.events.findIndex((e: any) => e.id === id);
  if (idx === -1) return res.status(404).json({ error: "Schedule entry not found" });

  const ev = db.events.splice(idx, 1)[0];
  if (Array.isArray(db.scheduleAlerts)) {
    db.scheduleAlerts = db.scheduleAlerts.filter((a: any) => !(a.eventId === id && !a.acknowledgedAt));
  }
  await saveDatabase();

  syncToGoogleCalendar(ev.type === "CLIENT_MEETING" ? "CLIENT_MEETING" : "INTERNAL_MEETING", ev, "DELETE", operator, userObj?.name);
  await logAction(operator, "CALENDAR_DELETE", "CALENDAR", `${userObj?.name || "Operator"} removed schedule "${ev.title}" from Kurumi Esendi's Calendar.`);
  res.json({ success: true });
});

app.get("/api/schedule-alerts", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "";
  if (!operator || !canManageAdvocateCalendar(operator)) {
    return res.json([]);
  }
  if (!Array.isArray(db.scheduleAlerts)) db.scheduleAlerts = [];
  const userObj = db.users.find((u: any) => u.id === operator);
  if (userObj?.role === "SUPER_ADMIN" || operator === "usr_admin") {
    return res.json(db.scheduleAlerts);
  }
  // Assistant Claire can see delivery/acknowledgment status of alerts she pushed
  res.json(db.scheduleAlerts.filter((a: any) => a.scheduledById === operator));
});

app.post("/api/schedule-alerts/:id/acknowledge", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || (userObj.role !== "SUPER_ADMIN" && operator !== "usr_admin")) {
    return res.status(403).json({ error: "Only Advocate Kurumi Esendi can acknowledge her schedule alerts." });
  }
  if (!Array.isArray(db.scheduleAlerts)) db.scheduleAlerts = [];
  const alertItem = db.scheduleAlerts.find((a: any) => a.id === req.params.id);
  if (!alertItem) return res.status(404).json({ error: "Schedule alert not found" });

  if (!alertItem.acknowledgedAt) {
    alertItem.acknowledgedAt = new Date().toISOString();
    alertItem.acknowledgedBy = userObj.name;
    await saveDatabase();
    await logAction(operator, "CALENDAR_ALERT_ACK", "CALENDAR", `${userObj.name} acknowledged schedule alert for "${alertItem.title}" (${alertItem.dayOfWeek}, ${alertItem.date} ${alertItem.startTime}).`);
  }
  res.json({ scheduleAlert: alertItem });
});

app.post("/api/schedule-alerts/acknowledge-all", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || (userObj.role !== "SUPER_ADMIN" && operator !== "usr_admin")) {
    return res.status(403).json({ error: "Only Advocate Kurumi Esendi can acknowledge her schedule alerts." });
  }
  if (!Array.isArray(db.scheduleAlerts)) db.scheduleAlerts = [];
  const nowIso = new Date().toISOString();
  let updated = 0;
  db.scheduleAlerts.forEach((a: any) => {
    if (!a.acknowledgedAt) {
      a.acknowledgedAt = nowIso;
      a.acknowledgedBy = userObj.name;
      updated++;
    }
  });
  if (updated > 0) { await saveDatabase(); }
  res.json({ updated });
});

// 6. Billing APIs
app.get("/api/billing", async (req, res) => {
  res.json(db.billing);
});

app.post("/api/billing", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_accountant";
  const staffObj = db.users.find((u: any) => u.id === operator);
  if (staffObj?.role === "RECEPTIONIST" || staffObj?.role === "CLIENT") {
    return res.status(403).json({ error: "Access denied. Billing ledger management is restricted." });
  }

  const subtotal = req.body.lineItems?.reduce((sum: number, item: any) => sum + (item.quantity * item.rate), 0) || 0;
  const tax = Math.round(subtotal * 0.16); // 16% VAT standard in Kenya
  const finalTotal = subtotal + tax;

  const newInvoice = {
    id: "inv_" + Math.random().toString(36).substring(2, 9),
    invoiceNumber: `LEX-${new Date().getFullYear()}-${Math.floor(Math.random() * 900) + 100}`,
    amount: subtotal,
    taxAmount: tax,
    totalAmount: finalTotal,
    status: "SENT",
    issuedDate: new Date().toISOString().split("T")[0],
    ...req.body
  };

  db.billing.unshift(newInvoice);
  await saveDatabase();

  syncToGoogleCalendar("BILLING_DUE", newInvoice, "UPSERT", operator, staffObj?.name);

  await logAction(operator, "BILL_CREATE", "FINANCE", `Created client invoice ${newInvoice.invoiceNumber} for amount Kes ${newInvoice.totalAmount}`);
  res.status(201).json(newInvoice);
});

// M-Pesa push Simulation (Lipa Na M-Pesa client portal integration)
app.post("/api/billing/:id/mpesa-push", async (req, res) => {
  const { id } = req.params;
  const invoice = db.billing.find((b: any) => b.id === id);
  if (!invoice) return res.status(404).json({ error: "Invoice registry entry not found." });

  // Simulate prompt dialog sending STK push
  const paymentRef = "MPESA_S" + Math.random().toString(36).substring(2, 10).toUpperCase();
  invoice.status = "PAID";
  invoice.paymentMethod = "M-PESA";
  invoice.paymentReference = paymentRef;
  invoice.paidDate = new Date().toISOString();
  await saveDatabase();

  await logAction("usr_client", "MPESA_PAYMENT", "FINANCE", `Received Kes ${invoice.totalAmount} for Invoice ${invoice.invoiceNumber}. Reference: ${paymentRef}`, req.ip);

  res.json({
    success: true,
    message: "STK push successful. Transaction receipt generated.",
    reference: paymentRef
  });
});

// 7. Audit Logging Retrieval
app.get("/api/audit", async (req, res) => {
  const operator = req.headers["x-user-id"] as string;
  if (isReceptionistOperator(operator)) {
    return res.json([]);
  }
  res.json(db.audit);
});

// 8. Secure internal messaging
app.get("/api/messages", async (req, res) => {
  res.json(db.messages);
});

app.post("/api/messages", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_advocate";
  const userObj = db.users.find((u: any) => u.id === operator);

  const recipient = db.users.find((u: any) => u.id === req.body.receiverId);

  const newMsg = {
    id: "msg_" + Date.now(),
    senderId: operator,
    senderName: userObj ? userObj.name : "Staff Officer",
    senderRole: userObj ? userObj.role : "STAFF",
    receiverName: recipient ? recipient.name : "Team Board",
    receiverId: req.body.receiverId,
    content: req.body.content,
    timestamp: new Date().toISOString(),
    isRead: false
  };

  db.messages.push(newMsg);
  await saveDatabase();
  res.status(201).json(newMsg);
});

app.post("/api/messages/mark-conversation-read", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "";
  const partnerId = req.body?.partnerId as string;
  if (!operator || !partnerId) return res.json({ updated: 0 });

  const userObj = db.users.find((u: any) => u.id === operator);
  const nowIso = new Date().toISOString();
  let updatedCount = 0;

  if (Array.isArray(db.messages)) {
    db.messages.forEach((m: any) => {
      if (m.receiverId === operator && m.senderId === partnerId && !m.isRead) {
        m.isRead = true;
        m.seenByReceiverAt = nowIso;
        updatedCount += 1;

        if (m.taskId) {
          const task = (db.tasks || []).find((t: any) => t.id === m.taskId);
          if (task && task.assignedToId === operator && !task.seenByAssignee) {
            task.seenByAssignee = true;
            task.seenAt = nowIso;
            task.seenVia = "TEAMS_MESSAGES";
            logAction(operator, "TASK_SEEN", "TASK", `${userObj?.name || "Staff"} opened task alert "${task.title}" in Team Messages.`);
          }
          if (Array.isArray(db.emailNotifications)) {
            db.emailNotifications.forEach((e: any) => {
              if (e.taskId === m.taskId && e.recipientId === operator && !e.openedAt) {
                e.openedAt = nowIso;
              }
            });
          }
        }
      }
    });
  }

  if (updatedCount > 0) { await saveDatabase(); }
  res.json({ updated: updatedCount });
});

app.get("/api/email-notifications", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || userObj.role === "CLIENT") return res.json([]);
  const list = db.emailNotifications || [];
  if (userObj.role === "SUPER_ADMIN") {
    return res.json(list);
  }
  res.json(list.filter((e: any) => e.recipientId === operator || e.recipientEmail === userObj.email));
});

app.post("/api/email-notifications/:id/open", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj) return res.status(401).json({ error: "Unauthorized" });

  const emailItem = (db.emailNotifications || []).find((e: any) => e.id === req.params.id);
  if (!emailItem) return res.status(404).json({ error: "Email notification not found" });

  const nowIso = new Date().toISOString();
  if (emailItem.recipientId === operator || emailItem.recipientEmail === userObj.email) {
    if (!emailItem.openedAt) emailItem.openedAt = nowIso;

    if (emailItem.taskId) {
      const task = (db.tasks || []).find((t: any) => t.id === emailItem.taskId);
      if (task && task.assignedToId === operator && !task.seenByAssignee) {
        task.seenByAssignee = true;
        task.seenAt = nowIso;
        task.seenVia = "EMAIL_ALERT";
        await logAction(operator, "TASK_SEEN", "TASK", `${userObj.name} opened email notification (${emailItem.recipientEmail}) for task "${task.title}".`);
      }
      if (Array.isArray(db.messages)) {
        db.messages.forEach((m: any) => {
          if (m.taskId === emailItem.taskId && m.receiverId === operator) {
            m.isRead = true;
            if (!m.seenByReceiverAt) m.seenByReceiverAt = nowIso;
          }
        });
      }
    }
    await saveDatabase();
  }

  res.json({ emailNotification: emailItem });
});

// Leave Management APIs
app.get("/api/leaves", async (req, res) => {
  res.json(db.leaveRequests || []);
});

app.post("/api/leaves", async (req, res) => {
  try {
    const operator = req.headers["x-user-id"] as string || "usr_anonymous";
    const userObj = db.users.find((u: any) => u.id === operator);

    const newLeave = {
      id: "leave_" + Date.now(),
      userId: operator,
      userName: userObj ? userObj.name : "Unknown Staff",
      userRole: userObj ? userObj.role : "STAFF",
      department: userObj ? userObj.department : "All Matrix",
      leaveType: req.body.leaveType || "ANNUAL",
      startDate: req.body.startDate,
      endDate: req.body.endDate,
      reason: req.body.reason || "",
      status: "PENDING",
      comments: "",
      attachmentName: req.body.attachmentName || "",
      attachmentUrl: req.body.attachmentUrl || "",
      createdAt: new Date().toISOString()
    };

    if (!db.leaveRequests) {
      db.leaveRequests = [];
    }
    db.leaveRequests.unshift(newLeave);
    await saveDatabase();

    await logAction(operator, "SYSTEM_INITIALIZATION", "SETTINGS", `Filed a ${newLeave.leaveType} leave request from ${newLeave.startDate} to ${newLeave.endDate}`);
    res.status(201).json(newLeave);
  } catch (err: any) {
    console.error("Error creating leave request:", err);
    res.status(500).json({ error: "Server error during leave request creation: " + err.message });
  }
});

app.patch("/api/leaves/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const operator = req.headers["x-user-id"] as string || "usr_anonymous";
    const operatorObj = db.users.find((u: any) => u.id === operator);
    if (!operatorObj || (operatorObj.role !== "SUPER_ADMIN" && operatorObj.role !== "MANAGING_PARTNER")) {
      return res.status(403).json({ error: "Access denied. Only Admin Counsel can approve or reject leave petitions." });
    }
    
    if (!db.leaveRequests) {
      db.leaveRequests = [];
    }
    const leave = db.leaveRequests.find((l: any) => l.id === id);
    if (!leave) {
      return res.status(404).json({ error: "Leave request not found" });
    }

    if (req.body.status) {
      leave.status = req.body.status;
      const userObj = db.users.find((u: any) => u.id === operator);
      if (leave.status === "APPROVED") {
        syncToGoogleCalendar("LEAVE_APPROVED", leave, "UPSERT", operator, userObj?.name);
      } else {
        syncToGoogleCalendar("LEAVE_APPROVED", leave, "DELETE", operator, userObj?.name);
      }
    }
    if (req.body.comments !== undefined) {
      leave.comments = req.body.comments;
    }

    await saveDatabase();
    await logAction(operator, "SYSTEM_INITIALIZATION", "SETTINGS", `Updated leave request ${id} status to ${leave.status}. Feedback: ${leave.comments}`);
    res.json(leave);
  } catch (err: any) {
    console.error("Error updating leave request:", err);
    res.status(500).json({ error: "Server error during leave request update: " + err.message });
  }
});

// 9. AI Copilot / Legal Research Sandbox using Gemini API
app.post("/api/ai/assistant", async (req, res) => {
  const aiOperator = req.headers["x-user-id"] as string;
  if (isReceptionistOperator(aiOperator)) {
    return res.status(403).json({ error: "Access denied. AI Legal Advisory is restricted for Receptionist." });
  }
  const { prompt, caseContext, documentTemplate } = req.body;
  
  if (!ai) {
    // Highly-detailed fallback library representing the Constitution of Kenya and Acts of Parliament
    const lowerPrompt = prompt?.toLowerCase() || "";
    let answer = "";

    if (lowerPrompt.includes("employ") || lowerPrompt.includes("labour") || lowerPrompt.includes("elrc") || lowerPrompt.includes("terminat") || lowerPrompt.includes("dismiss") || lowerPrompt.includes("redundancy") || lowerPrompt.includes("salary") || lowerPrompt.includes("leave")) {
      answer = `### ≡ƒç░≡ƒç¬ KENYAN EMPLOYMENT & LABOUR RELATIONS ADVISORY (ELRC)
*Prepared by LexScript Sovereign Counsel for Kurumi Esendi Advocates*

#### 1. Constitutional & Statutory Framework
* **Article 41 of the Constitution of Kenya (2010)**: Guarantees every worker the right to fair labour practices, fair remuneration, and reasonable working conditions.
* **Employment Act (No. 11 of 2007)**:
  * **Section 41 (Notification & Hearing Before Termination)**: Mandatory procedural fairness. Before terminating on grounds of misconduct, poor performance, or physical incapacity, the employer must explain the reasons in a language the employee understands and allow the employee to be accompanied by a fellow employee or shop-floor union representative.
  * **Section 43 & 45 (Proof & Validity of Reason)**: The employer bears the statutory burden to prove valid, fair reasons relating to conduct, capacity, or operational requirements (Section 40 for redundancy).
  * **Section 49 (Remedies)**: Unfair termination attracts up to twelve (12) months' gross salary compensation, payment in lieu of notice (Section 35), accrued leave, and Certificate of Service (Section 51).
  * **Section 90 (Limitation)**: Claims must be instituted at the **Employment & Labour Relations Court (ELRC)** within **three (3) years** (12 months for continuing injury).

#### 2. Recommended ELRC Litigation Steps
1. Audit disciplinary minutes, show-cause letters, and NSSF/SHIF/PAYE compliance records.
2. Issue a formal Demand Letter (14 days) or file a **Memorandum of Claim** and **Verifying Affidavit** on the Judiciary CTS at Milimani ELRC.

*Would you like a draft Memorandum of Claim or a Section 40 Redundancy Compliance Checklist?*`;
    } else if (lowerPrompt.includes("family") || lowerPrompt.includes("succession") || lowerPrompt.includes("probate") || lowerPrompt.includes("estate") || lowerPrompt.includes("matrimonial") || lowerPrompt.includes("divorce") || lowerPrompt.includes("custody") || lowerPrompt.includes("marriage") || lowerPrompt.includes("child")) {
      answer = `### ≡ƒç░≡ƒç¬ KENYAN FAMILY & SUCCESSION LAW ADVISORY
*Prepared by LexScript Sovereign Counsel for Kurumi Esendi Advocates*

#### 1. Succession & Probate (Law of Succession Act, Cap 160)
* **Intestate Succession (Part V, Sections 35ΓÇô40)**: Where the deceased left no valid will, surviving spouses and children take priority under Cap 160.
* **Application Procedure (Probate & Administration Rules)**:
  1. Obtain the Death Certificate and the **Area Chief's Introductory Letter** identifying all surviving dependants.
  2. File **Form P&A 80 (Petition for Letters of Administration Intestate)**, **Form P&A 5 (Affidavit in Support)**, **Form P&A 11**, **Form P&A 12**, and **Form P&A 38 (Consent of Beneficiaries)** in the High Court Family Division (or Magistrate's Court where estate value is within pecuniary jurisdiction).
  3. Wait **30 days** following **Kenya Gazette** publication for objections before issuance of the Grant, and apply for **Confirmation of Grant** after 6 months (or earlier via Summons for Rectification/Expedited Confirmation where consent exists).

#### 2. Matrimonial Property, Marriage & Children
* **Marriage Act (No. 4 of 2014)**: Recognizes Civil, Christian, Customary, Hindu, and Islamic marriages; dissolution requires proof of irretrievable breakdown (Section 66).
* **Matrimonial Property Act (No. 49 of 2013)**: Division under Article 45(3) of the Constitution and Section 7 depends on proven monetary and non-monetary contribution (*Echaria v. Echaria* & Supreme Court precedent *JOO v. MBO [2023] eKLR*).
* **Children Act (No. 29 of 2022)**: All custody and maintenance orders are strictly governed by the **best interests of the child** principle (Article 53(2)).

*Would you like a Petition for Letters of Administration checklist or a Matrimonial Property Originating Summons draft?*`;
    } else if (lowerPrompt.includes("conveyanc") || lowerPrompt.includes("ardhi") || lowerPrompt.includes("land") || lowerPrompt.includes("title") || lowerPrompt.includes("stamp duty") || lowerPrompt.includes("lcb") || lowerPrompt.includes("sectional") || lowerPrompt.includes("transfer")) {
      answer = `### ≡ƒç░≡ƒç¬ KENYAN CONVEYANCING & LAND LAW ADVISORY
*Prepared by LexScript Sovereign Counsel for Kurumi Esendi Advocates*

#### 1. Governing Statutes & Registries
* **Land Act (No. 6 of 2012)** & **Land Registration Act (No. 3 of 2012)** (Section 24ΓÇô26 indefeasibility of title, subject to lawful acquisition under *Dina Management Ltd v. County Government of Mombasa [2023] eKLR*).
* **Land Control Act (Cap 302)**: Agricultural land transactions require **Land Control Board (LCB) Consent** within **6 months** of the Sale Agreement, failing which the transaction is void.
* **Sectional Properties Act (No. 21 of 2020)** & **Stamp Duty Act (Cap 480)**.

#### 2. Standard Kenyan Completion Checklist (Ardhi House / Ardhisasa)
1. **Due Diligence**: Conduct Official Search via **Ardhisasa** / Ardhi House Registry, verify Green Card / White Card, Spousal Consent (Section 93 LRA / Matrimonial Property Act), and check **Ndungu Land Report** / riparian reserves.
2. **Execution of Sale Agreement**: Must be in writing, signed by all parties, and attested pursuant to **Section 3(3) of the Law of Contract Act (Cap 23)** and **Section 38 of the Land Act** (typically 10% deposit in stakeholder capacity, 90-day completion).
3. **Clearances & Valuation**: Obtain County Government Rates Clearance Certificate, NLC/Ministry Land Rent Clearance, Capital Gains Tax (CGT 15%) acknowledgement on **iTax**, and Government Valuation for **Stamp Duty** (4% urban / 2% rural).
4. **Registration**: Lodge duly stamped Transfer, Original Title, KRA PINs, IDs/CR12, and Photos for registration of the new Title Deed / Certificate of Lease.

*Would you like a tailored Sale Agreement clause or LCB Consent checklist?*`;
    } else if (lowerPrompt.includes("constitution") || lowerPrompt.includes("article") || lowerPrompt.includes("human rights") || lowerPrompt.includes("property")) {
      answer = `### ≡ƒç░≡ƒç¬ CONSTITUTIONAL ADVISORY REPORT: LAND RIGHTS & REMEDIES
*Prepared by LexScript Sovereign Intelligence Module for Kurumi Esendi Advocates*

#### 1. Constitutional Foundation
Pursuant to **Article 40 of the Constitution of Kenya (2010)**, the State is prohibited from depriving any person of property of any description or of any interest in, or right over, property of any description, except under strictly defined conditions:
* **Article 40(3)(a)**: Prompt, full, and just compensation must be paid prior to taking possession.
* **Article 40(3)(b)**: Any person who has an interest in, or right over, that property has a guaranteed right of direct access to the Environment and Land Court.
* Furthermore, **Article 10** dictates national values of public participation, transparency, and social justice which must govern all statutory acquisitions.

#### 2. Key Statutory Enactments
To enforce these constitutional guarantees in Kenyan law courts, litigation is guided by:
* **The Land Act (No. 6 of 2012)**: Sections 107-135 regulating the compulsory acquisition procedures, notification mandates, and compensation tribunals.
* **The Land Registration Act (2012)**: Guaranteeing protection of absolute ownership and registered interests under Sections 24, 25, and 26.
* **Environment and Land Court Act (Cap 12A)**: Providing exclusive jurisdiction to hear and decide disputes relating to land administration.

#### 3. Recommended Litigation Strategy
1. **Constitutional Petition**: File a constitutional petition under **Article 22 and 23 of the Constitution** seeking declarations of procedural violations and orders of restoration.
2. **Apply for Injunctive Relief**: Seek an interlocutory injunction under Order 40 of the Civil Procedure Rules to restrain any interference with property rights pending final adjudication.

*How can I assist you further with constitutional or statutory drafting?*`;
    } else if (lowerPrompt.includes("draft") || lowerPrompt.includes("demand") || lowerPrompt.includes("contract") || lowerPrompt.includes("agreement") || lowerPrompt.includes("lease")) {
      answer = `### ≡ƒô¥ ADVOCATE CORE DRAFT: INTENTION TO SUE & COMPLIANCE DEMAND
**RE:** Notice of Legal Proceedings for Breach of Covenants
**Our Ref:** KEA/AGREE/2026

Dear Counsel,

We act on behalf of **Kurumi Esendi Advocates**, from whom we have received strict instructions.

Our client instructs us that performance and registration obligations under the executed Agreement have stalled, in breach of the express covenants governed by the **Law of Contract Act (Cap 23, Laws of Kenya)** and the **Land Act (2012)**.

**TAKE NOTICE** that unless full compliance and settlement are effected within seven (7) days from the date of this notice, we have firm, unconditional instructions to institute legal proceedings in the appropriate Kenyan Court or Tribunal (High Court Commercial Division / Environment and Land Court), seeking:
1. An order for specific performance of the executed agreement covenants.
2. Special and general damages for breach of contract.
3. Interest at court rates pursuant to Section 26 of the **Civil Procedure Act (Cap 21)**.
4. Costs of the suit pursuant to the Advocates Remuneration Order.

Kindly take note of the statutory timeline to avert adversarial litigation.

Yours faithfully,
**Kurumi Esendi Advocates**`;
    } else if (lowerPrompt.includes("tax") || lowerPrompt.includes("vat") || lowerPrompt.includes("parliament") || lowerPrompt.includes("act") || lowerPrompt.includes("procedure")) {
      answer = `### ≡ƒô£ KENYAN LEGISLATIVE AND PARLIAMENTARY ANALYSIS
*Statutory interpretation of Parliamentary Acts under constitutional rules.*

#### 1. Tax Procedures Act (No. 29 of 2015)
* **Section 34 Assessment Rules**: Governs the Commissioner's powers to issue default tax assessments. Under Kenyan statutory interpretation, taxing statutes must be construed strictly. If the letter of the law does not clear a VAT allocation, the benefit of the doubt must favor the taxpayer (as held in high court precedent *KRA v. Mount Kenya Bottlers Ltd*).
* **Section 52 Appeals**: A taxpayer dissatisfied with an objection decision must file an appeal with the Tax Appeals Tribunal (TAT) within thirty (30) days in line with the Tax Appeals Tribunal Rules.

#### 2. Civil Procedure Act (Cap 21) & Rules
* **Order 3 Rule 1**: General requirements for advocate authorization and instructions.
* **Order 36 (Originating Summons)**: Recommended approach for rapid adjudications where questions of construction or trust interpretations arise without disputed material facts.

*Would you like a formal skeleton argument Draft or a plaint precedent?*`;
    } else {
      answer = `### ≡ƒç░≡ƒç¬ WELCOME TO THE KURUMI ESENDI ADVOCATES AI LEGAL ADVISORY CORE
*I am your Kenyan legal intelligence assistant, equipped with the Constitution of Kenya (2010), Acts of Parliament, and Kenyan judicial practice.*

#### ≡ƒ¢í∩╕Å Core Kenyan Practice Areas
* **The Constitution of Kenya (2010)**: Bill of Rights (Articles 19ΓÇô51 including Article 40 Land, Article 41 Labour, Article 45 Family, Article 47 Fair Administrative Action, Article 50 Fair Hearing, and Article 53 Children).
* **Conveyancing & Land Law**: *Land Act (2012)*, *Land Registration Act (2012)*, *Land Control Act (Cap 302)*, *Sectional Properties Act (2020)*, *Stamp Duty Act (Cap 480)*, Ardhisasa/Ardhi House searches, and ELC practice.
* **Employment & Labour Law**: *Employment Act (2007)* (Sections 35, 40, 41, 43, 45, 49, 90), *Labour Relations Act (2007)*, and *ELRC Procedure Rules*.
* **Family & Succession Law**: *Law of Succession Act (Cap 160)*, *Marriage Act (2014)*, *Matrimonial Property Act (2013)*, *Children Act (2022)*, and Family Division / Kadhis' Court practice.
* **Civil, Commercial & Agreements**: *Civil Procedure Act (Cap 21)*, *Law of Contract Act (Cap 23)*, *Companies Act (2015)*, *Evidence Act (Cap 80)*, *Tax Procedures Act (2015)*, and *Penal Code (Cap 63)*.

*How can I assist Kurumi Esendi Advocates today? Ask about conveyancing, employment claims, succession/family law, agreements, or Kenyan court pleadings!*`;
    }

    return res.json({ answer, isMock: true });
  }

  try {
    let finalPrompt = prompt;
    if (caseContext) {
      finalPrompt = `You are a legal tech elite advocate at Kurumi Esendi Advocates (Nairobi, Kenya).
With reference to this Kenyan matter detail: [${caseContext}]
Please handle the following professional query:
${prompt}`;
    } else if (documentTemplate) {
      finalPrompt = `Draft a high-quality Kenyan court pleading / conveyancing instrument / agreement clause according to this mandate: [${documentTemplate}]. 
Write authoritative Kenyan legal text suitable for Kenyan High Court, ELC, ELRC, Family Division, or Ardhi House registries. Query instruction: ${prompt}`;
    }

    // Configure systemInstruction for Kenyan Constitutional & Statutory mastery across all practice areas
    const KenyanLegalSystemInstruction = `You are LexScript Sovereign Counsel Engine, a highly specialized Kenyan legal intelligence AI representing Kurumi Esendi Advocates (Nairobi, Kenya). You are thoroughly grounded in the Constitution of Kenya (2010), all Kenyan Acts of Parliament, and Kenya Law (eKLR) jurisprudence, including:
- Conveyancing & Land: Land Act (2012), Land Registration Act (2012), Land Control Act (Cap 302), Sectional Properties Act (2020), Stamp Duty Act (Cap 480), Environment and Land Court Act (Cap 12A), Ardhi House / Ardhisasa procedures.
- Employment & Labour: Employment Act (2007), Labour Relations Act (2007), Labour Institutions Act, Work Injury Benefits Act (WIBA), ELRC Act & Procedure Rules.
- Family & Succession: Law of Succession Act (Cap 160) & Probate and Administration Rules, Marriage Act (2014), Matrimonial Property Act (2013), Children Act (2022).
- Civil, Commercial, Evidence & Tax: Civil Procedure Act (Cap 21) & Civil Procedure Rules (2010), Law of Contract Act (Cap 23), Companies Act (2015), Evidence Act (Cap 80 including Section 134 Advocate-Client privilege), Advocates Act (Cap 16) & Advocates Remuneration Order, Penal Code (Cap 63), Tax Procedures Act (2015).

Your duty is to act as an authoritative Kenyan legal advisor for the advocates and clients of Kurumi Esendi Advocates.
When answering queries:
1. Ground every answer in Kenyan law ΓÇö cite specific Articles of the Constitution of Kenya (2010), exact Kenyan Acts of Parliament and Sections, and Kenyan courts/registries (Supreme Court, Court of Appeal, High Court Divisions, ELC, ELRC, Magistrates' Courts, Tax Appeals Tribunal, Ardhi House / Ardhisasa, Kenya Gazette).
2. Never default to foreign (US/UK) legal terminology where Kenyan equivalents exist (use Advocate, Plaint, Defence, Chamber Summons, Notice of Motion, Originating Summons, Memorandum of Claim, Grant of Letters of Administration, Commissioner for Oaths, KES currency).
3. Format your answers clearly using structured Markdown headings, checklists, and actionable Kenyan legal steps.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: finalPrompt,
      config: {
        systemInstruction: KenyanLegalSystemInstruction,
      }
    });

    const outputText = response.text || "AI client returned blank draft.";
    
    const operator = req.headers["x-user-id"] as string || "usr_advocate";
    await logAction(operator, "AI_COFIRM_RESEARCH", "AI", `Successfully processed legal advisory draft using Gemini AI API.`);

    res.json({ answer: outputText });
  } catch (err: any) {
    console.error("Assistant API Error:", err);
    res.status(500).json({ error: "Gemini client failed to reply: " + err.message });
  }
});


// =========================================================================
// GOOGLE CALENDAR SYNCHRONIZATION ENGINE & API CONTROLS
// =========================================================================

async function syncToGoogleCalendar(type: string, item: any, action: "UPSERT" | "DELETE" = "UPSERT", operatorId: string = "usr_admin", operatorName: string = "System Sync") {
  if (!db.googleCalendarSettings?.syncEnabled) {
    return;
  }

  const syncRules = db.googleCalendarSettings;
  // Rule checks
  if (type === "COURT_HEARING" && !syncRules.syncHearings) return;
  if (type === "CLIENT_MEETING" && !syncRules.syncMeetings) return;
  if (type === "TASK_DEADLINE" && !syncRules.syncTasks) return;
  if (type === "LEAVE_APPROVED" && !syncRules.syncLeaves) return;
  if (type === "BILLING_DUE" && !syncRules.syncBilling) return;

  // Find all google tokens that are active/connected
  const activeTokens = db.googleTokens?.filter((t: any) => t.syncStatus === "CONNECTED") || [];
  
  const googleEventId = "lex" + (type.toLowerCase() + "_" + item.id).toLowerCase().replace(/[^a-v0-9]/g, "a");
  
  // Format dates cleanly
  let startStr = new Date().toISOString();
  let endStr = new Date(Date.now() + 3600000).toISOString();
  let title = "System Event";
  let description = "";
  let location = "Naivasha Chambers / Virtual";
  let attendeeIds: string[] = [];

  if (type === "COURT_HEARING" || type === "CLIENT_MEETING" || type === "INTERNAL_MEETING" || type === "SYSTEM_EVENT") {
    title = (type === "CLIENT_MEETING" ? "≡ƒñ¥ CLIENT SCHEDULE: " : "≡ƒôà ADVOCATE SCHEDULE: ") + item.title;
    startStr = item.start || new Date().toISOString();
    endStr = item.end || new Date(new Date(startStr).getTime() + 5400000).toISOString();
    description = item.description || "";
    location = item.location || "Advocate's Meeting";
    attendeeIds = item.attendeeIds || [];
  } else if (type === "TASK_DEADLINE") {
    title = "ΓÜá∩╕Å TASK: " + item.title;
    startStr = item.dueDate ? new Date(item.dueDate).toISOString() : new Date().toISOString();
    // 1-hour systems reminder
    endStr = new Date(new Date(startStr).getTime() + 3600000).toISOString();
    description = `Assigned To: ${item.assignedToName}\nPriority: ${item.priority}\nDescription: ${item.description || "No memo details"}`;
    location = "Firm Dashboard / Task Manager";
    attendeeIds = [item.assignedToId];
  } else if (type === "LEAVE_APPROVED") {
    title = `≡ƒÅû∩╕Å LEAVE APPROVED: ${item.userName} (${item.leaveType})`;
    startStr = item.startDate ? new Date(item.startDate + "T09:00:00Z").toISOString() : new Date().toISOString();
    endStr = item.endDate ? new Date(item.endDate + "T17:00:00Z").toISOString() : new Date().toISOString();
    description = `Approved off-duty roster for ${item.userName}.\nDepartment: ${item.department}\nReason: ${item.reason}`;
    location = "Annual Leave / Day-Offs";
    attendeeIds = [item.userId];
  } else if (type === "BILLING_DUE") {
    title = `≡ƒÆ╝ BILLING DUE: ${item.invoiceNumber} - Kes ${item.totalAmount}`;
    startStr = item.dueDate ? new Date(item.dueDate + "T09:00:00Z").toISOString() : new Date().toISOString();
    endStr = item.dueDate ? new Date(item.dueDate + "T10:00:00Z").toISOString() : new Date().toISOString();
    description = `Client: ${item.clientName}\nSubtotal: Kes ${item.amount}\nTax: Kes ${item.taxAmount}\nStatus: ${item.status}\nInvoice ledger reference.`;
    location = "Finance Department / Client Portal";
    attendeeIds = [];
  }

  // Map attendee IDs to Emails
  const attendeesList = attendeeIds.map(id => {
    const u = db.users.find((x: any) => x.id === id);
    return u ? { email: u.email, displayName: u.name } : null;
  }).filter(Boolean);

  const reminderMinutes = parseInt(db.googleCalendarSettings.defaultReminderTiming || "30");

  const gEventBody = {
    id: googleEventId,
    summary: title,
    description: description,
    start: { dateTime: startStr, timeZone: "UTC" },
    end: { dateTime: endStr, timeZone: "UTC" },
    location: location,
    attendees: attendeesList,
    reminders: {
      useDefault: false,
      overrides: [
        { method: "email", minutes: reminderMinutes },
        { method: "popup", minutes: reminderMinutes }
      ]
    }
  };

  // If no active tokens are connected, log a deferred state
  if (activeTokens.length === 0) {
    const dryRunLog = {
      id: "syncl_" + Date.now() + "_" + Math.random().toString(36).substring(2, 5),
      timestamp: new Date().toISOString(),
      eventType: type,
      itemName: title,
      status: "SUCCESS" as "SUCCESS" | "FAILURE",
      details: `Firm synchronization queue active. Synced to offline dashboard. ${action === "DELETE" ? "Removed from" : "Upserted in"} local cache. (Awaiting staff token authorization for direct bilateral push)`,
      operatorId,
      operatorName
    };
    if (!db.syncLogs) db.syncLogs = [];
    db.syncLogs.unshift(dryRunLog);
    if (db.syncLogs.length > 100) db.syncLogs.pop();
    await saveDatabase();
    return;
  }

  // Iterate over connected accounts and perform actual requests
  for (const tokenObj of activeTokens) {
    const calendarId = db.googleCalendarSettings.sharedCalendarId || "primary";
    
    try {
      if (action === "DELETE") {
        const delRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${googleEventId}`, {
          method: "DELETE",
          headers: {
            "Authorization": `Bearer ${tokenObj.accessToken}`,
            "Content-Type": "application/json"
          }
        });
        
        if (delRes.status === 200 || delRes.status === 204 || delRes.status === 404) {
          const successLog = {
            id: "syncl_" + Date.now() + "_" + Math.random().toString(36).substring(2, 5),
            timestamp: new Date().toISOString(),
            eventType: type,
            itemName: title,
            status: "SUCCESS" as "SUCCESS" | "FAILURE",
            details: `Successfully deleted event from Google Calendar (${calendarId}). ID: ${googleEventId}`,
            operatorId,
            operatorName
          };
          db.syncLogs.unshift(successLog);
        } else {
          throw new Error(`Google responded with code ${delRes.status}`);
        }
      } else {
        // UPSERT: Test if event exists with GET
        const checkRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${googleEventId}`, {
          method: "GET",
          headers: { "Authorization": `Bearer ${tokenObj.accessToken}` }
        });

        let syncResult;
        if (checkRes.status === 200) {
          // Event exists: PUT to update
          syncResult = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${googleEventId}`, {
            method: "PUT",
            headers: {
              "Authorization": `Bearer ${tokenObj.accessToken}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify(gEventBody)
          });
        } else {
          // Event doesn't exist: POST to Import
          syncResult = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/import`, {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${tokenObj.accessToken}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify(gEventBody)
          });
        }

        if (syncResult.status === 200 || syncResult.status === 201) {
          const successLog = {
            id: "syncl_" + Date.now() + "_" + Math.random().toString(36).substring(2, 5),
            timestamp: new Date().toISOString(),
            eventType: type,
            itemName: title,
            status: "SUCCESS" as "SUCCESS" | "FAILURE",
            details: `Successfully synchronized event with Google Calendar. Connected User: ${tokenObj.userEmail}, ID: ${googleEventId}`,
            operatorId,
            operatorName
          };
          db.syncLogs.unshift(successLog);
        } else {
          const errText = await syncResult.text();
          throw new Error(`Failed code ${syncResult.status}: ${errText}`);
        }
      }
    } catch (apiErr: any) {
      console.error(`Google Calendar sync error for ${tokenObj.userEmail}:`, apiErr);
      const errLog = {
        id: "syncl_" + Date.now() + "_" + Math.random().toString(36).substring(2, 5),
        timestamp: new Date().toISOString(),
        eventType: type,
        itemName: title,
        status: "FAILURE" as "SUCCESS" | "FAILURE",
        details: `Sync failure on account ${tokenObj.userEmail}: ${apiErr.message}`,
        operatorId,
        operatorName
      };
      db.syncLogs.unshift(errLog);
    }
  }

  // Limit logs to last 100 entries
  if (db.syncLogs.length > 100) {
    db.syncLogs = db.syncLogs.slice(0, 100);
  }
  await saveDatabase();
}

app.get("/api/google/settings", async (req, res) => {
  res.json({
    settings: db.googleCalendarSettings || {
      syncEnabled: true,
      sharedCalendarId: "primary",
      defaultReminderTiming: "30",
      syncHearings: true,
      syncMeetings: true,
      syncTasks: true,
      syncLeaves: true,
      syncBilling: true
    },
    accounts: db.googleTokens || [],
    logs: db.syncLogs || []
  });
});

app.post("/api/google/settings", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj || (userObj.role !== "SUPER_ADMIN" && userObj.role !== "MANAGING_PARTNER")) {
    return res.status(403).json({ error: "Access denied. Only Super Admin or Managing Partners can update organization settings." });
  }

  db.googleCalendarSettings = {
    ...db.googleCalendarSettings,
    ...req.body
  };
  await saveDatabase();

  await logAction(operator, "GOOGLE_SYNC_SETTINGS_UPDATE", "SETTINGS", "Updated organization-wide Google Calendar sync properties.");
  res.json({ success: true, settings: db.googleCalendarSettings });
});

app.post("/api/google/connect", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);
  if (!userObj) return res.status(401).json({ error: "User identity unverified" });

  const { email, clientBypass } = req.body;
  
  if (clientBypass) {
    if (!db.googleTokens) db.googleTokens = [];
    
    // Remove if already exists for this user/email
    db.googleTokens = db.googleTokens.filter((x: any) => !(x.userId === operator && x.userEmail === email));
    
    const mockToken = {
      userId: operator,
      userEmail: email || userObj.email,
      accessToken: "mock_gcal_token_" + Math.random().toString(36).substring(2, 10),
      expiryDate: Date.now() + 3600000,
      syncStatus: "CONNECTED",
      lastSyncedAt: new Date().toISOString()
    };
    db.googleTokens.unshift(mockToken);
    await saveDatabase();

    await logAction(operator, "GOOGLE_CALENDAR_CONNECT", "SETTINGS", `Connected Google Calendar account: ${mockToken.userEmail} (Simulated Auth)`);
    return res.json({ success: true, account: mockToken, logs: db.syncLogs || [] });
  }

  // Real OAuth path if CLIENT_ID is present
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return res.json({
      success: false,
      needsSetup: true,
      message: "GOOGLE_CLIENT_ID is not configured in .env. We recommend checking 'Connect Developer Mode' on the settings panel, or updating .env.example with your GCP Developer Keys."
    });
  }

  res.json({ success: true, needsSetup: false });
});

app.post("/api/google/disconnect", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const { userEmail } = req.body;

  if (!db.googleTokens) db.googleTokens = [];
  db.googleTokens = db.googleTokens.filter((x: any) => !(x.userId === operator && x.userEmail === userEmail));
  await saveDatabase();

  await logAction(operator, "GOOGLE_CALENDAR_DISCONNECT", "SETTINGS", `Disconnected Google Calendar account: ${userEmail}`);
  res.json({ success: true, accounts: db.googleTokens });
});

app.post("/api/google/force-sync", async (req, res) => {
  const operator = req.headers["x-user-id"] as string || "usr_admin";
  const userObj = db.users.find((u: any) => u.id === operator);

  try {
    // 1. Sync Calendar Events (Hearings & Meetings)
    for (const ev of db.events || []) {
      await syncToGoogleCalendar(ev.type === "HEARING" ? "COURT_HEARING" : "CLIENT_MEETING", ev, "UPSERT", operator, userObj?.name);
    }

    // 2. Sync Unfinished Tasks
    for (const t of db.tasks || []) {
      if (t.status !== "COMPLETED") {
        await syncToGoogleCalendar("TASK_DEADLINE", t, "UPSERT", operator, userObj?.name);
      }
    }

    // 3. Sync Approved Leaves
    for (const l of db.leaveRequests || []) {
      if (l.status === "APPROVED") {
        await syncToGoogleCalendar("LEAVE_APPROVED", l, "UPSERT", operator, userObj?.name);
      }
    }

    // 4. Sync Billing Invoices
    for (const b of db.billing || []) {
      if (b.status !== "CANCELLED") {
        await syncToGoogleCalendar("BILLING_DUE", b, "UPSERT", operator, userObj?.name);
      }
    }

    const manualSyncLog = {
      id: "syncl_force_" + Date.now(),
      timestamp: new Date().toISOString(),
      eventType: "FORCE_SYNC",
      itemName: "Kurumi Esendi Workflow Synchronizer Matrix",
      status: "SUCCESS" as "SUCCESS" | "FAILURE",
      details: "Manual full sync forced by administrator. Synchronized all active court dates, task rosters, bills, and leaves.",
      operatorId: operator,
      operatorName: userObj?.name || "System Admin"
    };

    if (!db.syncLogs) db.syncLogs = [];
    db.syncLogs.unshift(manualSyncLog);
    await saveDatabase();

    await logAction(operator, "GOOGLE_CALENDAR_FORCE_SYNC", "SETTINGS", "Forced full-ledger synchronization with Google Calendar.");
    res.json({ success: true, logs: db.syncLogs });
  } catch (err: any) {
    console.error("Force sync failed:", err);
    res.status(500).json({ error: "Failed executing total force sync: " + err.message });
  }
});

app.get("/api/google/oauth-url", async (req, res) => {
  const operator = (req.query.userId as string) || "usr_admin";
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return res.status(400).json({ error: "Google Client ID not configured inside environment." });
  }

  const redirectUri = `${req.protocol}://${req.get("host")}/api/google/oauth-callback`;
  const scopes = [
    "https://www.googleapis.com/auth/calendar",
    "https://www.googleapis.com/auth/calendar.events"
  ].join(" ");

  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scopes)}&access_type=offline&prompt=consent&state=${encodeURIComponent(operator)}`;
  
  res.json({ url: authUrl });
});

app.get("/api/google/oauth-callback", async (req, res) => {
  const { code, state } = req.query; // state holds the userId
  const operator = (state as string) || "usr_admin";

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!code || !clientId || !clientSecret) {
    return res.send(`
      <html>
        <body style="font-family: sans-serif; text-align: center; padding: 50px; background: #0f172a; color: #f8fafc;">
          <h2 style="color: #ef4444;">OAuth Exchange Failed</h2>
          <p>The code parameters or developer credentials (.env client secrets) are not fully configured.</p>
          <button onclick="window.close()" style="background: #e2e8f0; color: #0f172a; padding: 8px 16px; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">Close Window</button>
        </body>
      </html>
    `);
  }

  const redirectUri = `${req.protocol}://${req.get("host")}/api/google/oauth-callback`;

  try {
    const exchangeRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: code as string,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
      }).toString()
    });

    const tokens = await exchangeRes.json();
    if (tokens.error) {
      throw new Error(tokens.error_description || tokens.error);
    }

    // Get user profile email
    const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { "Authorization": `Bearer ${tokens.access_token}` }
    });
    const profile = await profileRes.json().catch(() => ({ email: "connected@example.com" }));

    if (!db.googleTokens) db.googleTokens = [];
    // Remove existing for this user/email
    db.googleTokens = db.googleTokens.filter((x: any) => !(x.userId === operator && x.userEmail === profile.email));

    const gToken = {
      userId: operator,
      userEmail: profile.email || "connected@example.com",
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || undefined,
      expiryDate: Date.now() + (tokens.expires_in * 1000),
      syncStatus: "CONNECTED",
      lastSyncedAt: new Date().toISOString()
    };

    db.googleTokens.unshift(gToken);
    await saveDatabase();

    await logAction(operator, "GOOGLE_CALENDAR_CONNECT", "SETTINGS", `Securely connected Google Calendar account: ${gToken.userEmail}`);

    res.send(`
      <html>
        <body style="font-family: sans-serif; text-align: center; padding: 50px; background: #0b0f19; color: #f8fafc; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 80vh;">
          <div style="background: #111827; padding: 40px; border-radius: 12px; border: 1px solid #1f2937; max-width: 450px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3);">
            <div style="font-size: 48px; margin-bottom: 20px;">ΓÜí</div>
            <h2 style="color: #fbbf24; font-size: 20px; font-weight: bold; margin-bottom: 10px; text-transform: uppercase; letter-spacing: 1px;">Google Calendar Linked!</h2>
            <p style="color: #9ca3af; font-size: 13px; line-height: 1.6; margin-bottom: 25px;">Your Google Workspace identity has been integrated with the Kurumi Esendi Advocates synchronization core. You can now close this tab and return to the main workspace.</p>
            <button onclick="window.close()" style="background: #fbbf24; color: #0b0f19; padding: 10px 24px; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px; transition: opacity 0.2s;">Return to Dashboard</button>
          </div>
          <script>
            setTimeout(() => { window.close(); }, 3000);
          </script>
        </body>
      </html>
    `);
  } catch (err: any) {
    console.error("OAuth Exchange Error:", err);
    res.send(`
      <html>
        <body style="font-family: sans-serif; text-align: center; padding: 50px; background: #0f172a; color: #f8fafc;">
          <h2 style="color: #ef4444;">Exchange Failure</h2>
          <p>${err.message}</p>
          <button onclick="window.close()" style="background: #e2e8f0; color: #0f172a; padding: 8px 16px; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">Close Window</button>
        </body>
      </html>
    `);
  }
});


// Ensure unmatched /api routes and API errors always return JSON instead of HTML
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.path.startsWith("/api")) {
    return res.status(err?.status || 500).json({ error: err?.message || "Internal server error." });
  }
  next(err);
});

// Static asset serving & Vite integration
export async function startServer() {
  await ensureDbReady();
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        watch: {
          ignored: ['**/database.json', '**/server.ts', '**/dist/**', '**/.git/**']
        }
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", async (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  if (!process.env.VERCEL) {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Kurumi Esendi Advocates System listening at http://0.0.0.0:${PORT}`);
    });
  }
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
