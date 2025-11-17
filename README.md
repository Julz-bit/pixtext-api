## Description
PixText is a backend service built with NestJS that extracts text from uploaded images using an efficient, event-driven pipeline.
It integrates AWS S3, BullMQ, MongoDB, and WebSockets to provide asynchronous, scalable text extraction with real-time updates to the client.

📸 Client Uploads Image ->
🌐 NestJS Uploads to S3 ->
🐂 BullMQ Queue Adds OCR Job ->
⚙️ Worker Extracts Text ->
🗄️ MongoDB Saves Result ->
📢 EventEmitter → WebSocket Gateway ->
💬 Client Receives OCR Result (live update)

## Installation

```bash
$ pnpm install
```

## Running the app

```bash
# development
$ pnpm dev
```

## Swagger

```bash
$ {APPURL}/api
```

## Test

```bash
# unit tests
$ pnpm run test

# e2e tests
$ pnpm run test:e2e
```