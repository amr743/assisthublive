/**
 * Input validation utilities for edge functions
 * Enhanced with JSONB schema validation and sanitization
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
   * Validate time string (HH:MM or HH:MM:SS)
   */
  time: (value: unknown): boolean => {
    if (typeof value !== 'string') return false;
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/;
    return timeRegex.test(value);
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
   * Validate string array with item length limits
   */
  stringArray: (value: unknown, maxItems: number = 100, maxItemLength: number = 200): boolean => {
    if (!Array.isArray(value)) return false;
    if (value.length > maxItems) return false;
    return value.every(item => typeof item === 'string' && item.length <= maxItemLength);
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
  },

  /**
   * Validate JSONB object with depth and size limits
   */
  jsonb: (value: unknown, maxDepth: number = 5, maxSize: number = 50000): boolean => {
    if (!validators.object(value) && !Array.isArray(value)) return false;
    
    const serialized = JSON.stringify(value);
    if (serialized.length > maxSize) return false;
    
    const checkDepth = (obj: unknown, currentDepth: number): boolean => {
      if (currentDepth > maxDepth) return false;
      if (typeof obj !== 'object' || obj === null) return true;
      
      if (Array.isArray(obj)) {
        return obj.every(item => checkDepth(item, currentDepth + 1));
      }
      
      return Object.values(obj).every(val => checkDepth(val, currentDepth + 1));
    };
    
    return checkDepth(value, 0);
  }
};

/**
 * Sanitize text for database storage - removes dangerous characters
 */
export function sanitizeText(input: string): string {
  if (typeof input !== 'string') return '';
  
  // Remove null bytes
  let sanitized = input.replace(/\0/g, '');
  
  // Remove control characters except newlines and tabs
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  
  // Limit consecutive whitespace
  sanitized = sanitized.replace(/\s{10,}/g, '         ');
  
  return sanitized;
}

/**
 * Sanitize text for AI prompts (more aggressive)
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
 * Sanitize an object recursively for safe JSONB storage
 */
export function sanitizeJsonb(obj: unknown, maxDepth: number = 5, currentDepth: number = 0): unknown {
  if (currentDepth > maxDepth) return null;
  
  if (typeof obj === 'string') {
    return sanitizeText(obj);
  }
  
  if (typeof obj === 'number' || typeof obj === 'boolean' || obj === null) {
    return obj;
  }
  
  if (Array.isArray(obj)) {
    return obj.slice(0, 100).map(item => sanitizeJsonb(item, maxDepth, currentDepth + 1));
  }
  
  if (typeof obj === 'object' && obj !== null) {
    const result: Record<string, unknown> = {};
    const entries = Object.entries(obj).slice(0, 100);
    for (const [key, value] of entries) {
      const sanitizedKey = sanitizeText(key).substring(0, 200);
      result[sanitizedKey] = sanitizeJsonb(value, maxDepth, currentDepth + 1);
    }
    return result;
  }
  
  return null;
}

/**
 * Validate AI analysis response structure (for analyze-call-quality)
 */
export function validateAIAnalysisStructure(analysis: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!validators.object(analysis)) {
    return { valid: false, errors: ['AI analysis must be an object'] };
  }
  
  const obj = analysis as Record<string, unknown>;
  
  // Check required top-level fields exist
  const requiredFields = ['summary', 'weighted_total_score'];
  for (const field of requiredFields) {
    if (!(field in obj)) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  
  // Validate score is a number
  if (typeof obj.weighted_total_score !== 'number' || obj.weighted_total_score < 0 || obj.weighted_total_score > 100) {
    errors.push('weighted_total_score must be a number between 0 and 100');
  }
  
  // Validate summary is a string
  if (typeof obj.summary !== 'string' || obj.summary.length > 2000) {
    errors.push('summary must be a string under 2000 characters');
  }
  
  return { valid: errors.length === 0, errors };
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
export const VALID_POOL_CATEGORIES = ['M0', 'M1', 'UPGRADE', 'PERIOD'];

/**
 * Valid sync types for n8n data sync
 */
export const VALID_SYNC_TYPES = ['notion_kb', 'metrics_import', 'dpr_update', 'full_sync'];
