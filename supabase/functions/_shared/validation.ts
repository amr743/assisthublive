/**
 * Input validation utilities for edge functions
 */

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

export interface ValidationResult<T> {
  valid: boolean;
  data?: T;
  errors?: string[];
}

/**
 * Individual validators
 */
export const validators = {
  /**
   * Validate UUID format
   */
  uuid: (value: unknown): boolean => {
    if (typeof value !== 'string') return false;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(value);
  },

  /**
   * Validate email format
   */
  email: (value: unknown): boolean => {
    if (typeof value !== 'string') return false;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value) && value.length <= 255;
  },

  /**
   * Validate text with length constraints
   */
  text: (value: unknown, minLength: number = 1, maxLength: number = 10000): boolean => {
    if (typeof value !== 'string') return false;
    return value.length >= minLength && value.length <= maxLength;
  },

  /**
   * Validate optional text
   */
  optionalText: (value: unknown, maxLength: number = 10000): boolean => {
    if (value === null || value === undefined || value === '') return true;
    return validators.text(value, 1, maxLength);
  },

  /**
   * Validate date string
   */
  date: (value: unknown): boolean => {
    if (typeof value !== 'string') return false;
    const date = new Date(value);
    return !isNaN(date.getTime());
  },

  /**
   * Validate enum value
   */
  enum: (value: unknown, allowedValues: string[]): boolean => {
    if (typeof value !== 'string') return false;
    return allowedValues.includes(value);
  },

  /**
   * Validate array with max length
   */
  array: (value: unknown, maxLength: number = 100): boolean => {
    return Array.isArray(value) && value.length <= maxLength;
  },

  /**
   * Validate number with range
   */
  number: (value: unknown, min?: number, max?: number): boolean => {
    if (typeof value !== 'number' || isNaN(value)) return false;
    if (min !== undefined && value < min) return false;
    if (max !== undefined && value > max) return false;
    return true;
  },

  /**
   * Validate base64 string
   */
  base64: (value: unknown, maxSize: number = 10 * 1024 * 1024): boolean => {
    if (typeof value !== 'string') return false;
    if (value.length > maxSize) return false;
    const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
    return base64Regex.test(value);
  },

  /**
   * Validate boolean
   */
  boolean: (value: unknown): boolean => {
    return typeof value === 'boolean';
  },

  /**
   * Validate object (non-null, non-array)
   */
  object: (value: unknown): boolean => {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
};

/**
 * Sanitize text for AI prompts
 */
export function sanitizeForAI(input: string): string {
  // Remove null bytes
  let sanitized = input.replace(/\0/g, '');
  
  // Limit consecutive whitespace
  sanitized = sanitized.replace(/\s{4,}/g, '   ');
  
  // Remove control characters except newlines and tabs
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  
  return sanitized;
}

/**
 * Create validation error response
 */
export function validationErrorResponse(errors: string[]): Response {
  return new Response(
    JSON.stringify({ error: 'Validation failed', details: errors }),
    { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

/**
 * Allowed roles for user creation
 */
export const VALID_USER_ROLES = [
  'agent',
  'senior_agent',
  'team_leader',
  'coach',
  'trainer',
  'trainee',
  'quality',
  'operation_manager',
  'business_line_manager',
  'admin',
  'realtime_analyst',
  'reporting_team',
  'lnd_management'
];

/**
 * Allowed call types
 */
export const VALID_CALL_TYPES = [
  'service_class_consumption',
  'service_referral',
  'service_technical',
  'service_followup',
  'sop_first_call',
  'sop_warning_absence',
  'sop_warning_class_interruption',
  'sop_monthly_12plus',
  'sop_monthly_8_11',
  'sop_monthly_1_7',
  'service',
  'sop',
  'first_call',
  'follow_up'
];

/**
 * Pool categories for game plans
 */
export const VALID_POOL_CATEGORIES = ['0', '1-7', '8+'];
