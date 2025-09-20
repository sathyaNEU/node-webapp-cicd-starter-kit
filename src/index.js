import express from "express";
import { PrismaClient } from '@prisma/client';

const app = express();
const prisma = new PrismaClient();
app.use(express.json());
const PORT = 3000;

async function checkConnection() {
  try {
    await prisma.$connect();
  } catch (err) {
    console.error("Database connection failed:", err);
    throw new Error("DB_UNAVAILABLE");
  }
}

async function insertHealthCheck() {
  try {
    const inserted = await prisma.health_checks.create({
      data: {}, 
    });
    console.log("insert response", inserted);
    if (!inserted?.id) {
      console.error("Health check insert did not return an ID");
      throw new Error("DB_UNAVAILABLE");
    }
    return inserted; // Return the result instead of recursion
  } catch (err) {
    console.error("Health check insert failed:", err);
    throw new Error("DB_UNAVAILABLE");
  }
}

// Handle non-GET methods first
app.all("/healthz", (req, res, next) => {
    if (req.method !== 'GET') {
        res.set("Cache-Control", "no-cache");
        res.set("Allow", "GET");
        return res.sendStatus(405);
    }
    next();
});

app.get("/healthz", async (req, res) => {
    res.set("Cache-Control", "no-cache");
    
    if (Object.keys(req.query).length > 0) {
        console.log("No query parameters allowed");
        return res.sendStatus(400);
    }
    if (req.body && Object.keys(req.body).length > 0) {
        console.log("No payload allowed");
        return res.sendStatus(400);
    }
    
    // If you want to include DB health checks:
    try {
        await checkConnection();
        await insertHealthCheck();
        res.sendStatus(200);
    } catch (err) {
        console.error("Health check failed:", err);
        res.sendStatus(503); // Service Unavailable
    }
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});