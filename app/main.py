from fastapi import FastAPI

app = FastAPI(title="AI Educational Assistant")


@app.get("/")
def root():
    return {
        "message": "AI Educational Assistant API is running!"
    }