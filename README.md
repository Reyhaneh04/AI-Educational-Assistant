# AI Educational Assistant

An AI-powered educational platform for asking questions about educational PDF documents using Large Language Models (LLMs) and Retrieval-Augmented Generation (RAG).

## 🌐 Live Demo

You can explore the interactive frontend demo here:

👉 [AI Educational Assistant - Live Demo](https://reyhaneh04.github.io/AI-Educational-Assistant/demo.html)

> Note: This is a frontend demonstration with simulated data.
> Backend services, database operations, and real authentication
> are not connected in this online demo.

## Project Overview

**Academic project title:**

Design and Implementation of an Intelligent Question Answering System for Educational Documents Based on Large Language Models and RAG Architecture.

The application enables students to upload educational documents, ask questions about their content, and generate learning materials with the help of AI.

## Features

- PDF document upload and management.
- PDF text extraction and preprocessing.
- Text chunking and metadata management.
- Multilingual text embeddings.
- Semantic and keyword-based document retrieval.
- RAG-based question answering.
- Answers with source references.
- Document summarization.
- Key point extraction.
- Multiple-choice question generation.
- Essay question generation.
- Flashcard generation.
- User registration and authentication.
- Private documents and conversation history.
- User dashboard.
- Administrator functionality.
- Background document deletion using an outbox-based worker.

## Technology Stack

### Backend

- Python
- FastAPI
- SQLAlchemy
- PostgreSQL
- Alembic
- ChromaDB
- LangChain
- Sentence Transformers
- Hugging Face
- JWT authentication
- pwdlib password hashing

### Frontend

- React
- TypeScript
- Vite
- TailAdmin React
- Tailwind CSS
- npm

## Architecture

The document question-answering workflow:

1. A user uploads a PDF document.
2. The backend extracts its text.
3. Extracted text is cleaned and normalized.
4. The content is divided into manageable chunks.
5. Embeddings are generated for the chunks.
6. Chunks and metadata are stored in ChromaDB.
7. A user submits a question.
8. The retrieval pipeline finds relevant passages.
9. The language model generates an answer using retrieved context.
10. The application returns the answer and source references.

PostgreSQL stores application records, including users, documents, conversations, messages, and document deletion jobs.

ChromaDB stores vector data used by the retrieval pipeline.

## Repository Structure

```text
AI-Educational-Assistant/
│
├── main.py
├── auth.py
├── admin.py
├── database.py
├── models.py
├── requirements.txt
├── alembic.ini
├── .env.example
├── .gitignore
│
├── migrations/
│   ├── env.py
│   └── versions/
│
├── scripts/
│   └── create_admin.py
│
├── frontend-template/
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   └── src/
│
├── evaluation_datasets/
├── evaluation_results/
├── evaluation_scripts/
│
├── document_pipeline.py
├── rag_pipeline.py
├── retriever.py
├── chunk_storage.py
├── document_deletion_worker.py
└── run_document_deletion_worker.py
```

## Requirements

Install these tools before setting up the project:

- Python
- Node.js and npm
- PostgreSQL
- Git

Use a Python version compatible with the pinned dependencies in `requirements.txt`.

An API key for the configured AI provider is also required.

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/Reyhaneh04/AI-Educational-Assistant.git
cd AI-Educational-Assistant
```

### 2. Create and activate a Python virtual environment

Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### 3. Install backend dependencies

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 4. Configure backend environment variables

Create a local environment file:

```powershell
Copy-Item .env.example .env
```

Configure these variables in `.env`:

| Variable | Description |
|---|---|
| `AUTH_SECRET_KEY` | Private secret used for JWT authentication |
| `DATABASE_URL` | PostgreSQL database connection URL |
| `ONE_X_AI_API_KEY` | API key for the configured AI provider |

Use your own secret and credentials. Never commit `.env` to version control.

### 5. Create the PostgreSQL database

Create a database named:

```text
educational_assistant
```

Set `DATABASE_URL` in `.env` to match your PostgreSQL username, password, host, port, and database name.

### 6. Apply database migrations

From the project root:

```powershell
alembic upgrade head
```

### 7. Create an administrator account

```powershell
python scripts/create_admin.py
```

Follow the interactive prompts.

The administrator password must contain at least 12 characters.

### 8. Start the backend

```powershell
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Backend:

http://127.0.0.1:8000

API documentation:

http://127.0.0.1:8000/docs

Health endpoint:

http://127.0.0.1:8000/health

### 9. Configure the frontend

Open a second terminal:

```powershell
cd frontend-template
Copy-Item .env.example .env
npm ci
```

The frontend environment variable is:

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | Backend API base URL |

The default local backend URL is `http://127.0.0.1:8000`.

### 10. Start the frontend

From `frontend-template`:

```powershell
npm run dev
```

Open the local address printed by Vite.

### 11. Build the frontend

```powershell
npm run build
```

## Document Deletion Worker

The worker processes a batch of pending document deletion jobs and then exits.

Run it from the project root:

```powershell
python run_document_deletion_worker.py
```

The default batch size is 10.

A custom batch size can be provided:

```powershell
python run_document_deletion_worker.py --batch-size 1
```

Valid batch sizes are between 1 and 100.

For recurring background processing, configure an external scheduler to invoke the runner periodically.

Worker logs are written to:

```text
logs/document_deletion_worker.log
```

## Authentication and Security

- JWT authentication uses HS256.
- Access tokens have a configured lifetime of 60 minutes.
- Passwords are stored as hashes.
- User and administrator roles are supported.
- Administrative endpoints require administrator privileges.
- Document access is restricted by ownership.
- Environment secrets must remain outside version control.

## Database Migrations

The project uses Alembic to manage database schema changes.

Apply migrations:

```powershell
alembic upgrade head
```

Check the current revision:

```powershell
alembic current
```

View migration history:

```powershell
alembic history
```

## Evaluation

The repository includes evaluation datasets, evaluation results, and scripts used to assess the document question-answering pipeline.

## Backup and Recovery

GitHub stores the source code and project documentation. It does not replace backups of runtime data.

Maintain separate backups of:

- PostgreSQL database contents.
- Uploaded PDF documents.
- ChromaDB data, or the original documents required to rebuild the vector index.
- Private environment configuration and API credentials.

Never publish private documents, database contents, API keys, or local `.env` files.

## License

No license has been specified yet. Distribution and reuse permissions should be clarified before publishing under an open-source license.

## 🎬 Project Demonstration

Explore the AI Educational Assistant through the demonstration videos below.

### 🇮🇷 Persian Demo

[▶ Watch the Persian Demonstration](docs/videos/Persian-Demo.mp4)

### 🇬🇧 English Demo

[▶ Watch the English Demonstration](docs/videos/English-Demo.mp4)

Both videos demonstrate the main features of the application:

- User Dashboard
- PDF Document Management
- AI-powered Document Question Answering
- Educational Tools
- Administration Panel
