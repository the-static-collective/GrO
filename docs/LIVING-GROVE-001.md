# Living Grove 001: one idea, three siblings, two parents

This specimen connects the [Workbench Living Grove](https://github.com/the-static-collective/static-workbench/blob/b150dc81fca61ba2fd1c10ddd33b9670e0e2e396/tools/compost/LIVING-GROVE.md)
with GrO's native Tenet, checkpoint, fork and recombination machinery. It
starts after the creative-reading stage, using the fictional jukebox and
the reviewed Seed Factory adapter. It doesn't require Idea Grove or a
model to produce the same test outcomes.

1. **One idea.** Run Compost's import, brief and two-step plant commands
   against the bundled fixture. Verify the file inventory and run the six
   lab cases. The GrO invitation carries the brief ID, not the excerpt;
   the prepared seed carries the plan ID. The root lineage is verified
   and checkpointed using real local reLATTE crossings.
2. **Three continuations.** Deduplication, resume position, and fair
   rotation each get a separate experiment and receiver. Each result is
   checked against an expected answer. Each successor binds its result
   digest and gets a native lineage checkpoint from the same root. The
   three-way fork selects no canonical branch.
3. **Only two parents.** Admit dedupe and resume in a fourth room. GrO
   refuses to compose with a missing admission. On a new queue input,
   the combination emits one resume point per track: B at 37 seconds, A
   at zero. The recombinant lists only those two parents and doesn't
   inherit their admissions.
4. **Third sibling survives.** Independently reverify rotation and admit
   it in another room. It still provides a playable invitation; its
   payload, crossing and checkpoint are unchanged, as are the other two.
   Receiving the recombinant alone was not enough to make it playable.

## Replay

Use Node 24 and Python 3.11 or newer. Obtain these trusted checkouts and
install reLATTE's dependencies before going offline:

- [reLATTE at 87006f3](https://github.com/the-static-collective/reLATTE/tree/87006f3265103a8abe387d81597c58aeb39b0beb)
- [Static Workbench at b150dc8](https://github.com/the-static-collective/static-workbench/tree/b150dc81fca61ba2fd1c10ddd33b9670e0e2e396)

From GrO, with a new output filename:

```sh
node examples/living-grove-001.mjs /path/to/reLATTE /path/to/static-workbench ./living-grove-receipt.json
GRO_RELATTE=/path/to/reLATTE GRO_COMPOST=/path/to/static-workbench node --test test/living-grove-001.test.js
```

The command runs the trusted checkout's fixed fictional fixture only.
It creates its own disposable stores and refuses to overwrite an existing
receipt. No accounts, deployment, network requests or personal inputs are
needed for the replay. Its JSON records the selected citation, the exact
parent IDs, observed test outcomes and the new local admission. The test
outcomes repeat; crossing IDs may differ because the example generates
fresh local signing keys. The JSON is a specimen summary, not a standalone
verification package or an automatic Compost return.

Scope: this does not admit arbitrary archives, generalize the jukebox
into a media player, run GrO in the Living Grove browser desk, or send
anything back to the original archive.
