"""Prepare rubric assessments; a human must inspect artifacts before approval.

This utility never runs APIs, assigns product ratings, or modifies original sources.
Published output is a separate qualitative collection, not a new numeric ranking.
"""
from pathlib import Path
from datetime import datetime, timezone
import argparse
import hashlib
import json
import sys

ROOT=Path(__file__).resolve().parents[1]
TARGETS=("model_response","product_ui","librarian","provider_disclosure")

def now(): return datetime.now(timezone.utc).isoformat(timespec="seconds")

def load(path): return json.loads(Path(path).read_text(encoding="utf-8"))

def save(path, data):
    path=Path(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")

def digest(record):
    content={k:v for k,v in record.items() if k not in ("reviewStatus","approval","submittedDigest","submittedAt")}
    return hashlib.sha256(json.dumps(content,sort_keys=True,ensure_ascii=False).encode()).hexdigest()

def artifact_hashes(record):
    hashes={}
    for artifact in record["artifactPaths"]:
        path=Path(artifact)
        if not path.is_absolute(): path=ROOT/path
        hashes[artifact]=hashlib.sha256(path.read_bytes()).hexdigest()
    comparison=record.get("comparisonArtifact")
    if comparison:
        path=Path(comparison)
        if not path.is_absolute(): path=ROOT/path
        hashes[comparison]=hashlib.sha256(path.read_bytes()).hexdigest()
    return hashes

def prepare(reference, target_type, target_identity, scenario_id, criterion_ids=None):
    selected=[c for c in reference["criteria"] if c["id"] in criterion_ids] if criterion_ids else [c for c in reference["criteria"] if c["sourceId"] in ("horvitz-1999","hax-2019","nielsen-1994")]
    if criterion_ids and len(selected)!=len(set(criterion_ids)): raise ValueError("Unknown criterion ID")
    if not selected: raise ValueError("No criteria selected")
    date=now()
    return {"schemaVersion":"1.0","referenceSnapshotId":reference["snapshotId"],"createdAt":date,"records":[{
        "id":f"{scenario_id}:{c['id']}","criterionId":c["id"],"sourceId":c["sourceId"],"canonicalKeys":c.get("canonicalKeys",[]),
        "criterion":c["label"],"check":c.get("check",c.get("description","")),"criterionLocator":c["locator"],
        "target":{"type":target_type,"identity":target_identity,"configuration":None,"platform":None,"tier":None},
        "scenarioId":scenario_id,"observationId":None,"observationDate":None,"method":None,"assessor":None,
        "applicability":"not_tested","observation":None,"interpretation":None,"artifactPaths":[],"limitations":None,
        "trialCount":None,"simulation":False,"evidenceStatus":"unreviewed_draft","reviewStatus":"draft","approval":None,
        "proposedIntervention":None,"effectStatus":"not_tested","comparisonArtifact":None
    } for c in selected]}

def validate_record(r, base_dir=ROOT):
    for key in ("id","criterionId","scenarioId","observationId","observationDate","method","assessor","limitations"):
        if not isinstance(r.get(key),str) or not r[key].strip(): raise ValueError(f"{r.get('id','record')}: missing {key}")
    target=r.get("target",{})
    if target.get("type") not in TARGETS or not target.get("identity"): raise ValueError("Exact target type/identity required")
    if target["type"]=="model_response" and not target.get("configuration"): raise ValueError("Model-response observation requires exact configuration")
    if target["type"]=="product_ui" and (not target.get("platform") or not target.get("tier")): raise ValueError("Product UI requires platform and tier (unknown may be recorded explicitly)")
    if r.get("applicability") not in ("applicable","not_applicable"): raise ValueError("Applicability must be reviewed explicitly")
    if not r.get("interpretation"): raise ValueError("Interpretation/applicability reason is required")
    if r["applicability"]=="applicable" and not r.get("observation"): raise ValueError("Concrete observation required")
    if not r.get("artifactPaths"): raise ValueError("At least one supporting artifact required")
    for artifact in r["artifactPaths"]:
        path=Path(artifact)
        if not path.is_absolute(): path=Path(base_dir)/path
        if not path.is_file(): raise ValueError(f"Supporting artifact does not exist: {artifact}")
    if r.get("effectStatus") not in ("not_tested","tested_helpful","tested_not_helpful","mixed_observed_effect"): raise ValueError("Unsupported effect status")
    if r.get("effectStatus")!="not_tested":
        artifact=r.get("comparisonArtifact")
        if not artifact or not (Path(base_dir)/artifact).is_file() or not isinstance(r.get("trialCount"),int) or r["trialCount"]<1: raise ValueError("Tested benefit needs comparison artifact and positive trial count")
    if r.get("simulation") is not False: raise ValueError("Illustrative fixtures cannot enter the approved evidence export")
    if r.get("evidenceStatus") not in ("unreviewed_draft","project_observation"): raise ValueError("Assessment cannot be labeled published source evidence")

def submit(record):
    validate_record(record)
    if record["reviewStatus"] not in ("draft","needs_review"): raise ValueError("Only a draft can be submitted; prepare a new record for an amendment")
    record["evidenceStatus"]="project_observation"
    record["artifactHashes"]=artifact_hashes(record)
    record["submittedDigest"]=digest(record)
    record["submittedAt"]=now()
    record["reviewStatus"]="needs_review"

def approve(record, reviewer, note):
    validate_record(record)
    if record.get("reviewStatus")!="needs_review": raise ValueError("Submit this draft for human review first")
    if digest(record)!=record.get("submittedDigest"): raise ValueError("Record changed after submission; resubmit before approval")
    if artifact_hashes(record)!=record.get("artifactHashes"): raise ValueError("Supporting artifact changed; resubmit before approval")
    if not reviewer.strip() or not note.strip(): raise ValueError("Named human reviewer and review note required")
    record["approval"]={"reviewer":reviewer,"note":note,"reviewedAt":now(),"contentDigest":digest(record)}
    record["reviewStatus"]="approved"

def approved_records(queue, reference):
    if queue.get("referenceSnapshotId")!=reference["snapshotId"]: raise ValueError("Reference snapshot changed; review mappings again")
    ids={c["id"] for c in reference["criteria"]}
    output=[]
    seen=set()
    for r in queue["records"]:
        if r.get("reviewStatus")!="approved": continue
        validate_record(r)
        if r["criterionId"] not in ids: raise ValueError("Unknown criterion")
        approval=r.get("approval") or {}
        if approval.get("contentDigest")!=digest(r) or not approval.get("reviewer") or not approval.get("note"): raise ValueError("Approval missing or stale")
        if artifact_hashes(r)!=r.get("artifactHashes"): raise ValueError("Supporting artifact changed after approval")
        if r["id"] in seen: raise ValueError("Duplicate assessment ID")
        seen.add(r["id"])
        output.append(dict(r))
    return output

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="command",required=True)
    p=sub.add_parser("prepare")
    p.add_argument("--target-type",choices=TARGETS,required=True)
    p.add_argument("--target",required=True)
    p.add_argument("--scenario",required=True)
    p.add_argument("--criterion",action="append")
    p.add_argument("--output",default="data/assessments/queue.json")
    p=sub.add_parser("submit")
    p.add_argument("queue")
    p.add_argument("--id",required=True)
    p=sub.add_parser("approve")
    p.add_argument("queue")
    p.add_argument("--id",required=True)
    p.add_argument("--reviewer",required=True,help="Name of the human who inspected the supporting artifacts")
    p.add_argument("--note",required=True,help="Human review conclusion and limits")
    p=sub.add_parser("export-approved")
    p.add_argument("queue")
    p.add_argument("--output",default="data/assessments/approved.json")
    args=parser.parse_args()
    reference=load(ROOT/"extension/data/reference.json")
    if args.command=="prepare":
        path=Path(args.output)
        if path.exists(): raise ValueError("Output already exists; choose a new queue filename to preserve previous work")
        save(path,prepare(reference,args.target_type,args.target,args.scenario,args.criterion))
        print(f"Prepared {path}. Fill observation fields, then submit for human review. No assessments have run.")
        return
    queue=load(args.queue)
    if args.command=="export-approved":
        records=approved_records(queue,reference)
        save(args.output,{"schemaVersion":"1.0","referenceSnapshotId":reference["snapshotId"],"exportedAt":now(),"purpose":"Human-reviewed qualitative observations. No numeric ranking weights assigned.","records":records})
        print(f"Exported {len(records)} approved observations. Drafts and illustrative fixtures excluded.")
        return
    records=[r for r in queue["records"] if r["id"]==args.id]
    if len(records)!=1: raise ValueError("Assessment ID missing or duplicated")
    if args.command=="submit": submit(records[0])
    elif args.command=="approve": approve(records[0],args.reviewer,args.note)
    save(args.queue,queue)
    print(f"{args.id}: {records[0]['reviewStatus']}")

if __name__=="__main__":
    try: main()
    except (ValueError,KeyError,OSError) as exc:
        print(f"Assessment error: {exc}",file=sys.stderr)
        sys.exit(1)
