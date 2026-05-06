from pathlib import Path
from langchain_community.document_loaders import (
    PyPDFLoader,
    TextLoader,
    CSVLoader,
    Docx2txtLoader,
)
from langchain_core.documents import Document

from ingestion.text_cleaner import TextCleaner

class DocumentLoader:
    @staticmethod
    def load(file_path: str) -> list[Document]:
        """Auto-detects file extension and loads document, then cleans text."""
        ext = Path(file_path).suffix.lower()

        loader_map = {
            ".pdf": PyPDFLoader,
            ".txt": TextLoader,
            ".csv": CSVLoader,
            ".docx": Docx2txtLoader,
        }

        # Fallback to TextLoader if exact map is not found
        loader_class = loader_map.get(ext, TextLoader)

        try:
            loader = loader_class(file_path)
            docs = loader.load()
            
            # Clean text extracted from loader
            for doc in docs:
                doc.page_content = TextCleaner.clean_text(doc.page_content)
                
            return docs
        except Exception as e:
            raise ValueError(f"Failed to load {ext} file: {str(e)}")
