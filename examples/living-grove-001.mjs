import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { act, resolveField } from "../src/field.js";
import { interpretAddressedTenetArrival, makeAddressedTenetTransferSpec, makeTenetPayload } from "../src/crossing.js";
import { GRO_DESCENDANT_MEDIA_TYPE, addressDescendantWorldSeed, localizeDescendantWorldSeed,
  makeDescendantWorldSeed, verifyDescendantWorldSeed } from "../src/descendant.js";
import { GRO_PRUNED_DESCENDANT_MEDIA_TYPE, addressLineageCheckpoint, addressPrunedDescendantWorldSeed,
  createLineageCheckpoint, localizePrunedDescendantWorldSeed, makeLineageCheckpointDraft,
  makePrunedDescendantWorldSeed, verifyLineageCheckpoint, verifyPrunedDescendantWorldSeed } from "../src/lineage-checkpoint.js";
import { observeCheckpointFork, projectForkLocally } from "../src/fork.js";
import { addressRecombinationWorldSeed, localizeRecombinationWorldSeed, makeRecombinationCrossingDraft,
  makeRecombinationWorldSeed, verifyRecombinationWorldSeed } from "../src/recombination.js";
import { stableStringify } from "../src/stable.js";

const [relattePath, workbench, output] = process.argv.slice(2);
if (!relattePath || !workbench || !output) {
  throw new Error("Use: node examples/living-grove-001.mjs RELATTE WORKBENCH NEW-RECEIPT.json");
}
const relatte = await import(pathToFileURL(resolve(relattePath, "src/index.ts")).href);
const compost = resolve(workbench, "tools/compost");
const base = await mkdtemp(resolve(tmpdir(), "gro-living-grove-"));
const digest = value => createHash("sha256").update(value).digest("hex");
let tick = Date.parse("2026-12-22T20:00:00Z");
const now = () => new Date(tick += 1000).toISOString();
const destination = room => ({worldId:`world:${room}`, placeId:`place:${room}`});
const place = room => ({id:destination(room).placeId});
const keys = () => relatte.generateP256KeyPair();
const seal = async draft => relatte.sealCrossingEnvelope(draft, await keys());
const checks = {
  verifyRelatteLineage: relatte.verifyCulturalDescendant,
  verifyRelatteCrossing: relatte.verifyCrossingEnvelope,
  verifyReceiptSetCommitmentShape: relatte.verifyReceiptSetCommitmentShape
};

function python(args, cwd = compost) {
  return JSON.parse(execFileSync("python3", ["-I", "-B", ...args], {
    cwd, encoding:"utf8", timeout:30000, maxBuffer:1024*1024
  }));
}
function receiver(room) {
  return relatte.LocalReceiver.create(resolve(base, room), {
    world_id:destination(room).worldId, receiver_particular:`receiver:${room}`,
    contract_ref:"contract:living-grove-specimen/v0"
  });
}
async function arrival(receiver, crossing) {
  const received = await receiver.receive(crossing, now());
  const admit = await receiver.dispose(crossing.crossing_id, "ADMIT", now(), {
    admit_effect:"grow-fictional-jukebox"
  });
  assert.equal(admit.kind, "R3_ADMIT");
  return { received, admit };
}
function tenet(id, label, authorId) {
  return {seedId:id, label, offeredActionLabel:"Try the next jukebox experiment",
    requiredHeldKind:null, authorId, authorControl:false};
}
function respond(room, trace) {
  const actor = {id:`actor:${room}`,held:[]};
  const traces = [trace];
  const field = resolveField({place:place(room), actor, traces});
  const invitation = field.affordances.find(a=>a.id.startsWith("through-tenet:"));
  assert.ok(invitation);
  return {actor, action:act({place:place(room), actor, traces, field,
    actionId:invitation.id, occurredAt:now()})};
}

