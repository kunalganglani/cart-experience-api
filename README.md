# Telecom Cart Experience API

A thin Experience API that powers a telecom shopping cart on top of a non-persistent Salesforce cart context. Built with TypeScript and Node.js, this API provides session-aware cart operations with transparent handling of Salesforce context expiry.

## Features

- **Session-based cart management** - Stable session IDs that persist across Salesforce context refreshes
- **Transparent context expiry handling** - Automatic detection and recovery when Salesforce contexts expire
- **RESTful API** - Clean, intuitive endpoints for cart operations
- **Type-safe** - Full TypeScript implementation with strict type checking
- **Test double** - Realistic Salesforce client simulation with 5-minute context TTL
- **In-memory storage** - No external dependencies, easy to run and test
- **Comprehensive testing** - Unit and integration tests for critical paths

## Architecture

The application follows a layered architecture:

```
┌─────────────────────────────────────┐
│       HTTP API Layer (Express)       │  ← Routes, validation, error handling
├─────────────────────────────────────┤
│       Service Layer (CartService)    │  ← Business logic, session management
├─────────────────────────────────────┤
│   Client Layer (SalesforceClient)   │  ← Test double with context expiry
│   Storage Layer (SessionStore)       │  ← In-memory session mappings
└─────────────────────────────────────┘
```

**Key Design Decisions:**

1. **Session vs Context Separation**: Client-facing sessions remain stable while underlying Salesforce contexts can be refreshed transparently
2. **Service-layer Retry Logic**: Context expiry is handled automatically with up to 2 retry attempts
3. **No State Caching**: Cart state is always fetched from Salesforce for consistency
4. **In-memory Storage**: Simple Map-based session store (no Redis/DB required)
5. **Zod Validation**: Runtime type validation for API requests

## Prerequisites

⚠️ **IMPORTANT**: This project requires Node.js 20 or higher.

