# Progress log

## What was asked for

A MERN app for ManekTech's BDEs. A client sends a job description, and the BDE produces a developer resume in the company format. AI helps, above all when no project matches. The sample was Tirath's resume.

## Decisions

| Date | Decision |
|---|---|
| 29 Dec 2026 | For a gap such as MCP or RAG, ask the developer first. The app may also suggest "you could have a project like this" |
| 29 Dec 2026 | The developer confirms projects. The BDE uploads the JD |
| 29 Dec 2026 | AI-invented projects never appear as past work, because the client relies on the resume to decide whom to hire |
| 30 Dec 2026 | This is a demo, using Gemini's free tier |
| 30 Dec 2026 | Build stages 4 and 5 together |

## Built

| Stage | What works |
|---|---|
| Design | Screen designs, requirements, architecture, build plan |
| 1. Library | Sign-in, three roles, developer profiles, projects, confirmation, warnings about inconsistencies |
| 2. Export | Resume builder, live preview, PDF and DOCX, a stored copy of each file |
| 3. JD and matching | Text, PDF and DOCX intake, requirements read by AI, ranked developers with evidence |
| 4. Tailoring | AI wording with sources, checks in code, compare and switch off part by part |
| 5. Gaps | Questions, project ideas, write-ups, demo label, proposed approaches, leave out, other developers who fit |

## Problems found and fixed

| Problem | Fix |
|---|---|
| Free Gemini calls sometimes hung for over a minute | Time limits and a second, lighter model |
| Each click then waited 40 seconds while the first model was overloaded | It is skipped for five minutes after a failure |
| "Speech-to-text" did not match "speech-to-text" | Terms with a hyphen or space ignore capitals |
| PDF table broke words in half, and a "Responsibilities" label was left alone at the foot of a page | Column widths and page-break rules |

## Checked on 30 December 2026

- Automated tests cover sign-in and access rules, matching, the AI checks, questions, proposals, and the text of real PDF and DOCX files.
- The full flow was run in a browser as BDE and as developer, on a separate test copy with an invented developer and the live Gemini service.
- Gemini was overloaded during that run. Rewording and the proposal came from the second model. The question draft and the write-up failed, and the standard question and the developer's own words were used instead. Both also worked in separate live runs.

## Known limits

- The check on AI wording compares words, not meaning. A person must read the result.
- Tried with made-up JDs only. Matching needs 10 to 20 past JDs with client names removed.
- The Claude option has not been tried with a real key.
- The logo and header are redrawn, and the "Gold Microsoft Partner" badge is left out until it is confirmed as current.
- Developers are not notified by email. They see questions when they sign in.
- An answer of "No" cannot be undone. The developer can still add a project from their profile.
- Passwords cannot be changed in the app.
- Importing a resume PDF (stage 6) is not built.
