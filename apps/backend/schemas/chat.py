from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


Question = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1500)]


class ChatTurn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: Question
    answer: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: Question
    history: list[ChatTurn] = Field(default_factory=list, max_length=5)


class ChatResponse(BaseModel):
    reply: str
