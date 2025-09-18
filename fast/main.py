from fastapi import FastAPI, UploadFile, File, Depends
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy.orm import Session
from database import Base, engine, SessionLocal
from fastapi.middleware.cors import CORSMiddleware
import models, crud, schemas

import pytesseract, cv2, numpy as np
from PIL import Image
import io, pandas as pd
from reportlab.pdfgen import canvas

# Créer DB
Base.metadata.create_all(bind=engine)

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # en dev on ouvre à tous, tu peux restreindre à ton IP
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency pour DB
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# 📌 Upload image + OCR
@app.post("/ocr/")
async def upload_image(image: UploadFile = File(...), db: Session = Depends(get_db)):
    contents = await image.read()
    pil_img = Image.open(io.BytesIO(contents)).convert("RGB")
    cv_img = np.array(pil_img)
    gray = cv2.cvtColor(cv_img, cv2.COLOR_BGR2GRAY)

    text = pytesseract.image_to_string(gray, lang="eng")

    result = crud.create_ocr_result(db, schemas.OCRResultCreate(filename=image.filename, text=text))

    return {"id": result.id, "filename": result.filename, "text": result.text}

# 📌 Historique OCR
@app.get("/history/", response_model=list[schemas.OCRResultRead])
def get_history(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_history(db, skip=skip, limit=limit)

# 📌 Export CSV
@app.get("/export/csv")
def export_csv(db: Session = Depends(get_db)):
    results = crud.get_history(db)
    df = pd.DataFrame([{"id": r.id, "filename": r.filename, "text": r.text, "created_at": r.created_at} for r in results])
    stream = io.StringIO()
    df.to_csv(stream, index=False)
    stream.seek(0)
    return StreamingResponse(iter([stream.getvalue()]), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=ocr_results.csv"})

# 📌 Export JSON
@app.get("/export/json")
def export_json(db: Session = Depends(get_db)):
    results = crud.get_history(db)
    data = [{"id": r.id, "filename": r.filename, "text": r.text, "created_at": str(r.created_at)} for r in results]
    return JSONResponse(content=data)

# 📌 Export PDF
@app.get("/export/pdf")
def export_pdf(db: Session = Depends(get_db)):
    results = crud.get_history(db)
    buffer = io.BytesIO()
    p = canvas.Canvas(buffer)
    y = 800
    for r in results:
        p.drawString(50, y, f"[{r.id}] {r.filename} : {r.text[:80]}...")
        y -= 20
        if y < 50:
            p.showPage()
            y = 800
    p.save()
    buffer.seek(0)
    return StreamingResponse(buffer, media_type="application/pdf", headers={"Content-Disposition": "attachment; filename=ocr_results.pdf"})
