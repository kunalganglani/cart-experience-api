/**
 * Unit tests for SessionStore
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { SessionStore } from '../../../src/storage/session.store.js';
import { SessionNotFoundError } from '../../../src/errors/app-errors.js';

describe('SessionStore', () => {
  let store: SessionStore;

  beforeEach(() => {
    store = new SessionStore();
  });

  describe('create', () => {
    it('should create a new session mapping', () => {
      const sessionId = 'sess_123';
      const contextId = 'cart_sf_456';

      store.create(sessionId, contextId);

      const session = store.get(sessionId);
      expect(session.salesforceContextId).toBe(contextId);
      expect(session.createdAt).toBeInstanceOf(Date);
      expect(session.lastAccessedAt).toBeInstanceOf(Date);
    });

    it('should overwrite existing session if called again', () => {
      const sessionId = 'sess_123';
      
      store.create(sessionId, 'cart_sf_old');
      store.create(sessionId, 'cart_sf_new');

      const session = store.get(sessionId);
      expect(session.salesforceContextId).toBe('cart_sf_new');
    });
  });

  describe('get', () => {
    it('should retrieve existing session', () => {
      const sessionId = 'sess_123';
      const contextId = 'cart_sf_456';

      store.create(sessionId, contextId);
      const session = store.get(sessionId);

      expect(session.salesforceContextId).toBe(contextId);
    });

    it('should update lastAccessedAt on get', () => {
      const sessionId = 'sess_123';
      store.create(sessionId, 'cart_sf_456');

      const session1 = store.get(sessionId);
      const firstAccessTime = session1.lastAccessedAt;

      // Small delay
      const session2 = store.get(sessionId);
      const secondAccessTime = session2.lastAccessedAt;

      expect(secondAccessTime.getTime()).toBeGreaterThanOrEqual(firstAccessTime.getTime());
    });

    it('should throw SessionNotFoundError for non-existent session', () => {
      expect(() => store.get('sess_nonexistent')).toThrow(SessionNotFoundError);
    });
  });

  describe('updateContext', () => {
    it('should update Salesforce context ID', () => {
      const sessionId = 'sess_123';
      
      store.create(sessionId, 'cart_sf_old');
      store.updateContext(sessionId, 'cart_sf_new');

      const session = store.get(sessionId);
      expect(session.salesforceContextId).toBe('cart_sf_new');
    });

    it('should update lastAccessedAt', () => {
      const sessionId = 'sess_123';
      
      store.create(sessionId, 'cart_sf_old');
      const session1 = store.get(sessionId);
      const firstAccessTime = session1.lastAccessedAt;

      store.updateContext(sessionId, 'cart_sf_new');
      const session2 = store.get(sessionId);
      const secondAccessTime = session2.lastAccessedAt;

      expect(secondAccessTime.getTime()).toBeGreaterThanOrEqual(firstAccessTime.getTime());
    });

    it('should throw SessionNotFoundError for non-existent session', () => {
      expect(() => store.updateContext('sess_nonexistent', 'cart_sf_new')).toThrow(
        SessionNotFoundError
      );
    });
  });

  describe('exists', () => {
    it('should return true for existing session', () => {
      store.create('sess_123', 'cart_sf_456');
      expect(store.exists('sess_123')).toBe(true);
    });

    it('should return false for non-existent session', () => {
      expect(store.exists('sess_nonexistent')).toBe(false);
    });
  });

  describe('delete', () => {
    it('should delete existing session', () => {
      store.create('sess_123', 'cart_sf_456');
      expect(store.exists('sess_123')).toBe(true);

      store.delete('sess_123');
      expect(store.exists('sess_123')).toBe(false);
    });

    it('should be idempotent (no error if session does not exist)', () => {
      expect(() => store.delete('sess_nonexistent')).not.toThrow();
    });
  });

  describe('getAllSessionIds', () => {
    it('should return empty array when no sessions', () => {
      expect(store.getAllSessionIds()).toEqual([]);
    });

    it('should return all session IDs', () => {
      store.create('sess_1', 'cart_sf_1');
      store.create('sess_2', 'cart_sf_2');
      store.create('sess_3', 'cart_sf_3');

      const sessionIds = store.getAllSessionIds();
      expect(sessionIds).toHaveLength(3);
      expect(sessionIds).toContain('sess_1');
      expect(sessionIds).toContain('sess_2');
      expect(sessionIds).toContain('sess_3');
    });
  });

  describe('clear', () => {
    it('should remove all sessions', () => {
      store.create('sess_1', 'cart_sf_1');
      store.create('sess_2', 'cart_sf_2');
      expect(store.size()).toBe(2);

      store.clear();
      expect(store.size()).toBe(0);
      expect(store.getAllSessionIds()).toEqual([]);
    });
  });

  describe('size', () => {
    it('should return 0 when no sessions', () => {
      expect(store.size()).toBe(0);
    });

    it('should return correct count', () => {
      store.create('sess_1', 'cart_sf_1');
      expect(store.size()).toBe(1);

      store.create('sess_2', 'cart_sf_2');
      expect(store.size()).toBe(2);

      store.delete('sess_1');
      expect(store.size()).toBe(1);
    });
  });
});

