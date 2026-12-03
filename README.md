# Hotel Offer Orchestrator

A Node.js + TypeScript service that aggregates hotel offers from two mock suppliers (Supplier A and Supplier B). A request to `GET /api/hotels` starts a Temporal workflow that calls both suppliers in parallel, dedupes hotels by name (the cheaper price wins), saves the result to Redis, and returns the list read back from Redis. Price filtering (`minPrice` / `maxPrice`) is done inside Redis. The mock supplier endpoints live in the same service.

## Live Demo

- **Base URL:** https://hotel-offer-orchestrator.iamrahul.dev
- **Health Check:** https://hotel-offer-orchestrator.iamrahul.dev/api/health
- **Get Hotel Offers:** https://hotel-offer-orchestrator.iamrahul.dev/api/hotels?city=delhi
- **Price Filtering:** https://hotel-offer-orchestrator.iamrahul.dev/api/hotels?city=delhi&minPrice=5000&maxPrice=6000

The application is deployed on AWS EC2 using Docker Compose, with Cloudflare DNS and Nginx reverse proxy.

## Quick start

Prerequisites: Docker and Docker Compose. Nothing else.

```bash
git clone https://github.com/rahuldev7583/hotel-offer-orchestrator.git
cd hotel-offer-orchestrator
docker compose up -d --build
```

Wait until the services are healthy (the first build takes a few minutes):

```bash
docker compose ps
```

`temporal`, `redis` and `api` should show `healthy`, and `worker` should be `Up`. The worker needs about 15 seconds after starting to bundle the workflows, so the first request can be slow.

```bash
curl "http://localhost:3000/api/hotels?city=delhi&minPrice=5000&maxPrice=6000"
```

```json
[
  { "name": "Holtin", "price": 5000, "supplier": "Supplier A", "commissionPct": 10 },
  { "name": "Radison", "price": 5800, "supplier": "Supplier B", "commissionPct": 10 }
]
```

No `.env` file, API keys or external services are required. Redis and Temporal both run in Compose. A `.env` file is optional and is only read for the `SUPPLIER_A_DOWN` / `SUPPLIER_B_DOWN` flags (see Failure handling).

## Services

| Service    | Port                                | What it does |
|------------|-------------------------------------|--------------|
| `api`      | 3000                                | Express server. Serves `/api/hotels`, `/health`, and the mock supplier endpoints. Starts workflows through the Temporal client. |
| `worker`   | none                                | Temporal worker on task queue `hotel-offers`. Runs the workflow and all activities. Uses the same image as `api`. |
| `temporal` | 7233 (gRPC), UI at <http://localhost:8080> | Temporal dev server. Stores workflow history in SQLite on a volume. |
| `redis`    | 6379                                | Stores the deduped offers. Append-only persistence on a volume. |

Temporal and Redis ports are bound to `127.0.0.1`. Only the API port is public.

## Architecture

```mermaid
flowchart LR
    Client -->|GET /api/hotels| API
    API -->|start workflow, await result| Temporal
    Temporal -->|schedule tasks| Worker
    Worker -->|fetch| SA[Supplier A]
    Worker -->|fetch| SB[Supplier B]
    Worker -->|save, query| Redis
```

Flow:

1. The client calls `GET /api/hotels?city=...`. The API validates the query and starts `hotelOffersWorkflow` through Temporal, then waits for the result.
2. The worker runs the workflow. It calls Supplier A and Supplier B in parallel.
3. The worker dedupes the hotels by name and keeps the cheaper price.
4. The worker saves the deduped list to Redis (replacing the previous data for that city).
5. The worker queries Redis with the price filter. That result is returned to the API, and the API responds to the client.

The supplier mocks are served by the `api` service itself, so the worker calls them over the Compose network at `http://api:3000`.

## Workflow design

Temporal workflow code must be deterministic, so the workflow only coordinates. All I/O happens in activities.

