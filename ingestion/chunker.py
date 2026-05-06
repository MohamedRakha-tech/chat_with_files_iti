from langchain_text_splitters import (
    CharacterTextSplitter,
    RecursiveCharacterTextSplitter,
)
from langchain_core.documents import Document

class Chunker:
    @staticmethod
    def split_documents(
        docs: list[Document],
        strategy: str = "recursive",
        chunk_size: int = 1000,
        chunk_overlap: int = 200,
    ) -> list[Document]:
        """Split documents into chunks based on the designated strategy."""
        
        if strategy == "fixed":
            # Fixed-size exactly, no overlap
            splitter = CharacterTextSplitter(
                separator="\n",
                chunk_size=chunk_size,
                chunk_overlap=0,
                length_function=len,
            )
        elif strategy == "overlapping":
            # Fixed-size with overlap
            splitter = CharacterTextSplitter(
                separator="\n",
                chunk_size=chunk_size,
                chunk_overlap=chunk_overlap,
                length_function=len,
            )
        elif strategy == "recursive":
            # Smart recursive splitting based on semantic boundaries
            splitter = RecursiveCharacterTextSplitter(
                chunk_size=chunk_size,
                chunk_overlap=chunk_overlap,
                length_function=len,
                separators=["\n\n", "\n", ". ", " ", ""],
            )
        else:
            raise ValueError(f"Unknown chunking strategy: {strategy}")

        return splitter.split_documents(docs)
