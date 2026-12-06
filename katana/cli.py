"""Command line entry: `python -m katana run [--publish] [--area science|history|tech]`."""
import argparse
import sys
from datetime import datetime

from . import render, scriptwriter, state, youtube
from .settings import TOPIC_AREAS, Settings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="katana")
    sub = parser.add_subparsers(dest="cmd", required=True)
    run = sub.add_parser("run", help="make one short")
    run.add_argument("--area", choices=list(TOPIC_AREAS))
    run.add_argument("--publish", action="store_true",
                     help="upload after rendering (default is render only)")
    args = parser.parse_args(argv)

    cfg = Settings()
    cfg.out_dir.mkdir(exist_ok=True)
    st = state.load(cfg)
    areas = list(TOPIC_AREAS)
    area = args.area or areas[st["runs"] % len(areas)]
    print(f"[katana] run #{st['runs'] + 1} area={area}")

    content = scriptwriter.write(cfg, area, st["titles"])
    print(f"[katana] title: {content['title']}")
    video = cfg.out_dir / f"katana_{area}_{datetime.now():%Y%m%d_%H%M%S}.mp4"
    render.make_video(cfg, content, area, video)
    print(f"[katana] video: {video}")

    outcome: dict = {}
    code = 0
    if args.publish:
        if cfg.can_publish_youtube:
            try:
                outcome["youtube"] = youtube.upload(cfg, video, content["title"],
                                                    content["description"], content["tags"])
                print(f"[katana] posted: {outcome['youtube']}")
            except Exception as exc:  # noqa: BLE001
                print(f"[katana] YouTube upload failed: {exc}", file=sys.stderr)
                outcome["youtube_error"] = str(exc)[:200]
                code = 1
        else:
            print("[katana] --publish given but YouTube credentials are missing", file=sys.stderr)
            code = 1
    state.record(cfg, st, area, content["title"], outcome)
    return code


if __name__ == "__main__":
    sys.exit(main())
