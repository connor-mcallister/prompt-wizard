"""Import and validate the supplied reference package. No third-party packages/network.

Original files are read only. Derived JSON preserves all tabs/tables and provenance.
Run from anywhere: python tools/import_reference.py [--check].
"""
from pathlib import Path
from collections import Counter, defaultdict
import argparse
import hashlib
import json
import re
from inspect_workbooks import read_workbook

ROOT = Path(__file__).resolve().parents[1]
FILES = ["01_Performance_Benchmarks.xlsx", "02_Interaction_Quality.xlsx", "03_Responsible_AI.xlsx", "AI_Librarian_LiveBench_Reference.xlsx"]

def col_index(name):
    value = 0
    for c in name: value = value * 26 + ord(c) - 64
    return value

def col_name(index):
    result = ""
    while index:
        index, mod = divmod(index - 1, 26)
        result = chr(65 + mod) + result
    return result

def table_records(book, name):
    for sheet in book["sheets"]:
        for table in sheet["tables"]:
            if table["name"] != name: continue
            a, start, b, end = re.fullmatch(r"([A-Z]+)(\d+):([A-Z]+)(\d+)", table["ref"]).groups()
            first, last = col_index(a), col_index(b)
            values = {r["row"]: r["cells"] for r in sheet["rows"]}
            result = []
            for row in range(int(start) + 1, int(end) + 1):
                record = {header: values.get(row, {}).get(f"{col_name(col)}{row}") for col, header in zip(range(first, last + 1), table["columns"])}
                record["_locator"] = {"file": book["file"], "sheet": sheet["name"], "table": name, "range": f"{a}{row}:{b}{row}"}
                result.append(record)
            return result
    raise ValueError(f"Missing required table: {name}")

def identity(record): return {k:v for k,v in record.items() if k != "_locator"}

def get_metadata(book, name):
    return {r["Field"]: r["Recorded value"] for r in table_records(book, name)}

