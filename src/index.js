import dotenv from "dotenv";
dotenv.config();
import multer from "multer";
import { S3Client } from "@aws-sdk/client-s3";
import express from "express";
import winston from "winston";
import StatsD from "node-statsd";
import { timedQuery, timedS3Operation } from "./utils/custom-helper.js";
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { checkConnection, insertHealthCheck, getProductById } from "./utils/prisma-helper.js";
import { uploadToS3, deleteFromS3 } from "./utils/s3.js";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";
import {
  headerCheck, payloadCheck, userParamSchema, productParamSchema,
  extractCredentials, queryCheck, hashPassword, verifyPassword, productPutSchema,
  productPatchSchema, productPostSchema, userPostSchema, userPutSchema,
  productImageParamSchema, userAccountValidateQuerySchema, usernameQuerySchema, userPatchSchema
} from "./utils/custom-helper.js";
import path from 'path';
const app = express();
const snsClient = new SNSClient({ region: process.env.AWS_REGION});
const statsd = new StatsD({ host: "localhost", port: 8125 });
const logger = winston.createLogger({
  level: "info",
  format: winston.format.json(),
  transports: [new winston.transports.Console()],
});
const upload = multer({
  dest: "tmp/",
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/png", "image/jpg", "image/jpeg"];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only .png, .jpg, and .jpeg files are allowed"));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});
const prisma = new PrismaClient();
const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  ...(["dev", "test"].includes(process.env.ENVIRONMENT) && {
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  }),
});
app.use(express.json());
const PORT = process.env.PORT || 3000;

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    const routePath = req.route?.path?.replace(/[\/:]/g, "_") || "unknown_route";
    const routeName = `${req.method.toLowerCase()}${routePath}`;
    // Metrics
    statsd.increment(`webapp.api.${routeName}.count`);
    statsd.timing(`webapp.api.${routeName}.latency`, duration);

    // Logging
    const logData = {
      method: req.method,
      endpoint: req.path,
      status: res.statusCode,
      duration,
    };

    if (res.statusCode >= 500) {
      logger.error({ ...logData, message: "Internal server error" });
    } else if (res.statusCode >= 400) {
      logger.warn({ ...logData, message: "Client error" });
    } else {
      logger.info({ ...logData, message: "Request succeeded" });
    }
  });
  next();
});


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
  if (payloadCheck(req) || queryCheck(req)) return res.status(400).send();
  try {
    await timedQuery(statsd, 'health_check_db_connection', () => checkConnection(prisma));
    await timedQuery(statsd, 'health_check_db_insert', () => insertHealthCheck(prisma));
    res.status(200).send();
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    res.status(503).send();
  }
});

app.all("/v1/user", (req, res, next) => {
  if (!['POST', 'PUT', 'PATCH'].includes(req.method)) return res.status(405).send();
  next();
});

app.get("/v1/user/lookup", async (req, res) => {
  try {
    if (payloadCheck(req)) return res.status(400).send();
    const { username } = usernameQuerySchema.parse(req.query);
    const user = await timedQuery(statsd, 'get_user_by_username', () =>
      prisma.users.findUnique({
        where: { username: username.toLowerCase() }
      }));
    if (!user) return res.status(200).send({is_email_sent:-1})
    return res.status(200).send({is_email_sent:user.is_email_sent})
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2025") return res.status(404).send();
    return res.status(500).send();
  }
});

app.get("/v1/user/validate", async (req, res) => {
  try {
    if (payloadCheck(req)) return res.status(400).send();
    const { username, token } = userAccountValidateQuerySchema.parse(req.query);
    const user = await timedQuery(statsd, 'get_user_by_username', () =>
      prisma.users.findUnique({
        where: { username: username.toLowerCase() }
      }));
    if (!user) return res.status(404).sendFile(path.join(process.cwd(), "public", "verification-error.html"));
    const createdAt = new Date(user.account_created);
    const estOffset = 5;
    const utcAccountCreated = new Date(createdAt.getTime() + estOffset * 60 * 60 * 1000);
    const now = new Date();
    const diffSeconds = (now - utcAccountCreated) / 1000;
    if (user.token == token && diffSeconds <= 120) {
      const updatedUser = await timedQuery(statsd, 'patch_user', async () =>
        prisma.users.update({
          where: { id: user.id },
          data: { validated: 1 },
        }));
      delete updatedUser.password;
      delete updatedUser.token;
      return res.status(200).sendFile(path.join(process.cwd(), "public", "verification-success.html"));
    }
    else if (user.token == token && diffSeconds > 120) return res.status(403).sendFile(path.join(process.cwd(), "public", "verification-duplicate.html"));
    else
      return res.status(403).sendFile(path.join(process.cwd(), "public", "verification-error.html"));
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2025") return res.status(404).send();
    return res.status(500).send();
  }
});

