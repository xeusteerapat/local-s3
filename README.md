# Local S3

A lightweight, local S3-compatible service built with Node.js, TypeScript, and Fastify. Perfect for development and testing without AWS dependencies.

## Features

- ✅ S3-compatible API
- ✅ Bucket operations (create, list, delete)
- ✅ Object operations (put, get, delete, list)
- ✅ File system storage
- ✅ Docker support
- ✅ TypeScript support

## Quick Start

### Using Docker

```bash
docker-compose up
```

### Using pnpm

```bash
# Install dependencies
pnpm install

# Development mode
pnpm dev

# Production build
pnpm build
pnpm start
```

## API Usage

### Buckets

#### Create Bucket
```bash
curl -X PUT http://localhost:3000/my-bucket
```

#### List Buckets
```bash
curl http://localhost:3000/
```

#### Delete Bucket
```bash
curl -X DELETE http://localhost:3000/my-bucket
```

### Objects

#### Upload Object
```bash
curl -X PUT http://localhost:3000/my-bucket/my-file.txt \
  -H "Content-Type: text/plain" \
  -d "Hello, World!"
```

#### Download Object
```bash
curl http://localhost:3000/my-bucket/my-file.txt
```

#### List Objects
```bash
curl http://localhost:3000/my-bucket
```

#### Delete Object
```bash
curl -X DELETE http://localhost:3000/my-bucket/my-file.txt
```

## Configuration

- **Port**: 3000 (configurable via `PORT` env var)
- **Host**: 0.0.0.0 (configurable via `HOST` env var)
- **Data Directory**: `./data` (Docker volume mounted)

## AWS CLI Compatibility

Configure AWS CLI to use your local S3:

```bash
aws configure --profile local-s3
# AWS Access Key ID: test
# AWS Secret Access Key: test
# Default region name: us-east-1
# Default output format: json

aws --profile local-s3 --endpoint-url http://localhost:3000 s3 ls
```

## Development

```bash
# Install dependencies
pnpm install

# Run in development mode with hot reload
pnpm dev

# Run linting
pnpm lint

# Run type checking
pnpm typecheck
```

## Docker

Build and run with Docker:

```bash
# Build image
docker build -t local-s3 .

# Run container
docker run -p 3000:3000 -v $(pwd)/data:/app/data local-s3
```

## License

MIT