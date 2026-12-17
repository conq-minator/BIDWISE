import realDatasets from "./real-datasets.json";
import type { DealRecord } from "@/types/bidsight";

export const DEMO_WORKSPACE_ID = "org-bah-2026";
export const AFS_WORKSPACE_ID = "org-afs-2026";

export const DEMO_ORG_CREDS = [
  {
    name: "Booz Allen Hamilton",
    orgCode: "ORG-BAH-2026",
    passcode: "bidsight-demo",
    workspaceId: DEMO_WORKSPACE_ID,
  },
  {
    name: "Accenture Federal Services",
    orgCode: "ORG-AFS-2026",
    passcode: "afs-2026",
    workspaceId: AFS_WORKSPACE_ID,
  },
];

export const ORG_TEMPLATES = {
  bah: {
    id: DEMO_WORKSPACE_ID,
    slug: "bah-2026",
    orgCode: "ORG-BAH-2026",
    passcodePlain: "bidsight-demo",
    name: "Booz Allen Hamilton",
    offerings:
      "Federal & Enterprise AI modernization, Zero-Trust cyber architecture, FedRAMP/HIPAA/SOC 2 compliant cloud platforms, and mission-critical data engineering.",
    targetIndustries: "FinTech, HealthTech, Federal & Defense, Enterprise SaaS",
    typicalDealRange: "$150k - $5M+",
    proposalVoice: "Concise Technical & Executive Consultative",
    memoryBankId: process.env.HINDSIGHT_MEMORY_BANK_ID || "bidsight-deal-memory",
    knowledgeBankId:
      process.env.HINDSIGHT_KNOWLEDGE_BANK_ID || "bidsight-proposal-docs",
    webhookSecret:
      process.env.BIDSIGHT_WEBHOOK_SECRET || "dev-webhook-secret-change-me",
    isDemo: true,
  },
  afs: {
    id: AFS_WORKSPACE_ID,
    slug: "afs-2026",
    orgCode: "ORG-AFS-2026",
    passcodePlain: "afs-2026",
    name: "Accenture Federal Services",
    offerings:
      "Enterprise ERP modernization, Omni-channel citizen digital platforms, FedRAMP High cloud migrations, and federal health exchange engineering.",
    targetIndustries: "Federal Civilian, Defense ERP, Health & Human Services",
    typicalDealRange: "$500k - $10M+",
    proposalVoice: "Structured Mission Delivery & SLA-Driven",
    memoryBankId: "mb-afs-2026",
    knowledgeBankId: "kb-afs-2026",
    webhookSecret: "afs-webhook-secret-2026",
    isDemo: true,
  },
};

const ENGINEERS = [
  "Priya Nair (Principal SA)",
  "Marcus Vance (Cloud SA)",
  "Elena Rostova (Security Architect)",
  "Devon Brooks (Data Platform SA)",
];

function inferIndustryFromAgency(agency: string, desc: string): string {
  const combined = `${agency} ${desc}`.toLowerCase();
  if (combined.includes("health") || combined.includes("veteran") || combined.includes("clinical")) {
    return "HealthTech";
  }
  if (combined.includes("treasury") || combined.includes("financial") || combined.includes("education") || combined.includes("student")) {
    return "FinTech";
  }
  return "Enterprise SaaS";
}

