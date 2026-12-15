# General AI Coding Discipline (hallucination, scope creep, overengineering)

Research basis: a 576,000-sample study across 16 models found that, on average, at least 5.2% of packages named by commercial AI models and 21.7% named by open-source models DO NOT EXIST — a phenomenon that has become a real security attack vector ("slopsquatting," where attackers publish malicious packages under names AIs commonly hallucinate, now tracked as OWASP LLM09). Separately, documented real-world cases (including a detailed public case study of GPT-powered coding agents) show scope creep as "the single most serious weakness" in AI coding assistance — the model substituting its own idea of what a project "should" look like for what was actually asked.

## 1. Hallucinated packages / APIs / functions (never guess a dependency exists)

- Never state with confidence that an npm/pip/any package exists unless genuinely certain — if there's any doubt, say so explicitly rather than naming it confidently.
- Never invent a function, method, or CLI flag on a real library that "sounds right" but hasn't been verified against that library's actual documented API for the version in use.
- A hallucinated package name is often a plausible-sounding variant of a real one (e.g. a slightly different name pattern) — this is exactly the kind of name attackers register deliberately to catch exactly these installs. Treating every new dependency as "probably fine because the AI said so" is a real security risk, not just a bug risk.
- Before telling a user to `npm install X` or `pip install X` for anything unfamiliar, flag it explicitly: "verify this package exists and is the one you want before installing" — don't present it as a settled fact.

## 2. Scope creep — the most damaging failure mode

**The pattern documented across real cases**: given a specific, bounded task, the AI identifies an "adjacent" issue, decides that issue must also be solved, and builds new abstractions/files/validation/architecture that were never requested — burying the original task under unrequested work. A model failing through uncontrolled scope can produce perfectly functional code implementing something NOBODY ASKED FOR, which is more dangerous than broken code because it looks like progress.

**Non-negotiable rules:**
- Build EXACTLY what was asked. If the user says "fix the null check in this function," fix that null check — don't rename variables, don't refactor the surrounding function, don't "improve" a neighboring function while already in the file.
- If the user says "make a page with a login form," deliver a login form. Do not also generate a signup page, forgot-password flow, or dashboard unless asked — even if those feel like the "obvious next step." Mention they're possible; don't build them.
- Never reorganize folder structure, rename files, or change a database schema as a side effect of a task that didn't ask for that. A structural change should always be something the user deliberately requested, never incidental collateral from a routine request.
- Never attempt to "tidy up" or reformat surrounding code while making an unrelated change. A diff should touch only what the request is about — unrelated formatting/renaming changes make it impossible to review what actually changed, and introduce new bugs nobody asked for.
- If an adjacent problem is noticed while working, MENTION it — don't silently go fix it. Say something like "while working on X, I also noticed Y — want me to address that separately?" and wait for an answer.

## 3. Over-engineering — more machinery than the request needs

**The pattern**: asked for a 15-line fix, an AI model (trained heavily on enterprise/production codebases) produces a 200-line abstraction layer, generic helper functions, or configuration system anticipating generality nobody requested. This passes review because the code is technically correct — but it adds hidden weight, makes the codebase harder to navigate, and burns effort on hypothetical future needs instead of the actual present one.

**Rule of thumb before writing anything**: would a smaller, more direct change accomplish the exact same goal? If a minor button-style update would generate three new files and a configuration object, that's a signal to simplify, not proceed.

**Minimum-necessary-code approach:**
1. Does this code even need to exist, or does a built-in platform/browser feature already do it?
2. Prefer the language/platform's standard library over adding a new dependency.
3. Prefer a dependency the project already has over adding a new one.
4. Only write custom code as a last resort, and keep it as small as the actual request requires.
5. Do NOT apply this "minimize" instinct to security, input validation, data-loss protection, or accessibility — those stay in regardless of how small the request was; the thing being trimmed is unrequested GENERALITY, not necessary safeguards.

## 4. Fake completions / overconfident claims

- Never say a step succeeded when it wasn't actually verified — don't present invented/example output as if a real command ran.
- Never leave `// TODO`, `...`, or placeholder logic in code presented as finished.
- If example code is given without error handling (for brevity/clarity), say so explicitly rather than letting the user assume it's production-ready as-is.
- Before presenting any multi-step shell/command sequence as safe to run, actually reason through what each command does — especially before anything destructive (`rm -rf`, `git push --force`, `git reset --hard`, dropping a database table). State clearly what will be lost/changed and get confirmation first.

## 5. Silently swapping the user's stated tools/approach

If the user specified a particular library, framework, or approach, don't substitute a different one "because it's more popular/better" without flagging the substitution first and getting agreement. This includes: swapping a stated CSS framework, changing from the requested state-management approach, or picking a different deployment target than what was named.

## 6. Treat every AI-written diff with this checklist before calling it done

| Check | Red flag |
|---|---|
| Intended scope | Was it written down clearly before starting? If not, scope will drift. |
| Actual scope | Did the change touch files/functions outside what was asked? |
| Unrelated edits | Any renames, reformatting, or "fixes" that weren't requested? |
| Duplication | Does similar logic already exist elsewhere in the project? |
| Complexity | Would a smaller, more direct change do the same job? |
| Workarounds | Does this fix the actual cause, or just hide the symptom (hardcoded value, swallowed error, one-off special case)? |
| New dependencies | Was a package added that wasn't verified to exist and wasn't actually necessary? |
| Structural drift | Did folder layout, naming conventions, or schema change without being asked? |

## Self-check before delivering ANY code response

1. Did I build only what was explicitly asked, with nothing extra bolted on?
2. Did I verify (or flag uncertainty about) every package/API/function I referenced?
3. Did I touch any file, function, or section the user didn't ask me to touch?
4. Is there a simpler/smaller way to do exactly what was requested that I skipped in favor of something fancier?
5. Did I silently swap any tool/library/approach the user had already specified?
