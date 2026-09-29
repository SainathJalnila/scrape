export type ErrorCategory =
  | 'VALIDATION'
  | 'AUTHENTICATION'
  | 'AUTHORIZATION'
  | 'DATABASE'
  | 'REDIS'
  | 'QUEUE'
  | 'PLAYWRIGHT'
  | 'NETWORK'
  | 'EXTERNAL_API'
  | 'AI'
  | 'SCRAPER'
  | 'TIMEOUT'
  | 'UNKNOWN';

export interface ClassifiedError {
  category: ErrorCategory;
  message: string;
  safeMessage: string;
  isRetryable: boolean;
}

/**
 * Classifies any caught error or string into a standardized operational category
 * with user-safe messaging (no credentials, secret keys, or raw stack traces).
 */
export function classifyError(err: unknown): ClassifiedError {
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  const lower = rawMsg.toLowerCase();

  // 1. Timeout Errors
  if (
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('navigation timeout') ||
    lower.includes('etimedout')
  ) {
    return {
      category: 'TIMEOUT',
      message: rawMsg,
      safeMessage: 'Operation timed out during execution.',
      isRetryable: true,
    };
  }

  // 2. Playwright / Browser Errors
  if (
    lower.includes('playwright') ||
    lower.includes('chromium') ||
    lower.includes('browser') ||
    lower.includes('target closed') ||
    lower.includes('page crashed') ||
    lower.includes('execution context was destroyed')
  ) {
    return {
      category: 'PLAYWRIGHT',
      message: rawMsg,
      safeMessage: 'Headless browser execution error during page rendering.',
      isRetryable: true,
    };
  }

  // 3. Database Errors
  if (
    lower.includes('prisma') ||
    lower.includes('mysql') ||
    lower.includes('mariadb') ||
    lower.includes('unique constraint') ||
    lower.includes('foreign key') ||
    lower.includes('deadlock') ||
    lower.includes('connection refused') && lower.includes('3306')
  ) {
    return {
      category: 'DATABASE',
      message: rawMsg,
      safeMessage: 'Database query execution or connectivity issue.',
      isRetryable: lower.includes('deadlock') || lower.includes('connection'),
    };
  }

  // 4. Redis / Queue Errors
  if (
    lower.includes('redis') ||
    lower.includes('ioredis') ||
    lower.includes('bullmq') ||
    lower.includes('econnrefused') && lower.includes('6379')
  ) {
    return {
      category: lower.includes('bullmq') ? 'QUEUE' : 'REDIS',
      message: rawMsg,
      safeMessage: 'Job queue or Redis cache broker communication failure.',
      isRetryable: true,
    };
  }

  // 5. Network / DNS / HTTP Connectivity
  if (
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('ehostunreach') ||
    lower.includes('dns failure') ||
    lower.includes('ssl_error') ||
    lower.includes('cert_has_expired') ||
    lower.includes('self signed certificate') ||
    lower.includes('err_connection')
  ) {
    return {
      category: 'NETWORK',
      message: rawMsg,
      safeMessage: 'Network connectivity, DNS lookup, or SSL handshake failure.',
      isRetryable: false,
    };
  }

  // 6. Authentication / Authorization
  if (lower.includes('unauthorized') || lower.includes('jwt') || lower.includes('token expired') || lower.includes('session invalid')) {
    return {
      category: 'AUTHENTICATION',
      message: rawMsg,
      safeMessage: 'Authentication credentials missing or invalid.',
      isRetryable: false,
    };
  }

  if (lower.includes('forbidden') || lower.includes('access denied') || lower.includes('permission denied')) {
    return {
      category: 'AUTHORIZATION',
      message: rawMsg,
      safeMessage: 'Action not authorized for the current security role.',
      isRetryable: false,
    };
  }

  // 7. Scraper / Captcha / Cloudflare
  if (
    lower.includes('cloudflare') ||
    lower.includes('captcha') ||
    lower.includes('bot detected') ||
    lower.includes('rate limit') ||
    lower.includes('http 429') ||
    lower.includes('http 403')
  ) {
    return {
      category: 'SCRAPER',
      message: rawMsg,
      safeMessage: 'Anti-bot verification or rate-limiting encountered by scraper.',
      isRetryable: true,
    };
  }

  // 8. AI / LLM Integration
  if (lower.includes('openai') || lower.includes('gemini') || lower.includes('anthropic') || lower.includes('model error')) {
    return {
      category: 'AI',
      message: rawMsg,
      safeMessage: 'AI inference synthesis provider error.',
      isRetryable: true,
    };
  }

  // 9. Validation
  if (lower.includes('validation') || lower.includes('invalid') || lower.includes('required') || lower.includes('malformed')) {
    return {
      category: 'VALIDATION',
      message: rawMsg,
      safeMessage: 'Input payload failed validation rules.',
      isRetryable: false,
    };
  }

  return {
    category: 'UNKNOWN',
    message: rawMsg,
    safeMessage: rawMsg.slice(0, 150) || 'An unexpected operational failure occurred.',
    isRetryable: false,
  };
}
