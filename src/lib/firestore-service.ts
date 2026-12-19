import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  arrayUnion,
  writeBatch,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { getFirestoreDb } from "./firebase";
import { hashOrgPasscode, generateOrgCode } from "./crypto";
import {
  ORG_TEMPLATES,
  BAH_SEED_DEALS,
  AFS_SEED_DEALS,
  SEED_KNOWLEDGE_DOCS,
  DEMO_WORKSPACE_ID,
  AFS_WORKSPACE_ID,
} from "./seed-data";
import type {
  WorkspaceRecord,
  DealRecord,
  RfpRecord,
  DraftRecord,
  DebriefRecord,
  IngestedDocRecord,
  PlaybookCard,
} from "@/types/bidsight";

const COL = {
  workspaces: "workspaces",
  orgAccessCodes: "org_access_codes",
  deals: "deals",
  rfps: "rfps",
  drafts: "drafts",
  debriefs: "debriefs",
  ingestedDocs: "ingested_docs",
} as const;

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function listAuthorizedWorkspaces(
  uid: string
): Promise<WorkspaceRecord[]> {
  const db = getFirestoreDb();
  const q = query(
    collection(db, COL.workspaces),
    where("memberUids", "array-contains", uid)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as WorkspaceRecord)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getWorkspace(
  workspaceId: string
): Promise<WorkspaceRecord | null> {
  const db = getFirestoreDb();
  const snap = await getDoc(doc(db, COL.workspaces, workspaceId));
  return snap.exists() ? (snap.data() as WorkspaceRecord) : null;
}

export async function createOrganizationWorkspace(
  params: {
    name: string;
    offerings: string;
    targetIndustries: string;
    typicalDealRange: string;
    proposalVoice: string;
    orgCode?: string;
    passcode: string;
    memoryBankId?: string;
    knowledgeBankId?: string;
    webhookSecret?: string;
  },
  user: User
): Promise<WorkspaceRecord> {
  const db = getFirestoreDb();
  const slugBase =
    params.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24) || "org";
  const suffix = Math.random().toString(36).slice(2, 6);
  const slug = `${slugBase}-${suffix}`;
  const id = `org-${slug}`;
  const orgCode = params.orgCode?.trim()
    ? params.orgCode.trim().toUpperCase().replace(/[^A-Z0-9-_]/g, "")
    : generateOrgCode(params.name);
  if (orgCode.length < 3) {
    throw new Error("Project ID must be at least 3 characters.");
  }
  const existingCode = await getDoc(doc(db, COL.orgAccessCodes, orgCode));
  if (existingCode.exists()) {
    throw new Error(
      `Project ID "${orgCode}" is already taken. Choose another Project ID or use Join Existing Organization.`
    );
  }
  const passcodeHash = await hashOrgPasscode(orgCode, params.passcode);
  const email = user.email || `guest-${user.uid.slice(0, 6)}@bidsight.local`;
  const now = new Date().toISOString();

  const workspace: WorkspaceRecord = {
    id,
    slug,
    orgCode,
    passcodeHash,
    name: params.name,
    offerings: params.offerings,
    targetIndustries: params.targetIndustries,
    typicalDealRange: params.typicalDealRange,
    proposalVoice: params.proposalVoice,
    memoryBankId: params.memoryBankId || `mb-${slug}`,
    knowledgeBankId: params.knowledgeBankId || `kb-${slug}`,
    webhookSecret:
      params.webhookSecret || `bs_wh_${Math.random().toString(36).slice(2, 14)}`,
    ownerUid: user.uid,
    memberUids: [user.uid],
    memberEmails: [email],
    isDemo: false,
    cachedPlaybooks: [],
    playbooksUpdatedAt: null,
    createdAt: now,
  };

  await setDoc(doc(db, COL.workspaces, id), workspace);
  await setDoc(doc(db, COL.orgAccessCodes, orgCode), {
    orgCode,
    workspaceId: id,
    name: params.name,
    passcodeHash,
  });

  return workspace;
}

