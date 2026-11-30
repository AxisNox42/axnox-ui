"""Builds the "classic" (pre-v2 design) UI packs into packs/classic/<app>/.

Old base.css + app.css come from git history. Rules in today's CSS whose classes/ids the old CSS
never styled (elements added with v2: summary bar, UI pack card, ...) are appended, and v2 token
names are mapped onto the old palette so those rules pick up the old look.

    python tools/classic.py [series_root]
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SERIES = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent
APPS = {  # app: (repo folder, commit with the old design)
    "craft": ("Axnox_Craft", "9cc7ea9"),
    "mail": ("Axnox_Mail", "cec126b"),
    "switch": ("Axnox_Switch", "b7ee151"),
}
# v2 token -> old token (old base.css defines the right side)
ALIASES = """
/* classic pack: v2 token names on the old palette */
:root{
  --s1:var(--glass);--s2:var(--glass-hi);--s3:rgba(255,255,255,.10);
  --border:var(--line);--border-strong:rgba(255,255,255,.16);
  --brand:var(--accent-solid);--on-brand:var(--on-color);
  --r-s:8px;--r-m:10px;--r-l:var(--r);
  --focus:var(--accent-solid);--scrim:rgba(0,0,0,.55);
}
"""


def git_show(repo, commit, path):
    return subprocess.run(["git", "-C", str(SERIES / repo), "show", f"{commit}:{path}"], capture_output=True, check=True).stdout.decode("utf-8")


def rules(css):
    """Top-level rules as (prelude, text); @media blocks kept whole."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    out, i, depth, start = [], 0, 0, 0
    while i < len(css):
        c = css[i]
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                text = css[start : i + 1].strip()
                out.append((text.split("{", 1)[0].strip(), text))
                start = i + 1
        i += 1
    return out


def names(text):
    return set(re.findall(r"[.#]([A-Za-z_][\w-]*)", text))


# Craft's v2 markup changed too much for its old CSS (icon tiles, summary bar, pack card), so its
# classic pack keeps today's CSS and repaints it with the old palette and glass surfaces.
SKIN = {
    "craft": """
/* ---- classic pack: the pre-v2 look on today's layout ---- */
:root{
  --bg:#0c0c10;--s1:rgba(255,255,255,.05);--s2:rgba(255,255,255,.08);--s3:rgba(255,255,255,.10);
  --border:rgba(255,255,255,.10);--border-strong:rgba(255,255,255,.14);
  --brand:#a0b4ff;--on-brand:#0c0c10;--focus:#a0b4ff;
  --text:rgba(255,255,255,.92);--text-2:rgba(255,255,255,.55);--text-3:rgba(255,255,255,.32);
  --ok:#8fd9b0;--danger:#ff8a8a;--r-l:12px;
}
html,body{font-size:13px;line-height:1.5}
.card{backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.btn{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.10);font-weight:500}
.btn:hover,.btn:disabled:hover{background:rgba(255,255,255,.10)}
.btn.primary{background:rgba(160,180,255,.14);border-color:rgba(160,180,255,.35);color:#a0b4ff}
.btn.primary:hover{background:rgba(160,180,255,.22);filter:none}
""",
    "craft-app": """
/* ---- classic pack: monochrome icon tiles, lavender progress ---- */
.app-ic{background:rgba(255,255,255,.08);color:rgba(255,255,255,.85)}
.brand .app-ic{background:none;color:#a0b4ff}
.bar i{background:#a0b4ff}
""",
}


def main():
    for app in SKIN:
        if app.endswith("-app"):
            continue
        repo = APPS[app][0]
        out = ROOT / "packs" / "classic" / app
        out.mkdir(parents=True, exist_ok=True)
        (out / "base.css").write_text((SERIES / repo / "ui" / "base.css").read_text("utf-8").rstrip() + "\n" + SKIN[app], "utf-8")
        (out / "app.css").write_text((SERIES / repo / "ui" / "app.css").read_text("utf-8").rstrip() + "\n" + SKIN[app + "-app"], "utf-8")
        (out / "pack.json").write_text(json.dumps({"name": "클래식 (구버전 디자인)", "description": "디자인 v2 이전의 반투명 유리 면·라벤더 강조색·회색 아이콘. CSS만 바꿉니다"}, ensure_ascii=False, indent=2) + "\n", "utf-8")
        print(f"{app:7} skin")
    for app, (repo, commit) in APPS.items():
        if app in SKIN:
            continue
        old_base = git_show(repo, commit, "ui/base.css")
        old_app = git_show(repo, commit, "ui/app.css")
        old_names = names(re.sub(r"\{[^{}]*\}", "{}", old_base + old_app))
        new_css = (SERIES / repo / "ui" / "base.css").read_text("utf-8") + "\n" + (SERIES / repo / "ui" / "app.css").read_text("utf-8")
        extra = []
        for prelude, text in rules(new_css):
            if prelude.startswith("@media"):
                inner = [t for p, t in rules(text[text.index("{") + 1 : -1]) if names(p) - old_names]
                if inner:
                    extra.append(prelude + "{" + "".join(inner) + "}")
            elif not prelude.startswith((":root", "@", "*", "html")) and names(prelude) - old_names:
                extra.append(text)
        out = ROOT / "packs" / "classic" / app
        out.mkdir(parents=True, exist_ok=True)
        (out / "base.css").write_text(old_base.rstrip() + "\n" + ALIASES, "utf-8")
        (out / "app.css").write_text(old_app.rstrip() + "\n\n/* classic pack: v2-only elements */\n" + "\n".join(extra) + "\n", "utf-8")
        (out / "pack.json").write_text(json.dumps({"name": "클래식 (구버전 디자인)", "description": "디자인 v2 이전의 반투명 유리 면·라벤더 강조색. CSS만 바꿉니다"}, ensure_ascii=False, indent=2) + "\n", "utf-8")
        print(f"{app:7} {len(extra)} v2-only rules appended")


main()
