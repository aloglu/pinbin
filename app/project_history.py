"""Owner reports about a project. These records do not change build checks."""
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Text = Annotated[str, StringConstraints(min_length=1, max_length=600)]
Key = Annotated[str, StringConstraints(min_length=1, max_length=120)]


class HistoryRequest(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", str_strip_whitespace=True)

    project_id: Key


class ProjectEvent(HistoryRequest):
    title: Key
    source: Text = Field(description="Who reported the event or which test log shows it.")
    observation: Text = Field(description="What the owner saw or measured.")
    change: Text | None = Field(default=None, description="What actually changed. Omit plans.")
    reason: Text | None = Field(default=None, description="Why the owner tried the change.")
    result: Text | None = Field(default=None, description="What the owner observed after the change.")
    suspected_cause: Text | None = Field(default=None, description="An explanation that still needs a test.")
    variant_id: Key | None = Field(default=None, description="Only if the report identifies this project variant.")
