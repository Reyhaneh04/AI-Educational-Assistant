from fastapi import FastAPI,UploadFile,File,HTTPException
from pathlib import Path
from uuid import uuid4

app=FastAPI()

UPLOAD_DIR=Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

@app.get("/")
def home():
    return({'message':"AI Educational Assistant is running!"})

@app.get("/about")
def about():
    return{
        "project":"AI Eduational Assistant",
        "purpose":"Answering questions about educational documents",
        "version":"1.0"
    }

@app.get("/health")
def health_check():
    return{
        "status":"healthy",
        "message":"The API is working correctly"
    }

@app.get("/greet")
def greet(name:str='دوست عزیز'):
    if not name.strip():
        name='دوست عزیز'
    return{
        "message":f"سلام {name}!"
    }

@app.get("/subject")
def get_subject(topic:str='python'):
    if not topic.strip():
        topic='python'
    return{
        'subject':topic,
        'message':f"You are learning {topic}!"
    }

@app.get('/branch-test')
def branch_test():
    return{
        "message": "My first Git branch is working!"
        }

@app.get('/documents')
def get_documents():
    pdf_files=list(UPLOAD_DIR.glob("*.pdf"))
    documents=[]
    for pdf_file in pdf_files:
        documents.append({
            "filename":pdf_file.name,
            "size_bytes":pdf_file.stat().st_size
        })
    return{
        'documents':documents,
        "count":len(documents),
        'message':'List of uploaded educantional documents'
        }

@app.post("/documents/upload")
async def upload_documents(file:UploadFile=File(...)):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
             status_code=400,
             detail=f'only PDF files are allowed {file.content_type}'
        )
    content=await file.read()
    if not content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a valid PDF"
        )
    unique_name=f"{uuid4().hex}.pdf"
    file_path=UPLOAD_DIR/unique_name
    file_path.write_bytes(content)
      
    return{
        "filename":file.filename,
        'saves_as':unique_name,
        "sized_bytes":len(content),
        "message":"PDF uploaded and saved successfully"
    }
 
