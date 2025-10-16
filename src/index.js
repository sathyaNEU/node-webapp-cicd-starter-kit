import dotenv from "dotenv";
dotenv.config();
import express from "express";
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { checkConnection, insertHealthCheck } from "./utils/prisma-helper.js";
import { headerCheck, payloadCheck, userParamSchema, productParamSchema,
   extractCredentials, queryCheck, hashPassword, verifyPassword,  productPutSchema,
  productPatchSchema, productPostSchema, userPostSchema, userPutSchema } from "./utils/custom-helper.js";
const app = express();
const prisma = new PrismaClient();
app.use(express.json());
const PORT = process.env.PORT || 3000;

app.use((req, res, next) => {
  res.set({
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });
  next();
});

app.all("/healthz", (req, res, next) => {
  if (req.method !== 'GET') return res.status(405).send();
  next();
});

app.get("/healthz", async (req, res) => {
  if (Object.keys(req.query).length > 0) {
    console.log("No query parameters allowed");
    return res.status(400).send();
  }
  if (req.body && Object.keys(req.body).length > 0) {
    console.log("No payload allowed");
    return res.status(400).send();
  }

  try {
    await checkConnection(prisma);
    await insertHealthCheck(prisma);
    res.status(200).send();
  } catch (err) {
    console.error("Health check failed:", err);
    res.status(503).send();
  }
});

app.all("/v1/user", (req, res, next) => {
  if (!['POST', 'PUT'].includes(req.method)) return res.status(405).send();
  next();
});

app.get("/v1/user/:userId", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    if (payloadCheck(req)) return res.status(400).send();
    const { userId } = userParamSchema.parse(req.params);
    const authHeader = req.headers["authorization"];
    const [username, password] = extractCredentials(authHeader);
    const user = await prisma.users.findUnique({
      where: { 
        id: userId, 
        username: username.toLowerCase() 
      }
    });
    if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send();
    delete user.password;
    return res.status(200).json(user);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0]+':'+err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    return res.status(500).send();
  }
});

app.post("/v1/user", async (req, res) => {
  try {
    if (queryCheck(req)) return res.status(400).send();
    const { first_name, last_name, username, password } = userPostSchema.parse(req.body);
    const existingUser = await prisma.users.findUnique({
      where: { username }
    });
    if (existingUser) return res.status(409).json({ error: "Username already exists" });
    const newUser = await prisma.users.create({
      data: {
        first_name,
        last_name,
        username,
        password: await hashPassword(password)
      }
    });
    delete newUser.password;
    res.status(201).json(newUser);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0]+':'+err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2002") return res.status(409).json({ error: "Username already exists" });
    return res.status(500).send();
  }
});

app.put("/v1/user/:userId", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    const { userId } = userParamSchema.parse(req.params);
    const { first_name, last_name, password } = userPutSchema.parse(req.body);
    const [_username, _password] = extractCredentials(req.headers["authorization"]);
    const user = await prisma.users.findUnique({
      where: { id: userId, username: _username.toLowerCase() }
    });
    if (!user || !(await verifyPassword(_password, user?.password))) return res.status(401).send();
    const updatedUser = await prisma.users.update({
      where: { id: user.id },
      data: {
        first_name,
        last_name,
        password: await hashPassword(password)
      },
    });
    delete updatedUser.password;
    return res.status(200).json(updatedUser);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0]+':'+err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2002") return res.status(409).json({ error: "username already exists" });
    if (error.code === "P2025") return res.status(404).send();
    return res.status(500).send();
  }
});

app.all("/v1/product", (req, res, next) => {
  if (req.method !== 'POST') return res.status(405).send();
  next();
});

app.get("/v1/product/:productId", async (req, res) => {
  try {
    if (payloadCheck(req)) return res.status(400).send();
    const { productId } = productParamSchema.parse(req.params);
    const product = await prisma.products.findUnique({
      where: { id: productId }
    });
    if (!product) return res.status(404).send();
    res.status(200).json(product);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0]+':'+err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    return res.status(500).send();
  }
});

app.post("/v1/product", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    if (queryCheck(req)) return res.status(400).send();
    const { name, description, sku, manufacturer, quantity } = productPostSchema.parse(req.body);
    const [username, password] = extractCredentials(req.headers["authorization"]);
    const user = await prisma.users.findUnique({
      where: { username: username.toLowerCase() }
    });
    if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send();
    const newProduct = await prisma.products.create({
      data: { 
        name, 
        description, 
        sku, 
        manufacturer, 
        quantity, 
        owner_user_id: user.id 
      }
    });
    return res.status(201).json(newProduct);
  } catch (error) {
    if (error instanceof z.ZodError) {
  const errors = JSON.parse(error.message);
  const messages = errors.map(err => err.path[0]+':'+err.message).join(' | ');
        return res.status(400).json({ error: messages });}
    if (error.code === "P2002") return res.status(409).json({ error: "SKU already exists" });
    return res.status(500).send();
  }
});

app.put("/v1/product/:productId", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    const { productId } = productParamSchema.parse(req.params);
    const { name, description, sku, manufacturer, quantity } = productPutSchema.parse(req.body);
    const [username, password] = extractCredentials(req.headers["authorization"]);
    const user = await prisma.users.findUnique({
      where: { username: username.toLowerCase() }
    });
    if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send();
    const updatedProduct = await prisma.products.update({
      where: { 
        id: productId,
        owner_user_id: user.id 
      },
      data: {
        name,
        description,
        sku,
        manufacturer,
        quantity
      },
    });
    return res.status(200).json(updatedProduct);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0]+':'+err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2002") return res.status(409).json({ error: "SKU already exists" });
    if (error.code === "P2025") return res.status(404).send();
    return res.status(500).send();
  }
});

app.patch("/v1/product/:productId", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    const { productId } = productParamSchema.parse(req.params);
    const patchData = productPatchSchema.parse(req.body);
    const [username, password] = extractCredentials(req.headers["authorization"]);
    const user = await prisma.users.findUnique({
      where: { username: username.toLowerCase() }
    });
    if (!user || !(await verifyPassword(password, user.password))) {
      return res.status(401).send();
    }
    const updatedProduct = await prisma.products.update({
      where: { 
        id: productId,
        owner_user_id: user.id 
      },
      data: patchData,
    });
    return res.status(200).json(updatedProduct);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0]+':'+err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2002") return res.status(409).json({ error: "SKU already exists" });
    if (error.code === "P2025") return res.status(404).send();
    return res.status(500).send();
  }
});

app.delete("/v1/product/:productId", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    if (payloadCheck(req)) return res.status(400).send();
    const { productId } = productParamSchema.parse(req.params);
    const [username, password] = extractCredentials(req.headers["authorization"]);
    const user = await prisma.users.findUnique({
      where: { username: username.toLowerCase() }
    });
    if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send();
    await prisma.products.delete({
      where: { 
        id: productId, 
        owner_user_id: user.id 
      },
    });
    return res.status(204).send();
  }    catch (error) {
     if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0]+':'+err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
     if (error.code === "P2025") return res.status(404).send();
     return res.status(500).send();
   }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});