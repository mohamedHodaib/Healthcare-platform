- After EVERY task, the final answer must include a section "Concepts used in this task".
  For each concept: Name (English term), What it is (1-2 simple sentences), Why we used it
  HERE (reason in this code, not a generic definition), Where (file + function/component),
  Search keywords (2-3 exact phrases), Level (Basic / New).
- For New-level concepts, write a short explanation BEFORE using them, and prefer the
  simplest pattern that works.
- Append the same concepts to `CONCEPTS.md` at the repo root under a heading with the
  task name. Do not repeat a concept already in the file; reference it instead.
- Explain in simple Arabic, keep technical terms in English.
- Agreed stack: Vite + React + TypeScript, React Router, TanStack Query, Context for auth.
  No Redux, no Next.js.

## Code map report (required in every task report)

The developer reviews by reading your report, not by browsing files. After the
"Concepts used in this task" section, add a section "Code map" with these parts.
Keep it short and precise: no code dumps, only file:function references.

1. **Big picture** (3-5 sentences): what this task added to the app and how it fits the
   parts that already exist.
2. **What changed**: a table of files touched in this task: `File | New/Modified/Deleted |
   Role in one line`.
3. **Who talks to whom**: for each file in the table, list `imports from:` and
   `used by:`. Then draw a small ASCII diagram of the dependency direction between layers
   (pages -> features -> api -> storage), and flag any file that breaks that direction.
4. **Flow walkthroughs**: for every important scenario touched by this task, a numbered
   step list in the form `N. file.ts -> functionName(): what happens`. At minimum cover
   the happy path and one failure path. Examples: login, request with an expired token,
   app startup restore, logout, tab switch.
5. **Review guide**: the order in which to read the files, and for each one, the 1-2
   things to check carefully (the risky lines), with file:line references.
6. **Untouched but relevant**: existing files this task depends on without modifying them,
   and what they provide.

Also maintain `CODE_MAP.md` at the repo root: a stable overview of the whole app (folder
roles, layer rules, the main flows). Update it in place (do not append a log) whenever the
architecture changes, and commit it with the task.

## Teaching walkthrough for every implementation task

- Before the summary sections, explain the code just implemented in simple Egyptian Arabic.
  Start with the problem, then walk through the new or changed code in execution order.
  Use short excerpts from the actual code and explain the important lines in detail.
- Explain the related existing code alongside each change. Show who calls whom, what data
  comes in, what changes, and where the result goes. Trace a concrete example across files.
- Name each concept in English where it appears in the walkthrough. Explain what it means
  and why we used it here, even when the concept was covered in an earlier task.
- Keep the detailed walkthrough separate from the concise Concepts and Code map sections.
