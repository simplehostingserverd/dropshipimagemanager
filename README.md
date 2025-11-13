# Dropship Image Manager

A microservices-based application for managing and optimizing product images from CJ Dropshipping for Shopify stores.

## Architecture

- **API Service**: Express.js backend with Prisma ORM, PostgreSQL database
- **Worker Service**: BullMQ job queue with Sharp image processing, S3 storage
- **Web Service**: Next.js 15 frontend with Tailwind CSS
- **Infrastructure**: Docker, Vultr VPS, Vultr Object Storage, Terraform

## Features

- Automatic ingestion of CJ Dropshipping product images
- Image optimization and variant generation (thumb, web, retina, WebP)
- Searchable product gallery with approval workflow
- Shopify integration for syncing approved images
- Docker-based deployment with local development setup

## Quick Start

### Prerequisites

- Node.js 18+
- Docker & Docker Compose
- Vultr account (for S3-compatible storage)

### Local Development

1. **Clone and setup environment:**
   ```bash
   git clone <repo-url>
   cd dropship-image-manager
   cp .env.example .env
   # Edit .env with your Vultr credentials
   ```

2. **Start services:**
   ```bash
   cd infra/terraform
   docker-compose up --build
   ```

3. **Setup database:**
   ```bash
   cd services/api
   npm install
   npx prisma migrate dev
   npx prisma generate
   ```

4. **Access the application:**
   - Web UI: http://localhost:3000
   - API: http://localhost:4000

### Testing the Pipeline

1. **Ingest a test product:**
   ```bash
   curl -X POST http://localhost:4000/api/ingest/cj/fetch \
     -H "Content-Type: application/json" \
     -d '{"productId": "test123"}'
   ```

2. **View in gallery:**
   Open http://localhost:3000 to see processed images

## Environment Variables

See `.env.example` for required configuration:

- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis connection string
- `VULTR_S3_*`: Vultr Object Storage credentials
- `SHOPIFY_*`: Shopify API credentials (for sync feature)

## Project Structure

```
├── services/
│   ├── api/          # Express API server
│   ├── worker/       # Image processing worker
│   └── web/          # Next.js frontend
├── infra/
│   ├── terraform/    # Infrastructure as code
│   └── docker-compose.yml
├── shared/           # Common types and utilities
└── scripts/          # Helper scripts
```

## Deployment

See `infra/terraform/README.md` for Vultr deployment instructions.

## Contributing

1. Follow the established architecture patterns
2. Add tests for new features
3. Update documentation
4. Use conventional commits
