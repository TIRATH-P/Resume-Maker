# Progress log

## What was asked for

A MERN app for ManekTech's BDEs. A client sends a job description, and the BDE produces a developer resume in the company format. AI helps, above all when no project matches. The sample was Tirath's resume.

## Decisions

| Date | Decision |
|---|---|
| 29 Dec 2026 | For a gap such as MCP or RAG, ask the developer first. The app may also suggest "you could have a project like this" |
| 29 Dec 2026 | The developer confirms projects. The BDE uploads the JD |
| 29 Dec 2026 | AI-invented projects never appear as past work, because the client relies on the resume to decide whom to hire |
| 30 Dec 2026 | Real developer resumes may go through Gemini's free tier |
| 30 Dec 2026 | This is a demo, using Gemini's free tier |
| 30 Dec 2026 | Build stages 4 and 5 together |
| 30 Dec 2026 | Add 2 or 3 AI sample projects per JD, a knowledge base the admin uploads to, and a bench or project switch. The request was for dummy projects. They print as labelled samples, not as past work |

## Built

| Stage | What works |
|---|---|
| Design | Screen designs, requirements, architecture, build plan |
| 1. Library | Sign-in, three roles, developer profiles, projects, confirmation, warnings about inconsistencies |
| 2. Export | Resume builder, live preview, PDF and DOCX, a stored copy of each file |
| 3. JD and matching | Text, PDF and DOCX intake, requirements read by AI, ranked developers with evidence |
| 4. Tailoring | AI wording with sources, checks in code, compare and switch off part by part |
| 5. Gaps | Questions, project ideas, write-ups, demo label, proposed approaches, leave out, other developers who fit |
| 6. Import | Developer documents read by AI, checked against the document, reviewed by a person. BDEs and admins can upload several resumes, in either ManekTech layout |
| 7. Knowledge base and samples | Bench or project switch and filter, stored documents, sample projects |
| 8. Redesign | Sidebar, home page, new look, tabs on the profile and resume pages, phone menu |

## Problems found and fixed

| Problem | Fix |
|---|---|
| Free Gemini calls sometimes hung for over a minute | Time limits and a second, lighter model |
| Each click then waited 40 seconds while the first model was overloaded | It is skipped for five minutes after a failure |
| Reading an uploaded resume took 60 to 80 seconds | The faster model goes first for this step |
| A brief overload of one model, with the other's daily limit used up, made an upload fail | An overloaded model gets one more try after three seconds |
| "Speech-to-text" did not match "speech-to-text" | Terms with a hyphen or space ignore capitals |
| The resume preview was sometimes blank in Edge | The preview frame stays in the same process as the page. Scripts in it are still blocked |
| Old requests would have stayed "late" on Home for ever | The request list now says whether a resume has been made |
| PDF table broke words in half, and a "Responsibilities" label was left alone at the foot of a page | Column widths and page-break rules |

## Checked on 30 December 2026

- Automated tests cover sign-in and access rules, matching, the AI checks, questions, proposals, and the text of real PDF and DOCX files.
- The full flow was run in a browser as BDE and as developer, on a separate test copy with an invented developer and the live Gemini service.
- Gemini was overloaded during that run. Rewording and the proposal came from the second model. The question draft and the write-up failed, and the standard question and the developer's own words were used instead. Both also worked in separate live runs.

- The knowledge base upload, bench filter, sample projects, PDF and DOCX were run in a browser with live Gemini, using an invented developer and job description.

- After the redesign, every page was run in Edge as admin, BDE and developer, at four widths, with invented data and a stand-in for the AI.

## Known limits

- The check on AI wording compares words, not meaning. A person must read the result.
- On the free tier, `gemini-helium` allows 20 requests a day. After that the lighter model does everything.
- Tried with made-up JDs only. Matching needs 10 to 20 past JDs with client names removed.
- The Claude option has not been tried with a real key.
- The logo and header are redrawn, and the "Gold Microsoft Partner" badge is left out until it is confirmed as current.
- Developers are not notified by email. They see questions when they sign in.
- An answer of "No" cannot be undone. The developer can still add a project from their profile.
- Passwords cannot be changed in the app.
- The knowledge base takes one developer per document, not a spreadsheet of many. Scanned PDFs cannot be read.
- Bench or project status is set by hand and does not change by itself.
