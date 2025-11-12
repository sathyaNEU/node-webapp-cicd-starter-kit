import validator from "validator";
import bcrypt from "bcrypt";
import { z } from "zod";

const textWithSpecialChars = /^[\x20-\x7E\s]*$/; // Printable ASCII + whitespace

export const userParamSchema = z.object({
  userId: z.string().transform((val) => parseInt(val, 10)).pipe(z.number().int().min(0))
}).strict();

export const productParamSchema = z.object({
  productId: z.string().transform((val) => parseInt(val, 10)).pipe(z.number().int().min(0))
}).strict();

export const productImageParamSchema = z.object({
  productId: z.string().transform((val) => parseInt(val, 10)).pipe(z.number().int().min(0)),
  imageId: z.string().transform((val) => parseInt(val, 10)).pipe(z.number().int().min(0)),
}).strict();

export const userAccountValidateQuerySchema = z.object({
  username: z.string(),
  token: z.string()
}).strict();

export const usernameQuerySchema = z.object({
  username: z.string()
}).strict();

export const productPostSchema = z.object({
  name: z.string().trim().toLowerCase().regex(/^[a-zA-Z0-9\s]+$/), // Keep restrictive for names
  description: z.string().trim().toLowerCase().regex(textWithSpecialChars),
  sku: z.string().trim().toLowerCase().regex(textWithSpecialChars),
  manufacturer: z.string().trim().toLowerCase().regex(textWithSpecialChars),
  quantity: z.number().int().min(0).max(100)
}).strict();

export const productPutSchema = z.object({
  name: z.string().trim().toLowerCase().regex(/^[a-zA-Z0-9\s]+$/),
  description: z.string().trim().toLowerCase().regex(textWithSpecialChars),
  sku: z.string().trim().toLowerCase().regex(textWithSpecialChars),
  manufacturer: z.string().trim().toLowerCase().regex(textWithSpecialChars),
  quantity: z.number().int().min(0).max(100)
}).strict();

export const productPatchSchema = z.object({
  name: z.string().trim().toLowerCase().regex(/^[a-zA-Z0-9\s]+$/).optional(),
  description: z.string().trim().toLowerCase().regex(textWithSpecialChars).optional(),
  sku: z.string().trim().toLowerCase().regex(textWithSpecialChars).optional(),
  manufacturer: z.string().trim().toLowerCase().regex(textWithSpecialChars).optional(),
  quantity: z.number().int().min(0).max(100).optional()
}).refine(data => Object.keys(data).length > 0, {
  message: "At least one field is required"
}).strict();

export const userPostSchema = z.object({
  first_name: z.string().trim().toLowerCase().regex(/^[a-zA-Z]+$/),
  last_name: z.string().trim().toLowerCase().regex(/^[a-zA-Z]+$/),
  username: z.string().email().toLowerCase(),
  password: z.string().refine(isValidPassword, {
    message: "Password does not meet requirements"
  })
}).strict();

export const userPutSchema = z.object({
  first_name: z.string().trim().toLowerCase().regex(/^[a-zA-Z]+$/),
  last_name: z.string().trim().toLowerCase().regex(/^[a-zA-Z]+$/),
  password: z.string().trim()
    .min(6)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
      message: "Password must contain at least 1 lowercase, 1 uppercase, 1 number, and 1 symbol"
    })
}).strict();

export const userPatchSchema = z.object({
  username: z.string().email().toLowerCase(),
}).refine(data => Object.keys(data).length > 0, {
  message: "At least one field is required"
}).strict();

export async function hashPassword(password) {
  const rounds = 10;
  const hash = await bcrypt.hash(password, rounds);
  return hash;
}

export async function verifyPassword(password, hash) {
  return await bcrypt.compare(password, hash);
}

export function isValidAlpha(name) {
  name = name || '';
  return validator.isAlpha(name.replace(/[\s'-]/g, ""), "en-US") &&
    name?.length >= 2 &&
    name?.length <= 50;
}

export function isValidAlphanumeric(name) {
  name = name || '';
  return validator.isAlphanumeric(name.replace(/[\s'-]/g, ""), "en-US") &&
    name?.length >= 2 &&
    name?.length <= 50;
}

export function isValidPassword(password) {
  password = password || '';
  return validator.isStrongPassword((password || ''), {
    minLength: 6,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
  });
}

export function extractCredentials(authHeader) {
  const base64Credentials = authHeader.split(" ")[1];
  return Buffer.from(base64Credentials, "base64").toString("utf-8").split(":")
}

export function headerCheck(req) {
  const authHeader = req.headers["authorization"];
  if (!authHeader || !authHeader.startsWith("Basic ")) {
    return false;
  }
  return true;
}

export function payloadCheck(req) {
  if (req.body && Object.keys(req.body).length > 0) {
    return true;
  }
  return false;
}

export function queryCheck(req) {
  if (req.query && Object.keys(req.query).length > 0) {
    return true;
  }
  return false;
}

export async function timedQuery(statsd, label, fn) {
  const start = Date.now();
  const result = await fn();
  const duration = Date.now() - start;
  statsd.timing(`webapp.db.${label}.time`, duration);
  return result;
}

export async function timedS3Operation(statsd, label, fn) {
  const start = Date.now();
  const result = await fn();
  const duration = Date.now() - start;
  statsd.timing(`webapp.s3.${label}.time`, duration);
  return result;
}
