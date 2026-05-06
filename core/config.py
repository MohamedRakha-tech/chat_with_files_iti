import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

class Config:
    # Paths
    BASE_DIR = Path(__file__).resolve().parent.parent
    UPLOADS_DIR = BASE_DIR / "uploads"
    UI_DIR = BASE_DIR / "ui"
    STATIC_DIR = UI_DIR / "static"

    # API Keys
    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

    # MongoDB
    MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    MONGODB_DB = os.getenv("MONGODB_DB", "filechat_ai")

    # Available Models
    AVAILABLE_MODELS = {
        "gpt-4o": {"name": "GPT-4o", "provider": "openai", "description": "Most capable OpenAI model", "icon": "🟢"},
        "gpt-4o-mini": {"name": "GPT-4o Mini", "provider": "openai", "description": "Fast & affordable GPT-4o", "icon": "🟢"},
        "gpt-4-turbo": {"name": "GPT-4 Turbo", "provider": "openai", "description": "GPT-4 with vision & speed", "icon": "🟢"},
        "gpt-4": {"name": "GPT-4", "provider": "openai", "description": "Advanced reasoning model", "icon": "🟢"},
        "gpt-3.5-turbo": {"name": "GPT-3.5 Turbo", "provider": "openai", "description": "Fast & efficient", "icon": "🟢"},
        "gemini-2.0-flash": {"name": "Gemini 2.0 Flash", "provider": "google", "description": "Latest fast Gemini model", "icon": "🔵"},
        "gemini-1.5-pro": {"name": "Gemini 1.5 Pro", "provider": "google", "description": "Advanced Gemini model", "icon": "🔵"},
        "gemini-1.5-flash": {"name": "Gemini 1.5 Flash", "provider": "google", "description": "Fast Gemini model", "icon": "🔵"},
    }

    CHUNK_STRATEGIES = {
        "fixed": "Fixed-size chunks with no overlap",
        "overlapping": "Fixed-size chunks with configurable overlap",
        "recursive": "Smart recursive splitting (recommended)",
    }

    # Ensure directories exist
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    STATIC_DIR.mkdir(parents=True, exist_ok=True)

config = Config()
