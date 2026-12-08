"""Upload a finished video to YouTube (Shorts) using a stored OAuth refresh token.

Reads YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN from the environment.
Videos go up as private unless you ask for another privacy status.

    python -m katana.youtube output/<id>/<id>.mp4                   # reads <id>.txt or sibling JSON
    python -m katana.youtube output/<id>/<id>.mp4 --privacy public --tags science,space
"""
import argparse
import json
import os
import sys
import time
from pathlib import Path

PRIVACY = ("private", "unlisted", "public")


def _env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise SystemExit(f"{name} is not set")
    return value


def upload(video: Path, title: str, description: str, tags: list[str], privacy: str = "private", retries: int = 3) -> str:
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
    clean_tags = [t.lstrip("#") for t in tags if t][:15]
    hash_line = " ".join(f"#{t}" for t in clean_tags[:8])
    body = {
        "snippet": {
            "title": title[:95],
            "description": f"{description}\n\n#Shorts {hash_line}".strip(),
            "tags": clean_tags,
            "categoryId": "27",  # Education
        },
        "status": {"privacyStatus": privacy, "selfDeclaredMadeForKids": False},
    }

    last_err = None
    for attempt in range(1, max(1, retries) + 1):
        try:
            request = service.videos().insert(
                part="snippet,status",
                body=body,
                media_body=MediaFileUpload(str(video), mimetype="video/mp4", resumable=True),
            )
            response = None
            while response is None:
                _, response = request.next_chunk()
            return f"https://youtube.com/shorts/{response['id']}"
        except Exception as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(2 ** attempt)
    raise RuntimeError(f"YouTube upload failed after {retries} attempts: {last_err}")


def _read_metadata(video: Path) -> tuple[str, str, list[str]]:
    """Read title, description, and tags from sibling JSON or .txt metadata files."""
    json_path = video.with_suffix(".json")
    if json_path.exists():
        data = json.loads(json_path.read_text(encoding="utf-8"))
        title = data.get("youtubeTitle") or data.get("title") or video.stem
        desc = data.get("instagramCaption") or " ".join(data.get("script") or [])
        tags = list(data.get("tags") or [])
        if not tags and data.get("hashtags"):
            tags = [h.lstrip("#") for h in data["hashtags"]]
        return title, desc, tags

    txt = video.with_suffix(".txt")
    if not txt.exists():
        return video.stem, "", []
    text = txt.read_text(encoding="utf-8")
    title = next((l[6:].strip() for l in text.splitlines() if l.startswith("TITLE:")), video.stem)
    script = text.split("SCRIPT:", 1)[1].split("SOURCE:", 1)[0].strip() if "SCRIPT:" in text else ""
    return title, script, []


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
    title, script, file_tags = _read_metadata(a.video)
    cli_tags = [t.strip() for t in a.tags.split(",") if t.strip()]
    tags = cli_tags or file_tags
    print(upload(a.video, a.title or title, a.description or script, tags, a.privacy))


if __name__ == "__main__":
    main()
