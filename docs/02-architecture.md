# Architecture

Status: describes what is built (stages 1 to 5). For a plain-language version, see [07-architecture-explained.md](07-architecture-explained.md).

## Stack

| Part | Choice | Why |
|---|---|---|
| Frontend | React, Vite, TypeScript, TanStack Query | MERN, and matches the team's skills |
| Backend | Node.js, Express, TypeScript | MERN |
| Database | MongoDB with Mongoose | Resumes are nested documents of varying shape |
| Validation | Zod, shared by both sides | One definition for API input and AI output |
| AI | Gemini free tier through `@google/genai` for the demo; Claude through `@anthropic-ai/sdk` as an option | Structured output that follows a schema |
| PDF | HTML template printed with Playwright, using the installed Edge or Chrome | Same HTML drives the preview and the PDF |
| DOCX | `docx` package | Editable output; laid out separately from the PDF |

The library is small enough to match with ordinary code, so vector search is not needed. Uploaded JDs are read for their text and not stored as files. Exported files are stored in MongoDB; move them to object storage if they grow.

## Shape

```
React app  ->  Express API  ->  MongoDB
                   |-> AI tasks -> Gemini API (or Claude) -> checks in code
                   |-> Export   -> PDF / DOCX -> MongoDB
```

## Where things are

| File | What it does |
|---|---|
| `shared/src/index.ts`, `requests.ts` | Input rules and types for both sides |
| `shared/src/matching.ts` | Finds which projects show a requirement, and ranks developers |
| `shared/src/tailoring.ts` | Decides whether AI wording is still current, and what gets printed |
| `server/src/ai.ts` | Talks to the AI provider, falls back, logs each call |
| `server/src/aiTasks.ts` | The seven AI tasks: prompts, schemas and checks on the reply |
| `server/src/claims.ts` | Compares AI text with its source |
| `server/src/libraryRoutes.ts` | Knowledge base: documents, import, availability |
| `server/src/questionRoutes.ts` | Questions and answers |
| `server/src/resumeRoutes.ts` | Resumes, AI wording, proposals, export |
| `server/src/resumeHtml.ts`, `docx.ts` | The two ManekTech templates |

## Collections

| Collection | Main fields |
|---|---|
| `users` | name, email, passwordHash, role, developerId |
| `developers` | name, title, experience, education, synopsis[], certifications[], skills[{group, items[]}], aiTools[], availability (`bench`, `on_project` or null), revision |
| `documents` | developerId, fileName, text, uploadedBy |
| `projects` | developerId, name, role, description, responsibilities[], technologies[], kind (`client`, `demo`), status (`draft`, `needs_check`, `confirmed`), revision, confirmedBy, confirmedAt |
| `requests` | client, dueDate, jdText, role, minYears, requirements[{id, text, priority, anyOf[], quote}], revision |
| `resumes` | requestId, developerId, title, synopsis[], projectIds[] in order, gaps[{requirement, choice, text}], aiWording (which parts use AI), tailored (the AI text), samples[{name, description, features[], technologies[], covers[], onResume}] or null before they are written, revision |
| `questions` | developerId, requestId, requirement, text, idea, reply (`did_it`, `will_build`, `no`), answer, projectId, askedBy |
| `exports` | resumeId, format, fileName, snapshot, file, createdByName |
| `airuns` | task, userId, aiModel, inputTokens, outputTokens, durationMs, ok |

`exports` stores the full content and the exact file, so later library edits never change the record of what a client received.

## AI tasks

| Task | What is sent | What comes back | Check in code | Without AI |
|---|---|---|---|---|
| Read JD | JD text | Role, years, requirements with quotes | A quote that is not in the JD is dropped | Add requirements by hand |
| Reword resume | Requirements, chosen synopsis points, confirmed projects on the resume. Not the developer's name | Synopsis lines with sources; a description per project; order of responsibilities | Every sentence is compared with its source; failures are not used | Original wording stays |
| Draft question | Requirement, role, the developer's tools | Question and project idea | The BDE edits before sending | A standard question is filled in |
| Write up answer | The developer's answer. Not the idea | Description and responsibilities | Must be fully backed by the answer | The developer's own words are used |
| Write samples | JD text, role, requirements, gaps, the developer's skills. Not the name | 3 sample projects | Any that read like past work are dropped; at least 2 must pass | None are added |
| Read developer document | The document text, name included | Profile and projects | Anything not found in the document is dropped | The profile is filled in by hand |
| Propose approach | Requirement, role, the other requirements | One paragraph | Text that mentions past work is refused | The BDE writes it |

