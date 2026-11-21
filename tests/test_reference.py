"""Meaningful source integrity and assessment-gate checks (standard library)."""
from pathlib import Path
import copy
import json
import sys
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"tools"))
from import_reference import build_snapshot, validate, write_snapshot
from assessments import prepare, submit, approve, approved_records

class ReferenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.snapshot,cls.books=build_snapshot()

    def test_duplicate_representations_count_once_and_sources_unchanged(self):
        saved=json.loads((ROOT/"extension/data/reference.json").read_text(encoding="utf-8"))
        self.assertEqual(saved,self.snapshot)
        self.assertEqual(len(saved["sources"]),9)
        self.assertEqual(len(saved["performance"]),140)
        self.assertEqual(len({(r['modelId'],r['metric']) for r in saved['performance']}),140)

    def test_invalid_score_and_duplicate_rejected(self):
        broken=copy.deepcopy(self.snapshot)
        broken["performance"][0]["value"]=None
        with self.assertRaises(ValueError): validate(broken)
        broken=copy.deepcopy(self.snapshot)
        broken["performance"][1]=broken["performance"][0]
        with self.assertRaises(ValueError): validate(broken)

    def test_disclosure_zero_is_real_and_availability_is_unknown(self):
        self.assertTrue(any(r["value"]==0 for r in self.snapshot["responsibleAI"]))
        self.assertTrue(all(r["targetLevel"]=="provider_disclosure" for r in self.snapshot["responsibleAI"]))
        self.assertTrue(all(m["consumerAppAvailability"] is None and m["apiModelId"] is None for m in self.snapshot["models"]))
        self.assertTrue(all(not r["numericBlendEligible"] for r in self.snapshot["arena"]))

    def make_queue(self):
        q=prepare(self.snapshot,"librarian","test-only prototype","TEST-GATE",["HX-09"])
        r=q["records"][0]
        r.update(observationId="test-event",observationDate="2026-11-15",method="automated gate test; not an actual product assessment",assessor="test fixture",applicability="applicable",observation="Synthetic gate-test content",interpretation="Only testing workflow validation",artifactPaths=["tests/test_reference.py"],limitations="Synthetic unit-test data; never exported to production")
        return q

    def test_draft_not_exported_and_approval_requires_submission(self):
        q=self.make_queue()
        self.assertEqual(approved_records(q,self.snapshot),[])
        with self.assertRaises(ValueError): approve(q["records"][0],"test fixture","gate test only")
        submit(q["records"][0])
        approve(q["records"][0],"test fixture","gate test only")
        self.assertEqual(len(approved_records(q,self.snapshot)),1)

    def test_mutation_after_review_invalidates_approval(self):
        q=self.make_queue()
        r=q["records"][0]
        submit(r)
        approve(r,"test fixture","gate test only")
        r["observation"]="Changed after review"
        with self.assertRaises(ValueError): approved_records(q,self.snapshot)

    def test_simulation_and_missing_artifact_rejected(self):
        q=self.make_queue()
        r=q["records"][0]
        r["simulation"]=True
        with self.assertRaises(ValueError): submit(r)
        r["simulation"]=False
        r["artifactPaths"]=["does-not-exist"]
        with self.assertRaises(ValueError): submit(r)

    def test_changed_content_requires_new_snapshot_id(self):
        with tempfile.TemporaryDirectory(prefix="snapshot-test-",dir=ROOT/"tests") as directory:
            base=Path(directory)
            output=base/"reference.json"
            original_bytes=b'{"snapshotId":"source-v1", "value": 1}\n'
            output.write_bytes(original_bytes)
            with self.assertRaisesRegex(ValueError,"bump snapshotId"):
                write_snapshot(output,{"snapshotId":"source-v1","value":2},base/"snapshots")
            self.assertEqual(output.read_bytes(),original_bytes)
            self.assertFalse((base/"snapshots").exists())

    def test_new_snapshot_id_archives_exact_previous_bytes(self):
        with tempfile.TemporaryDirectory(prefix="snapshot-test-",dir=ROOT/"tests") as directory:
            base=Path(directory)
            output=base/"reference.json"
            original_bytes=b'{"snapshotId":"source-v1", "value": 1}\r\n'
            output.write_bytes(original_bytes)
            new_snapshot={"snapshotId":"source-v2","value":2}
            write_snapshot(output,new_snapshot,base/"snapshots")
            archives=list((base/"snapshots").glob("source-v1-*.json"))
            self.assertEqual(len(archives),1)
            self.assertEqual(archives[0].read_bytes(),original_bytes)
            self.assertEqual(json.loads(output.read_text()),new_snapshot)
            # An identical rerun neither reformats nor creates another archive.
            current_bytes=output.read_bytes()
            self.assertEqual(write_snapshot(output,new_snapshot,base/"snapshots"),"unchanged")
            self.assertEqual(output.read_bytes(),current_bytes)
            self.assertEqual(len(list((base/"snapshots").glob("*.json"))),1)

if __name__=="__main__": unittest.main()
