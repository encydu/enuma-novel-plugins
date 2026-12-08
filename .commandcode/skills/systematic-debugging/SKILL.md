---
name: systematic-debugging
description: A disciplined debugging loop for any failure in this repo. Use when a test fails, a plugin misbehaves, or a fix is not obviously working.
---

# Systematic Debugging

## Loop
1. **Reproduce** — get a command and input that fails consistently.
2. **Observe** — capture the exact error, status code, URL, and output count.
3. **Isolate** — reduce to the smallest layer: network, parse, transform, app.
4. **Hypothesize** — write one sentence predicting the fix.
5. **Test** — change one thing, rerun the same command.
6. **Verify** — prove the original symptom is gone.
7. **Prevent** — add a check or note so it does not return.

## Repo-specific layers
```text
raw response  -> curl/webfetch/browser
parsed data   -> test:plugin --novel/--chapter
contract      -> test:plugin --offline
app runtime   -> device / WebView
build         -> build:full
publish       -> Actions + plugins branch
```

## Rules
- Do not change multiple selectors or URLs at once.
- Do not “fix” by catching and ignoring the error.
- Do not assume the site is broken before checking the raw response.
- Write down what you expected and what actually happened.
- Keep the failing command in the final report.

## Useful probes
- Print status, `res.url`, and content length before parsing.
- Print the first parsed item and the total count.
- Compare a working plugin on the same platform.
- Check if a page is a challenge, login, empty, or a different layout.

## Exit criteria
- Reproduction no longer fails.
- Typecheck and relevant tests pass.
- The cause is explained in the commit or a code comment.
