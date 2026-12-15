"""Email a daily summary of open bugs.

Source is Azure DevOps (default) or GitHub Issues labelled "bug".

Environment:
  BUG_SOURCE           azure | github
  AZDO_ORG_URL, AZDO_PROJECT, AZDO_PAT          (azure)
  GITHUB_REPOSITORY, GITHUB_TOKEN               (github; set automatically in Actions)
  SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM, MAIL_TO (comma separated)
  DRY_RUN=1            print the email instead of sending it
"""
import base64
import html
import json
import os
import smtplib
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from email.message import EmailMessage


def _get(url, headers, body=None):
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body else None, headers=headers)
    if body:
        req.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(req) as res:
        return json.loads(res.read())


def _age(created: str) -> int:
    dt = datetime.fromisoformat(created.replace("Z", "+00:00"))
    return (datetime.now(timezone.utc) - dt).days


def azure_bugs():
    org = os.environ["AZDO_ORG_URL"].rstrip("/")
    project = os.environ["AZDO_PROJECT"]
    token = base64.b64encode(f":{os.environ['AZDO_PAT']}".encode()).decode()
    headers = {"Authorization": f"Basic {token}", "Accept": "application/json"}
    wiql = {"query": "SELECT [System.Id] FROM WorkItems WHERE [System.WorkItemType] = 'Bug' "
                     f"AND [System.TeamProject] = '{project}' AND [System.State] NOT IN ('Closed', 'Removed') "
                     "ORDER BY [Microsoft.VSTS.Common.Severity], [System.CreatedDate]"}
    ids = [w["id"] for w in _get(f"{org}/{urllib.parse.quote(project)}/_apis/wit/wiql?api-version=7.1", headers, wiql)["workItems"]]
    bugs = []
    for i in range(0, len(ids), 200):
        chunk = ",".join(map(str, ids[i:i + 200]))
        fields = "System.Id,System.Title,System.State,System.AssignedTo,System.CreatedDate,Microsoft.VSTS.Common.Severity"
        items = _get(f"{org}/_apis/wit/workitems?ids={chunk}&fields={fields}&api-version=7.1", headers)["value"]
        for it in items:
            f = it["fields"]
            bugs.append({
                "id": it["id"],
                "title": f["System.Title"],
                "state": f["System.State"],
                "owner": (f.get("System.AssignedTo") or {}).get("displayName", "Unassigned"),
                "severity": f.get("Microsoft.VSTS.Common.Severity", "3 - Medium"),
                "age": _age(f["System.CreatedDate"]),
                "url": f"{org}/{urllib.parse.quote(project)}/_workitems/edit/{it['id']}",
            })
    return bugs


def github_bugs():
    repo = os.environ["GITHUB_REPOSITORY"]
    headers = {"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}", "Accept": "application/vnd.github+json"}
    issues = _get(f"https://api.github.com/repos/{repo}/issues?labels=bug&state=open&per_page=100", headers)
    bugs = []
    for it in issues:
        if "pull_request" in it:
            continue
        labels = [l["name"] for l in it["labels"]]
        sev = next((l for l in labels if l.lower().startswith(("sev", "p0", "p1", "p2", "p3"))), "unrated")
        bugs.append({
            "id": it["number"], "title": it["title"], "state": "Open",
            "owner": (it.get("assignee") or {}).get("login", "Unassigned"),
            "severity": sev, "age": _age(it["created_at"]), "url": it["html_url"],
        })
    return bugs


def render(bugs):
    today = datetime.now().strftime("%d %b %Y")
    subject = f"Pulse Music bugs, {today}: {len(bugs)} open"
    if not bugs:
        return subject, "No open bugs today. 🎉", "<p>No open bugs today. 🎉</p>"
    by_owner = {}
    for b in bugs:
        by_owner[b["owner"]] = by_owner.get(b["owner"], 0) + 1
    stale = [b for b in bugs if b["age"] >= 7]
    lines = [f"{len(bugs)} open bugs, {len(stale)} older than a week.", ""]
    lines += [f"#{b['id']} [{b['severity']}] {b['title']} - {b['owner']}, {b['state']}, {b['age']}d - {b['url']}" for b in bugs]
    rows = "".join(
        f"<tr><td><a href='{b['url']}'>#{b['id']}</a></td><td>{html.escape(str(b['severity']))}</td>"
        f"<td>{html.escape(b['title'])}</td><td>{html.escape(b['owner'])}</td><td>{b['state']}</td>"
        f"<td style='color:{'#d0021b' if b['age'] >= 7 else 'inherit'}'>{b['age']}d</td></tr>"
        for b in bugs
    )
    owners = ", ".join(f"{html.escape(o)}: {n}" for o, n in sorted(by_owner.items(), key=lambda x: -x[1]))
    body = (
        f"<h2 style='color:#784ba0'>Pulse Music, open bugs on {today}</h2>"
        f"<p><b>{len(bugs)}</b> open, <b>{len(stale)}</b> older than 7 days.<br>By owner: {owners}</p>"
        "<table cellpadding='6' style='border-collapse:collapse;font-family:sans-serif;font-size:14px'>"
        "<tr style='background:#f3e8ff'><th>ID</th><th>Severity</th><th>Title</th><th>Owner</th><th>State</th><th>Age</th></tr>"
        f"{rows}</table>"
    )
    return subject, "\n".join(lines), body


def send(subject, text, html_body):
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = os.environ["MAIL_FROM"]
    msg["To"] = os.environ["MAIL_TO"]
    msg.set_content(text)
    msg.add_alternative(html_body, subtype="html")
    with smtplib.SMTP(os.environ["SMTP_HOST"], int(os.environ.get("SMTP_PORT", 587))) as s:
        s.starttls()
        s.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
        s.send_message(msg)


def main():
    source = os.environ.get("BUG_SOURCE", "azure").lower()
    bugs = github_bugs() if source == "github" else azure_bugs()
    subject, text, html_body = render(bugs)
    if os.environ.get("DRY_RUN") == "1":
        print(subject)
        print(text)
        return
    send(subject, text, html_body)
    print(f"Sent: {subject}")


if __name__ == "__main__":
    try:
        main()
    except KeyError as e:
        sys.exit(f"Missing environment variable: {e}")
