import numpy as np
from datetime import datetime
from typing import List, Dict, Any
from langchain_core.documents import Document

from .mongo_db import db_conn
from embeddings.embedder import embedder

def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    """Compute cosine similarity between two vectors."""
    a = np.array(vec_a)
    b = np.array(vec_b)
    dot = np.dot(a, b)
    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(dot / (norm_a * norm_b))

class VectorDAO:
    def __init__(self):
        self.files_col = db_conn.db["files"]
        self.chunks_col = db_conn.db["chunks"]
        
        # Performance: Index fields for O(1) lookups instead of full collection scans
        self.chunks_col.create_index("file_id")
        self.files_col.create_index("id", unique=True)

    # ------------------
    # Storage
    # ------------------
    
    def store_file_metadata(self, file_meta: dict) -> None:
        """Stores or updates file metadata."""
        file_meta["created_at"] = datetime.utcnow()
        self.files_col.update_one(
            {"id": file_meta["id"]},
            {"$set": file_meta},
            upsert=True
        )

    def store_chunks(self, file_id: str, chunks: List[Document]) -> int:
        """Embeds and bulk inserts chunks for a file."""
        texts = [chunk.page_content for chunk in chunks]
        
        # Use our caching embedder
        all_embeddings = embedder.embed_documents(texts)
        
        mongo_docs = []
        for i, chunk in enumerate(chunks):
            # Ensure float shapes are clean python lists before mongo insertion
            embedding_list = [float(val) for val in all_embeddings[i]]
            
            mongo_docs.append({
                "file_id": file_id,
                "chunk_index": i,
                "content": chunk.page_content,
                "embedding": embedding_list,
                "metadata": {
                    "source": chunk.metadata.get("source", ""),
                    "page": str(chunk.metadata.get("page", "")),
                },
                "created_at": datetime.utcnow(),
            })

        if mongo_docs:
            self.chunks_col.insert_many(mongo_docs)

        return len(mongo_docs)

    # ------------------
    # Retrieval
    # ------------------

    def retrieve_similar_chunks(self, file_id: str, query: str, top_k: int = 5) -> List[Dict[str, Any]]:
        """
        Retrieves the top_k most similar chunks using fast Vectorized computations.
        """
        query_embedding = embedder.embed_query(query)
        q_vec = np.array(query_embedding, dtype=np.float64)
        q_norm = np.linalg.norm(q_vec)
        
        if q_norm == 0:
            return []

        # O(1) fast fetch because of 'file_id' index
        file_chunks = list(self.chunks_col.find({"file_id": file_id}))
        if not file_chunks:
            return []

        # Vectorized Matrix Multiplication (EXTREMELY FAST)
        # Stack all embeddings into an N x Dimensions matrix
        embeddings_matrix = np.stack([chunk["embedding"] for chunk in file_chunks])
        
        # Calculate dot products of all chunks simultaneously
        dot_products = embeddings_matrix.dot(q_vec)
        
        # Calculate norms of all embeddings
        norms = np.linalg.norm(embeddings_matrix, axis=1)
        
        # Cosine similarity for all elements: dot / (|A| * |B|)
        # Add 1e-10 to prevent division by zero
        scores = dot_products / (norms * q_norm + 1e-10)
        
        # Attach scores and keep top_k
        scored_chunks = []
        for i, chunk in enumerate(file_chunks):
            scored_chunks.append({
                "content": chunk["content"],
                "metadata": chunk.get("metadata", {}),
                "score": float(scores[i]),
                "chunk_index": chunk["chunk_index"],
            })

        # Sort descending and take top_k
        scored_chunks.sort(key=lambda x: x["score"], reverse=True)
        return scored_chunks[:top_k]

    # ------------------
    # Management
    # ------------------

    def get_all_files(self) -> List[Dict]:
        """Gets all files metadata."""
        return list(self.files_col.find({}, {"_id": 0, "created_at": 0}).sort("filename", 1))

    def get_file_info(self, file_id: str) -> Dict:
        """Gets specific file metadata."""
        return self.files_col.find_one({"id": file_id}, {"_id": 0})

    def delete_file_data(self, file_id: str) -> None:
        """Deletes chunks and metadata for a file."""
        self.chunks_col.delete_many({"file_id": file_id})
        self.files_col.delete_one({"id": file_id})

    def delete_file_chunks(self, file_id: str) -> None:
        """Deletes only chunks for a file (useful for re-indexing)."""
        self.chunks_col.delete_many({"file_id": file_id})

    def get_file_chunks_raw(self, file_id: str) -> List[Dict]:
        """Gets all chunks (without embeddings) for UI viewing."""
        chunks = list(
            self.chunks_col.find(
                {"file_id": file_id},
                {"embedding": 0, "_id": 0}
            ).sort("chunk_index", 1)
        )
        
        return [{
            "content": c["content"],
            "metadata": c.get("metadata", {}),
            "index": c["chunk_index"]
        } for c in chunks]

# Singleton accessor
vector_dao = VectorDAO()
