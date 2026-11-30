# insert_screenshots.py
"""
Insert screenshots into PATHWAY-Appendix-D-E-Testing.docx automatically.

1. Put this script, the appendix .docx, and a folder named "screenshots" in the same folder.
2. Save each screenshot in "screenshots" using this naming:
       Case-001_1.png   -> first box of Case-001 (the action / "before")
       Case-001_2.png   -> second box of Case-001 (the result / "after")
       IntegTestCase-01_1.png -> first box (Module 1)
       IntegTestCase-01_2.png -> second box (Module 2)
   (.png, .jpg and .jpeg all work)
3. Run:   python insert_screenshots.py
   Optional: python insert_screenshots.py --checklist   (makes a list of every screenshot to take)

Output: PATHWAY-Appendix-D-E-Testing-FILLED.docx  (your original file is not changed)
Requirements: pip install python-docx pillow
"""
import csv
import re
import sys
from pathlib import Path

from docx import Document
from docx.shared import Inches
from PIL import Image

HERE = Path(__file__).resolve().parent
DOCX_IN = HERE / "PATHWAY-Appendix-D-E-Testing.docx"
DOCX_OUT = HERE / "PATHWAY-Appendix-D-E-Testing-FILLED.docx"
SHOTS = HERE / "screenshots"
MAX_W, MAX_H = 5.8, 2.3          # inches: fits inside each screenshot box
TAG = re.compile(r"\[INSERT SCREENSHOT: ((?:Case-\d{3})|(?:IntegTestCase-\d{2})) – (.*)\]")


def placeholders(doc):
    """Yield (paragraph, case_id, part_number, what_to_capture) for every box, in order."""
    seen = {}
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                for p in cell.paragraphs:
                    m = TAG.search(p.text)
                    if m:
                        case_id = m.group(1)
                        seen[case_id] = seen.get(case_id, 0) + 1
                        yield p, case_id, seen[case_id], m.group(2)


def find_image(case_id, part):
    for ext in (".png", ".jpg", ".jpeg", ".PNG", ".JPG", ".JPEG"):
        f = SHOTS / f"{case_id}_{part}{ext}"
        if f.exists():
            return f
    return None


def fit(path):
    with Image.open(path) as im:
        w, h = im.size
    width = min(MAX_W, MAX_H * w / h)
    return Inches(width)


def make_checklist(doc):
    out = HERE / "screenshot_checklist.csv"
    with open(out, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.writer(f)
        writer.writerow(["File name to save", "What to capture", "Done?"])
        for _, case_id, part, what in placeholders(doc):
            writer.writerow([f"{case_id}_{part}.png", what, ""])
    print(f"Checklist saved: {out.name}  (open it in Excel)")


def main():
    if not DOCX_IN.exists():
        sys.exit(f"Cannot find {DOCX_IN.name} next to this script.")
    doc = Document(DOCX_IN)

    if "--checklist" in sys.argv:
        make_checklist(doc)
        return

    SHOTS.mkdir(exist_ok=True)
    inserted, missing = 0, []
    for p, case_id, part, what in list(placeholders(doc)):
        img = find_image(case_id, part)
        if not img:
            missing.append(f"{case_id}_{part}.png  ->  {what}")
            continue
        for r in p.runs:                 # remove the yellow placeholder text
            r._element.getparent().remove(r._element)
        p.add_run().add_picture(str(img), width=fit(img))
        inserted += 1

    doc.save(DOCX_OUT)
    print(f"Inserted {inserted} screenshot(s) -> {DOCX_OUT.name}")
    if missing:
        print(f"\nStill missing {len(missing)}:")
        for m in missing:
            print("  ", m)


if __name__ == "__main__":
    main()
