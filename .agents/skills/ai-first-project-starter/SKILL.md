---
name: ai-first-project-starter
description: Bootstrap a new AI-first project repository with a pnpm web workspace, contract-first API, reviewed local skills, and a rehearsed release. Use only on empty or newly initialized targets, not to retrofit or extend handed-off projects.
---

# Bootstrap a new project

1. Read [setup](references/setup.md) and check the target **before writing or running an installer**. Stop without changes if code or tooling is present; ask about conflicting housekeeping files.
2. Establish the product task, locale, service needs, and release target. Read [workspace](references/workspace.md), [local skills](references/local-skills.md), [web](references/web.md), [API](references/api.md), [UI](references/ui.md), [quality](references/quality.md), and [testing](references/testing.md) for every project.
3. Enable only capabilities justified during bootstrap: [database](references/database.md), [auth](references/auth.md), [analysis](references/analysis.md), [visualization](references/visualization.md), [worker](references/worker.md), [CLI](references/cli.md), and explicitly requested [Cloudflare](references/cloudflare.md). Resolve atomic-enqueue requirements before choosing storage or queues.
4. Implement and verify the selected stack. Follow [deployment](references/deployment.md) to build and rehearse the release without publishing or deploying.
5. Apply [handoff](references/handoff.md): write project-local instructions and task cards, test the clean-checkout workflow, and report exact blockers. Do not copy this skill or its references into the project. After handoff use the project's own instructions, not this skill.