app.get("/v1/user/:userId", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    if (payloadCheck(req) || queryCheck(req)) return res.status(400).send();
    const { userId } = userParamSchema.parse(req.params);
    const authHeader = req.headers["authorization"];
    const [username, password] = extractCredentials(authHeader);
    const user = await timedQuery(statsd, 'get_user_by_id_and_username', () =>
      prisma.users.findUnique({
        where: {
          id: userId,
          username: username.toLowerCase()
        }
      }));
    if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send();
    if (!user.validated) return res.status(403).send();
    delete user.password;
    delete user.token;
    return res.status(200).json(user);
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    return res.status(500).send();
  }
});

app.patch("/v1/user", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    if (queryCheck(req)) return res.status(400).send();
    const [_username, _password] = extractCredentials(req.headers["authorization"]);
    const user = await timedQuery(statsd, 'get_user_by_username', () =>
      prisma.users.findUnique({
        where: { username: _username.toLowerCase() }
      }));
    if (!user || (_password!=process.env.AUTH_APP_TOKEN)) return res.status(401).send();
    const updatedUser = await timedQuery(statsd, 'update_user', async () =>
      prisma.users.update({
        where: { id: user.id },
        data: { is_email_sent: 1},
      }));
    delete updatedUser.password;
    delete updatedUser.token;
    return res.status(200).json(updatedUser);
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2002") return res.status(409).json({ error: "username already exists" });
    if (error.code === "P2025") return res.status(404).send();
    return res.status(500).send();
  }
});

app.post("/v1/user", async (req, res) => {
  try {
    if (queryCheck(req)) return res.status(400).send();
    const { first_name, last_name, username, password } = userPostSchema.parse(req.body);
    
    const existingUser = await timedQuery(statsd, 'get_user_by_username', () =>
      prisma.users.findUnique({
        where: { username }
      }));
    
    if (existingUser) return res.status(409).json({ error: "Username already exists" });
    
    const newUser = await timedQuery(statsd, 'create_user', async () =>
      prisma.users.create({
        data: {
          first_name,
          last_name,
          username,
          password: await hashPassword(password)
        }
      }));
    
    // Fetch the user with the auto-generated token
    const userWithToken = await timedQuery(statsd, 'get_user_with_token', () =>
      prisma.users.findUnique({
        where: { id: newUser.id },
        select: { 
          token: true,
          username: true 
        }
      }));
    const token = userWithToken.token
    const env = process.env.ENVIRONMENT
    let APP_URL;
    if (env == 'local') { APP_URL=`http://localhost:${PORT}`;}
    else if (env == 'dev') { APP_URL=`https://${env}.1by0.me`;}
    else { APP_URL=`https://${env}.1by0.me`;}
    console.log(APP_URL)
    // Construct verification link
    const verify_link = `${APP_URL}/v1/user/validate?username=${username}&token=${token}`;
    // Publish to SNS
    try {
      const snsMessage = {
        email: username,
        verify_link: verify_link
      };
      
      const publishCommand = new PublishCommand({
        TopicArn: process.env.SNS_TOPIC_ARN,
        Message: JSON.stringify(snsMessage),
        Subject: "Email Verification"
      });
      
      await snsClient.send(publishCommand);
      logger.info("Verification email queued", { email: userWithToken.username });
    } catch (snsError) {
      logger.error("Failed to publish to SNS", { 
        error: snsError.message,
        email: userWithToken.username 
      });
    }
    
    delete newUser.password;
    res.status(201).json(newUser);
    
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    return res.status(500).send();
  }
});