export async function bootstrapDemoWorkspace(
  templateKey: "bah" | "afs",
  user: User
): Promise<WorkspaceRecord> {
  const db = getFirestoreDb();
  const tpl = ORG_TEMPLATES[templateKey];
  const passcodeHash = await hashOrgPasscode(tpl.orgCode, tpl.passcodePlain);
  const email = user.email || `guest-${user.uid.slice(0, 6)}@bidsight.local`;
  const now = new Date().toISOString();

  // Check public org_access_codes first (readable by any signed-in user).
  // If the workspace already exists, join via arrayUnion(uid, email) instead of setDoc!
  const accessSnap = await getDoc(doc(db, COL.orgAccessCodes, tpl.orgCode));
  if (accessSnap.exists()) {
    const wsRef = doc(db, COL.workspaces, tpl.id);
    await updateDoc(wsRef, {
      memberUids: arrayUnion(user.uid),
      memberEmails: arrayUnion(email),
    });
    const wsSnap = await getDoc(wsRef);
    if (wsSnap.exists()) {
      return wsSnap.data() as WorkspaceRecord;
    }
  }

  const workspace: WorkspaceRecord = {
    id: tpl.id,
    slug: tpl.slug,
    orgCode: tpl.orgCode,
    passcodeHash,
    name: tpl.name,
    offerings: tpl.offerings,
    targetIndustries: tpl.targetIndustries,
    typicalDealRange: tpl.typicalDealRange,
    proposalVoice: tpl.proposalVoice,
    memoryBankId: tpl.memoryBankId,
    knowledgeBankId: tpl.knowledgeBankId,
    webhookSecret: tpl.webhookSecret,
    ownerUid: user.uid,
    memberUids: [user.uid],
    memberEmails: [email],
    isDemo: true,
    cachedPlaybooks: [],
    playbooksUpdatedAt: null,
    createdAt: now,
  };

  await setDoc(doc(db, COL.workspaces, tpl.id), workspace);
  await setDoc(doc(db, COL.orgAccessCodes, tpl.orgCode), {
    orgCode: tpl.orgCode,
    workspaceId: tpl.id,
    name: tpl.name,
    passcodeHash,
  });

  // Seed real deals into Firestore in batches
  const seedDeals =
    templateKey === "bah" ? BAH_SEED_DEALS : AFS_SEED_DEALS;
  const batch = writeBatch(db);
  for (const deal of seedDeals) {
    batch.set(doc(db, COL.deals, deal.id), deal);
  }
  if (templateKey === "bah") {
    for (const kdoc of SEED_KNOWLEDGE_DOCS) {
      const docRecord: IngestedDocRecord = {
        id: `seed-${kdoc.filename}`,
        workspaceId: DEMO_WORKSPACE_ID,
        filename: kdoc.filename,
        clientName: kdoc.clientName,
        industry: kdoc.industry,
        docType: kdoc.docType,
        effectiveDate: kdoc.effectiveDate,
        freshnessTier: "ACTIVE",
        piiRedacted: true,
        status: "ready",
        createdAt: now,
      };
      batch.set(doc(db, COL.ingestedDocs, docRecord.id), docRecord);
    }
  }
  await batch.commit();

  return workspace;
}

export async function joinOrganizationByCode(
  orgCodeInput: string,
  passcode: string,
  user: User
): Promise<WorkspaceRecord> {
  const db = getFirestoreDb();
  const orgCode = orgCodeInput.trim().toUpperCase();
  const email = user.email || `guest-${user.uid.slice(0, 6)}@bidsight.local`;
  const submittedHash = await hashOrgPasscode(orgCode, passcode);

  const accessSnap = await getDoc(doc(db, COL.orgAccessCodes, orgCode));

  if (!accessSnap.exists()) {
    // Allow first-time auto-bootstrap for the two public demo organizations
    if (orgCode === ORG_TEMPLATES.bah.orgCode) {
      const expected = await hashOrgPasscode(
        ORG_TEMPLATES.bah.orgCode,
        ORG_TEMPLATES.bah.passcodePlain
      );
      if (submittedHash !== expected) {
        throw new Error("Invalid Project ID or Passcode");
      }
      return bootstrapDemoWorkspace("bah", user);
    }
    if (orgCode === ORG_TEMPLATES.afs.orgCode) {
      const expected = await hashOrgPasscode(
        ORG_TEMPLATES.afs.orgCode,
        ORG_TEMPLATES.afs.passcodePlain
      );
      if (submittedHash !== expected) {
        throw new Error("Invalid Project ID or Passcode");
      }
      return bootstrapDemoWorkspace("afs", user);
    }
    throw new Error("Invalid Project ID or Passcode");
  }

  const accessData = accessSnap.data() as {
    workspaceId: string;
    orgCode: string;
    passcodeHash: string;
  };

  if (submittedHash !== accessData.passcodeHash) {
    throw new Error("Invalid Project ID or Passcode");
  }

  const wsRef = doc(db, COL.workspaces, accessData.workspaceId);
  await updateDoc(wsRef, {
    memberUids: arrayUnion(user.uid),
    memberEmails: arrayUnion(email),
  });

  const wsSnap = await getDoc(wsRef);
  if (!wsSnap.exists()) {
    throw new Error("Workspace record missing");
  }
  return wsSnap.data() as WorkspaceRecord;
}

export async function reseedWorkspaceDeals(
  workspaceId: string,
  _user: User
): Promise<number> {
  const db = getFirestoreDb();
  const isAfs = workspaceId === AFS_WORKSPACE_ID;
  const seedDeals = isAfs ? AFS_SEED_DEALS : BAH_SEED_DEALS;

  const batch = writeBatch(db);
  for (const deal of seedDeals) {
    batch.set(doc(db, COL.deals, deal.id), deal);
  }
  await batch.commit();
  return seedDeals.length;
}

