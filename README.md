# WhatsApp AI Agent with Memory & Task Management

A production-ready WhatsApp AI Agent built on Node.js and Express.js that securely stores user context, answers questions using historical conversation memory, manages tasks, and sends scheduled due reminders. It features a modular provider abstraction layer supporting OpenAI, Gemini, and Claude models.

---

## Features

1. **Context-Aware Memory System**: Automatically extracts project requirements, deadlines, notes, and preferences using structured AI JSON formatting and stores them in PostgreSQL. It recalls these memories to ground chat responses contextually.
2. **Command Interceptors**: Exposes instant command routing for `/task <description> [by date]` and `/todo` queries, bypassing conversational LLM costs.
3. **Natural Date Parser**: Automatically resolves expressions like "tomorrow", "Friday", or "20 June" into native Date instances.
4. **Scheduled Reminders**: Periodically checks the database for pending tasks due in the next 24 hours, aggregates them per user, and triggers WhatsApp notifications via Redis and BullMQ.
5. **AI Provider Abstraction**: Switch dynamically between **OpenAI**, **Gemini**, or **Claude** using environment configuration variables without making code changes.
6. **Multi-User Isolation**: Automatically isolates user data based on their WhatsApp Phone ID (`wa_id`), maintaining security boundaries.
7. **Production Features**: Configured with Winston structured logging, Morgan request tracing, Zod environment schemas, rate-limiting, and graceful server shutdowns.

---

## Tech Stack
* **Runtime**: Node.js (v18+)
* **Framework**: Express.js (v5.x)
* **ORM**: Prisma (v5.22.0)
* **Database**: PostgreSQL (v15+)
* **Queues**: BullMQ & Redis (backing store)
* **AI SDKs**: `@google/genai` (Gemini 3.5), `openai` (GPT-4o), `@anthropic-ai/sdk` (Claude 3.5)

---

## Prerequisites
* **Node.js** (v18.x or v20.x)
* **PostgreSQL** & **Redis** (native or via Docker)
* **Docker** & **Docker Compose** (optional)

---

## Getting Started

### 1. Clone & Install Dependencies
Navigate to your project directory and run:
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Open `.env` and fill in your configurations:
```env
PORT=3000
NODE_ENV=development

# Database Settings
DATABASE_URL=postgresql://postgres:password@localhost:5432/whatsapp_agent?schema=public

# WhatsApp Cloud API Webhook Details
WHATSAPP_VERIFY_TOKEN=mock_verify_token_123
WHATSAPP_ACCESS_TOKEN=mock_access_token_abc
WHATSAPP_PHONE_NUMBER_ID=mock_phone_number_id_999
WHATSAPP_API_VERSION=v20.0

# Selected AI Provider (openai, gemini, claude)
AI_PROVIDER=gemini
OPENAI_API_KEY=your_openai_api_key
GEMINI_API_KEY=your_gemini_api_key
CLAUDE_API_KEY=your_claude_api_key

# Redis Settings
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
```
*Note: If you use the default `mock_access_token_abc`, the app will run in offline mode, bypassing network requests to Meta and printing WhatsApp reply payloads to your logs.*

### 3. Spin up Backing Services (Docker)
If you don't have local Postgres/Redis installations, launch them using Docker Compose:
```bash
docker compose up -d postgres redis
```

### 4. Push Database Schema
Initialize tables (`users`, `messages`, `tasks`, `memories`) in PostgreSQL:
```bash
npx prisma db push
```

### 5. Start Development Server
```bash
npm run dev
```
You should see output indicating services are online:
```text
[INFO]: Verifying database connection...
[INFO]: PostgreSQL connection verified successfully.
[INFO]: 🚀 Server is running on port 3000 in [development] mode
```

---

## Testing & Verification

### Webhook & Command Tests (In-Memory)
Verify that webhook endpoints, Zod schema validation, controllers, and command parsers work correctly:
```bash
node src/utils/test-webhook.js
```
*Runs 6 mock test cases verifying token handshakes, chat histories, `/task` insertions, and `/todo` queries.*

### Queue Scheduler & Reminder Tests
Confirm that the BullMQ worker scans PostgreSQL for due tasks, groups alerts, and schedules notification triggers:
```bash
npm run test:reminder
```

---

## Interacting with the Bot (Manual Testing via Postman)
Make a POST request to `http://localhost:3000/api/webhook/whatsapp` (JSON Body):

1. **Add Task**: Send message `"/task Complete review by tomorrow"`
   * *Response:* `✅ Task added: "Complete review" (due: Jun 10).`
2. **List Tasks**: Send message `"/todo"`
   * *Response:* Bulleted list of outstanding tasks.
3. **Teach Context**: Send message `"Remember my deadline is 20 June"`
   * *Response:* Conversational acknowledgement. Facts are saved in the database.
4. **Ask Context**: Send message `"What is my deadline?"`
   * *Response:* AI answers using stored database memories.

---

## Docker Deployment
To build and run the entire application bundle (Node App, Redis, PostgreSQL) in a production container network:
```bash
# Start all containers
docker compose up -d

# Check running status
docker compose ps
```
The application will automatically bind port `3000` to the host machine.
