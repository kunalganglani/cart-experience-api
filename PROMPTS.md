# Prompts for Claude Code

This document contains the exact prompts used to implement the telecom cart Experience API, along with notes on what was accepted or edited.

---

## Prompt 1: Initial Implementation

**Full Prompt:**

```
I need you to implement a TypeScript/Node.js Experience API based on these two specifications. Please read both specs carefully and implement the complete solution.

[SPEC-A-architecture.md]
<paste entire SPEC-A-architecture.md content here>

[SPEC-B-api.md]
<paste entire SPEC-B-api.md content here>

Requirements:
1. Use TypeScript with strict mode
2. Use Express for the HTTP layer
3. Implement the SalesforceCartClient as a test double with realistic context expiry (5 minutes)
4. Use in-memory storage (no database)
5. Include unit tests for critical paths using Vitest
6. Follow the exact project structure defined in SPEC-A
7. Implement all endpoints defined in SPEC-B
8. Handle context expiry transparently in the service layer

Please start by:
1. Creating package.json with all dependencies
2. Creating tsconfig.json with strict TypeScript config
3. Implementing the core types/models
4. Implementing the Salesforce client test double
5. Implementing the session store
6. Implementing the cart service with context expiry handling
7. Implementing the API routes and middleware
8. Writing unit tests for each component

Make sure to:
- Use dependency injection for testability
- Include proper error handling
- Add JSDoc comments for public APIs
- Follow SOLID principles
- Keep functions pure where possible
```

**Notes:**
- Accepted the initial structure and dependency setup
- Edited the error handling middleware to include more detailed error responses
- Accepted the Salesforce client implementation with simulated delays
- Accepted all test implementations

---

## Prompt 2: Refinement of Context Expiry Logic

**Follow-up Prompt:**

```
The context expiry handling looks good, but I need you to improve the retry logic in CartService. 

Specifically:
1. When a context expires, we should attempt to restore the previous cart state by fetching the old cart before creating a new context
2. Add a maximum of 2 retry attempts for context expiry
3. Add detailed logging (console.log for now) when context refresh happens
4. Make sure the session store is updated with the new context ID after refresh

Please update the CartService.ts file with these improvements.
```

**Notes:**
- Accepted the retry logic implementation
- Added a note that in production we'd use proper logging (Winston, Pino)
- Accepted the cart state restoration logic

---

## Prompt 3: Add Validation Tests

**Follow-up Prompt:**

```
I need more comprehensive validation tests. Please add test cases for:

1. In cart.service.test.ts:
   - Test quantity validation (0, negative, over 99)
   - Test empty product ID handling
   - Test empty product name handling
   - Test negative unit price

2. Create a new test file api/validator.test.ts to test request validation

3. In salesforce-cart.client.test.ts:
   - Test concurrent operations on the same cart
   - Test context expiry at exact 5-minute boundary

Make sure all edge cases are covered.
```

**Notes:**
- Accepted all validation test cases
- Edited the concurrent operations test to use proper Promise.all pattern
- Accepted the boundary condition tests for context expiry

---

## Prompt 4: Integration Tests

**Follow-up Prompt:**

```
Create an integration test file tests/integration/cart-api.test.ts that tests the full HTTP API end-to-end.

The tests should:
1. Start the Express server on a test port
2. Use supertest for HTTP requests
3. Test the complete user flows from SPEC-B
4. Test context expiry handling through the API
5. Clean up the server after tests

Include test cases for:
- Create cart → Add item → Get cart → Update quantity → Remove item
- Create cart → Wait for context expiry → Get cart (should work)
- Error cases (invalid session, invalid request body, etc.)
```

**Notes:**
- Accepted the integration test structure
- Added a helper to reset the in-memory stores between tests
- Accepted the use of fake timers for context expiry testing
- Edited the server shutdown logic to ensure clean teardown

---

## Prompt 5: Documentation and Polish

**Follow-up Prompt:**

```
Please create:

1. README.md with:
   - Project overview
   - Setup instructions
   - How to run the server
   - How to run tests
   - Design decisions and tradeoffs
   - Known gaps and limitations
   - Example API calls using curl

2. Add JSDoc comments to all public methods if not already present

3. Create a simple .gitignore file for Node.js

4. Add a "start:dev" script with auto-reload using tsx or ts-node-dev
```

**Notes:**
- Accepted the README structure
- Edited the curl examples to be more realistic
- Accepted all JSDoc additions
- Added additional npm scripts for convenience (lint, format)

---

## Prompt 6: Bug Fix - Session ID in Response

**Follow-up Prompt:**

```
I noticed that the GET /cart/:sessionId endpoint returns the cart but not the sessionId in the response body. For consistency, all cart responses should include the sessionId.

Please update the cart route handlers to include sessionId in all responses.
```

**Notes:**
- Accepted the fix
- Applied to all cart endpoints consistently

---

## Summary of Iterations

Total prompts: 6 (1 initial + 5 follow-ups)

**What was accepted as-is:**
- Project structure and organization
- Core types and models
- Salesforce client test double implementation
- Session store implementation
- Basic cart service logic
- Express API setup
- Most test implementations
- README structure

**What was edited:**
- Error handling middleware (added more detail)
- Retry logic in cart service (added max retries)
- Concurrent operation tests (better Promise handling)
- Integration test cleanup (proper teardown)
- Response format (added sessionId consistency)
- npm scripts (added convenience scripts)

**Design Decisions Made During Implementation:**
1. Used Zod for validation instead of manual validation (cleaner, type-safe)
2. Used Vitest instead of Jest (faster, better TS support)
3. Used Map for session store instead of plain object (better ergonomics)
4. Chose to increment quantity when adding duplicate products (better UX)
5. Decided to return empty cart if context restore fails (fail gracefully)

**Tradeoffs Discussed:**
1. No Redis → simpler setup, but loses sessions on restart
2. No real Salesforce → easier testing, but may miss edge cases
3. In-memory store → fast, but not production-ready
4. Console logging → quick, but needs proper logging framework
5. No authentication → simpler demo, but not secure

