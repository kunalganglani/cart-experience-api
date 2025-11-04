# SPEC-A: Architecture & Abstractions

## Overview
This specification defines the architecture for a thin Experience API that powers a telecom cart on top of a non-persistent Salesforce cart context. The API abstracts Salesforce complexity and provides a stable, session-aware interface for cart operations.

## Core Principles
1. **Stateless API Layer**: HTTP endpoints are pure request/response handlers
2. **Session Continuity**: Handle Salesforce context expiry transparently
3. **Clean Abstractions**: Separate concerns into distinct layers
4. **In-Memory State**: No database; all state in memory or delegated to Salesforce
5. **Type Safety**: Leverage TypeScript for compile-time safety

## Architecture Layers

### 1. HTTP API Layer (`src/api/`)
**Responsibility**: Handle HTTP requests, validation, error responses

- Express-based REST API
- Request validation and sanitization
- Error handling middleware
- Response formatting
- Maps HTTP requests to service calls

**Key Files**:
- `server.ts` - Express app setup
- `routes/cart.routes.ts` - Cart endpoint definitions
- `middleware/error-handler.ts` - Error handling
- `middleware/validator.ts` - Request validation

### 2. Service Layer (`src/services/`)
**Responsibility**: Business logic, orchestration, session management

**CartService**:
- Manages cart operations lifecycle
- Handles session creation and refresh
- Coordinates between session store and Salesforce client
- Implements retry logic for expired contexts
- Validates business rules (quantity limits, product availability)

**Key Responsibilities**:
- Session-aware cart operations
- Automatic session refresh on expiry
- Cart state reconciliation
- Business rule enforcement

### 3. Client Layer (`src/clients/`)
**Responsibility**: External system integration (Salesforce mock)

**SalesforceCartClient** (Test Double):
- Simulates Salesforce Commerce API behavior
- Realistic context expiry (5-minute TTL)
- Cart CRUD operations
- Context lifecycle management

**Context Expiry Behavior**:
- Each cart context expires after 5 minutes
- Expired operations throw `ContextExpiredError`
- Client does NOT auto-refresh; service layer handles refresh

### 4. Storage Layer (`src/storage/`)
**Responsibility**: In-memory session state

**SessionStore**:
- Maps `sessionId` → `salesforceContextId`
- Tracks context creation timestamps
- Provides session lookup and cleanup
- Thread-safe operations (single-threaded Node, but good practice)

**Design**:
- Simple Map-based implementation
- Optional TTL-based cleanup
- No persistence (restarts clear all sessions)

### 5. Domain Models (`src/models/`)
**Responsibility**: Type definitions and domain entities

**Core Types**:
```typescript
// Cart representation
interface Cart {
  id: string;
  items: CartItem[];
  totalAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

// Individual line item
interface CartItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

// Session mapping
interface Session {
  sessionId: string;
  salesforceContextId: string;
  createdAt: Date;
  lastAccessedAt: Date;
}

// Add item request
interface AddItemRequest {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}
```

### 6. Error Handling (`src/errors/`)
**Responsibility**: Domain-specific error types

**Error Hierarchy**:
- `AppError` (base)
  - `ContextExpiredError` - Salesforce context expired
  - `SessionNotFoundError` - Invalid session ID
  - `ValidationError` - Invalid request data
  - `ProductNotFoundError` - Invalid product
  - `QuantityExceededError` - Quantity limits

## Data Flow

### Happy Path: Add Item to Cart
```
Client Request
    ↓
[HTTP Layer] Validate request
    ↓
[CartService] Get session → Get SF context
    ↓
[SalesforceClient] Add item to SF cart
    ↓
[CartService] Return updated cart
    ↓
[HTTP Layer] Format response
    ↓
Client Response
```

### Context Expiry Flow
```
Client Request
    ↓
[CartService] Get session → SF context expired!
    ↓
[CartService] Create new SF context
    ↓
[CartService] Rebuild cart state (best-effort)
    ↓
[SessionStore] Update session mapping
    ↓
[CartService] Retry operation
    ↓
Client Response (transparent)
```

## Key Design Decisions

### 1. Session vs Context Separation
- **Session**: Client-facing identifier (stable, long-lived)
- **Context**: Salesforce cart identifier (ephemeral, expires)
- **Why**: Shields clients from SF context expiry; API remains stable

### 2. Service-Layer Retry Logic
- Service layer catches `ContextExpiredError`
- Automatically creates new context and retries
- Clients are unaware of expiry/refresh
- **Why**: Single responsibility; client layer stays simple

### 3. No Cart State Caching
- Always fetch cart from Salesforce on GET requests
- **Why**: Single source of truth; avoid sync issues
- **Tradeoff**: Slightly higher latency, but simpler consistency model

### 4. In-Memory Session Store
- Simple Map-based storage
- No Redis/database
- **Why**: Meets "no database" constraint
- **Tradeoff**: Sessions lost on restart (acceptable for demo)

### 5. Minimal Framework (Express)
- Express for HTTP layer
- **Why**: Lightweight, well-known, minimal boilerplate
- **Alternative considered**: Fastify (faster but less familiar)

## Non-Functional Considerations

### Testability
- Pure functions where possible
- Dependency injection for testability
- Mock-friendly interfaces

### Error Recovery
- Graceful degradation on SF errors
- Clear error messages for clients
- Structured logging (future)

### Performance
- O(1) session lookups
- No heavy computations
- Efficient in-memory operations

### Security (Out of Scope)
- No authentication/authorization
- No rate limiting
- No input sanitization beyond validation
- **Note**: Production would require all of these

## Extension Points

### Future Enhancements
1. **Persistence**: Add Redis for session store
2. **Events**: Publish cart events to message queue
3. **Caching**: Cache product catalog data
4. **Observability**: Add structured logging and metrics
5. **Multi-Tenancy**: Add tenant isolation
6. **Real SF Integration**: Replace test double with real client

## Implementation Notes

### Dependencies
- `express` - HTTP framework
- `zod` - Runtime validation
- `uuid` - ID generation
- `typescript` - Type safety
- `vitest` or `jest` - Testing

### Project Structure
```
src/
  api/
    server.ts
    routes/
      cart.routes.ts
    middleware/
      error-handler.ts
      validator.ts
  services/
    cart.service.ts
  clients/
    salesforce-cart.client.ts
  storage/
    session.store.ts
  models/
    cart.model.ts
    session.model.ts
  errors/
    app-errors.ts
  index.ts

tests/
  unit/
    services/
      cart.service.test.ts
    clients/
      salesforce-cart.client.test.ts
    storage/
      session.store.test.ts
  integration/
    cart-api.test.ts
```

## Testing Strategy

### Unit Tests
- Service layer: Mock client and store
- Client layer: Test context expiry behavior
- Store layer: Test CRUD operations

### Integration Tests
- End-to-end API tests
- Test full request/response cycle
- Test context expiry handling

### Critical Paths to Test
1. Create session and add first item
2. Add multiple items to existing cart
3. Update item quantity
4. Remove item from cart
5. Get cart with valid session
6. Handle expired context (transparent refresh)
7. Handle invalid session ID
8. Validate quantity limits
9. Concurrent operations on same cart

## Success Criteria
- All critical paths have unit tests
- API handles context expiry transparently
- Clean separation of concerns
- Type-safe implementation
- Clear, maintainable code

