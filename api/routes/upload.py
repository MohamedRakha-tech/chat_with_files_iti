import os
import uuid
import hashlib
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from core.config import config
from ingestion.document_loader import DocumentLoader
from ingestion.chunker import Chunker
from vector_store.vector_dao import vector_dao

router = APIRouter()

@router.get("/files")
async def list_files():
    """List all uploaded files with metadata."""
    files = vector_dao.get_all_files()
    return {"files": files}

@router.delete("/files/{file_id}")
async def remove_file(file_id: str):
    """Delete a file and its vector embeddings."""
    file_info = vector_dao.get_file_info(file_id)
    if not file_info:
        raise HTTPException(status_code=404, detail="File not found")
        
    try:
        os.remove(file_info["file_path"])
    except OSError:
        pass
        
    vector_dao.delete_file_data(file_id)
    return {"success": True, "message": "File deleted successfully"}

@router.get("/chunks/{file_id}")
async def view_chunks(file_id: str):
    """View all chunks for a specific file (debugging/transparency)."""
    chunks = vector_dao.get_file_chunks_raw(file_id)
    if not chunks:
        raise HTTPException(status_code=404, detail="No chunks found for this file")
    return {"file_id": file_id, "total_chunks": len(chunks), "chunks": chunks}

@router.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    strategy: str = Form("recursive"),
    chunk_size: int = Form(1000),
    chunk_overlap: int = Form(200),
):
    """Upload a file, parse it, chunk it, embed it, and store in MongoDB."""
    
    # 1. Validation
    allowed_extensions = {".pdf", ".txt", ".csv", ".md", ".docx"}
    ext = Path(file.filename).suffix.lower()
    if ext not in allowed_extensions:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")

    if strategy not in config.CHUNK_STRATEGIES:
        raise HTTPException(status_code=400, detail=f"Unknown strategy: {strategy}")

    file_path = config.UPLOADS_DIR / file.filename
    try:
        with open(file_path, "wb") as buffer:
            content = await file.read()
            buffer.write(content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")

    file_id = hashlib.md5(f"{file.filename}_{uuid.uuid4()}".encode()).hexdigest()[:12]

    # 2. Pipeline Execution
    try:
        docs = DocumentLoader.load(str(file_path))
        total_text = " ".join([d.page_content for d in docs])
        
        chunks = Chunker.split_documents(docs, strategy, chunk_size, chunk_overlap)
        
        num_stored = vector_dao.store_chunks(file_id, chunks)

        file_meta = {
            "id": file_id,
            "filename": file.filename,
            "file_path": str(file_path),
            "file_size": os.path.getsize(file_path),
            "num_pages": len(docs),
            "num_chunks": num_stored,
            "chunk_strategy": strategy,
            "chunk_size": chunk_size,
            "chunk_overlap": chunk_overlap,
            "total_chars": len(total_text),
        }
        
        vector_dao.store_file_metadata(file_meta)

        return {
            "success": True,
            "message": f"File processed successfully! Created {num_stored} chunks.",
            "file": file_meta,
        }
    except Exception as e:
        try:
            os.remove(file_path)
            vector_dao.delete_file_data(file_id)
        except OSError:
            pass
        raise HTTPException(status_code=500, detail=f"Processing failed: {str(e)}")

@router.post("/reindex/{file_id}")
async def reindex_file(
    file_id: str,
    strategy: str = Form("recursive"),
    chunk_size: int = Form(1000),
    chunk_overlap: int = Form(200),
):
    """Re-process an existing file with new chunking settings."""
    file_info = vector_dao.get_file_info(file_id)
    if not file_info:
        raise HTTPException(status_code=404, detail="File not found")

    file_path = file_info["file_path"]
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Original file missing from disk")

    try:
        # Delete old chunks
        vector_dao.delete_file_chunks(file_id)
        
        # Reprocess
        docs = DocumentLoader.load(file_path)
        chunks = Chunker.split_documents(docs, strategy, chunk_size, chunk_overlap)
        num_stored = vector_dao.store_chunks(file_id, chunks)
        
        # Update metadata
        file_info["chunk_strategy"] = strategy
        file_info["chunk_size"] = chunk_size
        file_info["chunk_overlap"] = chunk_overlap
        file_info["num_chunks"] = num_stored
        vector_dao.store_file_metadata(file_info)

        return {
            "success": True,
            "message": f"File re-indexed successfully! Created {num_stored} new chunks.",
            "file": file_info,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Re-indexing failed: {str(e)}")
