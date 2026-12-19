# Agent Instructions - Cospire LMS

Applies to every agent working in this repository, whichever tool you are.

Before planning, editing, reviewing, or running commands, read these files fully:

1. `CONTEXT.md`
2. `CLAUDE.md`
3. The file in `docs/context/` for the area your task touches (`CONTEXT.md`
   lists which file covers what)
4. The source documents those files route you to for the task

`docs/agent-map.md` diagrams where everything lives, where to look by task, and
the route every piece of work takes. Use it when unsure where to look.

## The handoff rule - every agent, every tool

**When your remaining allowance falls below 7%, stop working, save what you have,
write a handoff, and tell the owner.** Do not start something new, do not try to
finish the current thing quickly, and do not work until you are cut off
mid-sentence. An agent that stops deliberately at 7% hands over work someone can
continue. An agent that stops involuntarily at 0% leaves a puzzle.

This binds every agent in this repository whichever tool you are -- Claude,
Codex, ChatGPT, Gemini or anything else. What differs between tools is only *how*
you read the number.

### Reading your allowance

| Tool | How |
|---|---|
| **Claude Code** | `node scripts/check-usage.mjs`. Exits **0** keep working, **1** hand off now, **2** could not tell. `--json` for a machine, `--threshold N` to change the 7%. |
| **Codex** | Its own account usage tool, which reports both windows. |
| **Anything else** | Whatever your tool provides. If it provides nothing, say so plainly in your first message rather than pretending to comply. |

**Whichever window is lowest decides.** Codex on 2026-09-23 had 77% of its weekly
allowance left and 4% of its five-hour one; the five-hour window is what mattered
and it was right to stop.

**Check at checkpoints, not continuously** -- after finishing a slice of work,
before starting the next one, and before any long or expensive step. Roughly a
few times an hour. Polling is not diligence: the usage endpoint is itself rate
limited, and calling it five times in a minute returns 429.

**"I could not tell" is never "I am fine."** If the check exits 2, say so in your
next message to the owner and carry on cautiously. Never treat an unanswered
check as permission.

### What to do when it fires

In this order. The order matters -- a handoff describing work that was never
saved is worse than no handoff, because it reads as though the work exists.

1. **Stop.** Finish only what makes the tree consistent: do not begin a new file,
   a new migration or a new verification run.
2. **Commit and push.** A work-in-progress commit on your own branch, marked as
   such, then push it. Work left uncommitted in a worktree dies with the
   worktree, and worktrees here have been removed mid-flight before.

   ```
   git commit -m "wip(<scope>): handoff at <what you reached>

   INCOMPLETE. See docs/handoff/<branch>.md"
   git push -u origin <branch>
   ```
3. **Write `docs/handoff/<branch>.md`**, one file per branch so two agents
   stopping at once cannot overwrite each other, committed so it survives the
   worktree. Use the template in `docs/handoff/README.md`.
4. **Update `CONTEXT.md`**: your **Active work** row says handed off, and points
   at the handoff file.
5. **Tell the owner in your final message**: which window fired, at what
   percentage, when it resets, the branch and commit, and the path to the
   handoff. One short paragraph, not a report.

### What a handoff must contain

The test is not "did I describe what I did". It is: **could a fresh agent, with
no memory of this session, continue without asking a question?** If not, it is
not finished.

So it carries the task and why it exists; the branch and the exact commit; what
is done and **verified**, with the command and its real result; what is done and
**not** verified, said as plainly; what is half-done and precisely where the seam
is; the next concrete step; every decision made and the reason, so the next agent
does not relitigate it; and every trap already hit, so it is not hit twice.

**Never record an assumption as a fact, and never record "should work" as
"works".** A handoff is read by someone with no way to check your optimism.

**Never put a secret, a credential, a token or client data in a handoff.** It is
committed to a repository the Client can read.

## Multi-agent work runs in T3 Code

Since 2026-12-19 parallel work is orchestrated from T3 Code, replacing the
`C:\Cospire\orchestrator` scripts (`orch.mjs`, `chain.sh`, `review.sh`, the :4100
dashboard), which stay only for history.

- **Roles.** Opus plans, reviews every diff and commits. Workers build one chunk
  each in their own worktree (`delegate_task` with `isolation: "worktree"`) and
  end with `DONE: <summary>; files: <paths>` or `QUESTION: <question>`. The owner
  merges to `main`.
- **Models.** Hard work: Claude Sonnet. Light work: OpenCode
  `deepseek-v4.1-flash` (`hy4-flash` on weekdays 01-04 and 06-10 UTC). Review:
  Antigravity `gemini-4-hydrogen` given the orchestrator's
  `chunks/REVIEWER.md` brief. Never OpenCode DeepSeek V4 Pro or any heavier
  OpenCode model.
- **Workers never commit, merge or push.** A local git hook in this repository's
  shared hooks folder refuses `commit`, `merge` and `push` unless
  `ORCH_COMMIT=1` is set; only the orchestrator or the owner sets it. Never set
  it as a worker and never pass `--no-verify`.
