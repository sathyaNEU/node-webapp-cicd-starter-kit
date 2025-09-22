import validator from "validator";

export function isValidAlpha(name) {
  return validator.isAlpha(name?.replace(/[\s'-]/g, ""), "en-US") &&
         name?.length >= 2 &&
         name?.length <= 50;
}

export function isValidAlphanumeric(name) {
  return validator.isAlphanumeric(name?.replace(/[\s'-]/g, ""), "en-US") &&
         name?.length >= 2 &&
         name?.length <= 50;
}

export function isValidPassword(password) {
  return validator.isStrongPassword(password, {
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