function buildBahSeedDeals(): DealRecord[] {
  const patternDeals: DealRecord[] = [
    // Pattern 1: FinTech Phased Milestone + 2-Week Paid Discovery (4 Wins) vs Rigid Upfront Fixed Fee (3 Losses)
    {
      id: "bah-pattern-01",
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: "Core Ledger API Modernization",
      clientName: "NexusPay",
      clientDomain: "nexuspay.io",
      industry: "FinTech",
      dealValue: 210000,
      outcome: "WON",
      winningCompetitor: null,
      primaryReasons: ["Phased Milestone Pricing", "2-Week Paid Discovery", "SOC 2 Type II Proof"],
      pricingModel: "Phased Milestone + 2-Week Paid Discovery ($18k)",
      summary:
        "Won NexusPay $210k ledger modernization. Client CFO explicitly cited our 2-Week Paid Discovery ($18k) and phased milestone pricing as de-risking the engagement.",
      dealOwner: "Darcel Schlecht",
      leadEngineer: "Priya Nair (Principal SA)",
      source: "USAspending.gov + Maven CRM",
      closedAt: "2026-01-18T12:00:00Z",
      isSeed: true,
    },
    {
      id: "bah-pattern-02",
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: "Treasury Settlement Pipeline",
      clientName: "Apex Financial",
      clientDomain: "apexfinancial.com",
      industry: "FinTech",
      dealValue: 165000,
      outcome: "WON",
      winningCompetitor: null,
      primaryReasons: ["Concise 2-Page Technical Appendix", "Phased Milestone Pricing", "2-Week Paid Discovery"],
      pricingModel: "Phased Milestone + 2-Week Paid Discovery ($15k)",
      summary:
        "Won Apex Financial $165k settlement pipeline. Returning client VP of Engineering praised our concise 2-page technical appendix and rejected marketing fluff.",
      dealOwner: "Darcel Schlecht",
      leadEngineer: "Marcus Vance (Cloud SA)",
      source: "USAspending.gov + Maven CRM",
      closedAt: "2026-02-14T12:00:00Z",
      isSeed: true,
    },
    {
      id: "bah-pattern-03",
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: "Real-Time Fraud Scoring Engine",
      clientName: "PayGrid Corp",
      clientDomain: "paygrid.com",
      industry: "FinTech",
      dealValue: 195000,
      outcome: "WON",
      winningCompetitor: "Vanguard Systems",
      primaryReasons: ["14-Day Zero-Risk POC", "Phased Milestone Pricing", "2-Week Paid Discovery"],
      pricingModel: "Phased Milestone + 2-Week Paid Discovery",
      summary:
        "Beat Vanguard Systems on PayGrid $195k deal by countering their sandbox offer with a 14-day zero-risk POC, 99.95% SLA credits, and a 2-week paid discovery phase.",
      dealOwner: "Darcel Schlecht",
      leadEngineer: "Priya Nair (Principal SA)",
      source: "USAspending.gov + Maven CRM",
      closedAt: "2026-03-22T12:00:00Z",
      isSeed: true,
    },
    {
      id: "bah-pattern-04",
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: "Cross-Border FX Clearing Hub",
      clientName: "Veridian Markets",
      clientDomain: "veridianmarkets.io",
      industry: "FinTech",
      dealValue: 240000,
      outcome: "WON",
      winningCompetitor: null,
      primaryReasons: ["Phased Milestone Pricing", "2-Week Paid Discovery"],
      pricingModel: "Phased Milestone + 2-Week Paid Discovery ($20k)",
      summary:
        "Won Veridian Markets $240k FX clearing hub. Phased milestone structure with 2-week paid discovery allowed procurement to approve Phase 1 within 10 days.",
      dealOwner: "Moses Frase",
      leadEngineer: "Devon Brooks (Data Platform SA)",
      source: "USAspending.gov + Maven CRM",
      closedAt: "2026-05-09T12:00:00Z",
      isSeed: true,
    },
    {
      id: "bah-pattern-05",
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: "Open Banking Gateway Rollout",
      clientName: "Kestrel Bank",
      clientDomain: "kestrelbank.com",
      industry: "FinTech",
      dealValue: 175000,
      outcome: "LOST",
      winningCompetitor: "Vanguard Systems",
      primaryReasons: ["Pricing Rigidity", "Competitor Pilot Offer", "Missing SLA Credits"],
      pricingModel: "Rigid Upfront Fixed Fee",
      summary:
        "Lost Kestrel Bank $175k bid to Vanguard Systems. Quoted a rigid upfront fixed fee without discovery; Vanguard offered a 30-day sandbox pilot and 99.95% uptime SLA credits.",
      dealOwner: "Zane Levy",
      leadEngineer: "Marcus Vance (Cloud SA)",
      source: "USAspending.gov + Maven CRM",
      closedAt: "2026-04-11T12:00:00Z",
      isSeed: true,
    },
    {
      id: "bah-pattern-06",
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: "Card Issuing Orchestration",
      clientName: "FinPulse Technologies",
      clientDomain: "finpulse.io",
      industry: "FinTech",
      dealValue: 145000,
      outcome: "LOST",
      winningCompetitor: "Vanguard Systems",
      primaryReasons: ["Pricing Rigidity", "Competitor Pilot Offer", "Missing SLA Credits"],
      pricingModel: "Rigid Upfront Fixed Fee",
      summary:
        "Lost FinPulse $145k deal to Vanguard Systems. Client rejected rigid upfront fixed fee and selected Vanguard's 30-day sandbox pilot + 99.95% SLA credit guarantee.",
      dealOwner: "Zane Levy",
      leadEngineer: "Devon Brooks (Data Platform SA)",
      source: "USAspending.gov + Maven CRM",
      closedAt: "2026-06-19T12:00:00Z",
      isSeed: true,
    },
    {
      id: "bah-pattern-07",
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: "WealthTech Portfolio Sync",
      clientName: "Harborline Capital",
      clientDomain: "harborline.com",
      industry: "FinTech",
      dealValue: 130000,
      outcome: "LOST",
      winningCompetitor: "Stratos Cloud",
      primaryReasons: ["Pricing Rigidity", "Omitted Phased Rollout"],
      pricingModel: "Rigid Upfront Fixed Fee",
      summary:
        "Lost Harborline Capital $130k deal. Procurement flagged rigid upfront fixed fee and lack of phased rollout milestones.",
      dealOwner: "Anna Snelling",
      leadEngineer: "Marcus Vance (Cloud SA)",
      source: "USAspending.gov + Maven CRM",
      closedAt: "2026-07-28T12:00:00Z",
      isSeed: true,
    },
    // Pattern 3: HealthTech HIPAA BAA & Encryption in Executive Summary vs Buried in Appendix C
    {
      id: "bah-pattern-08",
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: "Patient Intake FHIR Integration",
      clientName: "CareBridge Health",
      clientDomain: "carebridgehealth.org",
      industry: "HealthTech",
      dealValue: 185000,
      outcome: "WON",
      winningCompetitor: null,
      primaryReasons: ["HIPAA BAA in Executive Summary", "Encryption Architecture Upfront"],
      pricingModel: "Phased Milestone",
      summary:
        "Won CareBridge Health $185k FHIR project. Placing HIPAA BAA and AES-256/TLS 1.3 encryption architecture directly in the Executive Summary passed CISO screening immediately.",
      dealOwner: "Moses Frase",
      leadEngineer: "Elena Rostova (Security Architect)",
      source: "USAspending.gov + Maven CRM",
      closedAt: "2026-02-27T12:00:00Z",
      isSeed: true,
    },
    {
      id: "bah-pattern-09",
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: "Clinical Trial Data Lake",
      clientName: "BioNova Diagnostics",
      clientDomain: "bionovadx.com",
      industry: "HealthTech",
      dealValue: 260000,
      outcome: "WON",
      winningCompetitor: "MedCore AI",
      primaryReasons: ["HIPAA BAA in Executive Summary", "SOC 2 + HITRUST Alignment"],
      pricingModel: "Phased Milestone + Discovery",
      summary:
        "Won BioNova $260k data lake against MedCore AI. Putting HIPAA BAA & encryption architecture on page 1 neutralized compliance objections early.",
      dealOwner: "Moses Frase",
      leadEngineer: "Elena Rostova (Security Architect)",
      source: "USAspending.gov + Maven CRM",
      closedAt: "2026-05-24T12:00:00Z",
      isSeed: true,
    },
    {
      id: "bah-pattern-10",
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: "Telehealth Video & EHR Sync",
      clientName: "PulseCare Network",
      clientDomain: "pulsecare.net",
      industry: "HealthTech",
      dealValue: 140000,
      outcome: "LOST",
      winningCompetitor: "MedCore AI",
      primaryReasons: ["Missing Compliance Proof", "Buried HIPAA BAA in Appendix C"],
      pricingModel: "Fixed Fee",
      summary:
        "Lost PulseCare $140k bid to MedCore AI. HIPAA BAA and encryption architecture were buried in Appendix C; evaluators assumed we lacked turnkey HIPAA readiness.",
      dealOwner: "Vicki Laflamme",
      leadEngineer: "Elena Rostova (Security Architect)",
      source: "USAspending.gov + Maven CRM",
      closedAt: "2026-04-03T12:00:00Z",
      isSeed: true,
    },
    {
      id: "bah-pattern-11",
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: "On-Premise Radiology Archive Migration",
      clientName: "Mercy Regional Systems",
      clientDomain: "mercyregional.org",
      industry: "HealthTech",
      dealValue: 58000,
      outcome: "LOST",
      winningCompetitor: "MedCore AI",
      primaryReasons: ["Timeline Risk", "Buried HIPAA BAA in Appendix C", "Low Margin Legacy On-Premise"],
      pricingModel: "Fixed Fee",
      summary:
        "Lost Mercy Regional $58k legacy on-premise migration. Impossible 3-week timeline caused margin compression, and burying HIPAA BAA in Appendix C failed compliance review.",
      dealOwner: "Anna Snelling",
      leadEngineer: "Devon Brooks (Data Platform SA)",
      source: "USAspending.gov + Maven CRM",
      closedAt: "2026-08-15T12:00:00Z",
      isSeed: true,
    },
  ];

  // Real USAspending.gov Booz Allen Hamilton Federal Contract Awards (15)
  const realBahAwards: DealRecord[] = (realDatasets.bah || []).map((a, idx) => {
    const industry = inferIndustryFromAgency(
      a["Awarding Agency"] || "",
      a.Description || ""
    );
    const owner =
      idx % 3 === 0
        ? "Moses Frase"
        : idx % 3 === 1
        ? "Darcel Schlecht"
        : "Vicki Laflamme";
    return {
      id: `bah-usa-${a["Award ID"] || idx}`,
      workspaceId: DEMO_WORKSPACE_ID,
      dealTitle: `Award ${a["Award ID"]}: ${
        (a.Description || "Federal Technology Delivery").slice(0, 68)
      }`,
      clientName: a["Awarding Agency"] || "Federal Agency",
      clientDomain: "usa.gov",
      industry,
      dealValue: Math.round(Number(a["Award Amount"]) || 1000000),
      outcome: "WON" as const,
      winningCompetitor: null,
      primaryReasons: ["Federal Past Performance", "FedRAMP / NIST Compliance"],
      pricingModel: "Task Order / Phased Delivery",
      summary: `Real USAspending.gov Award ${a["Award ID"]} (${a["Awarding Agency"]}): ${a.Description}`,
      dealOwner: owner,
      leadEngineer: ENGINEERS[idx % ENGINEERS.length],
      source: "USAspending.gov + Maven CRM",
      closedAt: a["Start Date"]
        ? new Date(a["Start Date"]).toISOString()
        : "2025-06-01T12:00:00Z",
      isSeed: true,
    };
  });

  // Real Maven CRM Sales Pipeline Slice (14 deals preserving real sales_agent & account)
  const crmSliceDeals: DealRecord[] = (realDatasets.crm || [])
    .slice(0, 14)
    .map((c, idx) => {
      const outcome =
        (c.deal_stage || "").toLowerCase() === "won" ? "WON" : "LOST";
      const val = Math.max(15000, (Number(c.close_value) || 500) * 50);
      const industry =
        idx % 3 === 0
          ? "Enterprise SaaS"
          : idx % 3 === 1
          ? "FinTech"
          : "HealthTech";
      const comp =
        outcome === "LOST"
          ? idx % 2 === 0
            ? "Stratos Cloud"
            : "Vanguard Systems"
          : null;
      return {
        id: `bah-crm-${c.opportunity_id || idx}`,
        workspaceId: DEMO_WORKSPACE_ID,
        dealTitle: `${c.product} Deployment (${c.opportunity_id})`,
        clientName: c.account || "Enterprise Account",
        clientDomain: null,
        industry,
        dealValue: val,
        outcome,
        winningCompetitor: comp,
        primaryReasons:
          outcome === "WON"
            ? ["Phased Milestone Pricing", "Executive Sponsor Alignment"]
            : ["Pricing Rigidity", "Timeline Risk"],
        pricingModel: outcome === "WON" ? "Phased Milestone" : "Rigid Fixed Fee",
        summary: `Maven CRM ${c.opportunity_id}: ${c.sales_agent} managed ${c.account} (${c.product}) -> ${outcome}.`,
        dealOwner: c.sales_agent,
        leadEngineer: ENGINEERS[idx % ENGINEERS.length],
        source: "USAspending.gov + Maven CRM",
        closedAt: c.close_date
          ? new Date(c.close_date).toISOString()
          : "2025-09-01T12:00:00Z",
        isSeed: true,
      };
    });

  return [...patternDeals, ...realBahAwards, ...crmSliceDeals];
}