- **Workers never edit** `package.json`, `package-lock.json`,
  `supabase/migrations/**`, `.env*`, `CONTEXT.md`, `CLAUDE.md`, `AGENTS.md` or
  `.github/**`. The orchestrator checks `git status` and the diff before
  accepting a chunk and rejects any of these.
- Every task brief repeats these worker rules, because not every tool loads this
  file.

## The context rule - non-negotiable, every agent, every session

`CONTEXT.md` is the single source of truth for the state of this project. It is
what lets a new chat, a new agent or a new engineer pick this up without anyone
explaining it to them. Keeping it true is part of the work, not admin bolted on
at the end.

**Before planning or editing anything**

1. Read `CONTEXT.md` in full. Not skimmed, not searched for a keyword.
   Then read the file in `docs/context/` for the area your task touches: the
   history lives there, one file per topic, and `CONTEXT.md` lists which is
   which. Reading all of them is not required.
2. Add your entry to **Active work** - branch, scope, the files you will own -
   before your first material change, so a parallel agent can see the collision
   coming. Create your branch notes file, `docs/context/branches/<branch>.md`
   (`/` written as `-`); its README says how.

**While working**

3. Record it the moment something material changes: a decision, a discovery, a
   blocker, a migration, a new dependency, an assumption about an external
   service. Write it when you learn it, not at the end when you have forgotten
   why it mattered. Your branch's running record goes in its notes file;
   `CONTEXT.md` changes only for what becomes true for the whole project.

**Before ending any turn, handing off, or going quiet**

4. Move finished items out of **Active work**.
   Before your pull request merges, fold your notes file into the right
   `docs/context/` file (write-up to `completed.md`, checks to
   `verification-log.md`) and delete it. Leave `CONTEXT.md` a line or two plus a
   pointer. It holds what is true now, kept under 300 lines, so a new session
   can read it whole without cost.
5. Record what you verified and how, **including what failed**. Never record an
   assumption as a fact, and never record "should work" as "works".
6. Update **Pending**, the blockers, and **Next recommended action**.
7. **Replace stale statements. Do not append a correction beneath them.** A file
   that contradicts itself is worse than one that is merely out of date, because
   the reader cannot tell which half is true.

**The test that decides whether you are finished**

> A new session that reads only `CONTEXT.md` must be able to continue this work
> without asking a single question.

If that is not true, the file is not finished and neither are you. Check it by
reading your own entry as if you had never seen this project.

**Never** put secrets, credentials, tokens, connection strings, student data or
anyone's personal data in it. Never overwrite another agent's **Active work**
entry without explicit coordination.

This rule is not waived by being in a hurry, by the change being small, or by the
work being unfinished. An unfinished task recorded honestly is useful. An
unfinished task recorded as complete is worse than no record at all.

The signed agreement remains authoritative on scope, and the parent operating
manual remains authoritative on implementation. Where either conflicts with
`CONTEXT.md`, they win and `CONTEXT.md` gets corrected.

## The rule is enforced, not just written

The three statements of the context rule in this repository did not stop
`CONTEXT.md` describing a merged pull request as open for five days, or nine
further statements going stale from that one event. A fourth, sterner paragraph
is the remedy already known to fail, so the rule has a gate instead:

```bash
node scripts/check-context.mjs
```

It runs in CI on every pull request and refuses one that leaves `CONTEXT.md`
contradicting the repository. It checks facts, never wording:

1. A pull request `CONTEXT.md` calls open that GitHub says is merged.
2. A branch claimed under **Active work** that no longer exists on `origin`.
3. Changes under `src/` or `supabase/` with no change to `CONTEXT.md` or to the
   branch's notes file.
4. A `Last updated` date older than the file's own newest commit.
5. `CONTEXT.md` longer than 300 lines.
6. A branch notes file in `docs/context/branches/` whose branch is not under
   **Active work**.

Run it before you push. It needs no dependencies and takes a second.

Check 3 has an escape hatch for the genuine case, as a commit trailer, so the
reason travels with the history rather than living in a pull request comment
that handover will not carry:

```
Context-Exempt: <why this change needs no context update>
```

Reaching for that trailer to avoid writing three sentences is how the file goes
stale again. It is there for the change that truly records nothing.

## Every new screen ships with its skeleton

A new `page.tsx` under `src/app/admin`, `src/app/mentor` or `src/app/student`
gets its own `loading.tsx` in the same folder, **in the same change**. Shape it
like the screen it stands in for: `ShellSkeleton` from
`src/features/auth/components/shell-skeleton.tsx`, with the screen's own title
when the title is fixed, no title when it is the record's name (the title bar
then shimmers), and panels matching the screen's layout.

Never let a new screen fall back to its parent's skeleton. That was the defect
the Client saw in the 2026-09-21 demo: a click into a detail screen showed the
list's skeleton under the list's title, so it looked as though the click had not
landed. Forms submit through `SubmitButton` from `src/shared/ui/submit-button.tsx`
with a `pendingLabel`, so a submit never looks ignored either.

`src/features/auth/loading-coverage.test.ts` fails the build when a role page has
no `loading.tsx` of its own. Do not add an exemption to it; add the skeleton.
