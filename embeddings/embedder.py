from functools import lru_cache
from langchain_openai import OpenAIEmbeddings
from typing import List
from core.config import config

class Embedder:
    def __init__(self):
        if not config.OPENAI_API_KEY or config.OPENAI_API_KEY == "your-openai-api-key-here":
            raise ValueError("OPENAI_API_KEY is not set correctly in .env.")
            
        self.embeddings_model = OpenAIEmbeddings(
            model="text-embedding-3-small",
            openai_api_key=config.OPENAI_API_KEY,
        )
        
        # Simple in-memory cache to avoid duplicate API calls
        self._cache = {}

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        """Embeds multiple documents, utilizing cache for identical text."""
        result = []
        texts_to_embed = []
        indices_to_embed = []

        # Check cache
        for i, text in enumerate(texts):
            cached = self._cache.get(text)
            if cached is not None:
                result.append(cached)
            else:
                result.append(None) # Placeholder
                texts_to_embed.append(text)
                indices_to_embed.append(i)

        # Batch embed missing texts
        if texts_to_embed:
            # Depending on length, LangChain handles batching, but we pass them down
            new_embeddings = self.embeddings_model.embed_documents(texts_to_embed)
            
            for i, emb in zip(indices_to_embed, new_embeddings):
                result[i] = emb
                # Save to cache
                self._cache[texts[i]] = emb
                
        return result

    def embed_query(self, query: str) -> List[float]:
        """Embeds a single query."""
        cached = self._cache.get(query)
        if cached is not None:
            return cached
            
        emb = self.embeddings_model.embed_query(query)
        self._cache[query] = emb
        return emb

# Singleton instance
embedder = Embedder()