function buildAfsSeedDeals(): DealRecord[] {
  const realAfsAwards: DealRecord[] = (realDatasets.afs || []).map((a, idx) => ({
    id: `afs-usa-${a["Award ID"] || idx}`,
    workspaceId: AFS_WORKSPACE_ID,
    dealTitle: `Award ${a["Award ID"]}: ${
      (a.Description || "Federal Modernization Program").slice(0, 68)
    }`,
    clientName: a["Awarding Agency"] || "Federal Agency",
    clientDomain: "usa.gov",
    industry: inferIndustryFromAgency(
      a["Awarding Agency"] || "",
      a.Description || ""
    ),
    dealValue: Math.round(Number(a["Award Amount"]) || 2500000),
    outcome: "WON" as const,
    winningCompetitor: null,
    primaryReasons: ["FedRAMP High Authorization", "Citizen Digital Experience"],
    pricingModel: "IDIQ Task Order",
    summary: `Real USAspending.gov Award ${a["Award ID"]} (${a["Awarding Agency"]}): ${a.Description}`,
    dealOwner: idx % 2 === 0 ? "Jordan Patel" : "Samantha Lin",
    leadEngineer: ENGINEERS[idx % ENGINEERS.length],
    source: "USAspending.gov",
    closedAt: a["Start Date"]
      ? new Date(a["Start Date"]).toISOString()
      : "2025-03-01T12:00:00Z",
    isSeed: true,
  }));

  const afsLosses: DealRecord[] = [
    {
      id: "afs-loss-01",
      workspaceId: AFS_WORKSPACE_ID,
      dealTitle: "VA Claims API Gateway Modernization",
      clientName: "Department of Veterans Affairs",
      clientDomain: "va.gov",
      industry: "HealthTech",
      dealValue: 4200000,
      outcome: "LOST",
      winningCompetitor: "Deloitte Federal",
      primaryReasons: ["Missing 508 Accessibility Proof", "Subcontractor Staffing Gap"],
      pricingModel: "Firm Fixed Price",
      summary:
        "Lost VA Claims Gateway bid to Deloitte Federal due to missing Section 508 accessibility audit artifacts in Volume 1.",
      dealOwner: "Jordan Patel",
      leadEngineer: "Elena Rostova (Security Architect)",
      source: "USAspending.gov + Debrief",
      closedAt: "2026-04-19T12:00:00Z",
      isSeed: true,
    },
    {
      id: "afs-loss-02",
      workspaceId: AFS_WORKSPACE_ID,
      dealTitle: "Treasury Grants Analytics Portal",
      clientName: "Department of the Treasury",
      clientDomain: "treasury.gov",
      industry: "FinTech",
      dealValue: 3100000,
      outcome: "LOST",
      winningCompetitor: "ICF Next",
      primaryReasons: ["Pricing Rigidity", "Delayed ATO Timeline"],
      pricingModel: "Firm Fixed Price",
      summary:
        "Lost Treasury Grants portal to ICF Next because our Authority to Operate (ATO) acceleration plan lacked automated OSCAL compliance deliverables.",
      dealOwner: "Samantha Lin",
      leadEngineer: "Marcus Vance (Cloud SA)",
      source: "USAspending.gov + Debrief",
      closedAt: "2026-07-08T12:00:00Z",
      isSeed: true,
    },
  ];

  return [...realAfsAwards, ...afsLosses];
}

