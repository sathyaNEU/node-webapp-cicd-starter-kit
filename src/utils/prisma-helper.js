import { timedQuery } from "./custom-helper.js";

export async function checkConnection(prismaClient) {
  try {
    await prismaClient.$connect();
  } catch (err) {
    throw new Error("DB_UNAVAILABLE");
  }
}

export async function insertHealthCheck(prismaClient) {
  try {
    const inserted = await prismaClient.health_checks.create({
      data: {}, 
    });
    console.log("insert response", inserted);
    if (!inserted?.id) {
      throw new Error("DB_UNAVAILABLE");
    }
    return inserted; // Return the result instead of recursion
  } catch (err) {
    throw new Error("DB_UNAVAILABLE");
  }
}

export async function getProductById(statsd, prismaClient, productId) {
  const product = await timedQuery(statsd, 'get_product_by_id', () =>
  prismaClient.products.findUnique({
    where: { id: productId },
  }));
  if (!product) {
    const error = new Error("Product not found");
    error.status = 404;
    throw error;
  }
  return product;
}