| Piece                  | Kind                      | Notes |
|------------------------|---------------------------|-------|
| Fetch Supplier A       | Activity `fetchSupplierA` | HTTP call to the supplier. Throws on a non-2xx response. |
| Fetch Supplier B       | Activity `fetchSupplierB` | Same, for Supplier B. |
| Parallel execution     | Workflow step             | `Promise.allSettled` over both fetch activities. |
| Dedupe                 | Activity `dedupeBestOffers` | Merges by name (case-insensitive), cheaper price wins, a hotel from one supplier only is kept. |
| Save to Redis          | Activity `saveHotelsToRedis` | One `MULTI`: delete old keys, `ZADD`, `HSET`, `EXPIRE`. Skipped when the deduped list is empty. |
| Query from Redis       | Activity `queryHotelsFromRedis` | `ZRANGEBYSCORE` then `HMGET`. The response always comes from here. |

Timeouts and retries:

- Activities: `startToCloseTimeout` 10 seconds. Retry policy: 3 attempts, 1 second initial interval, backoff coefficient 2.
- Workflow: `workflowExecutionTimeout` of 1 minute, set by the API when it starts the workflow.
- Health checks: 2 second timeout per dependency.

## Redis data model

For each city there are two keys, both with a TTL of 10 minutes:

| Key                      | Type       | Contents |
|--------------------------|------------|----------|
| `hotels:{city}:byPrice`  | Sorted set | member = normalized hotel name (trimmed, lowercase), score = price |
| `hotels:{city}:data`     | Hash       | normalized hotel name -> JSON `{ name, price, supplier, commissionPct }` |

Why a sorted set: `ZRANGEBYSCORE hotels:{city}:byPrice <min> <max>` returns the names in the price range, already ordered by price, so the price filter runs inside Redis. With no filter the bounds are `-inf` and `+inf`. `HMGET` on the hash then loads the full hotel records for those names.

Each save replaces both keys in a single transaction, so readers never see a mix of old and new data. The TTL expires stale data if no new request refreshes it.

## API reference

### GET /api/hotels

| Param      | Required | Rules |
|------------|----------|-------|
| `city`     | yes      | Trimmed and lowercased. Mock data exists for `delhi` and `mumbai`. Any other city returns `[]`. |
| `minPrice` | no       | Numeric, 0 or greater. |
| `maxPrice` | no       | Numeric, 0 or greater. Must be greater than or equal to `minPrice` when both are given. |

Status codes:

| Code | When |
|------|------|
| 200  | Success. The body is an array, sorted by price ascending, possibly empty. |
| 400  | Missing city, a non-numeric or negative price, or `minPrice` greater than `maxPrice`. |
| 502  | The workflow failed (for example, both suppliers are down). |

Item shape: `{ name, price, supplier, commissionPct }`.

```bash
curl "http://localhost:3000/api/hotels?city=delhi"
```

```json
[
  { "name": "Ibis Delhi", "price": 3800, "supplier": "Supplier A", "commissionPct": 8 },
  { "name": "Lotus Residency", "price": 4200, "supplier": "Supplier B", "commissionPct": 10 },
  { "name": "Holtin", "price": 5000, "supplier": "Supplier A", "commissionPct": 10 },
  { "name": "Radison", "price": 5800, "supplier": "Supplier B", "commissionPct": 10 },
  { "name": "Connaught Suites", "price": 6100, "supplier": "Supplier B", "commissionPct": 9 },
  { "name": "Leela Inn", "price": 7200, "supplier": "Supplier A", "commissionPct": 11 },
  { "name": "Taj Palace", "price": 9500, "supplier": "Supplier A", "commissionPct": 15 }
]
```

Error responses:

```json
{ "error": "city query param is required" }
{ "error": "Invalid price range" }
{ "error": "Failed to fetch hotel offers from suppliers" }
```

### Supplier endpoints (mock)

`GET /api/supplierA/hotels?city=delhi` and `GET /api/supplierB/hotels?city=delhi`