export async function updateWorkspacePlaybooks(
  workspaceId: string,
  playbooks: PlaybookCard[]
): Promise<void> {
  const db = getFirestoreDb();
  await updateDoc(doc(db, COL.workspaces, workspaceId), {
    cachedPlaybooks: playbooks,
    playbooksUpdatedAt: new Date().toISOString(),
  });
}

export async function invalidateWorkspacePlaybooks(
  workspaceId: string
): Promise<void> {
  const db = getFirestoreDb();
  await updateDoc(doc(db, COL.workspaces, workspaceId), {
    cachedPlaybooks: [],
    playbooksUpdatedAt: null,
    dataUpdatedAt: new Date().toISOString(),
  }).catch(() => null);
}

// --- Deals ---
export async function listDeals(workspaceId: string): Promise<DealRecord[]> {
  const db = getFirestoreDb();
  const q = query(
    collection(db, COL.deals),
    where("workspaceId", "==", workspaceId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as DealRecord)
    .sort((a, b) => (b.closedAt || "").localeCompare(a.closedAt || ""));
}

export async function saveDeal(deal: DealRecord): Promise<void> {
  const db = getFirestoreDb();
  await setDoc(doc(db, COL.deals, deal.id), stripUndefined(deal));
}

export async function saveDealsBatch(dealList: DealRecord[]): Promise<void> {
  if (dealList.length === 0) return;
  const db = getFirestoreDb();
  const batch = writeBatch(db);
  for (const deal of dealList) {
    batch.set(doc(db, COL.deals, deal.id), stripUndefined(deal));
  }
  await batch.commit();
}

// --- RFPs ---
export async function listRfps(workspaceId: string): Promise<RfpRecord[]> {
  const db = getFirestoreDb();
  const q = query(
    collection(db, COL.rfps),
    where("workspaceId", "==", workspaceId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as RfpRecord)
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

export async function getRfp(rfpId: string): Promise<RfpRecord | null> {
  const db = getFirestoreDb();
  const snap = await getDoc(doc(db, COL.rfps, rfpId));
  return snap.exists() ? (snap.data() as RfpRecord) : null;
}

export async function saveRfp(rfp: RfpRecord): Promise<void> {
  const db = getFirestoreDb();
  await setDoc(doc(db, COL.rfps, rfp.id), stripUndefined(rfp));
}

// --- Drafts (Deterministic ID `${rfpId}_${mode}` for Cache-First Loading) ---
export async function getDraft(
  rfpId: string,
  mode: "hindsight" | "stateless",
  workspaceId?: string
): Promise<DraftRecord | null> {
  const db = getFirestoreDb();
  if (workspaceId) {
    const q = query(
      collection(db, COL.drafts),
      where("workspaceId", "==", workspaceId)
    );
    const snap = await getDocs(q);
    const match = snap.docs
      .map((d) => d.data() as DraftRecord)
      .find((d) => d.rfpId === rfpId && d.mode === mode);
    return match || null;
  }
  const draftId = `${rfpId}_${mode}`;
  const snap = await getDoc(doc(db, COL.drafts, draftId));
  return snap.exists() ? (snap.data() as DraftRecord) : null;
}

export async function saveDraft(draft: DraftRecord): Promise<void> {
  const db = getFirestoreDb();
  const draftId = `${draft.rfpId}_${draft.mode}`;
  await setDoc(
    doc(db, COL.drafts, draftId),
    stripUndefined({ ...draft, id: draftId })
  );
}

export async function listWorkspaceDrafts(
  workspaceId: string
): Promise<DraftRecord[]> {
  const db = getFirestoreDb();
  const q = query(
    collection(db, COL.drafts),
    where("workspaceId", "==", workspaceId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as DraftRecord)
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}

// --- Debriefs ---
export async function listDebriefs(
  workspaceId: string
): Promise<DebriefRecord[]> {
  const db = getFirestoreDb();
  const q = query(
    collection(db, COL.debriefs),
    where("workspaceId", "==", workspaceId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as DebriefRecord)
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

export async function saveDebrief(debrief: DebriefRecord): Promise<void> {
  const db = getFirestoreDb();
  await setDoc(doc(db, COL.debriefs, debrief.id), stripUndefined(debrief));
}

// --- Ingested Docs ---
export async function listIngestedDocs(
  workspaceId: string
): Promise<IngestedDocRecord[]> {
  const db = getFirestoreDb();
  const q = query(
    collection(db, COL.ingestedDocs),
    where("workspaceId", "==", workspaceId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as IngestedDocRecord);
}

export async function saveIngestedDoc(docRec: IngestedDocRecord): Promise<void> {
  const db = getFirestoreDb();
  await setDoc(doc(db, COL.ingestedDocs, docRec.id), stripUndefined(docRec));
}
