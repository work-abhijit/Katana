"""Upload a finished video to YouTube (Shorts) using a stored OAuth refresh token.

Reads YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN from the environment.
Videos go up as private unless you ask for another privacy status.

    python -m katana.youtube output/<id>/<id>.mp4                   # title/script from <id>.txt
    python -m katana.youtube output/<id>/<id>.mp4 --privacy public --tags science,space
"""
import argparse
import os
import sys
from pathlib import Path

PRIVACY = ("private", "unlisted", "public")


def _env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise SystemExit(f"{name} is not set")
    return value


def upload(video: Path, title: str, description: str, tags: list[str], privacy: str = "private") -> str:
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    if privacy not in PRIVACY:
        raise ValueError(f"privacy must be one of {PRIVACY}")
    creds = Credentials(
        token=None,
        refresh_token=_env("YT_REFRESH_TOKEN"),
        client_id=_env("YT_CLIENT_ID"),
        client_secret=_env("YT_CLIENT_SECRET"),
        token_uri="https://oauth2.googleapis.com/token",
        scopes=["https://www.googleapis.com/auth/youtube.upload"],
    )
    service = build("youtube", "v3", credentials=creds, cache_discovery=False)
    body = {
        "snippet": {
            "title": title[:95],
            "description": f"{description}\n\n#Shorts " + " ".join(f"#{t}" for t in tags[:8]),
            "tags": tags[:15],
            "categoryId": "27",  # Education
        },
        "status": {"privacyStatus": privacy, "selfDeclaredMadeForKids": False},
    }
    request = service.videos().insert(
        part="snippet,status", body=body,
        media_body=MediaFileUpload(str(video), mimetype="video/mp4", resumable=True))
    response = None
    while response is None:
        _, response = request.next_chunk()
    return f"https://youtube.com/shorts/{response['id']}"


def _read_txt(video: Path) -> tuple[str, str]:
    """Title and script from the .txt the scene3d encoder writes next to each MP4."""
    txt = video.with_suffix(".txt")
    if not txt.exists():
        return video.stem, ""
    text = txt.read_text(encoding="utf-8")
    title = next((l[6:].strip() for l in text.splitlines() if l.startswith("TITLE:")), video.stem)
    script = text.split("SCRIPT:", 1)[1].split("SOURCE:", 1)[0].strip() if "SCRIPT:" in text else ""
    return title, script


def main() -> None:
    ap = argparse.ArgumentParser(description="Upload a Katana MP4 to YouTube Shorts.")
    ap.add_argument("video", type=Path)
    ap.add_argument("--title")
    ap.add_argument("--description")
    ap.add_argument("--tags", default="", help="comma-separated")
    ap.add_argument("--privacy", choices=PRIVACY, default="private")
    a = ap.parse_args()
    if not a.video.exists():
        sys.exit(f"no such file: {a.video}")
    title, script = _read_txt(a.video)
    tags = [t.strip() for t in a.tags.split(",") if t.strip()]
    print(upload(a.video, a.title or title, a.description or script, tags, a.privacy))


if __name__ == "__main__":
    main()
