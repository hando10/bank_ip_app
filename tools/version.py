"""화면 파일의 내용으로 버전을 정해 index.html과 app.js에 적는다. 올리기 전에 실행한다."""
import hashlib, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
html, app = root / "index.html", root / "app.js"


def stamp(text, v):
    text = re.sub(r'data-v="\w+"', f'data-v="{v}"', text)
    text = re.sub(r"\?v=\w+", f"?v={v}", text)
    return re.sub(r"^const APP_VERSION='\w+'", f"const APP_VERSION='{v}'", text)


names = ["index.html", "style.css", "data.js", "xlsx-read.js", "pdf.js", "firebase-config.js", "cloud.js", "app.js"]
body = "".join(stamp((root / n).read_text("utf-8"), "0") for n in names)
v = hashlib.sha256(body.encode()).hexdigest()[:8]
for f in (html, app):
    f.write_text(stamp(f.read_text("utf-8"), v), "utf-8")
print(v)
