# SPEC-B: API Endpoint Contracts

## Overview
RESTful HTTP API for telecom cart operations. All endpoints accept and return JSON. The API provides session-based cart management with transparent Salesforce context handling.

## Base URL
```
http://localhost:3000/api/v1
```

## Common Patterns

### Session Management
- Client receives `sessionId` on first cart creation
- All subsequent operations use this `sessionId`
- Session persists across Salesforce context refreshes
- Session is passed via `X-Session-Id` header or query param

### Error Response Format
All errors return:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message",
    "details": {}  // Optional additional context
  }
}
```

### Common Error Codes
- `SESSION_NOT_FOUND` - Invalid or expired session (404)
- `VALIDATION_ERROR` - Invalid request body (400)
- `CONTEXT_EXPIRED` - SF context expired (should retry, 500)
- `PRODUCT_NOT_FOUND` - Invalid product (404)
- `QUANTITY_EXCEEDED` - Quantity limits (400)
- `INTERNAL_ERROR` - Unexpected error (500)

## Endpoints

---

### 1. Create Cart / Initialize Session

**POST** `/cart`

Creates a new cart session. Returns a session ID that clients use for all subsequent operations.

#### Request Body
```json
{
  "initialItem": {
    "productId": "prod_12345",
    "productName": "5G Unlimited Plan",
    "quantity": 1,
    "unitPrice": 79.99
  }
}
```

**Note**: `initialItem` is optional. Can create empty cart.

#### Success Response
**Status**: `201 Created`
```json
{
  "sessionId": "sess_a1b2c3d4",
  "cart": {
    "id": "cart_sf_xyz789",
    "items": [
      {
        "id": "item_001",
        "productId": "prod_12345",
        "productName": "5G Unlimited Plan",
        "quantity": 1,
        "unitPrice": 79.99,
        "totalPrice": 79.99
      }
    ],
    "totalAmount": 79.99,
    "createdAt": "2025-11-04T10:30:00Z",
    "updatedAt": "2025-11-04T10:30:00Z"
  }
}
```

#### Error Responses
- `400 Bad Request` - Invalid request body
- `500 Internal Server Error` - Salesforce error

---

### 2. Get Cart

**GET** `/cart/:sessionId`

Retrieves the current cart state for a session.

#### Path Parameters
- `sessionId` (string, required) - The session identifier

#### Alternative: Query Parameter
**GET** `/cart?sessionId=sess_a1b2c3d4`

#### Success Response
**Status**: `200 OK`
```json
{
  "cart": {
    "id": "cart_sf_xyz789",
    "items": [
      {
        "id": "item_001",
        "productId": "prod_12345",
        "productName": "5G Unlimited Plan",
        "quantity": 1,
        "unitPrice": 79.99,
        "totalPrice": 79.99
      },
      {
        "id": "item_002",
        "productId": "prod_67890",
        "productName": "iPhone 15 Pro",
        "quantity": 2,
        "unitPrice": 999.00,
        "totalPrice": 1998.00
      }
    ],
    "totalAmount": 2077.99,
    "createdAt": "2025-11-04T10:30:00Z",
    "updatedAt": "2025-11-04T10:35:00Z"
  }
}
```

#### Error Responses
- `404 Not Found` - Session not found
```json
{
  "error": {
    "code": "SESSION_NOT_FOUND",
    "message": "Session sess_invalid does not exist"
  }
}
```

---

### 3. Add Item to Cart

**POST** `/cart/:sessionId/items`

Adds a new item to the cart. If the same product already exists, increases quantity.

#### Path Parameters
- `sessionId` (string, required) - The session identifier

#### Request Body
```json
{
  "productId": "prod_67890",
  "productName": "iPhone 15 Pro",
  "quantity": 2,
  "unitPrice": 999.00
}
```

#### Field Validation
- `productId`: Required, non-empty string
- `productName`: Required, non-empty string
- `quantity`: Required, integer, 1-99
- `unitPrice`: Required, positive number

#### Success Response
**Status**: `200 OK`
```json
{
  "cart": {
    "id": "cart_sf_xyz789",
    "items": [
      {
        "id": "item_001",
        "productId": "prod_12345",
        "productName": "5G Unlimited Plan",
        "quantity": 1,
        "unitPrice": 79.99,
        "totalPrice": 79.99
      },
      {
        "id": "item_002",
        "productId": "prod_67890",
        "productName": "iPhone 15 Pro",
        "quantity": 2,
        "unitPrice": 999.00,
        "totalPrice": 1998.00
      }
    ],
    "totalAmount": 2077.99,
    "createdAt": "2025-11-04T10:30:00Z",
    "updatedAt": "2025-11-04T10:35:00Z"
  }
}
```

#### Error Responses
- `400 Bad Request` - Validation error
- `404 Not Found` - Session not found

---

### 4. Update Item Quantity

**PATCH** `/cart/:sessionId/items/:itemId`

Updates the quantity of an existing cart item.

#### Path Parameters
- `sessionId` (string, required) - The session identifier
- `itemId` (string, required) - The item identifier

#### Request Body
```json
{
  "quantity": 3
}
```

#### Field Validation
- `quantity`: Required, integer, 1-99

#### Success Response
**Status**: `200 OK`
```json
{
  "cart": {
    "id": "cart_sf_xyz789",
    "items": [
      {
        "id": "item_001",
        "productId": "prod_12345",
        "productName": "5G Unlimited Plan",
        "quantity": 3,
        "unitPrice": 79.99,
        "totalPrice": 239.97
      }
    ],
    "totalAmount": 239.97,
    "createdAt": "2025-11-04T10:30:00Z",
    "updatedAt": "2025-11-04T10:40:00Z"
  }
}
```

#### Error Responses
- `400 Bad Request` - Invalid quantity
- `404 Not Found` - Session or item not found

---

### 5. Remove Item from Cart

**DELETE** `/cart/:sessionId/items/:itemId`

Removes an item from the cart.

#### Path Parameters
- `sessionId` (string, required) - The session identifier
- `itemId` (string, required) - The item identifier

#### Success Response
**Status**: `200 OK`
```json
{
  "cart": {
    "id": "cart_sf_xyz789",
    "items": [],
    "totalAmount": 0,
    "createdAt": "2025-11-04T10:30:00Z",
    "updatedAt": "2025-11-04T10:45:00Z"
  }
}
```

#### Error Responses
- `404 Not Found` - Session or item not found

---

### 6. Clear Cart

**DELETE** `/cart/:sessionId`

Removes all items from the cart (keeps session active with empty cart).

#### Path Parameters
- `sessionId` (string, required) - The session identifier

#### Success Response
**Status**: `200 OK`
```json
{
  "cart": {
    "id": "cart_sf_xyz789",
    "items": [],
    "totalAmount": 0,
    "createdAt": "2025-11-04T10:30:00Z",
    "updatedAt": "2025-11-04T10:50:00Z"
  }
}
```

#### Error Responses
- `404 Not Found` - Session not found

---

## Implementation Notes

### Context Expiry Handling
When a Salesforce context expires (after 5 minutes):
1. Service layer detects `ContextExpiredError`
2. Creates new SF context automatically
3. Attempts to restore cart state (best effort)
4. Updates session mapping
5. Retries the operation
6. Returns success to client (transparent)

**Client Impact**: None. Clients are unaware of context refresh.

### Quantity Limits
- Minimum quantity: 1
- Maximum quantity: 99 per line item
- No limit on number of line items

### Product Validation
- Product IDs are strings (no format validation)
- Product names required for display
- Prices are positive decimals
- No product catalog validation (assumed valid)

### Idempotency
- POST endpoints are NOT idempotent
- Adding same product twice = two separate line items OR quantity increase (implementation choice)
- PUT/PATCH/DELETE are idempotent

### Request Size Limits
- Max request body: 1MB
- Max items per cart: 100

### Timeouts
- API request timeout: 30 seconds
- Salesforce client timeout: 10 seconds

## Example Workflows

### New User Flow
1. `POST /cart` with initial item → Get `sessionId`
2. `POST /cart/:sessionId/items` → Add more items
3. `GET /cart/:sessionId` → Review cart
4. `PATCH /cart/:sessionId/items/:itemId` → Update quantity
5. `DELETE /cart/:sessionId/items/:itemId` → Remove unwanted item
6. Proceed to checkout (out of scope)

### Returning User (Context Expired)
1. `GET /cart/:sessionId` → API detects expired SF context
2. API creates new SF context, restores cart (transparent)
3. Response contains cart data (may be empty if restore failed)
4. Continue shopping normally

### Empty Cart Scenario
1. `POST /cart` with no initial item → Get `sessionId`
2. `POST /cart/:sessionId/items` → Add first item
3. Continue as normal

## Testing Checklist

### Happy Paths
- [ ] Create cart with initial item
- [ ] Create empty cart
- [ ] Add item to cart
- [ ] Update item quantity
- [ ] Remove item from cart
- [ ] Get cart by session
- [ ] Clear cart

### Error Cases
- [ ] Get cart with invalid session
- [ ] Add item with invalid quantity (0, -1, 100)
- [ ] Add item with missing fields
- [ ] Update non-existent item
- [ ] Remove non-existent item
- [ ] Invalid JSON body

### Context Expiry
- [ ] Get cart after 5 minutes (should auto-refresh)
- [ ] Add item after context expiry (should auto-refresh)
- [ ] Update item after context expiry (should auto-refresh)

### Edge Cases
- [ ] Add 100 items to cart (at limit)
- [ ] Add same product multiple times
- [ ] Update quantity to same value (no-op)
- [ ] Remove last item (empty cart)
- [ ] Clear already empty cart

## Performance Expectations

### Response Times (p95)
- Create cart: < 50ms
- Get cart: < 30ms
- Add/Update/Remove item: < 50ms

### Throughput
- Target: 100 req/sec per cart operation
- No global bottlenecks (in-memory operations)

## Security Considerations (Out of Scope)

**Not Implemented**:
- Authentication
- Authorization
- Rate limiting
- CSRF protection
- Input sanitization
- Encryption

**Note**: Production deployment requires all of the above.