app.put("/v1/user/:userId", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    if (queryCheck(req)) return res.status(400).send();
    const { userId } = userParamSchema.parse(req.params);
    const { first_name, last_name, password } = userPutSchema.parse(req.body);
    const [_username, _password] = extractCredentials(req.headers["authorization"]);
    const user = await timedQuery(statsd, 'get_user_by_id_and_username', () =>
      prisma.users.findUnique({
        where: { id: userId, username: _username.toLowerCase() }
      }));
    if (!user || !(await verifyPassword(_password, user?.password))) return res.status(401).send();
    if (user.id !== userId || !user.validated) return res.status(403).send();
    const updatedUser = await timedQuery(statsd, 'update_user', async () =>
      prisma.users.update({
        where: { id: user.id },
        data: {
          first_name,
          last_name,
          password: await hashPassword(password)
        },
      }));
    delete updatedUser.password;
    delete updatedUser.token;
    return res.status(200).json(updatedUser);
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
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
    if (payloadCheck(req) || queryCheck(req)) return res.status(400).send();
    const { productId } = productParamSchema.parse(req.params);
    const product = await getProductById(statsd, prisma, productId);
    res.status(200).json(product);
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error.status === 404) return res.status(404).json({ error: error.message });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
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
    const user = await timedQuery(statsd, 'get_user_by_username', () =>
      prisma.users.findUnique({
        where: { username: username.toLowerCase() }
      }));
    if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send();
    if (!user.validated) return res.status(403).send();
    const newProduct = await timedQuery(statsd, 'create_product', () =>
      prisma.products.create({
        data: {
          name,
          description,
          sku,
          manufacturer,
          quantity,
          owner_user_id: user.id
        }
      }));
    return res.status(201).json(newProduct);
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2002") return res.status(409).json({ error: "SKU already exists" });
    return res.status(500).send();
  }
});

app.put("/v1/product/:productId", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    if (queryCheck(req)) return res.status(400).send();
    const { productId } = productParamSchema.parse(req.params);
    const { name, description, sku, manufacturer, quantity } = productPutSchema.parse(req.body);
    const [username, password] = extractCredentials(req.headers["authorization"]);
    const user = await timedQuery(statsd, 'get_user_by_username', () =>
      prisma.users.findUnique({
        where: { username: username.toLowerCase() }
      }));
    if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send();
    const existingProduct = await getProductById(statsd, prisma, productId);
    if (existingProduct?.owner_user_id !== user.id || !user.validated) return res.status(403).send();
    const updatedProduct = await timedQuery(statsd, 'update_product', () =>
      prisma.products.update({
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
      }));
    return res.status(200).json(updatedProduct);
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error.status === 404) return res.status(404).json({ error: error.message });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2002") return res.status(409).json({ error: "SKU already exists" });
    return res.status(500).send();
  }
});

app.patch("/v1/product/:productId", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    if (queryCheck(req)) return res.status(400).send();

    const { productId } = productParamSchema.parse(req.params);
    const patchData = productPatchSchema.parse(req.body);
    const [username, password] = extractCredentials(req.headers["authorization"]);
    const user = await timedQuery(statsd, 'get_user_by_username', () =>
      prisma.users.findUnique({
        where: { username: username.toLowerCase() }
      }));
    if (!user || !(await verifyPassword(password, user.password))) {
      return res.status(401).send();
    }
    const existingProduct = await getProductById(statsd, prisma, productId);
    if (existingProduct?.owner_user_id !== user.id || !user.validated) return res.status(403).send();
    const updatedProduct = await timedQuery(statsd, 'patch_product', () =>
      prisma.products.update({
        where: {
          id: productId,
          owner_user_id: user.id
        },
        data: patchData,
      }));
    return res.status(200).json(updatedProduct);
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error.status === 404) return res.status(404).json({ error: error.message });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2002") return res.status(409).json({ error: "SKU already exists" });
    return res.status(500).send();
  }
});

app.delete("/v1/product/:productId", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    if (payloadCheck(req) || queryCheck(req)) return res.status(400).send();
    const { productId } = productParamSchema.parse(req.params);
    const [username, password] = extractCredentials(req.headers["authorization"]);
    const user = await timedQuery(statsd, 'get_user_by_username', () =>
      prisma.users.findUnique({
        where: { username: username.toLowerCase() }
      }));
    if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send();
    const existingProduct = await getProductById(statsd, prisma, productId);
    if (!existingProduct) return res.status(404).send();
    if (existingProduct?.owner_user_id !== user.id || !user.validated) return res.status(403).send();
    const imagesToDelete = await timedQuery(statsd, 'get_images_by_product_id', () =>
      prisma.images.findMany({
        where: { product_id: productId },
        select: { id: true, s3_key: true },
      }));
    await timedQuery(statsd, 'delete_product', () => prisma.products.delete({
      where: {
        id: productId,
        owner_user_id: user.id
      },
    }));
    for (const image of imagesToDelete) await timedS3Operation(statsd, 'delete_product_image', () => deleteFromS3(s3Client, image.s3_key));
    return res.status(204).send();
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error.status === 404) return res.status(404).json({ error: error.message });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2025") return res.status(404).send();
    return res.status(500).send();
  }
});

