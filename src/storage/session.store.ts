/**
 * In-memory session store
 * Maps client session IDs to Salesforce context IDs
 */

import { SessionData } from '../models/session.model.js';
import { SessionNotFoundError } from '../errors/app-errors.js';

/**
 * Session store for managing session-to-context mappings
 */
export class SessionStore {
  private sessions: Map<string, SessionData> = new Map();

  /**
   * Create a new session mapping
   * @param sessionId Client session identifier
   * @param salesforceContextId Salesforce cart context ID
   */
  create(sessionId: string, salesforceContextId: string): void {
    const now = new Date();
    this.sessions.set(sessionId, {
      salesforceContextId,
      createdAt: now,
      lastAccessedAt: now,
    });
  }

  /**
   * Get session data by session ID
   * @param sessionId Client session identifier
   * @returns Session data
   * @throws {SessionNotFoundError} If session doesn't exist
   */
  get(sessionId: string): SessionData {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new SessionNotFoundError(sessionId);
    }

    // Update last accessed timestamp
    session.lastAccessedAt = new Date();
    return session;
  }

  /**
   * Update the Salesforce context ID for a session
   * Used when context is refreshed after expiry
   * @param sessionId Client session identifier
   * @param newContextId New Salesforce context ID
   */
  updateContext(sessionId: string, newContextId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new SessionNotFoundError(sessionId);
    }

    session.salesforceContextId = newContextId;
    session.lastAccessedAt = new Date();
  }

  /**
   * Check if a session exists
   * @param sessionId Client session identifier
   */
  exists(sessionId: string): boolean {
    return this.sessions.has(sessionId);
  }

  /**
   * Delete a session
   * @param sessionId Client session identifier
   */
  delete(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  /**
   * Get all session IDs
   * Useful for debugging/testing
   */
  getAllSessionIds(): string[] {
    return Array.from(this.sessions.keys());
  }

  /**
   * Clear all sessions
   * Useful for testing
   */
  clear(): void {
    this.sessions.clear();
  }

  /**
   * Get the count of active sessions
   */
  size(): number {
    return this.sessions.size;
  }
}

