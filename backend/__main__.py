import argparse
import asyncio
import json
from pathlib import Path

from .pipeline import DEFAULT, run


def main() -> None:
    parser = argparse.ArgumentParser(description="Enrich public company domains")
    parser.add_argument("domains", nargs="*", default=DEFAULT)
    parser.add_argument("--output", type=Path, default=Path("output.json"))
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--capture", type=Path)
    mode.add_argument("--replay", type=Path)
    args = parser.parse_args()
    rows = asyncio.run(run(args.domains, args.capture, args.replay))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf8"
    )
    print("Saved", args.output)
    if any(row["status"] == "failed" for row in rows):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
