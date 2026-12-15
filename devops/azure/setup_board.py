"""Create the Pulse Music board and work items in Azure DevOps.

Needs: an Agile-process project, devops/team.json filled in, and a PAT with
"Work Items: Read & write" and "Project and Team: Read & write" scopes in the
AZDO_PAT environment variable.

    python devops/azure/setup_board.py            # dry run: prints the plan only
    python devops/azure/setup_board.py --apply    # configures the board and creates the items

Board columns (Agile process states):
    To Do        -> New
    In Progress  -> Active
    Code Review  -> Resolved
    Deployed     -> Closed

Re-running is safe: items whose title already exists in the project are skipped.
"""
import argparse
import base64
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API = "api-version=7.1"
ROOT = Path(__file__).resolve().parents[1]

COLUMNS = [
    ("To Do", "incoming", "New"),
    ("In Progress", "inProgress", "Active"),
    ("Code Review", "inProgress", "Resolved"),
    ("Deployed", "outgoing", "Closed"),
]


class AzureDevOps:
    def __init__(self, org_url: str, project: str, team: str, pat: str):
        self.org = org_url.rstrip("/")
        self.project = project
        self.team = team
        token = base64.b64encode(f":{pat}".encode()).decode()
        self.headers = {"Authorization": f"Basic {token}", "Accept": "application/json"}

    def call(self, method, path, body=None, content_type="application/json"):
        url = f"{self.org}/{path}{'&' if '?' in path else '?'}{API}"
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(url, data=data, method=method, headers=dict(self.headers))
        if data is not None:
            req.add_header("Content-Type", content_type)
        try:
            with urllib.request.urlopen(req) as res:
                raw = res.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            sys.exit(f"Azure DevOps {method} {path} failed: {e.code} {e.read().decode(errors='replace')[:500]}")

    def p(self, s: str) -> str:
        return urllib.parse.quote(s)

    # Board -----------------------------------------------------------------
    def configure_columns(self):
        base = f"{self.p(self.project)}/{self.p(self.team)}/_apis/work/boards/Stories/columns"
        existing = self.call("GET", base)["value"]
        types = sorted({t for c in existing for t in c.get("stateMappings", {})})
        by_type = {c["columnType"]: c for c in existing if c["columnType"] in ("incoming", "outgoing")}
        columns = []
        for name, kind, state in COLUMNS:
            col = {"name": name, "itemLimit": 0 if kind != "inProgress" else 8, "columnType": kind,
                   "stateMappings": {t: state for t in types}}
            if kind in by_type:
                col["id"] = by_type[kind]["id"]
            if kind == "inProgress":
                col["isSplit"] = False
                col["description"] = ""
            columns.append(col)
        self.call("PUT", base, columns)
        print(f"Board columns set: {', '.join(c[0] for c in COLUMNS)} (types: {', '.join(types)})")

    # Work items ------------------------------------------------------------
    def existing_titles(self) -> dict[str, int]:
        wiql = {"query": "SELECT [System.Id], [System.Title] FROM WorkItems "
                         f"WHERE [System.TeamProject] = '{self.project}' AND [System.State] <> 'Removed'"}
        ids = [w["id"] for w in self.call("POST", f"{self.p(self.project)}/_apis/wit/wiql", wiql)["workItems"]]
        titles = {}
        for i in range(0, len(ids), 200):
            chunk = ",".join(map(str, ids[i:i + 200]))
            for item in self.call("GET", f"_apis/wit/workitems?ids={chunk}&fields=System.Title")["value"]:
                titles[item["fields"]["System.Title"]] = item["id"]
        return titles

    def create(self, kind, title, parent_id=None, assignee=None, description=None, extra=None) -> int:
        ops = [{"op": "add", "path": "/fields/System.Title", "value": title}]
        if description:
            ops.append({"op": "add", "path": "/fields/System.Description", "value": description})
        if assignee:
            ops.append({"op": "add", "path": "/fields/System.AssignedTo", "value": assignee})
        for field, value in (extra or {}).items():
            ops.append({"op": "add", "path": f"/fields/{field}", "value": value})
        ops.append({"op": "add", "path": "/fields/System.Tags", "value": "pulse-music"})
        if parent_id:
            ops.append({"op": "add", "path": "/relations/-", "value": {
                "rel": "System.LinkTypes.Hierarchy-Reverse",
                "url": f"{self.org}/_apis/wit/workItems/{parent_id}"}})
        path = f"{self.p(self.project)}/_apis/wit/workitems/${self.p(kind)}"
        return self.call("POST", path, ops, content_type="application/json-patch+json")["id"]


def walk(plan, members):
    """Yield (depth, kind, title, owner_email, description, extra, children_key) in creation order."""
    for epic in plan["epics"]:
        yield 0, "Epic", epic["title"], None, epic.get("description"), {}
        for feature in epic["features"]:
            yield 1, "Feature", feature["title"], None, None, {}
            for story in feature["stories"]:
                owner = members[story["owner"]]
                extra = {"Microsoft.VSTS.Scheduling.StoryPoints": story["points"],
                         "Microsoft.VSTS.Common.AcceptanceCriteria": story["acceptance"]}
                yield 2, "User Story", story["title"], owner, None, extra
                for task in story["tasks"]:
                    yield 3, "Task", task["title"], members[task["owner"]], None, {}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--apply", action="store_true", help="actually create things (default is a dry run)")
    ap.add_argument("--skip-board", action="store_true", help="don't change board columns")
    args = ap.parse_args()

    team = json.loads((ROOT / "team.json").read_text())
    plan = json.loads((ROOT / "work_items.json").read_text())
    members = team["members"]

    load = {k: 0 for k in members}
    for depth, kind, title, owner, *_ in walk(plan, members):
        if owner:
            key = next(k for k, v in members.items() if v is owner)
            load[key] += 1
        print(f"{'  ' * depth}{kind}: {title}" + (f"  -> {owner['name']}" if owner else ""))
    print("\nAssignments per person:", ", ".join(f"{members[k]['name']}: {n}" for k, n in load.items()))

    if not args.apply:
        print("\nDry run only. Re-run with --apply to create these in Azure DevOps.")
        return

    pat = os.environ.get("AZDO_PAT")
    if not pat:
        sys.exit("Set the AZDO_PAT environment variable first.")
    if "YOUR-ORG" in team["organization_url"]:
        sys.exit("Fill in devops/team.json first.")

    az = AzureDevOps(team["organization_url"], team["project"], team["team"], pat)
    if not args.skip_board:
        az.configure_columns()

    existing = az.existing_titles()
    parents: dict[int, int] = {}
    created = skipped = 0
    for depth, kind, title, owner, description, extra in walk(plan, members):
        if title in existing:
            item_id = existing[title]
            skipped += 1
        else:
            item_id = az.create(kind, title, parents.get(depth - 1), owner and owner["email"], description, extra)
            created += 1
            print(f"Created {kind} #{item_id}: {title}")
        parents[depth] = item_id
    print(f"\nDone: {created} created, {skipped} already existed.")
    print(f"Board: {team['organization_url']}/{urllib.parse.quote(team['project'])}/_boards/board")


if __name__ == "__main__":
    main()
