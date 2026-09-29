import { classifyError, ErrorCategory } from './error-classifier';

export type OperationalEvent =
  | 'CAMPAIGN_STARTED'
  | 'SCRAPE_STARTED'
  | 'SCRAPE_COMPLETED'
  | 'SCRAPE_FAILED'
  | 'ANALYSIS_STARTED'
  | 'ANALYSIS_COMPLETED'
  | 'ANALYSIS_FAILED'
  | 'TECH_DETECTION_COMPLETED'
  | 'LEAD_QUALIFIED'
  | 'LEAD_REJECTED'
  | 'MESSAGE_GENERATED'
  | 'OUTREACH_READY'
  | 'JOB_RETRYING'
  | 'JOB_FAILED'
  | 'JOB_COMPLETED'
  | 'SYSTEM_HEALTH_CHECK'
  | 'SCRAPING_STARTED'
  | 'SOURCE_STARTED'
  | 'SOURCE_COMPLETED'
  | 'SOURCE_FAILED'
  | 'SCRAPING_COMPLETED'
  | 'SCRAPING_PARTIAL'
  | 'NO_DATA_FOUND'
  | 'SCRAPING_SKIPPED';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface CorrelationContext {
  traceId?: string;
  campaignId?: string | number;
  jobId?: string;
  businessId?: number;
  leadId?: number;
  userId?: number;
  durationMs?: number;
  [key: string]: unknown;
}

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  event: OperationalEvent | string;
  message: string;
  context?: CorrelationContext;
  error?: {
    category: ErrorCategory;
    rawMessage: string;
    safeMessage: string;
    isRetryable: boolean;
  };
}

// In-memory circular buffer for dashboard and real-time observability
const MAX_BUFFER_SIZE = 150;
const eventBuffer: StructuredLogEntry[] = [];
const failureBuffer: StructuredLogEntry[] = [];

// Sensitive field names to redact
const SENSITIVE_KEYS = new Set([
  'password',
  'token',
  'jwt',
  'authorization',
  'cookie',
  'cookies',
  'secret',
  'apikey',
  'api_key',
  'apitoken',
  'api_token',
  'channelid',
  'channel_id',
  'whatsapp_session',
  'session',
]);

function sanitizeValue(key: string, value: unknown, depth = 0): unknown {
  if (depth > 4) return '[Max Depth Exceeded]';

  const lowerKey = key.toLowerCase();
  for (const s of SENSITIVE_KEYS) {
    if (lowerKey.includes(s)) {
      return '[REDACTED]';
    }
  }

  if (typeof value === 'string') {
    // Redact JWT tokens if detected in strings
    if (value.startsWith('eyJ') && value.includes('.')) {
      return '[REDACTED JWT]';
    }
    // Redact Bearer headers
    if (value.toLowerCase().startsWith('bearer ')) {
      return 'Bearer [REDACTED]';
    }
    return value;
  }

  if (value && typeof value === 'object') {
    if (Array.isArray(value)) {
      return value.slice(0, 20).map((v) => sanitizeValue(key, v, depth + 1));
    }
    const cleanObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      cleanObj[k] = sanitizeValue(k, v, depth + 1);
    }
    return cleanObj;
  }

  return value;
}

export function sanitizeContext(context?: CorrelationContext): CorrelationContext | undefined {
  if (!context) return undefined;
  return sanitizeValue('context', context) as CorrelationContext;
}

function addToBuffer(entry: StructuredLogEntry): void {
  eventBuffer.unshift(entry);
  if (eventBuffer.length > MAX_BUFFER_SIZE) {
    eventBuffer.pop();
  }

  if (entry.level === 'error' || entry.error) {
    failureBuffer.unshift(entry);
    if (failureBuffer.length > MAX_BUFFER_SIZE) {
      failureBuffer.pop();
    }
  }
}

export const logger = {
  info(event: OperationalEvent | string, message: string, context?: CorrelationContext): void {
    const entry: StructuredLogEntry = {
      timestamp: new Date().toISOString(),
      level: 'info',
      event,
      message,
      context: sanitizeContext(context),
    };
    addToBuffer(entry);
    console.log(JSON.stringify(entry));
  },

  warn(event: OperationalEvent | string, message: string, context?: CorrelationContext): void {
    const entry: StructuredLogEntry = {
      timestamp: new Date().toISOString(),
      level: 'warn',
      event,
      message,
      context: sanitizeContext(context),
    };
    addToBuffer(entry);
    console.warn(JSON.stringify(entry));
  },

  error(
    event: OperationalEvent | string,
    message: string,
    err?: unknown,
    context?: CorrelationContext
  ): void {
    const classified = err ? classifyError(err) : undefined;
    const entry: StructuredLogEntry = {
      timestamp: new Date().toISOString(),
      level: 'error',
      event,
      message,
      context: sanitizeContext(context),
      error: classified
        ? {
            category: classified.category,
            rawMessage: classified.message,
            safeMessage: classified.safeMessage,
            isRetryable: classified.isRetryable,
          }
        : undefined,
    };
    addToBuffer(entry);
    console.error(JSON.stringify(entry));
  },

  debug(event: OperationalEvent | string, message: string, context?: CorrelationContext): void {
    if (process.env.NODE_ENV === 'production' && !process.env.DEBUG) return;
    const entry: StructuredLogEntry = {
      timestamp: new Date().toISOString(),
      level: 'debug',
      event,
      message,
      context: sanitizeContext(context),
    };
    console.debug(JSON.stringify(entry));
  },

  /**
   * Retrieves recent buffered operational events for UI telemetry
   */
  getRecentEvents(limit = 50): StructuredLogEntry[] {
    return eventBuffer.slice(0, limit);
  },

  /**
   * Retrieves recent failure events for UI diagnostics
   */
  getRecentFailures(limit = 20): StructuredLogEntry[] {
    return failureBuffer.slice(0, limit);
  },
};
