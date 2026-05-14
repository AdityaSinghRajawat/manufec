# Manufec NestJS REST API Solution

Production-grade REST API built using **NestJS**, **Prisma**, **PostgreSQL**, **Docker Compose**, **Zod** validation, and **p-retry** with exponential backoff and jitter for resilient flaky service simulation.

---

## 1. How to Run

To run the complete system (database, migrations, and API application) in a containerized environment with a single command, execute:

```bash
docker compose up --build
```

The multi-stage build will compile the TypeScript application, start the PostgreSQL container with healthchecks, automatically execute `npx prisma migrate deploy` via `entrypoint.sh`, and launch the application listening on port `3000`.

---

## 2. Full cURL Examples

Below are fully working, realistic cURL commands demonstrating interactions with all 5 implemented routes.

### Create Product (`POST /products`)
Creates a new product record. Computes and attaches `finalPrice` dynamically.

```bash
curl -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "TECH-PRO-101",
    "name": "Mechanical Gaming Keyboard",
    "baseCost": 100.00,
    "currency": "USD",
    "tags": ["peripherals", "gaming", "mechanical"]
  }'
```
**Expected Response (201 Created):**
```json
{
  "id": "c1f107c1-ea50-4889-8cc4-27bf343ec220",
  "sku": "TECH-PRO-101",
  "name": "Mechanical Gaming Keyboard",
  "baseCost": 100,
  "currency": "USD",
  "tags": ["peripherals", "gaming", "mechanical"],
  "createdAt": "2026-05-14T10:00:00.000Z",
  "updatedAt": "2026-05-14T10:00:00.000Z",
  "finalPrice": 132
}
```

---

### Fetch Single Product (`GET /products/:id`)
Retrieves a single product by its UUID. Dynamically computes and appends `finalPrice`.

```bash
# Replace UUID with the actual generated ID from the previous POST response
curl -X GET http://localhost:3000/products/c1f107c1-ea50-4889-8cc4-27bf343ec220
```
**Expected Response (200 OK):**
```json
{
  "id": "c1f107c1-ea50-4889-8cc4-27bf343ec220",
  "sku": "TECH-PRO-101",
  "name": "Mechanical Gaming Keyboard",
  "baseCost": 100,
  "currency": "USD",
  "tags": ["peripherals", "gaming", "mechanical"],
  "createdAt": "2026-05-14T10:00:00.000Z",
  "updatedAt": "2026-05-14T10:00:00.000Z",
  "finalPrice": 132
}
```

---

### List Products (`GET /products`)
Retrieves a paginated list of products with optional search parameters. As per strict assignment guidelines, `finalPrice` is **never** included in list responses.

```bash
# Search for items matching 'gaming' with a custom limit and offset
curl -X GET "http://localhost:3000/products?limit=10&offset=0&q=gaming"
```
**Expected Response (200 OK):**
```json
{
  "data": [
    {
      "id": "c1f107c1-ea50-4889-8cc4-27bf343ec220",
      "sku": "TECH-PRO-101",
      "name": "Mechanical Gaming Keyboard",
      "baseCost": 100,
      "currency": "USD",
      "tags": ["peripherals", "gaming", "mechanical"],
      "createdAt": "2026-05-14T10:00:00.000Z",
      "updatedAt": "2026-05-14T10:00:00.000Z"
    }
  ],
  "total": 1,
  "limit": 10,
  "offset": 0
}
```

---

### Partial Update (`PATCH /products/:id`)
Updates designated fields. Validates constraints and returns the updated entity complete with dynamically calculated `finalPrice`.

```bash
curl -X PATCH http://localhost:3000/products/c1f107c1-ea50-4889-8cc4-27bf343ec220 \
  -H "Content-Type: application/json" \
  -d '{
    "baseCost": 150.00,
    "tags": ["peripherals", "premium"]
  }'
```
**Expected Response (200 OK):**
```json
{
  "id": "c1f107c1-ea50-4889-8cc4-27bf343ec220",
  "sku": "TECH-PRO-101",
  "name": "Mechanical Gaming Keyboard",
  "baseCost": 150,
  "currency": "USD",
  "tags": ["peripherals", "premium"],
  "createdAt": "2026-05-14T10:00:00.000Z",
  "updatedAt": "2026-05-14T10:05:00.000Z",
  "finalPrice": 198
}
```