- **Node.js** 20+ (required) - [Download here](https://nodejs.org/)
- **npm** or **yarn** package manager

**Check your Node version:**
```bash
node --version  # Should be v20.0.0 or higher
```

If you have an older version of Node, please upgrade before proceeding. The project uses TypeScript 5.x and modern JavaScript features that are not compatible with Node.js versions below 20.

**Note**: TypeScript 5.x itself requires Node 14+ to run the compiler. If you see `SyntaxError: Unexpected token '?'` when running `npm run build`, this means your Node version is too old to even run the TypeScript compiler itself (not an error in the project code).

## Setup

1. **Install dependencies:**

```bash
npm install
```

2. **Build the project:**

```bash
npm run build
```

## Running the Server

**Development mode** (with auto-reload):

```bash
npm run dev
```

**Production mode:**

```bash
npm run build
npm start
```

The server will start on `http://localhost:3000` by default. You can override the port with the `PORT` environment variable:

```bash
PORT=8080 npm start
```

## Running Tests

**Run all tests:**

```bash
npm test
```

**Run tests in watch mode:**

```bash
npm run test:watch
```

**Run tests with coverage:**

```bash
npm run test:coverage
```

## API Endpoints

Base URL: `http://localhost:3000/api/v1`

### 📮 Postman Collection

A complete Postman collection is available at `postman-collection.json`. 

**To import:**
1. Open Postman
2. Click "Import" button
3. Select `postman-collection.json`
4. Collection includes all endpoints with tests and automatic variable management

The collection includes:
- ✅ All 6 cart endpoints
- ✅ Health check endpoint
- ✅ Error test cases
- ✅ Automatic sessionId and itemId management
- ✅ Response validation tests

### 1. Create Cart

**POST** `/cart`

Create a new cart session, optionally with an initial item.

```bash
# Empty cart
curl -X POST http://localhost:3000/api/v1/cart \
  -H "Content-Type: application/json" \
  -d '{}'

# Cart with initial item
curl -X POST http://localhost:3000/api/v1/cart \
  -H "Content-Type: application/json" \
  -d '{
    "initialItem": {
      "productId": "prod_12345",
      "productName": "5G Unlimited Plan",
      "quantity": 1,
      "unitPrice": 79.99
    }
  }'
```

**Response (201):**

```json
{
  "sessionId": "sess_a1b2c3d4",
  "cart": {
    "id": "cart_sf_xyz789",
    "items": [...],
    "totalAmount": 79.99,
    "createdAt": "2025-11-04T10:30:00Z",
    "updatedAt": "2025-11-04T10:30:00Z"
  }
}
```

### 2. Get Cart

**GET** `/cart/:sessionId`

Retrieve the current cart state.

```bash
curl http://localhost:3000/api/v1/cart/sess_a1b2c3d4
```

### 3. Add Item

**POST** `/cart/:sessionId/items`

Add an item to the cart.

```bash
curl -X POST http://localhost:3000/api/v1/cart/sess_a1b2c3d4/items \
  -H "Content-Type: application/json" \
  -d '{
    "productId": "prod_67890",
    "productName": "iPhone 15 Pro",
    "quantity": 2,
    "unitPrice": 999.00
  }'
```

### 4. Update Item Quantity

**PATCH** `/cart/:sessionId/items/:itemId`

Update the quantity of an item.

```bash
curl -X PATCH http://localhost:3000/api/v1/cart/sess_a1b2c3d4/items/item_001 \
  -H "Content-Type: application/json" \
  -d '{ "quantity": 3 }'
```

### 5. Remove Item

**DELETE** `/cart/:sessionId/items/:itemId`

Remove an item from the cart.

```bash
curl -X DELETE http://localhost:3000/api/v1/cart/sess_a1b2c3d4/items/item_001
```

### 6. Clear Cart

**DELETE** `/cart/:sessionId`

Remove all items from the cart.

```bash
curl -X DELETE http://localhost:3000/api/v1/cart/sess_a1b2c3d4
```

### Health Check

**GET** `/health`

Check API health status.

```bash
curl http://localhost:3000/health
```

## Project Structure

```
belltask/
├── src/
│   ├── api/
│   │   ├── middleware/
│   │   │   ├── error-handler.ts    # Error handling middleware
│   │   │   └── validator.ts        # Request validation (Zod)
│   │   ├── routes/
│   │   │   └── cart.routes.ts      # Cart endpoints
│   │   └── server.ts               # Express app setup
│   ├── clients/
│   │   └── salesforce-cart.client.ts  # SF test double
│   ├── services/
│   │   └── cart.service.ts         # Business logic
│   ├── storage/
│   │   └── session.store.ts        # In-memory sessions
│   ├── models/
│   │   ├── cart.model.ts           # Cart types
│   │   └── session.model.ts        # Session types
│   ├── errors/
│   │   └── app-errors.ts           # Custom error types
│   └── index.ts                    # Entry point
├── tests/
│   ├── unit/
│   │   ├── clients/
│   │   ├── services/
│   │   └── storage/
│   └── integration/
│       └── cart-api.test.ts
├── SPEC-A-architecture.md          # Architecture spec
├── SPEC-B-api.md                   # API contracts spec
├── PROMPTS.md                      # Claude Code prompts
├── package.json
├── tsconfig.json
└── README.md
```

## Design Decisions and Tradeoffs

### 1. In-Memory Session Store

**Decision:** Use a simple Map-based in-memory store for session mappings.

**Tradeoff:**
- ✅ Simple, no external dependencies
- ✅ Fast O(1) lookups
- ❌ Sessions lost on server restart
- ❌ Not suitable for multi-instance deployments

**Production Alternative:** Use Redis or similar for persistent, distributed sessions.

### 2. No Real Salesforce Integration

**Decision:** Implement a test double that simulates Salesforce behavior including context expiry.

**Tradeoff:**
- ✅ Easy to test and develop
- ✅ Realistic behavior simulation
- ✅ No external dependencies
- ❌ May miss real Salesforce edge cases
- ❌ Doesn't test actual API integration

**Production Alternative:** Replace `SalesforceCartClient` with real Salesforce Commerce API client.

### 3. No Cart State Caching

**Decision:** Always fetch cart state from Salesforce on GET requests.

**Tradeoff:**
- ✅ Single source of truth
- ✅ No synchronization issues
- ✅ Simpler consistency model
- ❌ Slightly higher latency (but minimal with test double)

**Production Alternative:** Add Redis cache with TTL and invalidation strategy.

### 4. Service-Layer Context Refresh

**Decision:** Handle context expiry in the service layer with automatic retry.

**Tradeoff:**
- ✅ Transparent to API layer and clients
- ✅ Clean separation of concerns
- ✅ Testable in isolation
- ❌ Adds complexity to service layer

**Alternative Considered:** Handle in client layer, but rejected to keep client simple.

### 5. Zod for Validation

**Decision:** Use Zod for runtime validation instead of manual checks.

**Tradeoff:**
- ✅ Type-safe validation
- ✅ Better error messages
- ✅ Less boilerplate
- ❌ Additional dependency

**Alternative Considered:** Manual validation, but Zod is cleaner and type-safe.

## Known Gaps and Limitations

### Security

- ❌ No authentication/authorization
- ❌ No rate limiting
- ❌ No input sanitization beyond validation
- ❌ No CSRF protection
- ❌ Session IDs are predictable (should use cryptographically secure random)

**Production Requirements:** Add JWT/OAuth authentication, rate limiting, input sanitization.

### Observability

- ❌ Basic console.log logging (no structured logs)
- ❌ No metrics/monitoring
- ❌ No distributed tracing
- ❌ No alerting

**Production Requirements:** Add Winston/Pino logging, Prometheus metrics, OpenTelemetry.

### Resilience

- ❌ No circuit breaker for Salesforce calls
- ❌ No request timeout configuration
- ❌ No retry with exponential backoff
- ❌ No graceful degradation strategies

**Production Requirements:** Add Polly.js or similar for resilience patterns.

### Scalability

- ❌ In-memory store doesn't scale horizontally
- ❌ No load balancing considerations
- ❌ No connection pooling
- ❌ No caching layer

**Production Requirements:** Add Redis, implement caching strategy, use load balancer.

### Data Persistence

- ❌ All data lost on restart
- ❌ No cart history or audit trail
- ❌ No cart recovery after server failure

**Production Requirements:** Add database for cart persistence, implement event sourcing.

### Edge Cases

- ⚠️ Context refresh may fail to restore cart items (logs error, continues with empty cart)
- ⚠️ No handling of concurrent modifications to same cart
- ⚠️ No idempotency keys for operations
- ⚠️ No cart expiry/cleanup (carts live forever in test double)

### API Limitations

- ❌ No pagination for cart items (assumes small carts)
- ❌ No bulk operations (add multiple items)
- ❌ No cart checkout/completion endpoint
- ❌ No product catalog integration
- ❌ No inventory checks

## Testing Strategy

### Unit Tests

- **SessionStore**: CRUD operations, error cases
- **SalesforceCartClient**: Cart operations, context expiry, edge cases
- **CartService**: Business logic, validation, context refresh handling

### Integration Tests

- **API Endpoints**: Full request/response cycle
- **Complete Workflows**: Multi-step user journeys
- **Context Expiry**: End-to-end expiry handling

### Test Coverage

Run `npm run test:coverage` to generate coverage report. Critical paths (service layer, client layer) have >90% coverage.

## Future Enhancements

1. **Redis Integration**: Replace in-memory store with Redis
2. **Real Salesforce Client**: Implement actual Salesforce Commerce API integration
3. **Authentication**: Add JWT-based auth
4. **Structured Logging**: Replace console.log with Winston/Pino
5. **Metrics**: Add Prometheus metrics for observability
6. **Circuit Breaker**: Add resilience patterns for external calls
7. **Database**: Add PostgreSQL for cart persistence
8. **Event Publishing**: Publish cart events to message queue
9. **API Versioning**: Support multiple API versions
10. **GraphQL**: Alternative GraphQL API

## Contributing

This is a demonstration project. For production use, address the known gaps above.

## License

MIT

