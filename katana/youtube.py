"""Upload a finished video to YouTube (Shorts) using a stored refresh token."""
from pathlib import Path

from .settings import Settings


def upload(cfg: Settings, video: Path, title: str, description: str, tags: list[str]) -> str:
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    creds = Credentials(
        token=None,
        refresh_token=cfg.yt_refresh_token,
        client_id=cfg.yt_client_id,
        client_secret=cfg.yt_client_secret,
        token_uri="https://oauth2.googleapis.com/token",
        scopes=["https://www.googleapis.com/auth/youtube.upload"],
    )
    service = build("youtube", "v3", credentials=creds, cache_discovery=False)
    body = {
        "snippet": {
            "title": title[:95],
            "description": f"{description}\n\n#Shorts " + " ".join(f"#{t}" for t in tags[:8]),
            "tags": tags[:15],
            "categoryId": "27",
        },
        "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False},
    }
    request = service.videos().insert(
        part="snippet,status", body=body,
        media_body=MediaFileUpload(str(video), mimetype="video/mp4", resumable=True))
    response = None
    while response is None:
        _, response = request.next_chunk()
    return f"https://youtube.com/shorts/{response['id']}"
