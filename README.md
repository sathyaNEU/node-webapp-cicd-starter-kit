# Node.js User & Product Management API - demo

This project provides a comprehensive Node.js/Express server with user management, product management, and health check functionality using Prisma ORM for database operations.

## Features

- `/healthz` endpoint for health checks with database connectivity validation
- Complete user management (registration, authentication, profile updates)
- Product CRUD operations with user ownership
- Basic authentication with password hashing
- Comprehensive input validation and sanitization
- Appropriate HTTP status codes for all operations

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
## Test

### 1. Create and activate a Python virtual environment

```bash
python -m venv .venv
```

### Linux / macOS
```bash
source .venv/bin/activate
```

## 2. Install dependencies

```bash
pip install pytest requests
```

## 3. Run tests and check results

```bash
[ "$(pytest -v tests/test_a02.py | grep PASSED | wc -l)" -eq 9 ] \
  && echo "✅ All 9 tests PASSED" \
  || echo "❌ Some tests FAILED"
```

```sh
# Run this command for detailed analysis 
pytest -v tests/test_a02.py
```

## API Documentation

### Health Check

#### `GET /healthz`

Checks the health of the application and database.

**Responses:**
- `200 OK` – Service and DB are healthy
- `400 Bad Request` – Query parameters or payload are not allowed
- `405 Method Not Allowed` – Only GET is allowed
- `503 Service Unavailable` – DB connection or insert failed

**Example Requests:**

**GET (valid):**
```sh
curl -i http://localhost:3000/healthz
```

**GET with query params (invalid, returns 400):**
```sh
curl -i "http://localhost:3000/healthz?foo=bar"
```

**POST (invalid, returns 405):**
```sh
curl -i -X POST http://localhost:3000/healthz
```

---

### User Management

#### `POST /v1/user` (Public - User Registration)

Creates a new user account.

**Request Body:**
```json
{
  "first_name": "John",
  "last_name": "Doe",
  "username": "john@example.com",
  "password": "SecurePass123!"
}
```

**Validation Rules:**
- `first_name` and `last_name`: Must be alphabetic characters only
- `username`: Must be a valid email address
- `password`: Must meet security requirements

**Responses:**
- `201 Created` – User successfully created (returns user object without password)
- `400 Bad Request` – Invalid input data or query parameters present
- `409 Conflict` – Username already exists

**Example Request:**
```sh
curl -i -X POST http://localhost:3000/v1/user \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "John",
    "last_name": "Doe",
    "username": "john@example.com",
    "password": "SecurePass123!"
  }'
```

#### `GET /v1/user` (Authenticated - Get User Profile)

Retrieves user information for the authenticated user.

**Headers:**
- `Authorization: Basic <base64(username:password)>`

**Query Parameters:**
- `userId` (required): Integer, minimum value 1

**Responses:**
- `200 OK` – Returns user object (password excluded)
- `400 Bad Request` – Invalid userId or request body present
- `401 Unauthorized` – Invalid credentials or missing authorization

**Example Request:**
```sh
curl -i http://localhost:3000/v1/user?userId=1 \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)"
```

#### `PUT /v1/user` (Authenticated - Update User Profile)

Updates all user profile fields.

**Headers:**
- `Authorization: Basic <base64(username:password)>`

**Query Parameters:**
- `userId` (required): Integer, minimum value 0

**Request Body:**
```json
{
  "first_name": "Jane",
  "last_name": "Smith",
  "username": "jane@example.com",
  "password": "NewSecurePass123!"
}
```

**Responses:**
- `200 OK` – User successfully updated (returns updated user object without password)
- `400 Bad Request` – Invalid input data
- `401 Unauthorized` – Invalid credentials
- `404 Not Found` – User not found
- `409 Conflict` – Username already exists

**Example Request:**
```sh
curl -i -X PUT "http://localhost:3000/v1/user?userId=1" \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)" \
  -d '{
    "first_name": "Jane",
    "last_name": "Smith", 
    "username": "jane@example.com",
    "password": "NewSecurePass123!"
  }'
```

---

### Product Management

#### `GET /v1/product` (Public - Get Product)

Retrieves product information by product ID.

**Query Parameters:**
- `productId` (required): Integer

**Responses:**
- `200 OK` – Returns product object
- `400 Bad Request` – Missing productId or request body present
- `404 Not Found` – Product not found

**Example Request:**
```sh
curl -i "http://localhost:3000/v1/product?productId=1"
```

#### `POST /v1/product` (Authenticated - Create Product)

Creates a new product owned by the authenticated user.

**Headers:**
- `Authorization: Basic <base64(username:password)>`

