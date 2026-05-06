from typing import List, Dict, Any
from vector_store.vector_dao import vector_dao

class Retriever:
    @staticmethod
    def get_context(file_id: str, question: str, top_k: int = 5) -> Dict[str, Any]:
        """
        Retrieves most relevant chunks and constructs a context string along with source tracking.
        """
        relevant_chunks = vector_dao.retrieve_similar_chunks(file_id, question, top_k)
        
        if not relevant_chunks:
            return {
                "context": "",
                "sources": []
            }

        context_parts = []
        sources = []
        
        for i, chunk in enumerate(relevant_chunks):
            page_info = chunk["metadata"].get("page", "")
            page_str = f" (Page {page_info})" if page_info else ""
            context_parts.append(f"[Chunk {i+1}{page_str}]:\n{chunk['content']}")
            
            # Format source for UI
            sources.append({
                "chunk_index": chunk.get("chunk_index", getattr(chunk, "chunk_index", i)),
                "content": chunk["content"][:200] + "..." if len(chunk["content"]) > 200 else chunk["content"],
                "score": round(chunk["score"], 3),
                "page": page_info,
            })
            
        return {
            "context": "\n\n".join(context_parts),
            "sources": sources
        }
