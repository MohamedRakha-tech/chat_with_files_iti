from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from core.config import config
from rag.generator import Generator

router = APIRouter()

class ChatRequest(BaseModel):
    file_id: str
    question: str
    model: str = "gpt-4o-mini"
    top_k: int = 5
    temperature: float = 0.3
    max_tokens: int = 1000

@router.get("/models")
async def list_models():
    """Return available LLM models."""
    models = []
    for model_id, cfg in config.AVAILABLE_MODELS.items():
        models.append({
            "id": model_id,
            **cfg,
        })
    return {"models": models}

@router.get("/strategies")
async def list_strategies():
    """Return available chunking strategies."""
    strategies = [
        {"id": key, "description": value}
        for key, value in config.CHUNK_STRATEGIES.items()
    ]
    return {"strategies": strategies}

@router.post("/stream")
async def chat_stream(request: ChatRequest):
    """
    RAG chat endpoint using Server-Sent Events (SSE) to stream the LLM response.
    """
    try:
        generator = Generator.chat_stream(
            file_id=request.file_id,
            question=request.question,
            model_id=request.model,
            temperature=request.temperature,
            max_tokens=request.max_tokens,
            top_k=request.top_k,
        )
        return StreamingResponse(generator, media_type="text/event-stream")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")
