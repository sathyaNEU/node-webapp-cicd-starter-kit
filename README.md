
# Node.js Healthz Endpoint

This project provides a simple Node.js/Express server with a `/healthz` endpoint that performs a database health check using Prisma ORM.

## Features

- `/healthz` endpoint for health checks
- Validates DB connectivity and inserts a health check record
- Returns appropriate HTTP status codes for health, errors, and method validation

---

## Setup Instructions

1. **Clone the repository**
	```sh
	git clone <your-repo-url>
	cd a01
	```

2. **Install dependencies**
	```sh
	npm install
	```

3. **Configure Prisma**
	- Edit `prisma/schema.prisma` to match your database connection.
	- (Optional) Initialize Prisma if not already done:
	  ```sh
	  npx prisma init --datasource-provider postgresql
	  ```

4. **Bootstrap the database (if needed)**
	```sh
	# Option 1: Directly
	node src/bootstrap.js
	# Option 2: Using npm script
	npm run bootstrap
	```

5. **Run database migrations**
	```sh
    # This executes the DDL if a script already exists in the migrations folder.
	npx prisma migrate dev --name init
	```
	
	```sh
    # For production release, run.
	npx prisma migrate deploy
	```

6. **Start the server**
	```sh
	# Option 1: Directly
	node src/index.js
	# Option 2: Using npm script
	npm run start
	```

---

## API Documentation

### `GET /healthz`

Checks the health of the application and database.

#### Responses

- `200 OK` – Service and DB are healthy
- `400 Bad Request` – Query parameters or payload are not allowed
- `405 Method Not Allowed` – Only GET is allowed
- `503 Service Unavailable` – DB connection or insert failed


#### Example Requests

**GET (valid):**
```sh
curl -i http://localhost:3000/healthz
```

**GET with query params (invalid, returns 400):**
```sh
curl -i "http://localhost:3000/healthz?foo=bar"
```

**GET with body (invalid, returns 400):**
```sh
curl -i -X GET http://localhost:3000/healthz -H "Content-Type: application/json" -d '{"test":123}'
```

**POST (invalid, returns 405):**
```sh
curl -i -X POST http://localhost:3000/healthz
```

**PUT (invalid, returns 405):**
```sh
curl -i -X PUT http://localhost:3000/healthz
```

**PATCH (invalid, returns 405):**
```sh
curl -i -X PATCH http://localhost:3000/healthz
```

**PUT with body (invalid, returns 405):**
```sh
curl -i -X PUT http://localhost:3000/healthz -H "Content-Type: application/json" -d '{"foo":"bar"}'
```

---

## Environment Configuration (`.env`)

Create a `.env` file in the project root to define your database connection and environment variables. Example:

```env
db_hostname=localhost
db_port=5432
db_username=postgres
db_password=postgres@123
entrypoint_db=postgres
target_db=dev_db
target_schema=dev_schema
DATABASE_URL="postgresql://postgres:postgres%40123@localhost:5432/dev_db?schema=dev_schema"
```

**Required variables:**

- `DATABASE_URL` – Full connection string for Prisma/PostgreSQL
- `db_hostname` – Database host (e.g., localhost)
- `db_port` – Database port (default: 5432)
- `db_username` – Database user
- `db_password` – Database password
- `entrypoint_db` – Initial database to connect for migrations
- `target_db` – Target database for your app
- `target_schema` – Target schema for your app

> ⚠️ Make sure your `.env` values match your local or cloud database setup. `DATABASE_URL` is used by Prisma and must be correct for migrations and runtime.