export const BAH_SEED_DEALS = buildBahSeedDeals();
export const AFS_SEED_DEALS = buildAfsSeedDeals();
export const SEED_DEALS = BAH_SEED_DEALS;

export const SEED_KNOWLEDGE_DOCS = [
  {
    filename: "NexusPay_Win_2026.pdf",
    clientName: "NexusPay",
    industry: "FinTech",
    docType: "Winning Proposal",
    effectiveDate: "2026-01-18",
    text: `WINNING PROPOSAL EXCERPT — NexusPay Core Ledger API Modernization ($210,000)
Section 2: Executive Summary & Risk Mitigation
We propose a Phased Milestone Delivery model anchored by a 2-Week Paid Discovery Phase ($18,000) prior to full build commitment. This ensures schema alignment, PCI-DSS / SOC 2 Type II control verification, and zero-downtime cutover planning.

Section 4: SLA & Uptime Guarantees
We guarantee 99.95% monthly API availability backed by automatic SLA service credits (10% monthly fee credit per 0.05% below target) and a 14-day zero-risk Proof of Concept (POC) in a dedicated sandbox environment.`,
  },
  {
    filename: "CareBridge_Health_Win_2026.pdf",
    clientName: "CareBridge Health",
    industry: "HealthTech",
    docType: "Winning Proposal",
    effectiveDate: "2026-02-27",
    text: `WINNING PROPOSAL EXCERPT — CareBridge Health Patient Intake FHIR Integration ($185,000)
Section 1: Executive Summary — Turnkey HIPAA Compliance
We execute a mutual HIPAA Business Associate Agreement (BAA) at contract signature. All PHI is encrypted at rest using AWS KMS AES-256 customer-managed keys and in transit via TLS 1.3 inside an isolated VPC with automated audit logging.`,
  },
  {
    filename: "ApexFinancial_Technical_Appendix_2026.pdf",
    clientName: "Apex Financial",
    industry: "FinTech",
    docType: "Winning Proposal",
    effectiveDate: "2026-02-14",
    text: `WINNING PROPOSAL EXCERPT — Apex Financial Treasury Settlement Pipeline ($165,000)
Concise 2-Page Technical Appendix:
- Event-driven settlement bus with idempotent exactly-once processing.
- Zero marketing boilerplate; direct architecture topology, RPO < 5 minutes, RTO < 15 minutes.
- Phased rollout: Phase 1 (2-Week Paid Discovery), Phase 2 (Core Ledger Sync), Phase 3 (Shadow Mode & Cutover).`,
  },
];