---

### Delete Product (`DELETE /products/:id`)
Removes the designated product record from persistent storage.

```bash
curl -X DELETE http://localhost:3000/products/c1f107c1-ea50-4889-8cc4-27bf343ec220 -v
```
**Expected Response (204 No Content):**
Returns an absolutely empty response body with HTTP Status code `204`.

---

## 3. Random Number → Failure/Success Mapping

The application explicitly simulates third-party flaky pricing interactions with precise behavior inside `src/pricing/pricingService.ts`:

### Logic & Threshold Mechanics
1. **Random Fetch (`fetchRandomNumber`)**: Makes an outbound HTTP request using Axios to fetch an integer between 1 and 100 from `http://www.randomnumberapi.com/api/v1.0/random`. The request enforces a strict timeout of `1500ms`, treating timed-out calls as retryable infrastructure exceptions.
2. **Artificial Jitter Simulation**: Adds an intentional simulated delay of `randomNumber * 10 ms` via asynchronous promises prior to threshold evaluation.
3. **Threshold Check (`applyPricingThreshold`)**:
   - If `randomNumber < 40`: Simulates a flaky upstream failure by throwing a transient error tagged with HTTP Status `503 Service Unavailable`.
   - If `randomNumber >= 40`: Successfully returns the configured multipliers: `markup = 1.1`, `taxRate = 0.2`.

### Retry Progression & Jitter Math
Calls are wrapped inside `p-retry` targeting exactly **4 retries** (5 aggregate execution attempts). 
- **Timeouts**: Begins with `minTimeout = 200ms` scaling by `factor = 2` up to a max ceiling of `maxTimeout = 2000ms`.
- **Progression Series**: Scheduled delays expand exponentially: `200ms` → `400ms` → `800ms` → `1600ms` (capped at `2000ms`).
- **Jitter**: Jitter is introduced automatically by configuring `randomize: true`, distributing concurrent retries across time randomly within timeout limits to avoid thundering herd issues.
- **Circuit-Breaker Contract**: If an underlying client error is triggered (e.g., standard `400`/`404`), `pRetry.AbortError` immediately terminates progression without exhaustion. If all 5 attempts fail to clear the `< 40` threshold or Axios timeouts persist, a clean `502 Bad Gateway` status is surfaced containing `{ "error": "pricing_unavailable" }`.

---

## 4. Trade-offs & Assumptions

In adhering strictly to assignment guidelines and production reliability goals, the following engineering trade-offs and explicit assumptions were accepted:

1. **Precision & ORM Mapping**: While PostgreSQL fields utilize precise `Decimal(10, 2)` constraints, single item JSON outputs serialize `baseCost` converted back to basic JavaScript numbers. This was done to maximize type consistency with Zod input schema validation constraints (`number`) and to keep output readability clear. Decimal floating point limits were checked to ensure clean exact string format constraints.
2. **Query String Coercion**: HTTP Query parameters are natively processed as plain strings by NestJS framework controllers. To validate integer constraints correctly (`limit`, `offset`), Zod schema filters explicitly utilize `z.coerce.number().int()` adapters.
3. **Module Interoperability (`p-retry` versioning)**: Newer versions of `p-retry` (`v5+`) are authored exclusively as ECMAScript Modules (ESM). In standard NestJS compilation architectures targeting CommonJS via `tsconfig.json`, importing native ESM components causes catastrophic `ERR_REQUIRE_ESM` module resolution faults. To guarantee immediate execution out-of-the-box without forcing advanced ESM flag manipulation, the dependency version is anchored explicitly to `p-retry@4.6.2`, ensuring robust native CommonJS interoperability.
4. **Data Seed Operations**: The provided entrypoint configuration runs database structural updates via `npx prisma migrate deploy` directly before initialization. Automatic fixture seeding is omitted to ensure clean slate functional tests. 
5. **No FinalPrice List Iteration**: In keeping with the explicit absolute instruction *"finalPrice must never appear on list responses"*, list responses bypass flaky simulations entirely, serving extremely low latency direct DB list streams.
