---
name: writing-skills
description: Creating or updating agent skills for this repo. Use when adding a new SKILL.md, consolidating duplicates, or improving an existing workflow.
---

# Writing Skills

## Location and format
```text
.commandcode/skills/<name>/SKILL.md
```
```markdown
---
name: <name>
description: <what it does and when to use it>
---

# Title

Short, imperative instructions.
```
- The folder name and frontmatter `name` must match.
- `description` must state both the capability and the trigger; it is what the agent uses to decide whether to load the skill.
- Avoid colons in the description unless the YAML value is quoted.

## Content rules
- One responsibility per skill.
- Prefer checklists, tables, and copy-pasteable commands.
- Use real paths, commands, and file names from this repo.
- Keep it under ~100 lines; link to another skill instead of duplicating it.
- Write in English for agent instructions; use Bahasa Indonesia for user-facing strings and examples.
- Explain why a rule exists when it prevents a common mistake.

## Structure
1. Purpose / when to use.
2. Prerequisites or first commands.
3. The workflow or rules.
4. Gotchas specific to this repo.
5. Done checklist.

## Before creating
- Search `.commandcode/skills/` for an existing skill that covers it.
- If 80% overlaps, update the existing skill instead.
- Check whether the content belongs in README or a code comment instead.

## Test a skill
Ask: “With only this file, would an agent know exactly what to run, what to edit, and how to verify?” If not, add the missing command, path, or acceptance check.

## Maintain
- Update skills when commands, paths, or workflows change.
- Remove stale instructions instead of layering exceptions.
- Keep cross-references accurate (`testing-patterns`, `release-plugins`, etc.).