export const DEMO_RFPS = [
  {
    id: "demo-rfp-a",
    label: "Demo RFP A: Meridian Bank ($180k FinTech · vs Vanguard Systems)",
    title: "Real-Time Commercial Payment Gateway Modernization",
    clientName: "Meridian Bank",
    clientDomain: "meridianbank.com",
    industry: "FinTech",
    dealValue: 180000,
    knownCompetitor: "Vanguard Systems",
    rawText: `REQUEST FOR PROPOSAL: Real-Time Commercial Payment Gateway Modernization
Issuing Organization: Meridian Bank (Commercial Banking Division)
Estimated Budget: $180,000
Known Incumbent/Competitor Invited: Vanguard Systems

1. Project Scope
Meridian Bank seeks a technology partner to modernize our commercial ACH and real-time payment gateway APIs to support ISO 20022 messaging and sub-200ms p99 authorization latency.

2. Technical & Security Requirements
- Must demonstrate SOC 2 Type II compliance and PCI-DSS v4.0 readiness.
- Zero-downtime migration from legacy IBM MQ queues to cloud-native event streaming.
- Clear SLA commitments with measurable uptime guarantees.

3. Commercial & Timeline Expectations
- Target go-live within 16 weeks.
- Note: Please provide a single fixed-fee commercial quote in your response (or justify an alternative phased structure if it reduces implementation risk).
- Procurement is evaluating sandbox/pilot options to validate latency before full rollout.`,
  },
  {
    id: "demo-rfp-b",
    label: "Demo RFP B: St. Jude Legacy Health ($42k On-Premise · High Risk)",
    title: "Legacy On-Premise HL7 v2 Server Migration",
    clientName: "St. Jude Legacy Health",
    clientDomain: "stjudelegacyhealth.org",
    industry: "HealthTech",
    dealValue: 42000,
    knownCompetitor: "MedCore AI",
    rawText: `REQUEST FOR PROPOSAL: Legacy On-Premise HL7 v2 Server Migration
Issuing Organization: St. Jude Legacy Health
Maximum Budget Cap: $42,000 (Strict Fixed Fee, No Change Orders)

1. Scope & Constraints
- Migrate 14-year-old on-premise Windows 2012 HL7 v2 interface engines to a new physical data center rack.
- Vendor must be on-site 5 days/week during migration.

2. Impossible Timeline & Penalty Clauses
- Mandatory production cutover in 3 weeks from contract signature.
- 25% liquidated damages penalty for any delay beyond Day 21.
- Vendor must assume unlimited liability for legacy data corruption.`,
  },
];
