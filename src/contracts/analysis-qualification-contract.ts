/**
 * P5.5 — Automated Analysis & Lead Qualification Contract
 *
 * Defines canonical data contracts, interfaces, status enums, evidence models,
 * cost tracking structures, and handoff payloads for the Extractly analysis & qualification stage.
 */

export const P55_CONTRACT_VERSION = '1.0' as const;
export const ANALYSIS_PROMPT_VERSION = 'v1.0' as const;

export const AnalysisStatus = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  SKIPPED: 'SKIPPED',
} as const;

export type AnalysisStatus = (typeof AnalysisStatus)[keyof typeof AnalysisStatus];

export const QualificationStatus = {
  QUALIFIED: 'QUALIFIED',
  NOT_QUALIFIED: 'NOT_QUALIFIED',
  REVIEW: 'REVIEW',
} as const;

export type QualificationStatus =
  (typeof QualificationStatus)[keyof typeof QualificationStatus];

export interface StructuredEvidence {
  website: string[];
  technology: string[];
  business: string[];
}

export interface OpportunityItem {
  opportunity: string;
  confidence: number;
  serviceFit: string;
  evidence: string[];
}

export interface TechnologyAnalysisSummary {
  detected: string[];
  cms: string | null;
  framework: string | null;
  hosting: string | null;
  server: string | null;
  evidence: string[];
}

export interface WebsiteAnalysisSummary {
  status: string;
  seoScore: number;
  loadTime: number;
  hasSSL: boolean;
  hasTitle: boolean;
  hasMeta: boolean;
  h1Count: number;
  mobileFriendly: boolean;
  issues: string[];
}

export interface BusinessAnalysisData {
  businessName: string;
  category: string | null;
  city: string | null;
  rating: number | null;
  reviewCount: number | null;
  digitalPresence: string;
  reputationStatus: string;
  primaryOpportunity: string;
  recommendedService: string;
  evidenceQuality: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface ModelTrackingInfo {
  provider: string;
  model: string;
  promptVersion: string;
  tokensUsed?: number;
  inputTokens?: number;
  outputTokens?: number;
  estimatedCostUsd?: number;
  cacheHit: boolean;
  usedAI: boolean;
}

export interface StructuredAnalysisResult {
  id?: string;
  businessId: number;
  businessName: string;
  pipelineRunId: string;
  tenantId: string;
  analysisStatus: AnalysisStatus;
  qualificationStatus: QualificationStatus;
  qualificationReason: string;
  confidence: number;
  score: number;
  scoreBreakdown: {
    digitalPresence: number;
    reputation: number;
    category: number;
    seo: number;
    evidence: number;
  };
  technology: TechnologyAnalysisSummary;
  websiteAnalysis: WebsiteAnalysisSummary;
  businessAnalysis: BusinessAnalysisData;
  opportunities: OpportunityItem[];
  structuredEvidence: StructuredEvidence;
  modelTracking: ModelTrackingInfo;
  retryCount: number;
  error?: string;
  analyzedAt: string;
  proceedToP56: boolean;
}

export interface AnalysisQualificationMetrics {
  eligible: number;
  analyzed: number;
  successful: number;
  failed: number;
  qualified: number;
  notQualified: number;
  review: number;
  skipped: number;
}

export interface AnalysisCostTracking {
  aiRequests: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  costPerAnalyzedLead: number;
  costPerQualifiedLead: number;
}

export type AnalysisPipelineStatus =
  | 'ANALYSIS_COMPLETED'
  | 'ANALYSIS_PARTIAL'
  | 'ZERO_QUALIFIED'
  | 'ANALYSIS_FAILED';

export interface AnalysisQualificationHandoffPayload {
  pipelineRunId: string;
  tenantId: string;
  runDate: string;
  target: number;
  eligibleCount: number;
  analyzedCount: number;
  successfulCount: number;
  failedCount: number;
  qualifiedCount: number;
  notQualifiedCount: number;
  reviewCount: number;
  skippedCount: number;
  metrics: AnalysisQualificationMetrics;
  costTracking: AnalysisCostTracking;
  qualifiedBusinessIds: number[];
  results: StructuredAnalysisResult[];
  status: AnalysisPipelineStatus;
  handoffTo: 'P5.6_DAILY_LEAD_SELECTION';
  timestamp: string;
}

export interface AnalysisQualificationParams {
  pipelineRunId: string;
  tenantId: string;
  runDate: string;
  target?: number;
  userId?: number;
  candidateBusinessIds?: number[];
  force?: boolean;
  useAI?: boolean;
  aiModel?: string;
  promptVersion?: string;
  timeoutMs?: number;
  maxRetries?: number;
  concurrency?: number;
}
