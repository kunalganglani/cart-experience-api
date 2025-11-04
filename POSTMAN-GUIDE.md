# Postman Collection Guide

## 📮 Quick Start

### Import the Collection

1. **Open Postman** (download from https://www.postman.com/downloads/ if you don't have it)
2. Click the **"Import"** button (top left)
3. Select **"Choose Files"**
4. Navigate to this project folder and select `postman-collection.json`
5. Click **"Import"**

### Start the Server

Before testing, make sure the server is running:

```bash
nvm use 20
npm run dev
```

The server will start on `http://localhost:3000`

---

## 🎯 Collection Overview

The collection contains **12 requests** organized in a logical flow:

### ✅ Functional Requests (8)
1. **Health Check** - Verify server is running
2. **Create Empty Cart** - Get a new session
3. **Create Cart with Initial Item** - Start with a product
4. **Get Cart** - Retrieve cart contents
5. **Add iPhone to Cart** - Add another product
6. **Add Accessories to Cart** - Add multiple items
7. **Update Item Quantity** - Change quantity
8. **Remove Item from Cart** - Delete a specific item
9. **Clear Cart** - Remove all items

### ❌ Error Test Cases (3)
10. **Invalid Session** - Test 404 error
11. **Invalid Quantity (0)** - Test validation
12. **Quantity Over Limit (100)** - Test max quantity

---

## 🚀 How to Use

### Option 1: Run Complete Flow (Recommended for First Time)

1. **Start with Health Check**
   - Click "Health Check" request
   - Click "Send"
   - Should return `{ "status": "ok" }`

2. **Create Cart with Initial Item**
   - Click "2. Create Cart with Initial Item"
   - Click "Send"
   - ✨ The `sessionId` and `itemId` are **automatically saved** in collection variables!
   - Note: You should see a 201 Created response

3. **Run Subsequent Requests in Order**
   - Each request uses the saved `sessionId` and `itemId` variables
   - Just click "Send" on each request in sequence
   - Watch the cart grow and change!

### Option 2: Individual Testing

You can run any request individually, but you must:

1. **First** run "Create Cart" to get a sessionId
2. **Then** use other endpoints (they'll use the saved sessionId)

### Option 3: Collection Runner (Automated)

Run all requests automatically:

1. Click the three dots (•••) next to the collection name
2. Select **"Run collection"**
3. Click **"Run Telecom Cart API"**
4. Watch all tests execute and pass! ✅

---

## 🔧 Collection Variables

The collection uses variables for dynamic data:

| Variable | Description | Auto-Set |
|----------|-------------|----------|
| `baseUrl` | API base URL (http://localhost:3000) | Manual |
| `sessionId` | Current cart session ID | ✅ Auto |
| `itemId` | Last added/referenced item ID | ✅ Auto |

### Viewing Variables

1. Click on the collection name "Telecom Cart API"
2. Go to "Variables" tab
3. See current values

### Changing Base URL

If your server runs on a different port:

1. Edit the `baseUrl` variable
2. Change to `http://localhost:YOUR_PORT`
3. Save

---

## 📊 Automated Tests

Each request includes automated tests that run after receiving the response:

### What Gets Tested

✅ **Status Codes** - Correct HTTP status (200, 201, 404, 400)  
✅ **Response Structure** - Required fields exist  
✅ **Data Validation** - Values are correct types and ranges  
✅ **Business Logic** - Cart calculations are accurate  
✅ **Error Handling** - Error responses have correct format  

### Test Results

- **Green checkbox (✓)** = Test passed
- **Red X (✗)** = Test failed
- View detailed results in the "Test Results" tab after sending a request

---

## 🎬 Example Usage Scenario

### Scenario: Complete Shopping Flow

**Step 1: Create a cart with a 5G plan**
```
POST /api/v1/cart
Body: { "initialItem": { "productId": "prod_plan_5g", ... } }
Response: sessionId = "sess_abc123"
```

**Step 2: Add an iPhone**
```
POST /api/v1/cart/sess_abc123/items
Body: { "productId": "prod_iphone_15", ... }
Response: Cart now has 2 items, total = $1,078.99
```

**Step 3: Add phone cases (quantity 2)**
```
POST /api/v1/cart/sess_abc123/items
Body: { "productId": "prod_case", "quantity": 2, ... }
Response: Cart has 3 items, total = $1,138.97
```

**Step 4: Oops, need 3 cases instead**
```
PATCH /api/v1/cart/sess_abc123/items/item_xyz
Body: { "quantity": 3 }
Response: Case quantity updated, total = $1,168.96
```

**Step 5: Review cart**
```
GET /api/v1/cart/sess_abc123
Response: Full cart with all 3 items
```

**Step 6: Changed mind, remove iPhone**
```
DELETE /api/v1/cart/sess_abc123/items/item_iphone
Response: Cart now has 2 items, total = $169.97
```

---

## 🐛 Troubleshooting

### Server Not Responding

**Problem**: All requests return "Error: connect ECONNREFUSED"

**Solution**:
```bash
# Make sure server is running
nvm use 20
npm run dev

# Check it's on port 3000
curl http://localhost:3000/health
```

### Session Not Found (404)

**Problem**: Getting "SESSION_NOT_FOUND" error

**Solution**:
1. Run "Create Cart" request first
2. Check that `sessionId` variable is set (should start with `sess_`)
3. Don't wait too long between requests (sessions expire after 5 minutes of inactivity)

### Variables Not Setting

**Problem**: sessionId or itemId variables are empty

**Solution**:
1. Make sure you're using the collection-level variables
2. Check the "Tests" tab of the request - it should have code that sets variables
3. Look for this line: `pm.collectionVariables.set('sessionId', jsonData.sessionId);`

### Validation Errors

**Problem**: Getting "VALIDATION_ERROR" responses

**Solution**:
- Check the request body in the "Body" tab
- Ensure quantity is between 1-99
- Ensure productId and productName are not empty
- Ensure unitPrice is positive

---

## 🧪 Testing Context Expiry

The Salesforce context expires after 5 minutes. To test this:

1. **Create a cart** - Run "Create Cart with Initial Item"
2. **Wait 5+ minutes** ☕
3. **Get cart** - Run "Get Cart" request
4. **Check logs** - You should see context refresh happening in the server console:
   ```
   [CartService] Context expired for session sess_xyz, attempt 1/2 to refresh
   [CartService] Context refreshed for session sess_xyz: cart_sf_old → cart_sf_new
   ```
5. **Request still succeeds!** - This demonstrates transparent context handling ✨

---

## 📝 Request Examples

### Health Check
```http
GET http://localhost:3000/health
```
**Response:**
```json
{
  "status": "ok",
  "timestamp": "2025-11-04T12:00:00.000Z"
}
```

### Create Cart
```http
POST http://localhost:3000/api/v1/cart
Content-Type: application/json

{
  "initialItem": {
    "productId": "prod_plan_5g",
    "productName": "5G Unlimited Plan",
    "quantity": 1,
    "unitPrice": 79.99
  }
}
```
**Response (201):**
```json
{
  "sessionId": "sess_abc123",
  "cart": {
    "id": "cart_sf_xyz789",
    "items": [{
      "id": "item_001",
      "productId": "prod_plan_5g",
      "productName": "5G Unlimited Plan",
      "quantity": 1,
      "unitPrice": 79.99,
      "totalPrice": 79.99
    }],
    "totalAmount": 79.99,
    "createdAt": "2025-11-04T12:00:00Z",
    "updatedAt": "2025-11-04T12:00:00Z"
  }
}
```

### Add Item
```http
POST http://localhost:3000/api/v1/cart/sess_abc123/items
Content-Type: application/json

{
  "productId": "prod_iphone_15",
  "productName": "iPhone 15 Pro",
  "quantity": 1,
  "unitPrice": 999.00
}
```

### Update Quantity
```http
PATCH http://localhost:3000/api/v1/cart/sess_abc123/items/item_001
Content-Type: application/json

{
  "quantity": 5
}
```

---

## 🎯 Tips & Best Practices

### 1. Use Test Scripts
The collection includes test scripts - always check the "Test Results" tab after running requests.

### 2. Watch Server Logs
Keep an eye on the terminal where the server is running. You'll see:
- Request logging: `[2025-11-04T12:00:00.000Z] POST /api/v1/cart`
- Session creation: `[CartService] Created session sess_xyz with SF context cart_sf_abc`
- Context refresh: `[CartService] Context expired, refreshing...`

### 3. Sequential Testing
For the best experience, run requests in order (1→2→3→...) the first time. This builds up a realistic shopping scenario.

### 4. Experiment!
After the initial run, try:
- Creating multiple carts (different sessionIds)
- Adding the same product multiple times
- Updating quantities to edge cases (1, 99)
- Testing error scenarios

### 5. Collection Runner for CI
You can use the Postman Collection Runner for automated testing in CI/CD pipelines using Newman:

```bash
npm install -g newman
newman run postman-collection.json
```

---

## 📚 Additional Resources

- **API Documentation**: See `README.md` for detailed endpoint documentation
- **Architecture**: See `SPEC-A-architecture.md` for design details
- **API Contracts**: See `SPEC-B-api.md` for complete request/response schemas

---

## ✨ Collection Features

✅ **Complete Coverage** - All 6 API endpoints plus health check  
✅ **Automatic Variables** - sessionId and itemId managed automatically  
✅ **Comprehensive Tests** - 30+ automated test assertions  
✅ **Error Scenarios** - Validation and error handling tests  
✅ **Real-World Flow** - Simulates actual shopping experience  
✅ **Documentation** - Each request includes descriptions  
✅ **Ready for CI** - Can be run with Newman for automation  

---

**Happy Testing! 🚀**

If you encounter any issues, check the main README.md or the server logs for more information.

