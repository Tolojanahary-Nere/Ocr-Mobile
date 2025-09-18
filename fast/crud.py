from sqlalchemy.orm import Session
import models, schemas

def create_ocr_result(db: Session, result: schemas.OCRResultCreate):
    db_result = models.OCRResult(filename=result.filename, text=result.text)
    db.add(db_result)
    db.commit()
    db.refresh(db_result)
    return db_result

def get_history(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.OCRResult).offset(skip).limit(limit).all()
