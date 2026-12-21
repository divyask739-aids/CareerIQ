from pydantic import BaseModel, Field
from typing import Any, Optional, List


class SectionIn(BaseModel):
    key: str
    label: str
    content: str = ""
    order_index: int = 0


class SectionOut(SectionIn):
    id: int

    class Config:
        from_attributes = True


class ResumeOut(BaseModel):
    id: int
    title: str
    original_filename: str
    file_type: str
    raw_text: str
    parsed_json: dict
    sections: List[SectionOut] = []

    class Config:
        from_attributes = True


class ResumeUpdate(BaseModel):
    title: Optional[str] = None
    sections: Optional[List[SectionIn]] = None
    raw_text: Optional[str] = None


class ResumeVersionCreate(BaseModel):
    version_name: str = Field(min_length=1, max_length=120)


class ResumeVersionOut(BaseModel):
    id: int
    version_name: str
    snapshot_json: dict
    score_snapshot: dict
    created_at: Any

    class Config:
        from_attributes = True
