import pg from "pg";
import dotenv from "dotenv";
dotenv.config();

async function createDatabaseIfNotExists() {

  const client = new pg.Client({
    host: process.env.DB_HOSTNAME,
    port: process.env.DB_PORT,
    user: process.env.NEW_DB_USER,
    password: process.env.NEW_DB_PASSWORD,
    database: process.env.ENTRYPOINT_DB
  });

  await client.connect();

const dbExists = await client.query(
  `SELECT 1 FROM pg_database WHERE datname = $1;`,
  [process.env.TARGET_DB]
);


  if (dbExists.rows.length === 0) {
    await client.query(`
      CREATE DATABASE ${process.env.TARGET_DB}
      `);
    console.log(`Database ${process.env.TARGET_DB} created`);
  } else {
    console.log(`Database ${process.env.TARGET_DB} already exists`);
  }

  await client.end();
}

async function createSchemaIfNotExists() {
  const client = new pg.Client({
    host: process.env.DB_HOSTNAME,
    port: process.env.DB_PORT,
    user: process.env.NEW_DB_USER,
    password: process.env.NEW_DB_PASSWORD,
    database: process.env.TARGET_DB
  });

  await client.connect();

await client.query(`
  CREATE SCHEMA IF NOT EXISTS ${process.env.TARGET_SCHEMA};
`);



  await client.end();
  console.log(`Schema ${process.env.TARGET_SCHEMA} ready`);
}

async function bootstrapDatabase() {
  await createDatabaseIfNotExists();
  await createSchemaIfNotExists();
  console.log("Bootstrap complete: database and schema ready");
}

bootstrapDatabase()
  .then(() => {
    console.log("Bootstrap finished successfully");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Bootstrap failed:", error);
    process.exit(1);
  });