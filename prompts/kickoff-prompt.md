> Review update: network access follows active session permissions. Authorised npm installs, fixture refresh and smoke checks may run directly; unit tests remain offline. Phase 1 transport/widget/expiry follow SPEC.md.

# Codex kickoff prompt (copy-paste into `codex` at the repo root)

Repo: `~/Projects/hkbus-eta`  ·  Run: `cd ~/Projects/hkbus-eta && codex --sandbox workspace-write`

---

## Prompt 1 — first run only (orientation, no code)

```
Read AGENTS.md, then docs/SPEC.md, docs/API-CONTRACTS.md, docs/DESIGN.md and
docs/TASKS-PHASE-0-1.md. Also list fixtures/ and open one fixture per operator.

Then answer, in this order:
1. What is this project, in 3 sentences?
2. Which upstream APIs exist, and which are NOT yet verified?
3. What are the 5 rules you must never break?
4. Task T0.1 — list the exact commands you will run and the files you will create.
Do not write any code yet. Wait for my go-ahead.
```

## Prompt 2 — run one task

```
Implement task T0.1 from docs/TASKS-PHASE-0-1.md.

Rules:
- Follow AGENTS.md exactly. Do not skip the acceptance criteria.
- No new dependencies beyond those listed in AGENTS.md §2 for this task.
- Run npm run typecheck, npm run lint and npm test at the end and paste the real output.
- Commit once with a conventional message.
- Report: files changed / commands run / actual output / anything you could not verify.

If something in the spec is ambiguous or missing, ask me before writing code.
```

## Prompt 3 — the same pattern for every later task

```
Implement task T0.2 from docs/TASKS-PHASE-0-1.md.
(…same Rules block as Prompt 2…)
```

## Prompt 4 — review pass (after every 3 tasks)

```
Review your last 3 commits against docs/SPEC.md and docs/DESIGN.md:
- any operator-branded app name/title/bundle ID/icon or misleading official claim? audit shipped branding; factual source labels and API identifiers are allowed
- any fetch() outside src/data/? search and show
- any hardcoded user-facing string outside src/i18n/? search and show
- do all acceptance criteria of those tasks hold? prove each one with a command.
Do not fix anything yet — report first.
```

---

### Rules of engagement for the human

1. **One task per run.** Chain-tasking is where agents drift.
2. **Never accept a claim you did not see evidence for.** "Tests pass" must come with the pasted output.
3. Codex has **no network by default** — that is why `fixtures/` exist. If a task genuinely needs the
   live API, run `npm run smoke` yourself and paste the result into the prompt.
4. Keep `docs/design-tokens` and `mockups/` frozen once approved; changes go through the human.
5. After each task: `git diff HEAD~1` and read it. Thirty seconds of reading beats an hour of debugging.
