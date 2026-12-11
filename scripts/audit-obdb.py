"""Check the catalog's pinned OBDb evidence. Requires Python 3, PyYAML and Node."""
import argparse
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys
import tarfile
from tempfile import TemporaryDirectory
import unicodedata
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen

import yaml


ROOT = Path(__file__).resolve().parents[1]
REVIEWED_CC_BY_SA = "e799bde5fb57c0670002b707526db9508332e18a8262e68e2e19a294479b6f6e"
CATALOG = """
import { transmissionProfiles } from "./web/profiles.js";
import { evCoverage, evController } from "./web/ev-coverage.js";
const rows = [...transmissionProfiles];
for (const note of evCoverage) {
  for (const year of note.years || []) {
    const vehicle = { make: note.make, model: note.models, year };
    const controller = evController(vehicle, 6);
    if (controller) rows.push({ ...vehicle, ...controller, protocol: 6, years: [year, year] });
  }
}
console.log(JSON.stringify(rows.filter(p => p.source.startsWith("https://github.com/OBDb/"))));
"""


def slug(text):
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub("[^a-z0-9]", "", text.lower())


def audit_capture(archive, prefix, profile, path, definitions):
    year_dir, file = re.fullmatch(r"tests/test_cases/(\d{4})/commands/([^/]+)\.yaml", path).groups()
    if profile["years"] != [int(year_dir)] * 2:
        raise ValueError("model year differs from capture")
    capture = yaml.load(archive.extractfile(prefix + path), Loader=getattr(yaml, "CSafeLoader", yaml.SafeLoader))
    if capture["command_id"] != file:
        raise ValueError("command differs from the cited filename")
    route = file.split("|")[0].upper().split(".")
    command = route[-1]
    ecu = profile["ecu"]
    if len(ecu) == 8:
        request = "DA" + ecu[-2:]
    else:
        request = profile.get("request") or f"{int(ecu, 16) - 8:03X}"
    if route[0] != request or profile["protocol"] != (7 if len(ecu) == 8 else 6):
        raise ValueError("request address or CAN format differs")
    if profile.get("txAddress") and not re.search(r"[|,]e=" + profile["txAddress"] + r"(?:,|$)", file, re.I):
        raise ValueError("extended request address differs")
    service = {"21": "61", "22": "62"}[command[:2]]
    frame = re.compile(ecu + profile.get("rxAddress", "") + r"(?:0[1-7]|1[0-9A-F]{3})" + service + command[2:])
    names = definitions.get((request, command), {})
    for case in capture["test_cases"]:
        readings = case.get("expected_values") or {}
        if not any(names.get(key) and not names[key].lower().startswith("raw first byte") for key in readings):
            continue
        if any(frame.match("".join(line.split()).upper()) for line in str(case.get("response", "")).splitlines()):
            return
    raise ValueError("no matching positive reply with a named decoded signal")


def audit_revision(cache, repo, revision, rows):
    filename = cache / f"{repo}-{revision}.tgz"
    if not filename.exists():
        url = f"https://codeload.github.com/OBDb/{repo}/tar.gz/{revision}"
        with urlopen(url, timeout=45) as response:
            data = response.read()
        filename.write_bytes(data)
    with tarfile.open(filename, "r:gz") as archive:
        if archive.pax_headers.get("comment") != revision:
            raise ValueError("archive revision differs")
        prefix = archive.getmembers()[0].name.split("/")[0] + "/"
        entries = archive.getnames()
        lic = next(n for n in entries if n.lower() in {(prefix + "license").lower(), (prefix + "license.md").lower()})
        license_text = archive.extractfile(lic).read().replace(b"\r\n", b"\n").strip()
        digest = sha256(license_text).hexdigest()
        if digest != REVIEWED_CC_BY_SA:
            raise ValueError(f"license text changed and needs review ({digest})")
        definitions = defaultdict(dict)
        for name in entries:
            if name.startswith(prefix + "signalsets/v3/") and name.endswith(".json"):
                for cmd in json.load(archive.extractfile(name)).get("commands", []):
                    for mode, pid in cmd.get("cmd", {}).items():
                        key = (str(cmd.get("hdr", "")).upper(), (mode + str(pid)).upper())
                        definitions[key].update({s["id"]: s.get("name", "") for s in cmd.get("signals", [])})
        problems = []
        for profile, path in rows:
            try:
                audit_capture(archive, prefix, profile, path, definitions)
            except Exception as exc:
                problems.append(f"{path}: {exc}")
        if problems:
            raise ValueError("\n".join(problems))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, help="reuse downloaded public archives across runs")
    args = parser.parse_args()
    rows = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", CATALOG], cwd=ROOT))
    groups = defaultdict(list)
    for row in rows:
        path = unquote(urlsplit(row["source"]).path)
        repo, revision, capture = re.fullmatch(r"/OBDb/([\w.-]+)/blob/([0-9a-f]{40})/(.+)", path).groups()
        if slug(repo) != slug(row["make"] + row["model"]):
            raise ValueError(f"{repo}: make/model differs from the referenced repository")
        groups[repo, revision].append((row, capture))
    with TemporaryDirectory() as tmp:
        cache = args.cache or Path(tmp)
        cache.mkdir(parents=True, exist_ok=True)
        failures = []
        for (repo, revision), captures in groups.items():
            try:
                audit_revision(cache, repo, revision, captures)
            except Exception as exc:
                failures.append(f"{repo}@{revision}: {exc}")
        if failures:
            sys.exit("\n".join(failures))
    print(f"{len(rows)} captures checked across {len(groups)} revisions with the reviewed CC BY-SA 4.0 license.")


if __name__ == "__main__":
    main()
