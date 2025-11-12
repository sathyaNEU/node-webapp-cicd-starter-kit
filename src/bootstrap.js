import pg from "pg";
import dotenv from "dotenv";
dotenv.config();

const useSSL = !["dev", "test", "local"].includes(process.env.DB_SPEC_ENVIRONMENT);

async function createUserIfNotExists() {
  const admin = new pg.Client({
    host: process.env.DB_HOSTNAME,
    port: process.env.DB_PORT,
    user: process.env.DB_USERNAME, // e.g. postgres
    password: process.env.DB_PASSWORD,
    database: process.env.ENTRYPOINT_DB,
    ssl: useSSL
      ? {
          rejectUnauthorized: false,
        }
      : false,
  });

  await admin.connect();
  await admin.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT FROM pg_catalog.pg_roles WHERE rolname = '${process.env.NA_DB_USER}'
      ) THEN
        CREATE ROLE ${process.env.NA_DB_USER} LOGIN PASSWORD '${process.env.NA_DB_PASSWORD}' CREATEDB;
      END IF;
    END
    $$;
  `);
  await admin.end();
  console.log(`User ${process.env.NA_DB_USER} ensured`);
}

async function createDbAndSchema() {
  const client = new pg.Client({
    host: process.env.DB_HOSTNAME,
    port: process.env.DB_PORT,
    user: process.env.NA_DB_USER,
    password: process.env.NA_DB_PASSWORD,
    database: process.env.ENTRYPOINT_DB,
    ssl: useSSL
      ? {
          rejectUnauthorized: false,
        }
      : false,

  });

  await client.connect();

  const dbName = process.env.TARGET_DB;
  const schema = process.env.TARGET_SCHEMA;

  // Create DB if missing
  const dbExists = await client.query(
    `SELECT 1 FROM pg_database WHERE datname = $1;`,
    [dbName]
  );
  if (dbExists.rows.length === 0) {
    await client.query(`CREATE DATABASE ${dbName};`);
    console.log(`Database ${dbName} created`);
  } else {
    console.log(`Database ${dbName} already exists`);
  }
  await client.end();

  // Reconnect to that DB to make schema
  const dbClient = new pg.Client({
    host: process.env.DB_HOSTNAME,
    port: process.env.DB_PORT,
    user: process.env.NA_DB_USER,
    password: process.env.NA_DB_PASSWORD,
    database: dbName,
    ssl: useSSL
      ? {
          rejectUnauthorized: false,
        }
      : false,
  });

  await dbClient.connect();
  await dbClient.query(`CREATE SCHEMA IF NOT EXISTS ${schema};`);
  await dbClient.end();

  console.log(`Schema ${schema} created by ${process.env.NA_DB_USER}`);
}

(async () => {
  await createUserIfNotExists();
  await createDbAndSchema();
  console.log("Bootstrap complete");
})();
