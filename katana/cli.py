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
    run.add_argument("--slot", type=int,
                     help="batch index: picks a distinct area and angle per slot")
    run.add_argument("--no-state", action="store_true",
                     help="do not write state.json (used by parallel batch runs)")
    args = parser.parse_args(argv)

    cfg = Settings()
    cfg.out_dir.mkdir(exist_ok=True)
    st = state.load(cfg)
    areas = list(TOPIC_AREAS)
    angle = None
    if args.slot is not None:
        area = args.area or areas[args.slot % len(areas)]
        angles = TOPIC_AREAS[area]
        angle = angles[(args.slot // len(areas)) % len(angles)]
    else:
        area = args.area or areas[st["runs"] % len(areas)]
    print(f"[katana] run #{st['runs'] + 1} area={area} angle={angle or 'random'}")

    content = scriptwriter.write(cfg, area, st["titles"], angle=angle)
    print(f"[katana] title: {content['title']}")
    slot_tag = f"_s{args.slot:02d}" if args.slot is not None else ""
    video = cfg.out_dir / f"katana_{area}{slot_tag}_{datetime.now():%Y%m%d_%H%M%S}.mp4"
    render.make_video(cfg, content, area, video)
    video.with_suffix(".txt").write_text(
        f"TITLE: {content['title']}\n\nDESCRIPTION: {content['description']}\n\n"
        f"TAGS: {' '.join('#' + t.lstrip('#') for t in content['tags'])}\n\n"
        f"SCRIPT:\n{content['script']}\n", encoding="utf-8")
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
    if not args.no_state:
        state.record(cfg, st, area, content["title"], outcome)
    return code


if __name__ == "__main__":
    sys.exit(main())
