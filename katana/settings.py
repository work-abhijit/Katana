"""Runtime settings, read from environment variables."""
import os
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

TOPIC_AREAS = {
    "science": ["the human body", "space", "the deep ocean", "physics in daily life",
                "animal behavior", "the brain and memory"],
    "history": ["ancient engineering", "forgotten inventions", "odd laws and customs",
                "food history", "language and words"],
    "tech": ["how AI models work", "AI and jobs", "why batteries fade",
             "how GPS knows where you are", "how recommendations shape you"],
}

VOICES = {
    "science": "en-US-AndrewMultilingualNeural",
    "history": "en-US-BrianMultilingualNeural",
    "tech": "en-US-EmmaMultilingualNeural",
}


@dataclass
class Settings:
    width: int = 1080
    height: int = 1920
    fps: int = 30
    max_seconds: int = 58
    groq_key: str = field(default_factory=lambda: os.getenv("GROQ_API_KEY", ""))
    groq_model: str = field(default_factory=lambda: os.getenv("KATANA_MODEL", "openai/gpt-oss-120b"))
    pixabay_key: str = field(default_factory=lambda: os.getenv("PIXABAY_API_KEY", ""))
    yt_client_id: str = field(default_factory=lambda: os.getenv("YT_CLIENT_ID", ""))
    yt_client_secret: str = field(default_factory=lambda: os.getenv("YT_CLIENT_SECRET", ""))
    yt_refresh_token: str = field(default_factory=lambda: os.getenv("YT_REFRESH_TOKEN", ""))
    out_dir: Path = ROOT / "output"
    state_file: Path = ROOT / "state.json"

    @property
    def can_publish_youtube(self) -> bool:
        return bool(self.yt_client_id and self.yt_client_secret and self.yt_refresh_token)