def build_snapshot():
    books = [read_workbook(ROOT / f) for f in FILES]
    p, iq, rai, overlap = books
    original = json.loads((ROOT / "AI_Librarian_LiveBench_Reference.json").read_text(encoding="utf-8"))
    model_rows = table_records(p, "tbl_P_LiveBench_livebench_model_registry")
    score_rows = table_records(p, "tbl_P_LiveBench_livebench_raw_scores")
    model_lookup = {m["id"]:m for m in original["models"]}
    models = []
    for r in model_rows:
        m = model_lookup[r["Model ID in snapshot"]]
        configuration = {"effort": r["Effort as listed"], "version": r["Version as listed"], "tools": "benchmark harness; consumer mapping unverified"}
        models.append({"id":m["id"], "name":r["Display name"], "family":r["Family"], "familyId":m["family_id"], "developer":r["Organization as listed"], "configuration":configuration, "availability":"unknown", "cost":"unknown", "apiModelId":None, "consumerAppAvailability":None, "locator":r["_locator"]})
    by_id = {m["id"]:m for m in models}
    performance = [{"id":r["Record ID"], "modelId":r["Model ID"], "metric":r["Suite ID"], "value":r["Published score /100"], "unit":"0-100", "scale":[0,100], "direction":"higher", "sourceId":"livebench-2026-10-25", "snapshotDate":r["Benchmark release"], "configuration":by_id[r["Model ID"]]["configuration"], "evidenceStatus":"published_result", "runsPerSuite":1, "releaseOverallWeight":r["Release weight"], "originalSourceId":r["Source ID"], "locator":r["_locator"]} for r in score_rows]
    crosswalk = table_records(p, "tbl_P_Arena_10")
    arena = []
    for view in ("text", "style_control", "factuality"):
        for i,r in enumerate(table_records(p, "tbl_P_Arena_arena_" + view), 1):
            matches = [c for c in crosswalk if c["Arena label"] == r["Exact Arena model / configuration"]]
            arena.append({"id":f"arena-{view}-{i:02}", "sourceId":"arena-2026-11-11", "view":view, "name":r["Exact Arena model / configuration"], "family":r["Project family"], "value":r["Rating"], "ciLower":r["CI lower"], "ciUpper":r["CI upper"], "battleCount":r["Battle count"], "sourceRank":r["Source rank"], "snapshotDate":r["Publish date"], "unit":"Arena rating; not accuracy percent", "evidenceStatus":"published_result", "modelId":matches[0]["LiveBench ID"] if matches else None, "matchStatus":matches[0]["Match status"] if matches else "no_exact_name_match", "configuration": {"effort":matches[0]["Arena effort"] if matches else None, "harness":"unverified"}, "numericBlendEligible":False, "locator":r["_locator"]})
    criteria = []
    for family,source in (("Horvitz","horvitz-1999"),("HAX","hax-2019"),("Nielsen","nielsen-1994")):
        checks = {r["ID"]:r for r in table_records(iq, f"tbl_I_{family}_02")}
        for r in table_records(iq, f"tbl_I_{family}_01"):
            c = checks[r["ID"]]
            criteria.append({"id":r["ID"], "sourceId":source, "label":r["Adapted label"], "description":r["Source basis: concise paraphrase"], "canonicalKeys":[x.strip() for x in r["Canonical criterion keys"].split(";")], "targetLevel":r["Applicable assessment target"], "evidenceStatus":"framework_criterion", "assessmentStatus":"not_tested", "check":c["Observable check"], "suggestedEvidence":c["Suggested evidence or measurement"], "candidateIntervention":c["Candidate intervention"], "effectStatus":"not_tested", "limitations":c["Validation boundary"], "locator":r["_locator"]})
    for number in ("01","02"):
        for r in table_records(rai, "tbl_R_NIST_AI_RMF_" + number):
            criteria.append({"id":r.get("Criterion ID",r.get("Risk ID")), "sourceId":"nist-2023-2024", "label":r.get("Characteristic",r.get("NIST risk name")), "description":r.get("Meaning (paraphrase)",r.get("Risk description (paraphrase)")), "targetLevel":r.get("Assessment level","Context-specific system risk"), "evidenceStatus":"framework_criterion", "assessmentStatus":"not_tested", "check":r.get("Observable evidence / proposed check",r.get("Proposed check")), "locator":r["_locator"], "sourceRecord":identity(r)})
    for r in table_records(rai, "tbl_R_TrustLLM_01"):
        criteria.append({"id":r["Dimension ID"], "sourceId":"trustllm-2024", "label":r["Dimension"], "description":r["Meaning (paraphrase)"], "targetLevel":r["Assessment level"], "evidenceStatus":"historical_method", "assessmentStatus":"not_assessed", "historicalStudyStatus":r["Original study status"], "limitations":r["Interpretation limit"], "locator":r["_locator"]})
    for r in table_records(rai, "tbl_R_FMTI_fmti_indicators"):
        criteria.append({"id":r["Indicator ID"], "sourceId":"fmti-2025-12", "label":r["Official indicator name"], "description":r["Disclosure assessed (paraphrase)"], "domain":r["Domain"], "targetLevel":"provider_disclosure", "evidenceStatus":"disclosure_criterion", "locator":r["_locator"]})
    responsible = [{"id":f"fmti25-{r['Developer']}-{r['Indicator ID']}", "sourceId":"fmti-2025-12", "developer":r["Developer"], "criterionId":r["Indicator ID"], "value":r["Official score (0/1)"], "domain":r["Domain"], "snapshotDate":r["Source release"], "targetLevel":"provider_disclosure", "evidenceStatus":"historical_disclosure_assessment", "unit":"binary published disclosure criterion met", "limitations":"December 2025 disclosure assessment. Not current model safety, privacy or performance.", "locator":r["_locator"]} for r in table_records(rai, "tbl_R_FMTI_fmti_raw_ratings")]
    source_defs = [
      ("livebench-2026-10-25","LiveBench 2.0","https://livebench.ai/data/20261025/table.csv","2026-10-25","2026-10-30",p,"tbl_P_LiveBench_source_metadata","published_result"),
      ("arena-2026-11-11","Arena","https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset","2026-11-11","2026-11-14",p,"tbl_P_Arena_source_metadata","published_result"),
      ("artificial-analysis-method","Artificial Analysis methodology","https://artificialanalysis.ai/methodology",None,"2026-11-14",p,"tbl_P_Artificial_Analysis_source_metadata","not_collected"),
      ("horvitz-1999","Horvitz: Mixed-Initiative User Interfaces","https://erichorvitz.com/chi99horvitz.pdf","1999","2026-11-14",iq,"tbl_I_Horvitz_source_metadata","framework_criterion"),
      ("hax-2019","HAX: Guidelines for Human-AI Interaction","https://www.microsoft.com/en-us/research/publication/guidelines-for-human-ai-interaction/","2019","2026-11-14",iq,"tbl_I_HAX_source_metadata","framework_criterion"),
      ("nielsen-1994","Nielsen usability heuristics","https://www.nngroup.com/articles/ten-usability-heuristics/","1994; article reviewed 2024","2026-11-14",iq,"tbl_I_Nielsen_source_metadata","framework_criterion"),
      ("nist-2023-2024","NIST AI RMF and GenAI profile","https://www.nist.gov/itl/ai-risk-management-framework","2023 / July 2024","2026-11-14",rai,"tbl_R_NIST_AI_RMF_source_metadata","framework_criterion"),
      ("trustllm-2024","TrustLLM historical methodology","https://proceedings.mlr.press/v235/huang24x.html","2024","2026-11-14",rai,"tbl_R_TrustLLM_source_metadata","historical_method"),
      ("fmti-2025-12","Foundation Model Transparency Index","https://github.com/stanford-crfm/fmti/tree/main/Dec2025","2025-12","2026-11-14",rai,"tbl_R_FMTI_source_metadata","historical_disclosure_assessment")]
    sources = [{"id":sid,"title":title,"url":url,"date":date,"publicationDate":date,"retrievalDate":retrieved,"evidenceStatus":status,"provenance":{"file":book["file"],"metadataTable":table,"sha256":hashlib.sha256((ROOT/book["file"]).read_bytes()).hexdigest()},"metadata":get_metadata(book,table)} for sid,title,url,date,retrieved,book,table,status in source_defs]
    sources[0]["sourceManifest"] = original["snapshot"]["source_manifest"]
    sources[1]["sourceManifest"] = [identity(r) for r in table_records(p,"tbl_P_Arena_11")]
    sources[-1]["attribution"] = "FMTI research team, Stanford CRFM. December 2025 edition. CC BY 4.0."
    sources[1]["attribution"] = "Arena / lmarena-ai leaderboard dataset, revision 4ca698d9bb5780db156459679d5c7e6dff4edbd3. CC BY 4.0."
    limitations = original["limitations"] + [original["snapshot"]["source_discrepancy"], "Arena views reuse one publisher's observations. All harness matches remain unverified; no Arena numerical blending or mixed-evidence judgment is inferred.", "Framework criteria are not current-product ratings; Artificial Analysis contributes no model values.", "FMTI records assess December 2025 developer disclosures, not current-model safety or performance."]
    snapshot = {"schemaVersion":"1.0", "snapshotId":"ai-librarian-reference-2026-11-15-v1", "compiledDate":"2026-11-15", "sources":sources,"models":models,"performance":performance,"arena":arena,"arenaCrosswalk":[{**identity(r),"locator":r["_locator"]} for r in crosswalk],"criteria":criteria,"responsibleAI":responsible,"limitations":limitations,"taskMappings":[{**identity(r),"locator":r["_locator"]} for r in table_records(p,"tbl_P_LiveBench_livebench_task_limits")],"approvedAssessments":[]}
    validate(snapshot, books, original)
    return snapshot, books

