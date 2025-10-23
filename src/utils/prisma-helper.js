export async function checkConnection(prismaClient) {
  try {
    await prismaClient.$connect();
  } catch (err) {
    console.error("Database connection failed:", err);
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
      console.error("Health check insert did not return an ID");
      throw new Error("DB_UNAVAILABLE");
    }
    return inserted; // Return the result instead of recursion
  } catch (err) {
    console.error("Health check insert failed:", err);
    throw new Error("DB_UNAVAILABLE");
  }
}

export async function getProductById(prismaClient, productId) {
  const product = await prismaClient.products.findUnique({
    where: { id: productId },
  });
  if (!product) {
    const error = new Error("Product not found");
    error.status = 404;
    throw error;
  }
  return product;
}

