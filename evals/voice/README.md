# Voice eval

Checks whether an Offer Autopsy draft sounds machine-written, and checks the checkers against the owner's own accept/reject labels.

    node evals/voice/run.mjs              both graders (the judge makes about 8 model calls)
    node evals/voice/run.mjs --no-judge   code checks only, no model calls

To add a case: copy a draft's issue JSON into `cases/`, then add its label to `labels.json`. Results are written to `results/<date>.json`.

Known limits (2026-12-07 run): 6 labeled cases, two of the labels weak. The code checks have no false alarms but miss the two oldest drafts. The judge scores noisily and rates those same drafts 2/5. Do not use the judge as a gate until it agrees with at least 8 of 10 labels over several runs.
