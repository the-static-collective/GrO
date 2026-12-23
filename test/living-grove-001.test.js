import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("one Compost idea grows three GrO siblings; only two make the new player", {
  skip: !process.env.GRO_RELATTE || !process.env.GRO_COMPOST
}, (t) => {
  const folder = mkdtempSync(join(tmpdir(), "living-grove-test-"));
  t.after(() => rmSync(folder, {recursive:true, force:true}));
  const output = join(folder, "receipt.json");
  const run = spawnSync(process.execPath, [
    "examples/living-grove-001.mjs", process.env.GRO_RELATTE, process.env.GRO_COMPOST, output
  ], { encoding:"utf8", timeout:90000 });
  assert.equal(run.status, 0, run.stderr || run.error?.message);
  const r = JSON.parse(readFileSync(output, "utf8"));
  assert.equal(r.schema, "gro.living-grove-specimen/1");
  assert.equal(r.source.labPasses, 6);
  assert.match(r.source.brief, /^[a-f0-9]{64}$/);
  assert.deepEqual(r.branches.map(x => x.name), ["dedupe","resume","rotation"]);
  assert.equal(new Set(r.branches.map(x => x.checkpoint)).size, 3);
  assert.deepEqual(r.recombinant.parents, r.branches.slice(0,2).map(x=>x.crossing).sort());
  assert.deepEqual(r.recombinant.heldOut, [{id:"B", seconds:37},{id:"A",seconds:0}]);
  assert.ok(r.recombinant.freshAdmission);
  assert.equal(r.fork.canonical, null);
  assert.deepEqual(r.preserved, {sibling:"rotation", byteIdentical:true, verifiedAgain:true, playableElsewhere:true});
  assert.deepEqual(Object.keys(r.source).sort(), ["brief","labPasses","ref"]);
  assert.deepEqual(Object.keys(r.source.ref).sort(), ["card","locator"]);
});
