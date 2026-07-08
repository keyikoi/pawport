#!/usr/bin/env python3
"""Call the Pawport pet travel endpoint.

Usage:
  python3 scripts/call_pawport.py --url https://example.com/pawport-recommend.json --destination PEK --species dog --breed 比熊 --weight-kg 5 --date 2026-07-20

Pass --url or set PAWPORT_SKILL_URL to provide the current Pawport endpoint.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.request


def main() -> int:
    parser = argparse.ArgumentParser(description="Call Pawport travel feasibility service.")
    parser.add_argument("--origin", default="HGH")
    parser.add_argument("--destination", required=True)
    parser.add_argument("--date", dest="depart_date")
    parser.add_argument("--species", choices=["dog", "cat"], required=True)
    parser.add_argument("--breed")
    parser.add_argument("--weight-kg", type=float, required=True)
    parser.add_argument("--brachycephalic", action="store_true")
    parser.add_argument("--url", default=os.environ.get("PAWPORT_SKILL_URL"))
    args = parser.parse_args()
    if not args.url:
        sys.stderr.write("Missing endpoint. Pass --url or set PAWPORT_SKILL_URL.\n")
        return 2

    payload = {
        "origin": args.origin,
        "destination": args.destination,
        "depart_date": args.depart_date,
        "pet": {
            "species": args.species,
            "breed": args.breed,
            "weight_kg": args.weight_kg,
            "is_brachycephalic": args.brachycephalic,
        },
    }

    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        args.url,
        data=data,
        headers={"content-type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            body = response.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        sys.stderr.write(f"HTTP {exc.code}: {exc.read().decode('utf-8', errors='replace')}\n")
        return 1
    except urllib.error.URLError as exc:
        sys.stderr.write(f"Request failed: {exc}\n")
        return 1

    parsed = json.loads(body)
    print(json.dumps(parsed, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