const uploadSingle = (req, res, next) => {
  upload.single("file")(req, res, function (err) {
    if (err instanceof multer.MulterError) {
      // Multer-specific errors (like file too large, unexpected field)
      return res.status(400).json({ error: err.message });
    } else if (err) {
      return res.status(400).json({ error: err.message });
    }
    next();
  });
};

app.post("/v1/product/:productId/image", uploadSingle, async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    if (queryCheck(req)) return res.status(400).send();
    const { productId } = productParamSchema.parse(req.params);
    const [username, password] = extractCredentials(req.headers["authorization"]);
    const user = await timedQuery(statsd, 'get_user_by_username', () =>
      prisma.users.findUnique({
        where: { username: username.toLowerCase() }
      }));
    if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send();
    const existingProduct = await getProductById(statsd, prisma, productId);
    if (existingProduct?.owner_user_id !== user.id || !user.validated) return res.status(403).send();
    const file = req.file;
    if (!file) return res.status(400).json({ error: "No file uploaded" });
    const s3Key = await timedS3Operation(statsd, 'upload_product_image', () => uploadToS3(s3Client, productId, file.path, file.originalname, file.mimetype));
    const productImage = await timedQuery(statsd, 'create_product_image', () =>
      prisma.images.create({
        data: {
          product_id: productId,
          file_name: file.originalname,
          s3_key: s3Key,
        }
      }));
    res.status(201).json(productImage);
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error.status === 404) return res.status(404).json({ error: error.message });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error instanceof multer.MulterError || error.message.includes("Only .png")) return res.status(400).json({ error: error.message });
    res.status(500).json({ error: "Failed to upload file" });
  }
});

app.delete("/v1/product/:productId/image/:imageId", async (req, res) => {
  try {
    if (!headerCheck(req)) return res.status(401).send();
    if (payloadCheck(req) || queryCheck(req)) return res.status(400).send();
    const { productId, imageId } = productImageParamSchema.parse(req.params);
    const [username, password] = extractCredentials(req.headers["authorization"]);
    const user = await timedQuery(statsd, 'get_user_by_username', () =>
      prisma.users.findUnique({
        where: { username: username.toLowerCase() }
      }));
    if (!user || !(await verifyPassword(password, user.password))) return res.status(401).send();
    const existingProduct = await getProductById(statsd, prisma, productId);
    if (existingProduct?.owner_user_id !== user.id || !user.validated) return res.status(403).send();
    const productImage = await timedQuery(statsd, 'delete_product_image', () =>
      prisma.images.delete({
        where: {
          id: imageId,
          product_id: productId,
        }
      }));
    const s3Key = productImage.s3_key;
    const isDeleted = await timedS3Operation(statsd, 'delete_product_image_from_s3', () => deleteFromS3(s3Client, s3Key));
    if (!isDeleted) return res.status(500).json({ error: "Failed to delete file from S3" });
    res.status(204).send();
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error.status === 404) return res.status(404).json({ error: error.message });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    if (error.code === "P2025") return res.status(404).send({ error: "Image not found" });
    return res.status(500).send();
  }
});

app.get("/v1/product/:productId/image", async (req, res) => {
  try {
    if (payloadCheck(req) || queryCheck(req)) return res.status(400).send();
    const { productId } = productParamSchema.parse(req.params);
    await getProductById(statsd, prisma, productId);
    const productImages = await timedQuery(statsd, 'get_images_by_product_id', () =>
      prisma.images.findMany({
        where: { product_id: productId }
      }));
    res.status(200).send(productImages);
  } catch (error) {
    logger.error("Error processing request", {
      error: error.message,
      stack: error.stack,
      endpoint: req.path,
      method: req.method
    });
    if (error.status === 404) return res.status(404).json({ error: error.message });
    if (error instanceof z.ZodError) {
      const errors = JSON.parse(error.message);
      const messages = errors.map(err => err.path[0] + ':' + err.message).join(' | ');
      return res.status(400).json({ error: messages });
    }
    return res.status(500).send();
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});