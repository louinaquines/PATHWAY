# run_all.py — runs every test case, saves both figures, and fills the appendix
#   python run_all.py                 -> run all 78 cases
#   python run_all.py Case-001 Case-002  -> run only these
#   python run_all.py --images-only   -> just insert existing screenshots into the appendix
import os
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                      # Testing-Screenshots folder
CASES = os.path.join(HERE, "cases")
SHOTS = os.path.join(ROOT, "screenshots")


def font(size, bold=False):
    for name in (["consolab.ttf", "consola.ttf"] if bold else ["consola.ttf"]) + ["cour.ttf", "DejaVuSansMono.ttf"]:
        for folder in ("C:/Windows/Fonts", "/usr/share/fonts/truetype/dejavu", ""):
            try:
                return ImageFont.truetype(os.path.join(folder, name), size)
            except OSError:
                pass
    return ImageFont.load_default()


def render_code_and_output(case_id, code, output):
    """Figure 1: the test script and its terminal output, VS Code style."""
    f, fb = font(17), font(17, bold=True)
    code_lines = code.rstrip().splitlines()
    out_lines = [l for l in output.rstrip().splitlines() if l.strip()][-14:]
    lh, pad = 24, 24
    width = 1500
    height = pad * 2 + 40 + lh * len(code_lines) + 70 + lh * len(out_lines)
    img = Image.new("RGB", (width, height), "#1e1e1e")
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, width, 34], fill="#2d2d2d")
    d.text((pad, 7), f"{case_id}.py", font=f, fill="#cccccc")
    y = 34 + pad
    for i, line in enumerate(code_lines, 1):
        d.text((pad, y), f"{i:>3}", font=f, fill="#858585")
        color = "#6a9955" if line.strip().startswith(("#", '"""', "Expected", "Pre-condition")) or (case_id + ":") in line else "#d4d4d4"
        if line.startswith(("from ", "import ")):
            color = "#c586c0"
        d.text((pad + 55, y), line[:120], font=f, fill=color)
        y += lh
    y += 18
    d.rectangle([0, y, width, y + 30], fill="#252526")
    d.text((pad, y + 5), "TERMINAL", font=fb, fill="#e7e7e7")
    y += 44
    for line in out_lines:
        color = "#4ec9b0" if "PASSED" in line or "[OK]" in line else "#f48771" if "FAILED" in line or "[X ]" in line else "#cccccc"
        d.text((pad, y), line[:120], font=f, fill=color)
        y += lh
    img.save(os.path.join(SHOTS, f"{case_id}_1.png"))


def run_case(case_id):
    path = os.path.join(CASES, f"{case_id}.py")
    code = open(path, encoding="utf-8").read()
    print(f"\n===== {case_id} =====", flush=True)
    env = dict(os.environ, PYTHONUNBUFFERED="1", PYTHONIOENCODING="utf-8")
    p = subprocess.Popen([sys.executable, path], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                         encoding="utf-8", errors="replace", env=env, cwd=HERE)
    captured = []
    for line in p.stdout:
        print(line, end="", flush=True)
        if not line.startswith(">>"):
            captured.append(line)
    p.wait()
    shown = [f"PS {HERE}> python cases\\{case_id}.py"] + captured
    render_code_and_output(case_id, code, "".join(l if l.endswith("\n") else l + "\n" for l in shown))
    return p.returncode == 0


def main():
    os.makedirs(SHOTS, exist_ok=True)
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    results = {}
    if "--images-only" not in sys.argv:
        first = ["Case-007", "Case-008", "Case-009"]   # create the test accounts before the login cases
        all_ids = sorted(f[:-3] for f in os.listdir(CASES) if f.endswith(".py"))
        ids = args or first + [c for c in all_ids if c not in first]
        for cid in ids:
            try:
                results[cid] = run_case(cid)
            except KeyboardInterrupt:
                print("\nStopped by user.")
                break
    # Insert all screenshots into the appendix
    sys.path.insert(0, ROOT)
    os.chdir(ROOT)
    import insert_screenshots
    insert_screenshots.main()
    if results:
        failed = [c for c, ok in results.items() if not ok]
        print(f"\nRan {len(results)} case(s): {len(results) - len(failed)} passed, {len(failed)} failed")
        if failed:
            print("Re-run failed ones with: python run_all.py " + " ".join(failed))


if __name__ == "__main__":
    main()