**Request Body:**
```json
{
  "name": "Sample Product",
  "description": "This is a sample product",
  "sku": "SP001",
  "manufacturer": "ACME Corp",
  "quantity": 50
}
```

**Validation Rules:**
- `name`, `description`, `sku`, `manufacturer`: Must be alphanumeric
- `quantity`: Integer between 0-100

**Responses:**
- `201 Created` – Product successfully created
- `400 Bad Request` – Invalid input data or query parameters present
- `401 Unauthorized` – Invalid credentials
- `409 Conflict` – SKU already exists

**Example Request:**
```sh
curl -i -X POST http://localhost:3000/v1/product \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)" \
  -d '{
    "name": "Sample Product",
    "description": "This is a sample product",
    "sku": "SP001",
    "manufacturer": "ACME Corp",
    "quantity": 50
  }'
```

#### `PUT /v1/product` (Authenticated - Update Product)

Updates all fields of an existing product owned by the authenticated user.

**Headers:**
- `Authorization: Basic <base64(username:password)>`

**Query Parameters:**
- `productId` (required): Integer, minimum value 0

**Request Body:** Same as create product

**Responses:**
- `200 OK` – Product successfully updated
- `400 Bad Request` – Invalid input data
- `401 Unauthorized` – Invalid credentials
- `404 Not Found` – Product not found or not owned by user
- `409 Conflict` – SKU already exists

**Example Request:**
```sh
curl -i -X PUT "http://localhost:3000/v1/product?productId=1" \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)" \
  -d '{
    "name": "Updated Product",
    "description": "Updated description",
    "sku": "UP001", 
    "manufacturer": "Updated Corp",
    "quantity": 75
  }'
```

#### `PATCH /v1/product` (Authenticated - Partial Update Product)

Updates specific fields of an existing product owned by the authenticated user.

**Headers:**
- `Authorization: Basic <base64(username:password)>`

**Query Parameters:**
- `productId` (required): Integer

**Request Body:** Any subset of product fields
```json
{
  "quantity": 25
}
```

**Responses:**
- `200 OK` – Product successfully updated
- `400 Bad Request` – Invalid input data or no valid fields provided
- `401 Unauthorized` – Invalid credentials
- `404 Not Found` – Product not found or not owned by user
- `409 Conflict` – SKU already exists

**Example Request:**
```sh
curl -i -X PATCH "http://localhost:3000/v1/product?productId=1" \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)" \
  -d '{"quantity": 25}'
```

#### `DELETE /v1/product` (Authenticated - Delete Product)

Deletes a product owned by the authenticated user.

**Headers:**
- `Authorization: Basic <base64(username:password)>`

**Query Parameters:**
- `productId` (required): Integer

**Responses:**
- `204 No Content` – Product successfully deleted
- `400 Bad Request` – Missing productId or request body present
- `401 Unauthorized` – Invalid credentials
- `404 Not Found` – Product not found or not owned by user

**Example Request:**
```sh
curl -i -X DELETE "http://localhost:3000/v1/product?productId=1" \
  -H "Authorization: Basic $(echo -n 'john@example.com:SecurePass123!' | base64)"
```

---

## Authentication

The API uses Basic Authentication for protected endpoints. Include the `Authorization` header with base64-encoded credentials:

```
Authorization: Basic <base64(username:password)>
```

**Example:**
```sh
# For username: john@example.com, password: SecurePass123!
echo -n 'john@example.com:SecurePass123!' | base64
# Output: am9obkBleGFtcGxlLmNvbTpTZWN1cmVQYXNzMTIzIQ==

# Use in header:
Authorization: Basic am9obkBleGFtcGxlLmNvbTpTZWN1cmVQYXNzMTIzIQ==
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

---

## Data Models

Based on the API endpoints, your Prisma schema should include:

### Users Table
- `id` (Integer, Primary Key)
- `first_name` (String)
- `last_name` (String) 
- `username` (String, Unique - email format)
- `password` (String, Hashed)

### Products Table
- `id` (Integer, Primary Key)
- `name` (String)
- `description` (String)
- `sku` (String, Unique)
- `manufacturer` (String)
- `quantity` (Integer, 0-100)
- `owner_user_id` (Integer, Foreign Key to Users)

---

## Error Handling

The API returns appropriate HTTP status codes:

- `200` - Success
- `201` - Created successfully
- `204` - Success with no content
- `400` - Bad request (invalid input)
- `401` - Unauthorized (authentication failed)
- `404` - Not found
- `405` - Method not allowed
- `409` - Conflict (duplicate resource)
- `503` - Service unavailable (database issues)