The `city` param is optional. The response is an array of `{ hotelId, name, price, city, commissionPct }`. The two suppliers share several hotel names with different prices (Holtin, Radison and Taj Palace in Delhi; Sea View and Gateway Hotel in Mumbai), plus hotels unique to each. A supplier returns `503` when its down flag is set.

### GET /health

Checks Supplier A, Supplier B, Redis (`PING`) and Temporal in parallel, each with a 2 second timeout.

```bash
curl http://localhost:3000/health
```

```json
{ "status": "ok", "suppliers": { "A": "up", "B": "up" }, "redis": "up", "temporal": "up" }
```

| `status`   | Meaning | HTTP code |
|------------|---------|-----------|
| `ok`       | Everything is up. | 200 |
| `degraded` | Exactly one supplier is down. Requests can still be served. | 200 |
| `down`     | Redis is down, Temporal is down, or both suppliers are down. | 503 |

## Failure handling

- Retries: each activity is retried up to 3 times with exponential backoff. Transient errors are absorbed without failing the request.
- One supplier down: if a supplier still fails after its retries, the workflow logs a warning and continues with the other supplier's results. The API returns 200 with only the available supplier's hotels. `/health` reports `degraded`.
- Both suppliers down: the workflow fails and the API returns 502.
- Redis errors: the save and query activities log the error and rethrow, so Temporal retries them.

To simulate a supplier outage, set a flag when starting the stack. The supplier endpoint then returns 503.

```bash
SUPPLIER_A_DOWN=true docker compose up -d     # Supplier A returns 503
SUPPLIER_B_DOWN=true docker compose up -d     # Supplier B returns 503
```

You can also put the flag in a `.env` file. Then try:

```bash
curl "http://localhost:3000/api/hotels?city=delhi"    # only Supplier B hotels
curl http://localhost:3000/health                      # status "degraded"
```

A request in this state takes a few seconds longer, because the failing supplier is retried before the workflow gives up on it. To reset, unset the flag and run `docker compose up -d` again.

## Testing

There are no unit tests. The Postman collection `postman/hotel-orchestrator.postman_collection.json` is the test suite, with assertions on every request. It covers hotels, validation, the supplier endpoints, health, and an optional failure-simulation folder.

In Postman: import the file, then run the collection. The `baseUrl` variable defaults to `http://localhost:3000`.

From the command line with newman:

```bash
npx newman run postman/hotel-orchestrator.postman_collection.json \
  --folder Hotels --folder Validation --folder "Suppliers (direct)" --folder Health
```

The "Failure simulation (optional, requires env variable)" folder only passes while the matching env variable (`SUPPLIER_A_DOWN` or `SUPPLIER_B_DOWN`) is set. Each request's name and description state the variable and the setup. Run those requests one at a time, because the two requests expect opposite states.

## Local development without Docker for the app

Requires Node 22 or later. Run only the infrastructure in Docker and the app on your machine:

```bash
docker compose up -d temporal redis
npm install
npm run dev        # API on http://localhost:3000
npm run worker     # in a second terminal
```

The defaults in `src/config` point at `localhost`, so no `.env` is needed. `.env.example` lists the variables you can override. Other scripts: `npm run build` compiles to `dist/`, and `npm run run-workflow` starts the workflow once for `delhi` and prints the result.

## Design notes

- Temporal runs as the dev server (`temporal server start-dev`) with SQLite on a named volume. This keeps the stack to a single Temporal container. A production setup would use a real database.
- The API and the worker run on Node from the same compiled image (`tsc` output in `dist/`). The Temporal TypeScript SDK supports Node only, and the worker also depends on Temporal's native core, so the image is Debian-based (glibc) rather than Alpine.
- The mock suppliers run inside the API service to keep the stack small. The worker reaches them through `SUPPLIER_BASE_URL`.

## Resetting state

```bash
docker compose down -v
```

This stops the stack and deletes the Temporal and Redis volumes.