def require(condition, message):
    if not condition: raise ValueError(message)

def validate(s, books=None, original=None):
    require(len(s["models"])==20,"Expected 20 LiveBench models")
    require(len(s["performance"])==140,"Expected 140 LiveBench suite scores")
    require(len(s["arena"])==54,"Expected 54 Arena records")
    require(len(s["responsibleAI"])==1300,"Expected 1300 FMTI cells")
    require(len(s["criteria"])==167,"Expected 40 interaction + 19 NIST + 8 TrustLLM + 100 FMTI definitions")
    model_ids = {m["id"] for m in s["models"]}
    require(len(model_ids)==20,"Duplicate model IDs")
    seen=set()
    for r in s["performance"]:
        key=(r["modelId"],r["metric"])
        require(key not in seen,f"Duplicate performance key {key}")
        seen.add(key)
        require(r["modelId"] in model_ids,"Unmatched model reference")
        require(isinstance(r["value"],(int,float)) and not isinstance(r["value"],bool) and 0<=r["value"]<=100,"Invalid LiveBench numeric value")
    fmtikeys = {(r["developer"],r["criterionId"]) for r in s["responsibleAI"]}
    require(len(fmtikeys)==1300,"Duplicate FMTI cells")
    require(all(type(r["value"]) is int and r["value"] in (0,1) for r in s["responsibleAI"]),"FMTI must preserve binary zero/one")
    require(len({r["developer"] for r in s["responsibleAI"]})==13,"Expected 13 FMTI developers")
    domains=Counter(c["domain"] for c in s["criteria"] if c["sourceId"]=="fmti-2025-12")
    require(dict(domains)=={"Upstream":34,"Model":30,"Downstream":36},f"FMTI domain mismatch {domains}")
    for r in s["arena"]:
        require(isinstance(r["value"],(int,float)) and r["ciLower"]<=r["value"]<=r["ciUpper"],"Arena CI/rating invalid")
        require(r["numericBlendEligible"] is False,"Arena blend must remain disabled")
    if original:
        source_models={m["id"]:m for m in original["models"]}
        for r in s["performance"]: require(r["value"]==source_models[r["modelId"]]["scores"][r["metric"]],"Workbook / duplicate JSON score discrepancy")
        for m in s["models"]:
            vals=[r for r in s["performance"] if r["modelId"]==m["id"]]
            overall=sum(r["value"]*r["releaseOverallWeight"] for r in vals)/sum(r["releaseOverallWeight"] for r in vals)
            require(abs(round(overall,2)-source_models[m["id"]]["overall_weighted"])<0.001,"Saved overall does not reconcile")
    if books:
        overlap=table_records(books[3],"ExactModelResults")
        metric_headers={"long_agentic":"Agentic","design":"Design","coding":"Coding","browser":"Browser Use","data_analysis":"Data Analysis","research":"Research","reasoning":"Reasoning"}
        overlap_by_id={r["LiveBench model ID"]:r for r in overlap}
        for r in s["performance"]: require(r["value"]==overlap_by_id[r["modelId"]][metric_headers[r["metric"]]],"Duplicate XLSX score discrepancy")

