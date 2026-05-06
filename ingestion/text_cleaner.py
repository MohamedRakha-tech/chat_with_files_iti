import re

class TextCleaner:
    @staticmethod
    def clean_text(text: str) -> str:
        """
        Cleans extracted text by normalizing whitespace,
        removing excessive newlines, and stripping weird hidden characters.
        """
        if not text:
            return ""

        # Remove null bytes
        text = text.replace('\x00', '')
        
        # Replace multiple newlines with a double newline
        text = re.sub(r'\n{3,}', '\n\n', text)
        
        # Replace multiple spaces with a single space
        # but keep newlines intact
        text = re.sub(r'[ \t]+', ' ', text)
        
        return text.strip()
