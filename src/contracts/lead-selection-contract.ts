/**
 * P5.6 — Daily Lead Selection & Target Control Contract
 *
 * Defines canonical data contracts, interfaces, status enums, selection ranking
 * structures, metrics, and handoff payloads for the Extractly lead selection stage.
 */

export const P56_CONTRACT_VERSION = '1.0' as const;
export const DEFAULT_DAILY_LEAD_TARGET = 10;

export const SelectionStatus = {
  SELECTED: 'SELECTED',
  RESERVE: 'RESERVE',
  EXCLUDED_ALREADY_CONTACTED: 'EXCLUDED_ALREADY_CONTACTED',
  EXCLUDED_NOT_CONTACTABLE: 'EXCLUDED_NOT_CONTACTABLE',
  EXCLUDED_WHATSAPP_UNAVAILABLE: 'EXCLUDED_WHATSAPP_UNAVAILABLE',
  EXCLUDED_OPTED_OUT: 'EXCLUDED_OPTED_OUT',
  EXCLUDED_BLOCKED: 'EXCLUDED_BLOCKED',
  EXCLUDED_INELIGIBLE: 'EXCLUDED_INELIGIBLE',
} as const;

export type SelectionStatus = (typeof SelectionStatus)[keyof typeof SelectionStatus];

export const SelectionReasonCode = {
  TOP_QUALIFIED_SCORE: 'TOP_QUALIFIED_SCORE',
  RESERVE_CAP_REACHED: 'RESERVE_CAP_REACHED',
  ALREADY_CONTACTED: 'ALREADY_CONTACTED',
  INVALID_OR_MISSING_PHONE: 'INVALID_OR_MISSING_PHONE',
  WHATSAPP_NOT_AVAILABLE: 'WHATSAPP_NOT_AVAILABLE',
  OPTED_OUT: 'OPTED_OUT',
  BLOCKED: 'BLOCKED',
  INELIGIBLE_STATUS: 'INELIGIBLE_STATUS',
} as const;

export type SelectionReasonCode =
  (typeof SelectionReasonCode)[keyof typeof SelectionReasonCode];

export interface SelectedLeadRecord {
  businessId: number;
  rank: number;
  selectionStatus: SelectionStatus;
  selectionReason: string;
  qualificationScore: number;
  businessName: string;
  phone: string;
  normalizedPhone: string;
  website?: string | null;
  category?: string | null;
  city?: string | null;
  opportunity?: string | null;
  leadReason?: string | null;
  priority: string;
  isHotLead: boolean;
  selectedAt: string;
  pipelineRunId: string;
  dailyTarget: number;
}

export interface LeadSelectionMetrics {
  dailyTarget: number;
  qualifiedPool: number;
  eligible: number;
  selected: number;
  reserve: number;
  excludedAlreadyContacted: number;
  excludedNotContactable: number;
  excludedOptedOut: number;
  excludedBlocked: number;
  selectionRate: number;
}

export type LeadSelectionPipelineStatus =
  | 'SELECTION_COMPLETED'
  | 'TARGET_FALLBACK'
  | 'ZERO_QUALIFIED'
  | 'SELECTION_IDEMPOTENT_REUSED'
  | 'SELECTION_FAILED';

export interface LeadSelectionHandoffPayload {
  pipelineRunId: string;
  tenantId: string;
  runDate: string;
  target: number;
  selectedCount: number;
  leadIds: number[];
  selectedLeads: SelectedLeadRecord[];
  reserveLeads: SelectedLeadRecord[];
  excludedLeads: SelectedLeadRecord[];
  metrics: LeadSelectionMetrics;
  status: LeadSelectionPipelineStatus;
  handoffTo: 'P5.7_PERSONALIZED_MESSAGE_GENERATION';
  timestamp: string;
}

export interface LeadSelectionParams {
  pipelineRunId: string;
  tenantId: string;
  runDate?: string;
  dailyLeadTarget?: number;
  candidateQualifiedBusinessIds?: number[];
  userId?: number;
  campaignId?: string;
  channel?: 'WHATSAPP' | 'OMNICHANNEL';
  force?: boolean;
  category?: string | null;
  businessType?: string | null;
  location?: string | null;
  minRating?: number | null;
  maxRating?: number | null;
  minReviews?: number | null;
  onlyWithWebsite?: boolean;
  onlyHotLeads?: boolean;
  minimumScore?: number;
  excludeCustomers?: boolean;
  excludeBlocked?: boolean;
  excludeOptedOut?: boolean;
  excludeLost?: boolean;
  excludeAlreadyContacted?: boolean;
  excludeRecentlyContacted?: boolean;
  excludeAlreadyReplied?: boolean;
  requireValidPhone?: boolean;
}

