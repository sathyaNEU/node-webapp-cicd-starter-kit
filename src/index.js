import express from "express";
import validator from "validator";
import { PrismaClient } from '@prisma/client';
import { checkConnection, insertHealthCheck } from "./utils/prisma-helper.js";
import { headerCheck, isValidAlpha, isValidAlphanumeric, isValidPassword, payloadCheck,
   extractCredentials, queryCheck, hashPassword, verifyPassword } from "./utils/custom-helper.js";
const app = express();
const prisma = new PrismaClient();
app.use(express.json());
const PORT = 3000;

// Handle non-GET methods first
app.all("/healthz", (req, res, next) => {
  if (req.method !== 'GET') {
    res.set("Cache-Control", "no-cache");
    res.set("Allow", "GET");
    return res.status(405).send();
  }
  next();
});

app.get("/healthz", async (req, res) => {
  res.set("Cache-Control", "no-cache");

  if (Object.keys(req.query).length > 0) {
    console.log("No query parameters allowed");
    return res.status(400).send();
  }
  if (req.body && Object.keys(req.body).length > 0) {
    console.log("No payload allowed");
    return res.status(400).send();
  }

  // If you want to include DB health checks:
  try {
    await checkConnection(prisma);
    await insertHealthCheck(prisma);
    res.status(200).send();
  } catch (err) {
    console.error("Health check failed:", err);
    res.status(503).send(); // Service Unavailable
  }
});

app.get("/v1/user", async (req, res) => {
  if (!headerCheck(req)) return res.status(401).send()
  if (payloadCheck(req)) return res.status(400).send();
  const authHeader = req.headers["authorization"];

  const [username, password] = extractCredentials(authHeader);
  const { userId } = req.query;
  if (!userId || !validator.isInt(userId, { min: 1 })) {
    return res.status(400).send();
  }
  const user = await prisma.users.findUnique({
    where: { id: parseInt(userId.toString().trim()), username: username.toLowerCase() }
  });
  if (!user || !(await verifyPassword(password, user.password))) {
    return res.status(401).send();
  }
  delete user.password;
  return res.status(200).json(user);
});

//public
app.get("/v1/product", async (req, res) => {
  if (payloadCheck(req)) return res.status(400).send();
  const { productId } = req.query;
  if (!productId) return res.status(400).send();
  const product = await prisma.products.findUnique({
    where: { id: parseInt(productId.toString().trim()) }
  });
  if (!product) return res.status(404).send();
  res.status(200).json(product)
})

//public
app.post("/v1/user", async (req, res) => {
  if (queryCheck(req)) return res.status(400).send();
  const { first_name, last_name, password, username } = req.body;
  if (!isValidAlpha(first_name) || !isValidAlpha(last_name)
    || !isValidPassword(password) || !validator.isEmail(username)) {
    return res.status(400).json({ error: "Invalid input" });
  }
  const existingUser = await prisma.users.findUnique({
    where: { username: username.toLowerCase() }
  });
  if (existingUser) {
    return res.status(409).json({ error: "Username already exists" });
  }
  const newUser = await prisma.users.create({
    data: { first_name: first_name.toLowerCase(), 
            last_name: last_name.toLowerCase(), 
            password: await hashPassword(password), 
            username: username.toLowerCase() }
  });
  delete newUser.password;
  res.status(201).json(newUser);

});

app.put("/v1/user", async (req, res) => {
  if (!headerCheck(req)) return res.status(401).send()
  const { userId } = req.query;
  if (!userId) return res.status(400).send();
  const cleanedData = {
    first_name: (req.body.first_name || '').trim().toLowerCase(),
    last_name: (req.body.last_name || '').trim().toLowerCase(),
    username: (req.body.username || '').trim().toLowerCase(),
    password: (req.body.password || '').trim().toLowerCase(),
  }
  const { first_name, last_name, username, password } = cleanedData;
  if (!isValidAlpha(first_name) || !isValidAlpha(last_name)
    || !validator.isEmail(username) || !isValidPassword(password) || !validator.isInt(userId.toString(), { min: 0 })) {
    return res.status(400).json({ error: "Invalid input" });
  }
  const [_username, _password] = extractCredentials(req.headers["authorization"]);
  const user = await prisma.users.findUnique({
    where: { id: parseInt(userId.toString().trim()), username: _username }
  });
  if (!user || !( await verifyPassword(_password, user?.password)) ) return res.status(401).send()
  try {
    cleanedData.password = await hashPassword(password);
    const updatedUser = await prisma.users.update({
      where: { id: user.id },
      data: cleanedData,
    });
    delete updatedUser.password;
    return res.status(200).json(updatedUser);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ error: "username already exists" });
    }
    return res.status(404).send();
  }
});

