/**
 * P5.10.2 — AI Response Generation Engine Contract
 *
 * Defines contracts, schemas, context interfaces, brand voice configs,
 * structured AI response models, P5.10.3 handoff payload, and metrics.
 */

import { z } from 'zod';
import {
  ConversationState,
  ConversationStateSchema,
  NextAction,
  NextActionSchema,
} from './conversation-decision-contract';

export const P5102_CONTRACT_VERSION = '1.0' as const;
export const PROMPT_VERSION = 'v1.0' as const;
export const RESPONSE_VERSION = 'conversation-response-v1' as const;
export const DEFAULT_MAX_RESPONSE_LENGTH = 500;
export const DEFAULT_MAX_GENERATION_ATTEMPTS = 3;

// ─────────────────────────────────────────────────────────────
// 1. RESPONSE INTENTS & STATUSES
// ─────────────────────────────────────────────────────────────

export const ConversationResponseIntent = {
  RESPOND: 'RESPOND',
  SEND_DETAILS: 'SEND_DETAILS',
  ASK_CLARIFICATION: 'ASK_CLARIFICATION',
  FOLLOW_UP_LATER: 'FOLLOW_UP_LATER',
  REQUEST_HUMAN: 'REQUEST_HUMAN',
  STOP: 'STOP',
  NO_ACTION: 'NO_ACTION',
} as const;

export type ConversationResponseIntent =
  (typeof ConversationResponseIntent)[keyof typeof ConversationResponseIntent];

export const ConversationResponseStatus = {
  PENDING: 'PENDING',
  GENERATING: 'GENERATING',
  GENERATED: 'GENERATED',
  FAILED: 'FAILED',
  SKIPPED: 'SKIPPED',
} as const;

export type ConversationResponseStatus =
  (typeof ConversationResponseStatus)[keyof typeof ConversationResponseStatus];

// ─────────────────────────────────────────────────────────────
// 2. BRAND VOICE, TONES & LANGUAGES
// ─────────────────────────────────────────────────────────────

export type SupportedResponseTone =
  | 'professional'
  | 'friendly'
  | 'direct'
  | 'consultative'
  | 'casual';

export type SupportedResponseLanguage =
  | 'English'
  | 'Hindi'
  | 'Marathi'
  | 'en'
  | 'hi'
  | 'mr';

export interface TenantPortfolioItem {
  title: string;
  url?: string;
  description?: string;
  industry?: string;
}

export interface TenantPricingItem {
  service: string;
  price?: string;
  startingAt?: string;
  details?: string;
}

export interface ResponseTenantBrandConfig {
  tenantId: string;
  companyName: string;
  services: string[];
  tone: SupportedResponseTone;
  language: SupportedResponseLanguage;
  signature?: string;
  ctaPreference?: string;
  pricingInfo?: Record<string, string> | string | TenantPricingItem[];
  portfolioInfo?: Array<TenantPortfolioItem> | string;
  maxResponseLength?: number;
  acknowledgeMeeting?: boolean;
  acknowledgeFollowUp?: boolean;
  compliantClaimsOnly?: boolean;
}

export const DefaultResponseTenantBrandConfig: ResponseTenantBrandConfig = {
  tenantId: 'default',
  companyName: 'Extractly AI',
  services: [
    'Website Modernization',
    'Mobile Conversion Optimization',
    'Search Discovery & Local SEO',
    'WhatsApp Instant Lead Integration',
  ],
  tone: 'friendly',
  language: 'English',
  signature: '— Team Extractly',
  ctaPreference: 'Would you like me to share a few details?',
  maxResponseLength: DEFAULT_MAX_RESPONSE_LENGTH,
  acknowledgeMeeting: true,
  acknowledgeFollowUp: true,
  compliantClaimsOnly: true,
};

// ─────────────────────────────────────────────────────────────
// 3. INPUT FROM P5.10.1
// ─────────────────────────────────────────────────────────────

