export const DEMO_WORKSPACE_ID = "demo-acme-solutions";

export const DEMO_WORKSPACE = {
  id: DEMO_WORKSPACE_ID,
  slug: "acme-solutions",
  name: "Acme Cloud Solutions (Demo)",
  offerings:
    "Enterprise cloud modernization, SOC 2 / HIPAA compliant data platforms, API integration, and managed SLA operations.",
  targetIndustries: "FinTech, HealthTech, Enterprise SaaS",
  typicalDealRange: "$75k - $350k",
  proposalVoice: "Concise Technical & Executive Consultative",
  memoryBankId:
    process.env.HINDSIGHT_MEMORY_BANK_ID || "bidsight-deal-memory",
  knowledgeBankId:
    process.env.HINDSIGHT_KNOWLEDGE_BANK_ID || "bidsight-proposal-docs",
  webhookSecret:
    process.env.BIDSIGHT_WEBHOOK_SECRET || "dev-webhook-secret-change-me",
  isDemo: true,
};

export interface SeedDeal {
  id: string;
  dealTitle: string;
  clientName: string;
  clientDomain: string;
  industry: "FinTech" | "HealthTech" | "Enterprise SaaS";
  dealValue: number;
  outcome: "WON" | "LOST";
  winningCompetitor: string | null;
  primaryReasons: string[];
  pricingModel: string;
  summary: string;
  closedAt: string;
}

