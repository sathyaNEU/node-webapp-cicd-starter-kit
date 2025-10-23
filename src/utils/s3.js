import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { v4 as uuidv4 } from 'uuid';
import fs from "fs";

export async function uploadToS3(s3Client, productId, filePath, fileName, mimeType) {
    const fileContent = fs.readFileSync(filePath);
    const ext = fileName.split(".").pop(); // get file extension
    const fileKey = `uploads/products/${productId}/images/${uuidv4()}.${ext}`;
    const uploadParams = {
        Bucket: process.env.S3_BUCKET,
        Key: fileKey,
        Body: fileContent,
        ContentType: mimeType,
    };

    const command = new PutObjectCommand(uploadParams);
    await s3Client.send(command);

    // Cleanup temp file after upload
    fs.unlinkSync(filePath);

    return fileKey;
}

export async function deleteFromS3(s3Client, s3Key) {
  try {
    const command = new DeleteObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: s3Key,
    });

    await s3Client.send(command);
    return true;
  } catch (error) {
    console.log("Error deleting from S3:", error);
    return false;
  }
}