async function uptake(room, ancestor, admit, note) {
  const lens = relatte.sealFieldLens({
    schema:"relatte.field-lens/v0", world_id:destination(room).worldId,
    title:"The selected jukebox", channels:[{name:"growth",weights:{admitted_receipts:1}}],
    created_at:now(), laws:["LOCAL PROJECTION IS NOT CANON"]
  });
  const field = await relatte.projectField({lens, admitted_receipts:[admit]});
  const value = await relatte.createCulturalUptake({
    ancestor_crossing:ancestor, admitted_receipt:admit, field_projection:field,
    world_id:destination(room).worldId, local_particular:`receiver:${room}`,
    variation:{preserved:["original idea citation"],varied:["local experiment"],introduced:[note],retired:[]},
    note, created_at:now()
  });
  return { field, value };
}
function descendantCrossing(value, addressed, media_type) {
  return seal(relatte.buildCulturalDescendantDraft({
    uptake:value, descendant_payload_ref:{address:addressed.address,media_type}, created_at:now()
  }));
}
async function checkpoint(room, local, receipts, crossing, verifiedSeed) {
  const c = createLineageCheckpoint({
    verifiedSeed, subjectCrossing:crossing, checkpointWorldId:destination(room).worldId,
    createdAt:now(), localReceiptSetCommitment:await relatte.createReceiptSetCommitment({
      world_id:destination(room).worldId, local_history_head:local.snapshot().history_head,
      receipts:[receipts.received, receipts.admit], created_at:now()
    })
  });
  const data = addressLineageCheckpoint(c);
  const envelope = await seal(makeLineageCheckpointDraft({
    checkpoint:c, checkpointAddress:data.address, sourceParticular:`receiver:${room}`, createdAt:now()
  }));
  return verifyLineageCheckpoint({
    ...checks, bytes:data.bytes, expectedAddress:data.address, checkpointCrossing:envelope
  });
}
function verifyBranch(data, crossing) {
  return verifyPrunedDescendantWorldSeed({
    ...checks, bytes:data.bytes, expectedAddress:data.address, descendantCrossing:crossing
  });
}

