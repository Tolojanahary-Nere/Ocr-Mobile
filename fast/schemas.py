from pydantic import BaseModel
from datetime import datetime

class OCRResultBase(BaseModel):
    filename: str
    text: str

class OCRResultCreate(OCRResultBase):
    pass

class OCRResultRead(OCRResultBase):
    id: int
    created_at: datetime

    class Config:
        orm_mode = True
