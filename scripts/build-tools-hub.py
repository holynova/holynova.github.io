#!/usr/bin/env python3
"""Stage one Cloudflare Pages deployment from pinned standalone repositories."""

import argparse
from software.backlink import stage_tools
from project_metadata import stage_metadata
import concurrent.futures
import fcntl
import html
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import tarfile
import tempfile
from urllib.parse import urlsplit


PAGES_FILE_LIMIT = 20_000
PAGES_FILE_SIZE = 25 * 1024 * 1024


def git(repo, *args):
    subprocess.run(
        ["git", "-C", str(repo), *args],
        check=True,
        stdout=subprocess.DEVNULL,
    )


def stage_project(project, work, output, origin):
    slug = project["slug"]
    repository = project.get("repository", slug)
    commit = project["commit"]
    artifact = project["artifact"]
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
        raise ValueError(f"Invalid project slug: {slug}")
    if not re.fullmatch(r"(?=.*[a-z0-9])[a-z0-9_.-]+", repository):
        raise ValueError(f"Invalid repository: {repository}")
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError(f"{slug} requires a full commit SHA")

    repo = work / slug
    repo.mkdir()
    git(repo, "init", "--quiet")
    git(repo, "fetch", "--quiet", "--depth=1", f"https://github.com/holynova/{repository}.git", commit)
    archive = work / f"{slug}.tar"
    if isinstance(artifact, list):
        for file in artifact:
            path = PurePosixPath(file)
            if path.is_absolute() or ".." in path.parts or file != path.as_posix():
                raise ValueError(f"{slug} has an invalid artifact path: {file}")
        if "index.html" not in artifact or len(set(artifact)) != len(artifact):
            raise ValueError(f"{slug} requires unique artifact paths including index.html")
        git(repo, "--literal-pathspecs", "archive", f"--output={archive}", commit, "--", *artifact)
    else:
        tree = f"{commit}:{artifact.rstrip('/')}" if artifact.endswith("/") else commit
        paths = [] if artifact.endswith("/") else ["--", artifact]
        git(repo, "archive", f"--output={archive}", tree, *paths)

    site = output / slug
    site.mkdir()
    with tarfile.open(archive) as contents:
        members = contents.getmembers()
        if isinstance(artifact, list) and {member.name for member in members if member.isfile()} != set(artifact):
            raise ValueError(f"{slug} artifact paths must be individual tracked files")
        for member in members:
            if not (member.isfile() or member.isdir()):
                raise ValueError(f"{slug} contains a non-static entry: {member.name}")
            if member.size > PAGES_FILE_SIZE:
                raise ValueError(f"{slug} exceeds the Pages file size limit: {member.name}")
            if Path(member.name).name in {"_worker.js", "_routes.json", "_redirects", "_headers"}:
                raise ValueError(f"{slug} requires a shared Pages routing decision: {member.name}")
        contents.extractall(site, filter="data")

    if not (site / "index.html").is_file():
        raise ValueError(f"{slug} has no index.html")

    hub_host = urlsplit(origin).netloc
    self_link = re.compile(
        rf'(?<![\w.-])(?:xiaosang\.cc|holynova\.github\.io)/{re.escape(slug)}(?=[/"\'\s<])',
    )
    for document in site.rglob("*.html"):
        source = document.read_bytes()
        updated = self_link.sub(f"{hub_host}/{slug}", source.decode("utf-8")).encode("utf-8")
        if updated != source:
            document.write_bytes(updated)
    stage_metadata(site, slug)
    stage_tools(site, slug)


def write_index(output, projects):
    links = "\n".join(
        f'<li><a href="/{project["slug"]}/">{html.escape(project["title"])}</a></li>'
        for project in projects
        if not project.get("hidden", False)
    )
    (output / "index.html").write_text(
        f"""<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>小桑的工具集</title>
<style>
body {{ max-width: 36rem; margin: 4rem auto; padding: 0 1rem; font: 1rem/1.8 system-ui, sans-serif; }}
ul {{ padding-inline-start: 1.25rem; }}
</style>
<h1>小桑的工具集</h1>
<ul>
{links}
</ul>
<p><a href="https://xiaosang.cc/">返回作品集</a></p>
</html>
""",
        encoding="utf-8",
    )
    (output / "404.html").write_text(
        '<!doctype html><html lang="zh-CN"><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        '<title>找不到页面</title><h1>找不到页面</h1><p><a href="/">返回工具集</a></p></html>\n',
        encoding="utf-8",
    )


def stage(output, projects, origin):
    if output.exists() or output.is_symlink():
        raise FileExistsError(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".tools-hub-", dir=output.parent) as temp:
        work = Path(temp)
        site = work / "site"
        site.mkdir()
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            builds = [pool.submit(stage_project, project, work, site, origin) for project in projects]
            for build in builds:
                build.result()
        write_index(site, projects)
        count = sum(path.is_file() for path in site.rglob("*"))
        if count > PAGES_FILE_LIMIT:
            raise ValueError(f"Pages file limit exceeded: {count}")
        site.rename(output)
    print(json.dumps({"files": count, "projects": {p["slug"]: p["commit"] for p in projects}}), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--only", nargs="+", metavar="SLUG", help="Stage a subset for preview")
    parser.add_argument("--publish", action="store_true", help="Build and deploy a complete production release")
    args = parser.parse_args()
    if args.only and args.publish:
        parser.error("Production releases must include every registered project")
    registry = json.loads(Path(__file__).with_name("tools-hub.json").read_text(encoding="utf-8"))
    projects = registry["projects"]
    slugs = [project["slug"] for project in projects]
    if len(slugs) != len(set(slugs)):
        parser.error("Project slugs must be unique")
    if args.only:
        unknown = set(args.only) - set(slugs)
        if unknown:
            parser.error(f"Unknown project slugs: {', '.join(sorted(unknown))}")
        projects = [project for project in projects if project["slug"] in args.only]
    if not projects:
        parser.error("At least one project is required")
    output = args.output.resolve()
    if not args.publish:
        stage(output, projects, registry["origin"])
        return

    lock_path = Path.home() / ".cache/xiaosang-tools-hub/publish.lock"
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    with lock_path.open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            parser.error("A production release is already running for this user")
        stage(output, projects, registry["origin"])
        with tempfile.TemporaryDirectory(prefix="tools-hub-wrangler-") as working_directory:
            subprocess.run(
                ["pnpm", "dlx", "wrangler@4.169.1", "pages", "deploy", str(output),
                 "--project-name", "hub-tools", "--branch", "master"],
                cwd=working_directory,
                check=True,
            )


if __name__ == "__main__":
    main()