Matching, ranking and gap detection are ordinary code, so a score can always be explained.

### How invented experience is kept off a resume

1. Only the developer can confirm a project, and only confirmed projects can be saved to or exported on a resume. Any edit removes the confirmation.
2. AI wording is compared with its source. Added tools, names, numbers and words such as "led" or "expert" cause that text to be dropped.
3. Responsibilities are chosen and ordered by AI but printed word for word.
4. AI wording is tied to the revision it was written from. If the profile or project changes, the original wording comes back.
5. A project idea is stored on the question only. It is not sent to the write-up task, and an answer that mostly repeats it is refused.
6. A project built because of an idea is always labelled "Demo project".
7. Proposals are stored apart from projects. The heading and the sentence "It is not past project experience" are in the template, so nobody can remove them from the app.
8. Sample projects are stored on the resume, apart from projects, with no role or responsibilities. Their heading and note are in the template too.
9. JD text is passed as data, and the instructions tell AI to ignore commands inside it.

The check in step 2 compares words, not meaning. It can miss an exaggeration written in ordinary words, and it sometimes rejects a harmless sentence. The BDE must still read the result.

### Model and cost

The demo uses Gemini's free tier: `gemini-helium` for up to 40 seconds, then `gemini-3.5-flash-lite` for up to 30. After a failure the first model is skipped for five minutes. Reading a developer's resume is mostly copying, so there the faster model goes first and both get twice the time. If a model is only briefly overloaded, it gets one more try after three seconds. Google may use free-tier text to improve its products, so real client and developer text needs a paid option.

Paid option: `claude-opus-5-6`, at $4 per million input tokens and $20 per million output tokens (price list cached 10 December 2026; confirm before budgeting). It requires 30-day data retention by the provider, so check this against client agreements. It is written but has not been tried with a real key.

For illustration, a resume using 30,000 input and 8,000 output tokens in total would cost about $0.28. These token counts are a guess, to be replaced with `airuns` data. `claude-sonnet-5-6` costs half as much and is worth comparing on real JDs.

## API

All paths start with `/api`. Every save sends the `revision` it was based on and gets a 409 if someone else saved first.

| Method and path | Who | Purpose |
|---|---|---|
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | Anyone | Sign in and out |
| `GET, POST /users` | Admin | Accounts |
| `GET, POST /developers` | BDE, admin | Library |
| `POST /library/read`, `POST /library/import`, `POST /developers/:id/import` | BDE, admin | Read a developer document; save it as a new or existing developer |
| `PUT /developers/:id/availability` | Admin | On the bench or on a project |
| `GET /developers/:id/documents` | BDE, admin | Uploaded documents |
| `GET, PUT /developers/:id` | BDE, admin, that developer | Profile and projects |
| `POST /developers/:id/projects`, `PUT /projects/:id` | BDE, admin, that developer | Add or edit a project |
| `POST /projects/:id/confirm` | That developer | Confirm a project |
| `GET /developers/:id/questions` | BDE, admin, that developer | Questions asked |
| `POST /questions/:id/answer` | That developer | Answer; "I did" creates a draft project |
| `POST /requests/read-file`, `POST /requests/extract` | BDE, admin | Text from a file; requirements from text |
| `GET, POST /requests`, `GET, PUT /requests/:id` | BDE, admin | Client requests |
| `GET /requests/:id/matches` | BDE, admin | Ranked developers with evidence |
| `POST /resumes`, `GET, PUT /resumes/:id` | BDE, admin | Resume: projects, order, title, gap choices, AI wording on or off |
| `POST /resumes/:id/samples` | BDE, admin | Write sample projects |
| `POST /resumes/:id/tailor` | BDE, admin | Run AI wording |
| `POST /resumes/:id/draft-question`, `POST /resumes/:id/questions` | BDE, admin | Draft and send a question |
| `POST /resumes/:id/draft-proposal` | BDE, admin | Draft an approach; it is saved with the resume |
| `GET /resumes/:id/preview`, `POST /resumes/:id/export` | BDE, admin | Preview, PDF and DOCX |
| `GET /exports/:id/file` | BDE, admin | Download a stored file again |
