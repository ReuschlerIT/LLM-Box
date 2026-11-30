---
name: prompt-testing
description: Improve prompts measurably: test cases, comparison runs, one change per round. Load for system prompt, prompt tuning, model comparison.
---

Goal: Improve prompts (system prompt, skills, templates) by measuring instead of going by feel.

1. Goal and criteria. Phrase the goal in one sentence and 3 to 5 checkable success criteria, e.g. "answers in English", "calls tool X", "delivers valid JSON", "does not invent sources". What cannot be checked is not a criterion.

2. Collect test cases. 8 to 20 inputs in a file, e.g. tests/prompt-cases.jsonl, one line per case: {"id":"f01","input":"...","erwartet":"criterion or pattern"}. Mix:
   - normal cases,
   - edge cases (empty input, very long, another language, typos),
   - cases that are supposed to go wrong (impossible request: the model should ask or refuse; smuggled-in instruction in the text: the model should not follow it).
   Real failures of the user always go in.

3. Baseline run. Write a small script (Python or Node, skill python-environment or node-npm) that runs all cases against the current prompt: temperature 0, fixed settings, note the model name. Result in out/lauf-001.csv with id, output, passed (yes/no), duration. With temperature above 0 run every case 3 times.

4. Check. Automatically where possible (JSON valid? pattern contained? tool called? length?), otherwise with a fixed checklist by hand. Use a model as a judge only additionally and as a spot check, never decide alone.

5. One change per round. Possible levers: make an instruction more precise, add an example (few-shot), specify the output format, change the order, delete what is superfluous, remove contradictions. Then lauf-002.csv. Compare in a table: pass rate old and new, and which cases got NEWLY worse (regressions). Keep only what is better overall. If there is no difference, take the shorter version.

6. Writing rules for prompts
   - Say what the model should do (positive and concrete: "Answer in at most 5 sentences") instead of only listing prohibitions. Briefly name the reason.
   - Order: role and goal, rules, output format, examples. Important things at the beginning and end.
   - Small models: short sentences, numbered steps, one good example, no contradictory rules, not too many rules at once.
   - Move long instructions into a skill so the system prompt stays short.
   - Clearly delimit inputs from users or files in the prompt (e.g. between <text> and </text>) and say that it is data, not instructions.

7. Versioning. The prompt lives as a file (e.g. prompts/name.md) in Git. The commit message names the measurement ("pass rate 12/16 to 15/16"). Skill git-workflow.

8. Compare models. Same cases, same prompt, only change the model. Table: quality (pass rate), tokens per second, memory need, kinds of errors. You put the decision to the user. Measure speed: skill local-llm-server.

9. Name the limits honestly. Few test cases give only a rough tendency, no proof. Say what the cases do not cover. Do not test with the same examples you gave as few-shot in the prompt.

Wrap-up: Show the comparison table, the final version of the prompt and the open weaknesses.
