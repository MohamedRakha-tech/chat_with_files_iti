import requests
with open("test.docx", "wb") as f:
    f.write(b"PK\x03\x04\x0a\x00\x00\x00\x00\x00") # Fake docx header
try:
    files = {'file': ('test.docx', open('test.docx', 'rb'), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')}
    data = {'strategy': 'recursive', 'chunk_size': 1000, 'chunk_overlap': 200}
    r = requests.post("http://localhost:8000/api/upload", files=files, data=data)
    print(r.status_code, r.text)
except Exception as e:
    print(e)