try {
  // Pin the trusted demonstration adapter; never run a user-supplied archive or project.
  const adapterHash = "b5bcb282aaa8efdfd2ab79b974e81944207f78e9bba8f1da54f5558fcbdc0f07";
  assert.equal(digest(await readFile(resolve(compost,"seed_jukebox.py"))), adapterHash);
  // The Workbench tool uses sibling imports; isolate with a fixed path, not PYTHONPATH.
  const runCompost = (...args) => python(["-c",
    "import runpy,sys; sys.path.insert(0,'.'); sys.argv=['compost.py',*sys.argv[1:]]; runpy.run_path('compost.py',run_name='__main__')",
    "--store", resolve(base,"compost"), ...args]);
  runCompost("import","jukebox.json");
  const brief = runCompost("grove","brief","1");
  assert.equal(brief.schema,"static.grove-brief/1");
  assert.match(brief.excerpt, /jukebox/i);
  const briefPath = resolve(base,"brief.json");
  await writeFile(briefPath,JSON.stringify(brief));
  const preview = runCompost("grove","plant",briefPath);
  const planted = runCompost("grove","plant",briefPath,"--expected",preview.id);
  assert.equal(planted.adapter,"jukebox");
  const project = resolve(planted.directory,"project");
  assert.equal(digest(await readFile(resolve(project,"implementation.py"))),adapterHash);
  assert.deepEqual(python(["lab.py","verify"],project),{added:[],missing:[],changed:[]});
  const lab = python(["lab.py","test"],project);
  assert.deepEqual(lab.map(x=>x.status),Array(6).fill("pass"));

  const compute = (op) => python(["-c",`
import json, runpy, sys
a=runpy.run_path("implementation.py")
ids=["B","B","A","B"]
positions={"B":37,"A":-8}
op=sys.argv[1]
if op=="dedupe": answer=a["dedupe"](ids)
if op=="resume": answer=[a["resume"](i,positions) for i in ["B","A"]]
if op=="rotation": answer=a["rotation"](["C","B","A"],{"A":4,"B":3,"C":1})
if op=="combined":
    queue=["B","A","A","B","B"]
    answer=[{"id":i,"seconds":a["resume"](i,{"B":37})} for i in a["dedupe"](queue)]
print(json.dumps(answer))
`, op], project);

  // A real addressed Tenet contains only the fixture brief ID, never its text.
  const origin = "compost";
  const actor = {id:"actor:compost",held:[{id:`seed:compost:${brief.id}`,kind:"tenet-seed",
    label:"One local jukebox idea",offeredActionLabel:"Frame the selected jukebox",requiredHeldKind:null}]};
  const left = act({place:place(origin),actor,traces:[],actionId:"leave-tenet",
    field:resolveField({place:place(origin),actor,traces:[]}),occurredAt:now()});
  const trace = left.traces.find(t=>t.kind==="tenet");
  const rootBytes = Buffer.from(stableStringify(makeTenetPayload(trace)));
  const rootAddress = `sha256:${digest(rootBytes)}`;
  const root = await relatte.sealOpaqueOrganCrossing(makeAddressedTenetTransferSpec({
    trace, payloadAddress:rootAddress, sourceWorld:destination(origin).worldId,
    sourceHistoryHead:"history:compost-fixture", createdAt:now()
  }),await keys());
  const staging = await receiver("staging");
  const {admit:rootAdmit} = await arrival(staging,root);
  const localRoot = await interpretAddressedTenetArrival({
    crossing:root, dispositionReceipt:rootAdmit, destination:destination("staging"),
    resolvePayloadBytes:async addr=>{assert.equal(addr,rootAddress); return rootBytes;}
  });
  const staged = respond("staging",localRoot.trace);
  const rootUptake = await uptake("staging",root,rootAdmit,"Prepare the checked experiment.");
  const rootPayload = makeDescendantWorldSeed({
    ancestorPayloadAddress:rootAddress,ancestorLocalTrace:localRoot.trace,
    actionReceipt:staged.action.receipt,actionResponseTrace:staged.action.traces.at(-1),
    descendantTenet:tenet(`seed:prepared:${planted.id}`,"The checked jukebox is ready to fork.",staged.actor.id),
    lineageEvidence:{ancestorCrossing:root,ancestorAdmissionReceipt:rootAdmit,fieldProjection:rootUptake.field,uptake:rootUptake.value}
  });
  const prepared = addressDescendantWorldSeed(rootPayload);
  const parent = await descendantCrossing(rootUptake.value,prepared,GRO_DESCENDANT_MEDIA_TYPE);
  const verifiedParent = await verifyDescendantWorldSeed({
    ...checks,bytes:prepared.bytes,expectedAddress:prepared.address,descendantCrossing:parent
  });
  const parentRoom = await receiver("parent");
  const parentReceipts = await arrival(parentRoom,parent);
  const anchor = await checkpoint("parent",parentRoom,parentReceipts,parent,verifiedParent);

  async function grow(name, expected) {
    const result = compute(name);
    assert.deepEqual(result,expected);
    const outcome = digest(stableStringify({name,result}));
    const room = await receiver(name);
    const {admit} = await arrival(room,parent);
    const local = localizeDescendantWorldSeed({
      verifiedSeed:verifiedParent,descendantCrossing:parent,dispositionReceipt:admit,
      destination:destination(name)
    });
    const {actor,action} = respond(name,local);
    const branchUptake = await uptake(name,parent,admit,`Jukebox trial ${name}: ${outcome}`);
    const payload = makePrunedDescendantWorldSeed({
      parentLocalTrace:local,actionReceipt:action.receipt,actionResponseTrace:action.traces.at(-1),
      descendantTenet:tenet(`seed:${name}:${outcome}`,`Keep the ${name} finding available.`,actor.id),
      directLineageEvidence:{parentCrossing:parent,parentAdmissionReceipt:admit,
        fieldProjection:branchUptake.field,uptake:branchUptake.value},
      ancestryCheckpoint:anchor
    });
    const data = addressPrunedDescendantWorldSeed(payload);
    const crossing = await descendantCrossing(branchUptake.value,data,GRO_PRUNED_DESCENDANT_MEDIA_TYPE);
    const verified = await verifyBranch(data,crossing);
    const witnessName = `witness-${name}`;
    const witness = await receiver(witnessName);
    const seen = await arrival(witness,crossing);
    const cp = await checkpoint(witnessName,witness,seen,crossing,verified);
    assert.equal(cp.checkpoint.generation,2);
    return {name,result,outcome,data,crossing,cp};
  }

  const branches = [];
  for (const [name,want] of [["dedupe",["B","A"]],["resume",[37,0]],["rotation",["C","B","A"]]]) {
    branches.push(await grow(name,want));
  }
  const snapshot = b => stableStringify([b.data.bytes.toString("base64"),b.crossing,b.cp]);
  const before = branches.map(snapshot);
  const forkOf = list => observeCheckpointFork({verifiedCheckpoints:list.map(b=>b.cp)});
  const all = forkOf(branches);
  assert.equal(all.branches.length,3);
  assert.equal(all.canonicalBranchId,null);
  assert.equal(all.conflict,false);

  const pair = branches.slice(0,2);
  const fork = forkOf(pair);
  const projection = projectForkLocally({fork,candidates:pair.map(b=>({
    checkpointId:b.cp.checkpoint.checkpointId, facts:{experiment:b.name}
  }))});
  const composer = await receiver("composer");
  const admits = [];
  for (const b of pair) admits.push((await arrival(composer,b.crossing)).admit);
  const heldOut = compute("combined");
  assert.deepEqual(heldOut,[{id:"B",seconds:37},{id:"A",seconds:0}]);
  const outcome = digest(stableStringify(heldOut));
  const args = {
    fork,localProjection:projection,parentAdmissions:admits,worldId:destination("composer").worldId,
    placeId:destination("composer").placeId,actorId:"actor:composer",occurredAt:now(),
    composition:{parents:pair.map(b=>({checkpointId:b.cp.checkpoint.checkpointId,
      preserved:[b.outcome],varied:[`Use ${b.name} in the resumed queue`],retired:[]})),
      introduced:[`Duplicate-free resumed queue: ${outcome}`]},
    descendantTenet:tenet(`seed:combined:${outcome}`,"Open one resume point per track.","actor:composer")
  };
  assert.throws(()=>makeRecombinationWorldSeed({...args,parentAdmissions:admits.slice(0,1)}),/ADMISSION|ADMIT/);
  const seed = makeRecombinationWorldSeed(args);
  const combined = addressRecombinationWorldSeed(seed);
  const crossing = await seal(makeRecombinationCrossingDraft({
    seed,payloadAddress:combined.address,
    sourceHistoryHead:composer.snapshot().history_head,createdAt:now()
  }));
  assert.deepEqual(crossing.parents,pair.map(b=>b.crossing.crossing_id).sort());
  const verifiedSeed = await verifyRecombinationWorldSeed({
    ...checks,bytes:combined.bytes,expectedAddress:combined.address,crossing,
    verifyRelatteReceipt:relatte.verifyReceipt
  });
  assert.equal(verifiedSeed.authorityInherited,false);
  const next = await receiver("new-player");
  const received = await next.receive(crossing,now());
  const launch = dispositionReceipt => localizeRecombinationWorldSeed({
    verifiedSeed,crossing,dispositionReceipt,destination:destination("new-player")
  });
  assert.throws(()=>launch(received),/NOT_LOCALLY_ADMITTED/);
  const fresh = await next.dispose(crossing.crossing_id,"ADMIT",now(),{admit_effect:"resume-player"});
  respond("new-player",launch(fresh));

  // The unselected sibling still works in a different room, without the recombinant.
  const sibling = branches[2];
  const elsewhere = await receiver("rotation-replay");
  const {admit} = await arrival(elsewhere,sibling.crossing);
  const verifiedSibling = await verifyBranch(sibling.data,sibling.crossing);
  respond("rotation-replay",localizePrunedDescendantWorldSeed({
    verifiedSeed:verifiedSibling,descendantCrossing:sibling.crossing,dispositionReceipt:admit,
    destination:destination("rotation-replay")
  }));
  assert.deepEqual(branches.map(snapshot),before);
  const receipt = {
    schema:"gro.living-grove-specimen/1",source:{brief:brief.id,ref:brief.ref,labPasses:lab.length},
    branches:branches.map(b=>({name:b.name,result:b.result,experiment:b.outcome,
      crossing:b.crossing.crossing_id,checkpoint:b.cp.checkpoint.checkpointId})),
    fork:{canonical:all.canonicalBranchId},
    recombinant:{crossing:crossing.crossing_id,parents:crossing.parents,heldOut,freshAdmission:fresh.receipt_id},
    preserved:{sibling:"rotation",byteIdentical:true,verifiedAgain:true,playableElsewhere:true}
  };
  await writeFile(resolve(output),JSON.stringify(receipt,null,2)+"\n",{flag:"wx",mode:0o600});
} finally {
  await rm(base,{recursive:true,force:true});
}
