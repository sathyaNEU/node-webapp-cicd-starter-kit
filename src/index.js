import express from "express";
import validator from "validator";
import { PrismaClient } from '@prisma/client';
import { checkConnection, insertHealthCheck } from "./utils/prisma-helper.js";
import { headerCheck, isValidAlpha, isValidAlphanumeric, isValidPassword, payloadCheck, extractCredentials, queryCheck } from "./utils/custom-helper.js";
const app = express();
const prisma = new PrismaClient();
app.use(express.json());
const PORT = 3000;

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
    await checkConnection(prisma);
    await insertHealthCheck(prisma);
    res.sendStatus(200);
  } catch (err) {
    console.error("Health check failed:", err);
    res.sendStatus(503); // Service Unavailable
  }
});

app.get("/v1/user", async (req, res) => {
  if (!headerCheck(req)) return res.sendStatus(401)
  if (payloadCheck(req)) return res.sendStatus(400);
  const authHeader = req.headers["authorization"];

  const [username, password] = extractCredentials(authHeader);
  const { userId } = req.query;
  if (!userId || !validator.isInt(userId, { min: 1 })) {
    return { status: 400, user: null };
  }
  const user = await prisma.users.findUnique({
    where: { id: parseInt(userId), username, password }
  });
  if (!user) {
    return res.sendStatus(404);
  }
  delete user.password;
  return res.status(200).json(user);
});

//public
app.get("/v1/product", async (req, res) => {
  if (payloadCheck(req)) return res.sendStatus(400);
  const { productId } = req.query;
  if (!productId) {
    return res.sendStatus(400);
  }
  const product = await prisma.products.findUnique({
    where: { id: parseInt(productId) }
  });
  if (!product) return res.sendStatus(404);
  res.status(200).json(product)
})

//public
app.post("/v1/user", async (req, res) => {
  if (queryCheck(req)) return res.sendStatus(400);
  const { first_name, last_name, password, username } = req.body;
  if (!isValidAlpha(first_name) || !isValidAlpha(last_name)
    || !isValidPassword(password) || !validator.isEmail(username)) {
    return res.status(400).json({ error: "Invalid input" });
  }
  const existingUser = await prisma.users.findUnique({
    where: { username }
  });
  if (existingUser) {
    return res.status(409).json({ error: "Username already exists" });
  }
  const newUser = await prisma.users.create({
    data: { first_name, last_name, password, username }
  });
  delete newUser.password;
  res.status(201).json(newUser);

});

app.post("/v1/product", async (req, res) => {
  if (!headerCheck(req)) return res.sendStatus(401)
  if (queryCheck(req)) return res.sendStatus(400);
  const cleanedData = {
    name: (req.body.name || '').trim(),
    description: (req.body.description || '').trim(),
    sku: (req.body.sku || '').trim(),
    manufacturer: (req.body.manufacturer || '').trim(),
    quantity: parseInt(req.body.quantity?.toString().trim())
  }
  const { name, description, sku, manufacturer, quantity } = cleanedData;
  if (!isValidAlphanumeric(name) || !isValidAlphanumeric(manufacturer)
    || !isValidAlphanumeric(description) || !isValidAlphanumeric(sku)
    || !validator.isInt(quantity.toString(), { min: 0 })) {
    return res.status(400).json({ error: "Invalid input" });
  }
  const [username, password] = extractCredentials(req.headers["authorization"]);
  const user = await prisma.users.findUnique({
    where: { username, password }
  });
  if (!user) return res.sendStatus(401)
  const existingProduct = await prisma.products.findUnique({
    where: { sku }
  });
  if (existingProduct) return res.status(409).json({ error: "SKU already exists" });
  const newProduct = await prisma.products.create({
    data: { name, description, sku, manufacturer, quantity, owner_user_id: user.id }
  });
  return res.status(201).json(newProduct);
});

app.put("/v1/product", async (req, res) => {
  if (!headerCheck(req)) return res.sendStatus(401)
  const { productId } = req.query;
  const cleanedData = {
    name: (req.body.name || '').trim(),
    description: (req.body.description || '').trim(),
    sku: (req.body.sku || '').trim(),
    manufacturer: (req.body.manufacturer || '').trim(),
    quantity: parseInt(req.body.quantity?.toString().trim())
  }
  const { name, description, sku, manufacturer, quantity } = cleanedData;
  if (!isValidAlphanumeric(name) || !isValidAlphanumeric(manufacturer)
    || !isValidAlphanumeric(description) || !isValidAlphanumeric(sku)
    || !validator.isInt(quantity.toString(), { min: 0 }) || !validator.isInt(productId.toString(), { min: 0 })) {
    return res.status(400).json({ error: "Invalid input" });
  }
  const [username, password] = extractCredentials(req.headers["authorization"]);
  const user = await prisma.users.findUnique({
    where: { username, password }
  });
  console.log(user)
  if (!user) return res.sendStatus(401)
  try {
    const updatedProduct = await prisma.products.update({
      where: { id: parseInt(productId), owner_user_id: user.id },
      data: {
        name,
        description,
        sku,
        manufacturer,
        quantity
      },
    });
    console.log(updatedProduct);
    return res.status(200).json(updatedProduct);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ error: "SKU already exists" });
    }
    return res.sendStatus(404);
  }
});

app.patch("/v1/product", async (req, res) => {
  if (!headerCheck(req)) return res.sendStatus(401)
  const { productId } = req.query;
  const allowedFields = {
    name: 'alphanumeric',
    description: 'alphanumeric',
    sku: 'alphanumeric',
    manufacturer: 'alphanumeric',
    quantity: 'integer'
  }
  const allowedKeys = Object.keys(allowedFields);
  const hasAtleastOneField = allowedKeys.some(field => field in req.body);
  const hasUnknownFields = Object.keys(req.body).some(field => !allowedKeys.includes(field));
  if (!hasAtleastOneField || hasUnknownFields) {
    return res.status(400).json({ error: "Invalid input" });
  }
  const [username, password] = extractCredentials(req.headers["authorization"]);
  const user = await prisma.users.findUnique({
    where: { username, password }
  });
  console.log(user)
  if (!user) return res.sendStatus(401)
  const patchData = {};
  for (const field in allowedFields) {
    if (field in req.body && allowedFields[field] === 'alphanumeric') {
      if (!isValidAlphanumeric(req.body[field].trim())) return res.status(400).json({ error: "Invalid input" });
      patchData[field] = req.body[field].trim();
    }
    if (field in req.body && allowedFields[field] === 'integer') {
      if (!validator.isInt(req.body[field]?.toString().trim(), { min: 0 })) return res.status(400).json({ error: "Invalid input" });
      patchData[field] = parseInt(req.body[field]?.toString().trim());
    }
  }
  try {
    const updatedProduct = await prisma.products.update({
      where: { id: parseInt(productId), owner_user_id: user.id },
      data: patchData,
    });
    return res.status(200).json(updatedProduct);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ error: "SKU already exists" });
    }
    return res.sendStatus(404);
  }
});



app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});