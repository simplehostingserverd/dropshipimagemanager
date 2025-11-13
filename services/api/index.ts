import express from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "dotenv";
import { PrismaClient } from "@prisma/client";
import { Queue } from "bullmq";
import IORedis from "ioredis";

config();

const app = express();
const port = process.env.PORT || 4000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Database
export const prisma = new PrismaClient();

// Redis/Queue
const redis = new IORedis(process.env.REDIS_URL || "redis://localhost:6379");
export const imageQueue = new Queue("image-processing", { connection: redis });

// Routes
app.get("/", (req, res) => res.json({ message: "Dropship Image Manager API", version: "1.0.0" }));

// Products
app.get("/api/products", async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where = search ? {
      OR: [
        { sku: { contains: search as string, mode: 'insensitive' } },
        { title: { contains: search as string, mode: 'insensitive' } }
      ]
    } : {};

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          images: {
            include: { versions: true }
          },
          _count: { select: { images: true } }
        },
        skip,
        take: Number(limit),
        orderBy: { createdAt: 'desc' }
      }),
      prisma.product.count({ where })
    ]);

    res.json({ products, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (error) {
    console.error("Error fetching products:", error);
    res.status(500).json({ error: "Failed to fetch products" });
  }
});

app.get("/api/products/:id", async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: {
        images: {
          include: { versions: true }
        }
      }
    });

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    res.json(product);
  } catch (error) {
    console.error("Error fetching product:", error);
    res.status(500).json({ error: "Failed to fetch product" });
  }
});

// CJ Ingestion
app.post("/api/ingest/cj/fetch", async (req, res) => {
  try {
    const { productId } = req.body;

    if (!productId) {
      return res.status(400).json({ error: "productId is required" });
    }

    // TODO: Implement CJ API call
    // For now, create a placeholder product
    const product = await prisma.product.upsert({
      where: { sku: `CJ-${productId}` },
      update: { lastIngestedAt: new Date() },
      create: {
        sku: `CJ-${productId}`,
        title: `Product ${productId}`,
        cjId: productId,
        lastIngestedAt: new Date()
      }
    });

    // TODO: Download and enqueue images

    res.json({ message: "Ingestion started", product });
  } catch (error) {
    console.error("Error ingesting product:", error);
    res.status(500).json({ error: "Failed to ingest product" });
  }
});

// Image processing trigger
app.post("/api/images/:id/process", async (req, res) => {
  try {
    const image = await prisma.image.findUnique({
      where: { id: req.params.id }
    });

    if (!image) {
      return res.status(404).json({ error: "Image not found" });
    }

    await imageQueue.add("process-image", { imageId: image.id });

    res.json({ message: "Image processing queued" });
  } catch (error) {
    console.error("Error queuing image processing:", error);
    res.status(500).json({ error: "Failed to queue image processing" });
  }
});

// Health check
app.get("/health", (req, res) => res.json({ status: "ok" }));

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully");
  await prisma.$disconnect();
  await redis.disconnect();
  process.exit(0);
});

app.listen(port, () => {
  console.log(`✅ API running on port ${port}`);
  console.log(`📊 Database: ${process.env.DATABASE_URL ? "Connected" : "Not configured"}`);
  console.log(`🔄 Redis: ${process.env.REDIS_URL || "redis://localhost:6379"}`);
});
