from fastapi import FastAPI
app=FastAPI()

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