app.post("/v1/product", async (req, res) => {
  if (!headerCheck(req)) return res.status(401).send()
  if (queryCheck(req)) return res.status(400).send();
  const cleanedData = {
    name: (req.body.name || '').trim().toLowerCase(),
    description: (req.body.description || '').trim().toLowerCase(),
    sku: (req.body.sku|| '').trim().toLowerCase(),
    manufacturer: (req.body.manufacturer || '').trim().toLowerCase(),
    quantity: parseInt(req.body.quantity?.toString().trim())
  }
  const { name, description, sku, manufacturer, quantity } = cleanedData;
  if (!isValidAlphanumeric(name) || !isValidAlphanumeric(manufacturer)
    || !isValidAlphanumeric(description) || !isValidAlphanumeric(sku)
    || !validator.isInt(quantity.toString(), { min: 0, max: 100 })) {
    return res.status(400).json({ error: "Invalid input" });
  }
  const [username, password] = extractCredentials(req.headers["authorization"]);
  const user = await prisma.users.findUnique({
    where: { username: username.toLowerCase() }
  });
  if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send()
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
  if (!headerCheck(req)) return res.status(401).send()
  const { productId } = req.query;
  if (!productId) return res.status(400).send();
  const cleanedData = {
    name: (req.body.name || '').trim().toLowerCase(),
    description: (req.body.description || '').trim().toLowerCase(),
    sku: (req.body.sku || '').trim().toLowerCase(),
    manufacturer: (req.body.manufacturer || '').trim().toLowerCase(),
    quantity: parseInt(req.body.quantity?.toString().trim())
  }
  const { name, description, sku, manufacturer, quantity } = cleanedData;
  if (!isValidAlphanumeric(name) || !isValidAlphanumeric(manufacturer)
    || !isValidAlphanumeric(description) || !isValidAlphanumeric(sku)
    || !validator.isInt(quantity.toString(), { min: 0, max:100 }) || !validator.isInt(productId.toString(), { min: 0 })) {
    return res.status(400).json({ error: "Invalid input" });
  }
  const [username, password] = extractCredentials(req.headers["authorization"]);
  const user = await prisma.users.findUnique({
    where: { username: username.toLowerCase() }
  });
  if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send()
  try {
    const updatedProduct = await prisma.products.update({
      where: { id: parseInt(productId.toString().trim()), owner_user_id: user.id },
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
    return res.status(404).send();
  }
});

app.patch("/v1/product", async (req, res) => {
  if (!headerCheck(req)) return res.status(401).send()
  const { productId } = req.query;
  if (!productId) return res.status(400).send();
  const allowedFields = {
    name: {type:'alphanumeric'},
    description: {type:'alphanumeric'},
    sku: {type:'alphanumeric'},
    manufacturer: {type:'alphanumeric'},
    quantity: {type:'integer', min:0, max:100}
  }
  const allowedKeys = Object.keys(allowedFields);
  const hasAtleastOneField = allowedKeys.some(field => field in req.body);
  const hasUnknownFields = Object.keys(req.body).some(field => !allowedKeys.includes(field));
  if (!hasAtleastOneField || hasUnknownFields) {
    return res.status(400).json({ error: "Invalid input" });
  }
  const [username, password] = extractCredentials(req.headers["authorization"]);
  const user = await prisma.users.findUnique({
    where: { username: username.toLowerCase() }
  });
  if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send()
  const patchData = {};
  for (const field in allowedFields) {
    if (field in req.body && allowedFields[field].type === 'alphanumeric') {
      if (!isValidAlphanumeric(req.body[field].trim())) return res.status(400).json({ error: "Invalid input" });
      patchData[field] = req.body[field].trim();
    }
    if (field in req.body && allowedFields[field].type === 'integer') {
      if (!validator.isInt(req.body[field]?.toString().trim(), { min: allowedFields[field]?.min, max: allowedFields[field]?.max })) return res.status(400).json({ error: "Invalid input" });
      patchData[field] = parseInt(req.body[field]?.toString().trim());
    }
  }
  try {
    const updatedProduct = await prisma.products.update({
      where: { id: parseInt(productId.toString().trim()), owner_user_id: user.id },
      data: patchData,
    });
    return res.status(200).json(updatedProduct);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ error: "SKU already exists" });
    }
    return res.status(404).send();
  }
});

app.delete("/v1/product", async (req, res) => {
  if (!headerCheck(req)) return res.status(401).send()
  if (payloadCheck(req)) return res.status(400).send();
  const { productId } = req.query;
  if (!productId) return res.status(400).send();
  const [username, password] = extractCredentials(req.headers["authorization"]);
  const user = await prisma.users.findUnique({
    where: { username : username.toLowerCase() }
  });
  if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send()
  try {
    const updatedProduct = await prisma.products.delete({
      where: { id: parseInt(productId.toString().trim()), owner_user_id: user.id },
    });
    return res.status(204).send();
  } catch (error) {
    return res.status(404).send();
  }
});



app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});