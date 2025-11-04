/**
 * Session management models
 */

/**
 * Represents a user session mapping
 */
export interface Session {
  /** Client-facing session identifier (stable) */
  sessionId: string;
  /** Salesforce cart context ID (ephemeral, may change) */
  salesforceContextId: string;
  /** When this session was created */
  createdAt: Date;
  /** When this session was last accessed */
  lastAccessedAt: Date;
}

/**
 * Minimal session data stored in memory
 */
export interface SessionData {
  /** Salesforce cart context ID */
  salesforceContextId: string;
  /** Creation timestamp */
  createdAt: Date;
  /** Last access timestamp */
  lastAccessedAt: Date;
}

