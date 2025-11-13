import { config } from "dotenv";
import { Worker } from "bullmq";
import sharp from "sharp";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";
import IORedis from "ioredis";
import { Readable } from "stream";

config();

const prisma = new PrismaClient();
const redis = new IORedis(process.env.REDIS_URL || "redis://localhost:6379");

// S3 Client for Vultr Object Storage
const s3Client = new S3Client({
  region: "us-east-1", // Vultr uses us-east-1 equivalent
  endpoint: process.env.VULTR_S3_ENDPOINT,
  credentials: {
    accessKeyId: process.env.VULTR_S3_KEY!,
    secretAccessKey: process.env.VULTR_S3_SECRET!,
  },
  forcePathStyle: true, // Required for Vultr
});

const bucket = process.env.S3_BUCKET!;

console.log("📦 Worker service started...");
console.log(`Using bucket: ${bucket}`);

// Image processing worker
const imageWorker = new Worker(
  "image-processing",
  async (job) => {
    const { imageId } = job.data;
    console.log(`🔄 Processing image ${imageId}`);

    try {
      // Get image from DB
      const image = await prisma.image.findUnique({
        where: { id: imageId },
      });

      if (!image || !image.pathRaw) {
        throw new Error("Image not found or no raw path");
      }

      // Download raw image from S3
      const getCommand = new GetObjectCommand({
        Bucket: bucket,
        Key: image.pathRaw,
      });

      const response = await s3Client.send(getCommand);
      const stream = response.Body as Readable;
      const chunks: Uint8Array[] = [];

      for await (const chunk of stream) {
        chunks.push(chunk);
      }

      const buffer = Buffer.concat(chunks);

      // Get image metadata
      const metadata = await sharp(buffer).metadata();

      // Generate variants
      const variants = [
        { type: "thumb", width: 300, height: 300, fit: "cover" as const },
        { type: "web", width: 1200, height: 1200, fit: "inside" as const },
        { type: "retina", width: 2400, height: 2400, fit: "inside" as const },
      ];

      const processedVariants: any[] = [];

      for (const variant of variants) {
        const processedBuffer = await sharp(buffer)
          .resize(variant.width, variant.height, {
            fit: variant.fit,
            withoutEnlargement: true,
          })
          .jpeg({ quality: 85 })
          .toBuffer();

        const key = `processed/${image.sku}/${variant.type}_${image.filename.replace(/\.[^/.]+$/, "")}.jpg`;

        // Upload processed image
        const putCommand = new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: processedBuffer,
          ContentType: "image/jpeg",
        });

        await s3Client.send(putCommand);

        processedVariants.push({
          versionType: variant.type,
          path: key,
          sizePx: variant.width,
        });
      }

      // Also create WebP version
      const webpBuffer = await sharp(buffer)
        .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();

      const webpKey = `processed/${image.sku}/web_${image.filename.replace(/\.[^/.]+$/, "")}.webp`;

      await s3Client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: webpKey,
        Body: webpBuffer,
        ContentType: "image/webp",
      }));

      processedVariants.push({
        versionType: "webp",
        path: webpKey,
        sizePx: 1200,
      });

      // Update DB
      await prisma.image.update({
        where: { id: imageId },
        data: {
          status: "processed",
          width: metadata.width,
          height: metadata.height,
          mime: metadata.format,
          pathProcessed: `processed/${image.sku}/`,
          versions: {
            create: processedVariants,
          },
        },
      });

      console.log(`✅ Processed image ${imageId} with ${processedVariants.length} variants`);
      return { success: true, variants: processedVariants.length };

    } catch (error) {
      console.error(`❌ Failed to process image ${imageId}:`, error);

      // Update status to failed
      await prisma.image.update({
        where: { id: imageId },
        data: { status: "failed" },
      });

      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 2, // Process 2 images simultaneously
  }
);

// Worker event handlers
imageWorker.on("completed", (job) => {
  console.log(`✅ Job ${job.id} completed`);
});

imageWorker.on("failed", (job, err) => {
  console.error(`❌ Job ${job?.id} failed:`, err.message);
});

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down worker...");
  await imageWorker.close();
  await prisma.$disconnect();
  await redis.disconnect();
  process.exit(0);
});

console.log("🎯 Image processing worker ready");