def write_json(path, data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")

def write_snapshot(path, snapshot, archive_dir):
    """Keep a snapshot ID immutable and retain exact bytes before a version change."""
    path,archive_dir=Path(path),Path(archive_dir)
    new_id=snapshot.get("snapshotId")
    require(isinstance(new_id,str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*",new_id),"Snapshot ID must be a nonempty filename-safe version identifier")
    if path.exists():
        original_bytes=path.read_bytes()
        previous=json.loads(original_bytes.decode("utf-8"))
        old_id=previous.get("snapshotId")
        if previous==snapshot:
            return "unchanged"
        require(old_id!=new_id,
                f"Refusing to overwrite changed content under snapshotId {new_id!r}. "
                "Review the changed source/mapping, then bump snapshotId in build_snapshot() "
                "in tools/import_reference.py to a new version and rerun. "
                "The existing snapshot has been preserved.")
        require(isinstance(old_id,str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*",old_id),"Existing snapshot lacks a filename-safe snapshotId; preserve and resolve it manually before replacing")
        archive_dir.mkdir(parents=True,exist_ok=True)
        content_hash=hashlib.sha256(original_bytes).hexdigest()
        archive_path=archive_dir/f"{old_id}-{content_hash}.json"
        if archive_path.exists():
            require(archive_path.read_bytes()==original_bytes,"Snapshot archive content conflicts; refusing to overwrite either file")
        else:
            # Exclusive creation keeps an existing immutable archive intact.
            with archive_path.open("xb") as archived:
                archived.write(original_bytes)
    write_json(path,snapshot)
    return "written"

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check",action="store_true",help="Rebuild in memory and verify bundled snapshot matches sources; write nothing")
    args=parser.parse_args()
    snapshot,books=build_snapshot()
    output=ROOT/"extension/data/reference.json"
    if args.check:
        saved=json.loads(output.read_text(encoding="utf-8"))
        require(saved==snapshot,"Bundled reference differs from rebuilt sources; run importer")
    else:
        write_snapshot(output,snapshot,ROOT/"data/snapshots")
        for b in books: write_json(ROOT/"data/extracted"/(Path(b["file"]).stem+".json"),b)
        audit={"snapshotId":snapshot["snapshotId"],"sourceFiles":[{"file":f,"sha256":hashlib.sha256((ROOT/f).read_bytes()).hexdigest()} for f in FILES+["AI_Librarian_LiveBench_Reference.json"]],"counts":{"models":20,"performance":140,"arena":54,"criteria":167,"fmtIRatings":1300},"workbooks":[{"file":b["file"],"tabs":[{"name":s["name"],"tables":len(s["tables"]),"nonemptyRows":len(s["rows"])} for s in b["sheets"]]} for b in books],"checks":["All workbook tabs and named table boundaries extracted","All 140 LiveBench scores equal consolidated workbook, duplicate JSON and duplicate XLSX","All 20 overall values independently recalculated from raw scores/release weights","All 54 Arena ratings lie in their published confidence intervals","All 1300 FMTI binary values preserved; 13 developers and 100 indicators","All 167 framework/criterion definitions kept separate from observations","Duplicate LiveBench representations counted once"],"limitations":snapshot["limitations"]}
        write_json(ROOT/"data/import-audit.json",audit)
    print(f"Reference validation passed: {len(snapshot['models'])} models, {len(snapshot['performance'])} suite scores, {len(snapshot['arena'])} Arena rows, {len(snapshot['criteria'])} definitions, {len(snapshot['responsibleAI'])} FMTI ratings. Duplicate representations counted once.")

if __name__=="__main__": main()
