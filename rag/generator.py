import os
import json
from typing import AsyncGenerator

from langchain_openai import ChatOpenAI
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from langchain_core.messages import HumanMessage

from core.config import config
from rag.retriever import Retriever

RAG_PROMPT_TEMPLATE = """You are an intelligent assistant that answers questions based on the provided document context.
Use the following pieces of retrieved context to answer the question. If you don't know the answer based on the context,
say that you don't find relevant information in the document, but try to be as helpful as possible.

Always reference which parts of the document your answer comes from when possible.

Context from the document:
---
{context}
---

Question: {question}

Answer:"""

class Generator:
    @staticmethod
    def get_llm(model_id: str, temperature: float = 0.3, max_tokens: int = 1000):
        """Instantiates the specific LLM with settings."""
        model_config = config.AVAILABLE_MODELS.get(model_id)
        if not model_config:
            raise ValueError(f"Unknown model: {model_id}")

        if model_config["provider"] == "openai":
            if not config.OPENAI_API_KEY or config.OPENAI_API_KEY == "your-openai-api-key-here":
                raise ValueError("OPENAI_API_KEY is not set.")
            return ChatOpenAI(
                model=model_id,
                temperature=temperature,
                max_tokens=max_tokens,
                openai_api_key=config.OPENAI_API_KEY,
                streaming=True,
            )
        elif model_config["provider"] == "google":
            if not config.GEMINI_API_KEY:
                raise ValueError("GEMINI_API_KEY is not set.")
            return ChatGoogleGenerativeAI(
                model=model_id,
                temperature=temperature,
                max_tokens=max_tokens,
                google_api_key=config.GEMINI_API_KEY,
                streaming=True,
            )
        else:
            raise ValueError(f"Unknown provider: {model_config['provider']}")

    @staticmethod
    async def chat_stream(
        file_id: str,
        question: str,
        model_id: str = "gpt-4o-mini",
        temperature: float = 0.3,
        max_tokens: int = 1000,
        top_k: int = 5,
    ) -> AsyncGenerator[str, None]:
        """
        Retrieves context and streams the LLM response.
        Yields JSON fragments representing the SSE stream.
        """
        # 1. Retrieve Context
        retrieval = Retriever.get_context(file_id, question, top_k)
        
        # 2. Yield Sources exactly once as the first chunk
        yield json.dumps({
            "type": "sources",
            "sources": retrieval["sources"],
            "model": model_id
        }) + "\n"

        if not retrieval["context"]:
            # Yield fallback answer and stop
            yield json.dumps({
                "type": "chunk",
                "content": "No relevant information found in the document. Please make sure the file has been properly uploaded and processed."
            }) + "\n"
            yield json.dumps({"type": "done"}) + "\n"
            return

        # 3. Generate Prompt
        prompt = ChatPromptTemplate.from_template(RAG_PROMPT_TEMPLATE)
        formatted_prompt = prompt.format(context=retrieval["context"], question=question)

        # 4. Stream Response from LLM
        llm = Generator.get_llm(model_id, temperature, max_tokens)
        
        try:
            async for chunk in llm.astream([HumanMessage(content=formatted_prompt)]):
                if chunk.content:
                    yield json.dumps({
                        "type": "chunk",
                        "content": chunk.content
                    }) + "\n"
        except Exception as e:
            yield json.dumps({
                "type": "error",
                "content": f"LLM Error: {str(e)}"
            }) + "\n"

        # Signal completion
        yield json.dumps({"type": "done"}) + "\n"
