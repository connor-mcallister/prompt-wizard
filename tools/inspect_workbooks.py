"""Read supplied XLSX files without modifying them (Python standard library)."""
from pathlib import Path
import json
import zipfile
import xml.etree.ElementTree as ET

NS = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"

def read_workbook(path):
    with zipfile.ZipFile(path) as z:
        strings = []
        if "xl/sharedStrings.xml" in z.namelist():
            strings = ["".join(x.itertext()) for x in ET.fromstring(z.read("xl/sharedStrings.xml"))]
        rels = {x.attrib["Id"]: x.attrib["Target"] for x in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
        sheets = []
        for sheet in ET.fromstring(z.read("xl/workbook.xml")).find("s:sheets", NS):
            target = rels[sheet.attrib[R]].lstrip("/")
            if not target.startswith("xl/"): target = "xl/" + target
            root = ET.fromstring(z.read(target))
            rows = []
            for row in root.findall("s:sheetData/s:row", NS):
                cells = {}
                formulas = {}
                for c in row.findall("s:c", NS):
                    typ = c.attrib.get("t")
                    f = c.find("s:f", NS)
                    if f is not None: formulas[c.attrib["r"]] = f.text
                    v = c.find("s:v", NS)
                    value = None if v is None else v.text
                    if typ == "s" and value is not None: value = strings[int(value)]
                    elif typ == "inlineStr": value = "".join(c.find("s:is", NS).itertext())
                    elif typ == "b": value = value == "1"
                    elif typ not in ("str", "e") and value is not None:
                        try:
                            value = float(value)
                            if value.is_integer(): value = int(value)
                        except ValueError: pass
                    if value is not None: cells[c.attrib["r"]] = value
                if cells or formulas: rows.append({"row": int(row.attrib["r"]), "cells": cells, **({"formulas": formulas} if formulas else {})})
            sheet_rels_path = str(Path(target).parent / "_rels" / (Path(target).name + ".rels")).replace("\\", "/")
            tables = []
            if sheet_rels_path in z.namelist():
                for rel in ET.fromstring(z.read(sheet_rels_path)):
                    if rel.attrib.get("Type", "").endswith("/table"):
                        import posixpath
                        table_path = posixpath.normpath(posixpath.join(posixpath.dirname(target), rel.attrib["Target"]))
                        if table_path.startswith("/"): table_path = table_path[1:]
                        t = ET.fromstring(z.read(table_path))
                        tables.append({"name": t.attrib["name"], "ref": t.attrib["ref"], "columns": [x.attrib["name"] for x in t.find("s:tableColumns", NS)]})
            sheets.append({"name": sheet.attrib["name"], "rows": rows, "tables": tables})
        return {"file": str(path.name), "sheets": sheets}

if __name__ == "__main__":
    out = Path("data/extracted")
    out.mkdir(parents=True, exist_ok=True)
    for path in sorted(Path(".").glob("*.xlsx")):
        book = read_workbook(path)
        (out / (path.stem + ".json")).write_text(json.dumps(book, ensure_ascii=False, indent=2), encoding="utf-8")
        print(path.name)
        for s in book["sheets"]:
            print(" ", s["name"], len(s["rows"]), "nonempty rows")
            for row in s["rows"][:5]: print("   ", json.dumps(row, ensure_ascii=False))
