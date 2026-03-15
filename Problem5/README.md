# Problem 5: A Crude Server

A RESTful CRUD API built with **Express.js** and **TypeScript**, backed by **SQLite** (via Node.js built-in `node:sqlite`).

## Requirements

- **Node.js** v22.5.0 or later (uses the built-in `node:sqlite` module)
- **npm** v8 or later

## Setup & Running

### 1. Install dependencies

```bash
cd Problem5
npm install
```

### 2. Run in development mode (with auto-reload)

```bash
npm run dev
```

### 3. Build and run in production

```bash
npm run build
npm start
```

The server starts on **http://localhost:3000** by default.

### Environment variables

| Variable | Default | Description          |
|----------|---------|----------------------|
| `PORT`   | `3000`  | Port to listen on    |

Example:
```bash
PORT=8080 npm run dev
```

## Data Persistence

SQLite database is stored at `Problem5/data/items.db`. The `data/` directory is created automatically on first run.

---

## API Reference

The resource is called **Item** and has the following shape:

```json
{
  "id": 1,
  "name": "Widget",
  "description": "A useful widget",
  "price": 9.99,
  "category": "hardware",
  "created_at": "2024-01-01T00:00:00.000Z",
  "updated_at": "2024-01-01T00:00:00.000Z"
}
```

### Endpoints

| Method   | Path         | Description               |
|----------|--------------|---------------------------|
| `GET`    | `/health`    | Health check              |
| `POST`   | `/items`     | Create an item            |
| `GET`    | `/items`     | List items (with filters) |
| `GET`    | `/items/:id` | Get a single item         |
| `PUT`    | `/items/:id` | Update an item            |
| `DELETE` | `/items/:id` | Delete an item            |

---

### Create an item

**POST** `/items`

**Request body:**
```json
{
  "name": "Widget",
  "description": "A useful widget",
  "price": 9.99,
  "category": "hardware"
}
```

Only `name` is required. `description`, `price`, and `category` are optional.

**Response `201`:**
```json
{
  "id": 1,
  "name": "Widget",
  "description": "A useful widget",
  "price": 9.99,
  "category": "hardware",
  "created_at": "2024-01-01T00:00:00.000Z",
  "updated_at": "2024-01-01T00:00:00.000Z"
}
```

---

### List items

**GET** `/items`

**Query parameters (all optional):**

| Parameter   | Type   | Description                              |
|-------------|--------|------------------------------------------|
| `name`      | string | Partial name match (case-insensitive)    |
| `category`  | string | Exact category match                     |
| `min_price` | number | Minimum price (inclusive)                |
| `max_price` | number | Maximum price (inclusive)                |
| `limit`     | number | Max results per page (default: 20, max: 100) |
| `offset`    | number | Number of results to skip (default: 0)   |

**Example:**
```
GET /items?category=hardware&min_price=5&limit=10
```

**Response `200`:**
```json
{
  "data": [...],
  "total": 42,
  "limit": 10,
  "offset": 0
}
```

---

### Get a single item

**GET** `/items/:id`

**Response `200`:**
```json
{
  "id": 1,
  "name": "Widget",
  ...
}
```

**Response `404`** if not found.

---

### Update an item

**PUT** `/items/:id`

**Request body** (all fields optional, only provided fields are updated):
```json
{
  "name": "Updated Widget",
  "price": 14.99
}
```

**Response `200`:** Updated item object.

**Response `404`** if not found.

---

### Delete an item

**DELETE** `/items/:id`

**Response `204`** No Content on success.

**Response `404`** if not found.

---

## Example cURL commands

```bash
# Create
curl -s -X POST http://localhost:3000/items \
  -H "Content-Type: application/json" \
  -d '{"name":"Widget","description":"A useful widget","price":9.99,"category":"hardware"}'

# List all
curl -s http://localhost:3000/items | json_pp

# List with filters
curl -s "http://localhost:3000/items?category=hardware&min_price=5"

# Get by id
curl -s http://localhost:3000/items/1

# Update
curl -s -X PUT http://localhost:3000/items/1 \
  -H "Content-Type: application/json" \
  -d '{"price":14.99}'

# Delete
curl -s -X DELETE http://localhost:3000/items/1
```

## Architecture

This project follows **Clean Architecture**, with code organized into four concentric layers. Dependencies always point inward — outer layers depend on inner layers, never the reverse.

```
┌─────────────────────────────────────────┐
│         Frameworks & Drivers            │  ← Express, SQLite, ts-node
│  ┌───────────────────────────────────┐  │
│  │      Interface Adapters           │  │  ← Controllers, Routes
│  │  ┌─────────────────────────────┐  │  │
│  │  │      Application            │  │  │  ← Use Cases
│  │  │  ┌───────────────────────┐  │  │  │
│  │  │  │       Domain          │  │  │  │  ← Entities, Interfaces, Errors
│  │  │  └───────────────────────┘  │  │  │
│  │  └─────────────────────────────┘  │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
```

### Layer Responsibilities

| Layer | Directory | Responsibility |
|---|---|---|
| **Domain** | `src/domain/` | Core types (`Item`), repository interface (`IItemRepository`), domain errors. No external dependencies. |
| **Application** | `src/application/usecases/` | One class per use case. Enforces business rules (validation), orchestrates the repository. Depends only on the domain. |
| **Infrastructure** | `src/infrastructure/` | Concrete repository (`SqliteItemRepository`), database connection. Implements the domain's `IItemRepository` port. |
| **Interface Adapters** | `src/interfaces/` | `ItemController` parses HTTP input, calls use cases, maps domain errors to HTTP status codes. Routes wire Express to the controller. |

### Dependency Flow

```
Routes → Controller → Use Cases → IItemRepository ← SqliteItemRepository
                                        ↑
                                    (domain port)
```

The `IItemRepository` interface is defined in the domain layer. The `SqliteItemRepository` in the infrastructure layer implements it. Use cases depend only on the interface, never on the concrete implementation — this makes the database fully swappable.

## Project Structure

```
Problem5/
├── src/
│   ├── domain/
│   │   ├── Item.ts                  # Item entity, input/filter/result types
│   │   ├── IItemRepository.ts       # Repository port (interface)
│   │   └── errors.ts                # ValidationError, NotFoundError
│   ├── application/
│   │   └── usecases/
│   │       ├── CreateItemUseCase.ts
│   │       ├── ListItemsUseCase.ts
│   │       ├── GetItemUseCase.ts
│   │       ├── UpdateItemUseCase.ts
│   │       └── DeleteItemUseCase.ts
│   ├── infrastructure/
│   │   ├── database.ts              # SQLite connection & schema init
│   │   └── SqliteItemRepository.ts  # Implements IItemRepository
│   ├── interfaces/
│   │   ├── controllers/
│   │   │   └── ItemController.ts    # HTTP ↔ use case adapter
│   │   └── routes/
│   │       └── items.ts             # Express router factory
│   ├── __tests__/
│   │   └── items.test.ts            # Integration tests (supertest)
│   ├── app.ts                       # Express app (no listen)
│   └── index.ts                     # Server entry point
├── data/                            # SQLite database file (auto-created)
├── dist/                            # Compiled JS output (after npm run build)
├── package.json
├── tsconfig.json
└── README.md
```

## Running Tests

```bash
npm test
```

Tests use an in-memory SQLite database and cover all CRUD operations, filters, pagination, validation, and error cases (36 tests total).
