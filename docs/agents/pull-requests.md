<!-- myskill:begin pull-requests content=c1a8e0eff8d1 template=c1a8e0eff8d1 -->
# Pull requests

A reviewer, human or AI, must be able to check the work from the description alone. Fill in every section; the
PR checks workflow fails when one of the first four is missing. Update the description whenever a later commit
adds to the PR. The title is the header of the first commit (Conventional Commits).

```markdown
## Task
<the original task, quoted in full, or the issue link plus its text>

## Implemented
- <every task and sub-task done, including follow-ups added during the work>
- <what exactly changed: behaviour, modules / files, public API, configuration>
- <what was deliberately left out, and why>

## Proof
| Requirement | Proven by |
| --- | --- |
| <acceptance criterion from the task> | <test name(s) or check> |

## How it was verified
- `npm run check`: <result, e.g. "142 passed, lint clean">
- <manual checks: steps taken, screenshots for UI changes>

## Security and risks
<threats considered, mitigations, breaking changes, migrations; "None" is a valid answer>
```

## Writing it well

- **Task**: quote, don't paraphrase. If the task changed during the work, add the change with who asked for it.
- **Implemented**: concrete, so a reviewer knows where to look: "`tasks.service.ts`: `completeTask` rejects
  already-completed tasks with `TaskAlreadyDoneError`", not "improved task handling".
- **Proof**: one row per acceptance criterion; every row names at least one test. A criterion without a test
  is not done.
- **How it was verified**: the exact commands and their result, plus anything checked by hand.
<!-- myskill:end pull-requests -->
