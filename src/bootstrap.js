import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

async function createDatabaseIfNotExists() {

  const client = new pg.Client({
    host: process.env.db_hostname,
    port: process.env.db_port,
    user: process.env.db_username,
    password: process.env.db_password,
    database: process.env.entrypoint_db
  });

  await client.connect();

const dbExists = await client.query(
  `SELECT 1 FROM pg_database WHERE datname = $1;`,
  [process.env.target_db]
);


  if (dbExists.rows.length === 0) {
    await client.query(`
      CREATE DATABASE ${process.env.target_db}
      `);
    console.log(`Database ${process.env.target_db} created`);
  } else {
    console.log(`Database ${process.env.target_db} already exists`);
  }

  await client.end();
}

async function createSchemaIfNotExists() {
  const client = new pg.Client({
    host: process.env.db_hostname,
    port: process.env.db_port,
    user: process.env.db_username,
    password: process.env.db_password,
    database: process.env.target_db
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