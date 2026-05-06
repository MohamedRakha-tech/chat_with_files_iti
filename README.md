# Chat With Files

Chat With Files is a FastAPI-based RAG application that lets you upload documents, chunk and embed them, store the vectors in MongoDB, and ask questions through a browser UI.

## Features

- Upload documents from the browser
- Supports PDF, TXT, CSV, Markdown, and DOCX files
- Configurable chunking strategies: recursive, fixed-size, and overlapping
- Vector retrieval backed by MongoDB
- Streaming chat responses with OpenAI or Gemini models
- Built-in file list, re-index, delete, and chunk inspection actions

## Tech Stack

- FastAPI
- MongoDB with vector embeddings stored in collections
- LangChain ecosystem
- OpenAI and Google Gemini model support
- Vanilla HTML, CSS, and JavaScript frontend

## Project Layout

- `api/` - FastAPI routes and app entry point
- `core/` - runtime configuration and environment loading
- `embeddings/` - embedding helper layer
- `ingestion/` - loaders, cleaning, and chunking
- `rag/` - retrieval and generation logic
- `ui/static/` - browser UI
- `vector_store/` - MongoDB data access layer
- `uploads/` - local uploaded files

## Requirements

- Python 3.10 or newer
- MongoDB running locally or remotely
- An OpenAI API key or a Gemini API key, depending on the model you select

## Setup

1. Create and activate a virtual environment.
2. Install dependencies:

```bash
pip install -r requirements.txt
```

3. Create a `.env` file in this folder and add your configuration:

```env
OPENAI_API_KEY=your_openai_key
GEMINI_API_KEY=your_gemini_key
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB=filechat_ai
```

The app will create the `uploads/` and `ui/static/` directories if they do not already exist.

## Run

Start the API from the project root:

```bash
uvicorn api.main:app --reload
```

Then open the app in your browser:

```text
http://127.0.0.1:8000
```

## How It Works

1. Upload a supported document.
2. The backend loads and chunks the file.
3. Chunk embeddings are generated and stored in MongoDB.
4. Ask questions about the selected file from the UI.
5. The chat endpoint streams answers back to the browser.

## API Endpoints

- `GET /` - serves the web UI
- `GET /api/files` - list uploaded files
- `POST /api/upload` - upload and index a file
- `POST /api/reindex/{file_id}` - re-index an existing file
- `DELETE /api/files/{file_id}` - delete a file and its data
- `GET /api/chunks/{file_id}` - inspect stored chunks
- `GET /api/chat/models` - list supported models
- `GET /api/chat/strategies` - list chunking strategies
- `POST /api/chat/stream` - stream a RAG chat response

## Notes

- Uploaded files and vector data are local development artifacts and should not be committed.
- The frontend is served directly from `ui/static/`, so there is no separate build step.
- If you want to publish the repository, make sure your MongoDB instance and API keys are set before deploying.