export const P5102GenerationInputSchema = z.object({
  tenantId: z.string().min(1, 'tenantId is required'),
  conversationId: z.string().min(1, 'conversationId is required'),
  leadId: z.union([z.string(), z.number()]),
  decisionId: z.string().min(1, 'decisionId is required'),
  state: ConversationStateSchema,
  nextAction: NextActionSchema,
  automationAllowed: z.boolean(),
  inboundMessageId: z.string().optional().nullable(),
  inboundText: z.string().optional().nullable(),
  requiresHuman: z.boolean().optional(),
  reason: z.string().optional().nullable(),
  suggestedFollowUpDate: z.string().optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  brandConfigOverride: z.custom<Partial<ResponseTenantBrandConfig>>().optional(),
});

export type P5102GenerationInput = z.infer<typeof P5102GenerationInputSchema>;

// ─────────────────────────────────────────────────────────────
// 4. CONVERSATION CONTEXT (Loaded from DB & P5.10.1)
// ─────────────────────────────────────────────────────────────

export interface ConversationTurn {
  role: 'inbound' | 'outbound';
  text: string;
  date?: string;
  source?: string;
}

export interface ConversationResponseContext {
  tenantId: string;
  conversationId: string;
  leadId: number | string;
  decisionId: string;
  inboundMessageId?: string | null;
  inboundText: string;
  state: ConversationState;
  nextAction: NextAction;
  automationAllowed: boolean;
  requiresHuman: boolean;

  // Lead context
  businessName: string;
  businessCategory?: string;
  location?: string;
  city?: string;
  website?: string;
  rating?: number;
  reviewCount?: number;
  originalOutreach?: string;

  // Analysis context
  extractlyFinding?: string;
  opportunity?: string;
  recommendedService?: string;
  seoScore?: number;
  loadTime?: number;
  techStack?: string;

  // Conversation history
  recentConversation: ConversationTurn[];

  // Tenant brand config
  tenantCompany: string;
  tenantServices: string[];
  tenantTone: SupportedResponseTone;
  tenantLanguage: SupportedResponseLanguage;
  tenantSignature?: string;
  ctaConfig?: string;
  pricingInfo?: Record<string, string> | string | TenantPricingItem[];
  portfolioInfo?: Array<TenantPortfolioItem> | string;
  maxResponseLength: number;
}

// ─────────────────────────────────────────────────────────────
// 5. STRUCTURED AI OUTPUT SCHEMA
// ─────────────────────────────────────────────────────────────

export const StructuredAIResponseOutputSchema = z.object({
  response: z.string().min(1, 'Response text cannot be empty'),
  intent: z.string(),
  cta: z.string().optional(),
  requiresHuman: z.boolean().default(false),
  answeringPoints: z.array(z.string()).optional(),
});

export type StructuredAIResponseOutput = z.infer<
  typeof StructuredAIResponseOutputSchema
>;

// ─────────────────────────────────────────────────────────────
// 6. RESPONSE HANDOFF TO P5.10.3
// ─────────────────────────────────────────────────────────────

export interface P5102ResponseHandoffPayload {
  conversationId: string;
  leadId: string | number;
  decisionId: string;
  responseId: string;
  response: string;
  status: ConversationResponseStatus;
  responseRequired: boolean;
  intent?: string;
  cta?: string;
  requiresHuman?: boolean;
  promptVersion: string;
  responseVersion: string;
  language: string;
  tone: string;
  tokenUsage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    estimatedCostUsd: number;
  };
  metadata?: Record<string, unknown>;
  createdAt: string;
}

// ─────────────────────────────────────────────────────────────
// 7. PERSISTENCE RECORD
// ─────────────────────────────────────────────────────────────

export interface ConversationResponseRecord {
  id: string;
  tenantId: string;
  conversationId: string;
  leadId?: number | null;
  decisionId: string;
  inboundMessageId?: string | null;
  response: string;
  intent: string;
  cta?: string | null;
  requiresHuman: boolean;
  status: string;
  promptVersion: string;
  responseVersion: string;
  language: string;
  tone: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

// ─────────────────────────────────────────────────────────────
// 8. METRICS
// ─────────────────────────────────────────────────────────────

export interface ConversationResponseMetrics {
  totalRequests: number;
  responsesGenerated: number;
  noResponseCases: number;
  regenerations: number;
  failures: number;
  humanHandoffs: number;
  totalTokens: number;
  estimatedCostUsd: number;
  averageResponseLength: number;
}
