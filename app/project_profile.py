"""Names and owner-reported progress, separate from the plan and the saved sketch."""
from typing import Annotated
from urllib.parse import quote

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator


class FirmwareRef(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)

    repository: str = Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9_.-]+$", max_length=160,
                            description="GitHub owner/repository. Do not include a URL or credentials.")
    folder: str = Field(default="", max_length=300, description="Folder in the repository. Leave empty for the root.")
    revision: str = Field(pattern=r"^[0-9a-fA-F]{40}$", description="Full Git commit ID, 40 hexadecimal digits.")

    @field_validator("repository")
    @classmethod
    def check_repo(cls, value):
        if value.split("/")[1] in (".", ".."):
            raise ValueError("Use a repository name.")
        return value

    @field_validator("folder")
    @classmethod
    def check_folder(cls, value):
        if value and (any(p in ("", ".", "..") for p in value.split("/")) or
                      "\\" in value or not value.isprintable()):
            raise ValueError("Use a relative folder path with no empty, dot or parent segments.")
        return value

    @property
    def url(self):
        base = f"https://github.com/{self.repository}/tree/{self.revision}"
        return f"{base}/{quote(self.folder)}" if self.folder else base


class ProjectProfile(BaseModel):
    model_config = ConfigDict(strict=True, str_strip_whitespace=True)

    aliases: list[Annotated[str, StringConstraints(min_length=1, max_length=100)]] = Field(
        default_factory=list, max_length=20, description="Other project names. Replace the list or clear it with [].")
    purpose: str = Field(default="", max_length=600, description="What the owner wants to achieve.")
    current_state: str = Field(default="", max_length=1200, description="What the owner has built and tested so far.")
    next_steps: str = Field(default="", max_length=1200, description="Plans only. Keep completed work in history.")
    firmware_ref: FirmwareRef | None = Field(default=None, description="Reported source revision. Use null to unlink.")

    @field_validator("aliases")
    @classmethod
    def unique_names(cls, values):
        seen = {}
        for value in values:
            if not value.isprintable():
                raise ValueError("Use one line per name.")
            seen.setdefault(value.casefold(), value)
        return list(seen.values())

    def view(self):
        return {**self.model_dump(), "firmware_url": self.firmware_ref.url if self.firmware_ref else None}


def profile_schema():
    # Keep nested references local to the MCP arguments schema.
    schema = ProjectProfile.model_json_schema()
    for choice in schema["properties"]["firmware_ref"]["anyOf"]:
        if "$ref" in choice:
            choice.clear()
            choice.update(schema["$defs"]["FirmwareRef"])
    return schema["properties"]
