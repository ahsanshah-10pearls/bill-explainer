# Session 002: can we design engineering workflow and skills etc?

Date: 2026-12-05

## User

can we design engineering workflow and skills etc?

## Assistant

Using brainstorming to shape the workflow design before building anything.

- tool `Skill`: superpowers:brainstorming
  - result: Launching skill: superpowers:brainstorming
- tool `mcp__ccd_turn__update_plan`: 
  - result: Plan shown (4 steps).
- tool `Bash`: git ls-files | head -50 && ls -la && find . -maxdepth 2 -name "*.md" -not -path "./.git/*" | xargs -I{} sh -c 'echo "===… [truncated 15 chars] (List repo files and print any markdown docs)
  - result: .DS_Store data/test/bills/IESCO_0002.jpg data/test/bills/IESCO_0003.png data/test/bills/IESCO_0005.png data/test/bills/KESC_0002.png data/test/bills/KESC_0003.png data/test/bills/KESC_0005.png data/test/bills/KESC_0006.png data/test/bills/LESCO_0001.png data/test/bills/LESCO_0002.png data/test/bills/LESCO_0008.png data/test/csv/level1.csv data/test/csv/level2.csv data/train/bills/IESCO_0004.jpg data/train/bills/KESC_0004.png data/train/bills/KESC_0008.png data/train/bills/LESCO_0005.png data/tra… [truncated 16709 chars]
## Assistant

I read the participant guide in `specs/` and looked at the data. Here's my understanding so far.

**What I think you're asking for:** a working setup for building the Utility Bill Decoder with Claude Code. That means a `CLAUDE.md` with project rules, project skills for jobs you'll repeat (extracting a bill, checking extraction against the rules, generating the CSVs, a pre-submission check), and maybe hooks. The aim is to move fast and keep quality high before the deadline.

**What I found that affects the design:**
- **The deadline is close.** It's Saturday 5 Dec and submissions close Sunday 6 Dec at 11:59 PM PKT. That's about 1.5 days, so the workflow has to make you faster and can't become a project of its own.
- **There's no ground truth.** You have 5 training bills with no answers, plus one worked example (KESC_0008). An evaluation skill would need us to hand-label a few bills first.
- **Section 8.4 asks for your coding-agent prompts and the LLM trajectory.** So the workflow should capture prompts and sessions automatically from the start. Rebuilding them on Sunday night would be painful.
- **The "AI design" score** looks at how you used AI to build this. A visible, deliberate workflow can earn points there too.
- The repo has only data and the spec so far. No code exists yet.

Correct me if I've misread any of that.

**My question:** when you picture this workflow, what is it mainly for? Is it mostly about shipping a correct solution by Sunday, about showing the judges a disciplined AI-assisted process, or something you want to reuse in future 10P challenges? The answer decides whether I keep it to 3–4 tight skills or build something more general.