export const SEED_DEALS: SeedDeal[] = [
  // --- Pattern 1: FinTech Phased Milestone + 2-Week Paid Discovery (4 Wins) vs Rigid Upfront Fixed Fee (3 Losses) ---
  {
    id: "deal-01",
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
    closedAt: "2026-01-18T12:00:00Z",
  },
  {
    id: "deal-02",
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
      "Won Apex Financial $165k settlement pipeline. Returning client VP of Engineering praised our concise 2-page technical appendix and rejected marketing fluff. 2-Week Paid Discovery sealed approval.",
    closedAt: "2026-02-14T12:00:00Z",
  },
  {
    id: "deal-03",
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
    closedAt: "2026-03-22T12:00:00Z",
  },
  {
    id: "deal-04",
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
    closedAt: "2026-05-09T12:00:00Z",
  },
  {
    id: "deal-05",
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
      "Lost Kestrel Bank $175k bid to Vanguard Systems. We quoted a rigid upfront fixed fee without a discovery phase; Vanguard offered a 30-day sandbox pilot and 99.95% uptime SLA credits.",
    closedAt: "2026-04-11T12:00:00Z",
  },
  {
    id: "deal-06",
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
      "Lost FinPulse $145k deal to Vanguard Systems. Client rejected our rigid upfront fixed fee and selected Vanguard's 30-day sandbox pilot + 99.95% SLA credit guarantee.",
    closedAt: "2026-06-19T12:00:00Z",
  },
  {
    id: "deal-07",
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
      "Lost Harborline Capital $130k deal. Procurement flagged our rigid upfront fixed fee and lack of phased rollout milestones.",
    closedAt: "2026-07-28T12:00:00Z",
  },

  // --- Pattern 3: HealthTech HIPAA BAA & Encryption in Executive Summary vs Buried in Appendix C ---
  {
    id: "deal-08",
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
      "Won CareBridge Health $185k FHIR project. CISO highlighted that placing our HIPAA BAA commitment and AES-256/TLS 1.3 encryption architecture directly in the Executive Summary passed security screening immediately.",
    closedAt: "2026-02-27T12:00:00Z",
  },
  {
    id: "deal-09",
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
      "Won BioNova $260k data lake against MedCore AI. Putting HIPAA BAA & encryption architecture on page 1 of the Executive Summary neutralized compliance objections early.",
    closedAt: "2026-05-24T12:00:00Z",
  },
  {
    id: "deal-10",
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
      "Lost PulseCare $140k bid to MedCore AI. Our HIPAA BAA and encryption architecture were buried in Appendix C; evaluators assumed we lacked turnkey HIPAA readiness.",
    closedAt: "2026-04-03T12:00:00Z",
  },
  {
    id: "deal-11",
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
    closedAt: "2026-08-15T12:00:00Z",
  },
  {
    id: "deal-12",
    dealTitle: "Genomics Pipeline Cloud Lift",
    clientName: "HelixPath Labs",
    clientDomain: "helixpath.io",
    industry: "HealthTech",
    dealValue: 220000,
    outcome: "WON",
    winningCompetitor: null,
    primaryReasons: ["HIPAA BAA in Executive Summary", "Phased Milestone Pricing"],
    pricingModel: "Phased Milestone",
    summary:
      "Won HelixPath $220k genomics cloud lift. Executive Summary led with signed HIPAA BAA terms and zero-trust VPC encryption architecture.",
    closedAt: "2026-09-12T12:00:00Z",
  },

  // --- Enterprise SaaS Deals (6 Deals) ---
  {
    id: "deal-13",
    dealTitle: "Multi-Tenant SSO & SCIM Platform",
    clientName: "WorkGrid SaaS",
    clientDomain: "workgrid.io",
    industry: "Enterprise SaaS",
    dealValue: 125000,
    outcome: "WON",
    winningCompetitor: null,
    primaryReasons: ["SOC 2 Type II Proof", "Fast 6-Week Delivery"],
    pricingModel: "Milestone Based",
    summary:
      "Won WorkGrid $125k SSO/SCIM rollout with clear SOC 2 Type II evidence and 6-week phased delivery.",
    closedAt: "2026-03-08T12:00:00Z",
  },
  {
    id: "deal-14",
    dealTitle: "Usage-Based Billing Telemetry",
    clientName: "MetricFlow",
    clientDomain: "metricflow.dev",
    industry: "Enterprise SaaS",
    dealValue: 155000,
    outcome: "WON",
    winningCompetitor: "Stratos Cloud",
    primaryReasons: ["99.95% Uptime SLA", "Clear Architecture Diagram"],
    pricingModel: "Phased Milestone",
    summary:
      "Beat Stratos Cloud on MetricFlow $155k billing telemetry by committing to 99.95% uptime SLA and clear Kafka ingestion architecture.",
    closedAt: "2026-06-04T12:00:00Z",
  },
  {
    id: "deal-15",
    dealTitle: "Enterprise Search & RAG Copilot",
    clientName: "DocuSphere",
    clientDomain: "docusphere.ai",
    industry: "Enterprise SaaS",
    dealValue: 190000,
    outcome: "LOST",
    winningCompetitor: "Stratos Cloud",
    primaryReasons: ["Timeline Risk", "Missing SOC 2 Pen-Test Summary"],
    pricingModel: "Time & Materials",
    summary:
      "Lost DocuSphere $190k bid to Stratos Cloud because we omitted recent SOC 2 penetration test summary and proposed an open-ended T&M schedule.",
    closedAt: "2026-07-10T12:00:00Z",
  },
  {
    id: "deal-16",
    dealTitle: "Global Edge Webhook Router",
    clientName: "RelayOps",
    clientDomain: "relayops.com",
    industry: "Enterprise SaaS",
    dealValue: 115000,
    outcome: "WON",
    winningCompetitor: null,
    primaryReasons: ["Phased Milestone Pricing", "Concise Technical Appendix"],
    pricingModel: "Phased Milestone",
    summary:
      "Won RelayOps $115k webhook router. Engineering team appreciated concise 2-page technical appendix and deterministic latency benchmarks.",
    closedAt: "2026-10-02T12:00:00Z",
  },
  {
    id: "deal-17",
    dealTitle: "Legacy ERP Connector Rewrite",
    clientName: "OmniStack Corp",
    clientDomain: "omnistack.com",
    industry: "Enterprise SaaS",
    dealValue: 48000,
    outcome: "LOST",
    winningCompetitor: "Stratos Cloud",
    primaryReasons: ["Timeline Risk", "Pricing Rigidity"],
    pricingModel: "Rigid Upfront Fixed Fee",
    summary:
      "Lost OmniStack $48k legacy ERP rewrite. Sub-$50k legacy on-premise connectors with 3-week deadlines repeatedly erode margins.",
    closedAt: "2026-11-05T12:00:00Z",
  },
  {
    id: "deal-18",
    dealTitle: "AI Observability Control Plane",
    clientName: "TraceLayer",
    clientDomain: "tracelayer.io",
    industry: "Enterprise SaaS",
    dealValue: 230000,
    outcome: "WON",
    winningCompetitor: null,
    primaryReasons: ["14-Day Zero-Risk POC", "Phased Milestone Pricing"],
    pricingModel: "Phased Milestone + 14-Day POC",
    summary:
      "Won TraceLayer $230k control plane. Offering a 14-day zero-risk POC in Phase 1 eliminated buyer hesitation.",
    closedAt: "2026-11-28T12:00:00Z",
  },
];

export const SEED_KNOWLEDGE_DOCS = [
  {
    filename: "NexusPay_Win_2026.pdf",
    clientName: "NexusPay",
    industry: "FinTech",
    docType: "Winning Proposal",
    effectiveDate: "2026-01-18",
    text: `WINNING PROPOSAL EXCERPT — NexusPay Core Ledger API Modernization ($210,000)
Section 2: Executive Summary & Risk Mitigation
Acme Cloud Solutions proposes a Phased Milestone Delivery model anchored by a 2-Week Paid Discovery Phase ($18,000) prior to full build commitment. This ensures schema alignment, PCI-DSS / SOC 2 Type II control verification, and zero-downtime cutover planning.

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
Acme Cloud Solutions executes a mutual HIPAA Business Associate Agreement (BAA) at contract signature. All PHI is encrypted at rest using AWS KMS AES-256 customer-managed keys and in transit via TLS 1.3 inside an isolated VPC with automated audit logging.`,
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
