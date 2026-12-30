# Requirements

Status: built for the demo, except importing a resume PDF (FR5). How to use it is in [05-user-guide.md](05-user-guide.md). Remaining questions are in [04-open-questions.md](04-open-questions.md).

## Problem

A client sends a job description (JD). A business development executive (BDE) then edits a developer's resume by hand so it speaks to that JD. This is slow, and mistakes get through.

The app turns a JD into a tailored resume in the ManekTech format, drawn from a library of developers and their projects.

## Users

| Role | What they do |
|---|---|
| BDE | Uploads the client's JD, picks a developer, asks about gaps, builds and downloads resumes |
| Developer | Answers questions about their own work, and confirms every project before it can be used |
| Admin | Everything a BDE does, plus adding accounts. The template and AI settings are changed in code and `.env` |

## Main flow

1. The BDE uploads the client's JD as a PDF or DOCX, or pastes it.
2. AI lists the requirements as must-have or nice-to-have. The BDE corrects the list.
3. The app ranks developers by how many must-haves their confirmed projects show.
4. The BDE picks a developer. The app selects and orders projects, and AI tunes the synopsis and wording.
5. The BDE settles each requirement that has no project (see below).
6. The BDE checks the preview and downloads PDF or DOCX. The app keeps a copy of what was sent.

## When no project matches the JD

The original request was for AI to add projects based on the JD. The app must not present an AI-invented project as work the developer did: the client is relying on it to choose whom to hire, and it is likely to come apart in an interview. AI still helps to fill the gap. Always ask the developer first:

| Option | What AI does | How it appears on the resume |
|---|---|---|
| 1. Ask the developer | Drafts the question, then writes up their answer as a project | As a project, once the developer confirms it |
| 2. Suggest a project idea | Shows the developer an example project that would meet the requirement | Not at all, until the developer turns it into real work (see below) |
| 3. Propose an approach | Writes a short, JD-specific solution outline | In a separate section titled "Proposed approach for your project", which says it is not past experience |
| 4. Leave out | Nothing | Not shown; the BDE is reminded |

### Example: the client wants MCP and RAG

1. The app asks the developer: "Have you used MCP or RAG on a project? What did you do?"
2. It can add an idea: "You could have a project like this: an assistant that searches policy documents with RAG and reaches internal tools through an MCP server."
3. The developer picks one answer:
   - **I did something like this.** They describe their own project: what it was, what they did and what they used. AI writes it up from that, not from the idea.
   - **I'll build it.** It is added as a project labelled "Demo project" once it exists.
   - **No.** The BDE chooses a proposal or leaves it out.

The idea text itself never goes on a resume. Confirming needs the developer's own details, so accepting an idea unchanged is not possible.

The app also shows other developers who do cover the gap.

## Functional requirements

### JD intake
- FR1. Accept pasted text, PDF and DOCX.
- FR2. Extract role, years of experience, and requirements. Each requirement links to the JD text it came from.
- FR3. Let the BDE add, edit, remove and move requirements.

### Library
- FR4. Store developer name, title, experience, education, synopsis, certifications, skills, AI tools and projects: the sections in the sample resume.
- FR5. Import an existing resume PDF into those fields. A person confirms before saving.
- FR6. Every project has a status: draft, needs check, or confirmed. Only the developer can confirm, and only confirmed projects can go on a resume.
- FR7. Point out inconsistencies, such as a technology used in a project but missing from the skills list.

### Matching
- FR8. Show which confirmed projects support each requirement for each developer.
- FR9. Rank by must-haves covered, then nice-to-haves. Show counts, not an unexplained percentage.
- FR10. Separate "shown by a project" from "listed as a skill only".

### Resume builder
- FR11. Choose and order projects with a live preview.
- FR12. AI may reword the synopsis and project descriptions, and choose and order responsibilities, which stay word for word. It must not add a skill, number, client or project that is not in the library.
- FR13. Check AI wording against the source records. Wording with an unsupported tool, name, number or seniority claim is not used, and the BDE can see what was dropped and why.
- FR14. Tailoring changes the resume only, never the library record.
- FR15. Offer the four options above, with asking the developer first, for each gap.

### Output and history
- FR16. Export PDF and DOCX in the ManekTech template: navy header with logo, ruled section headings, footer links.
- FR17. Keep every version sent: which client, who, when, and the exact content.

## Non-functional requirements

- Sign-in required; access limited by role.
- JDs and resumes hold personal and client data. Files stay private and AI keys stay on the server.
- JD text is untrusted input. Instructions inside a JD must not change what the app does.
- If AI is unavailable, the BDE can still build a resume by hand.
- Tokens and time are recorded for every AI call. There is no screen for them yet.

## First release

In: FR1 to FR17 for one company template, in English.

Out: emailing clients from the app, CRM integration, several templates, client-facing login.

## Acceptance checks

- The sample resume imports with all 8 projects and no lost sections.
- With the sample JD, MCP and HIPAA appear as gaps for Tirath, with MCP shown as "listed as a skill only".
- A draft project cannot reach an exported file, including through a direct API call.
- An exported file with a proposal always carries the "not past project experience" sentence.
- The exported PDF matches the sample template closely enough for a BDE to approve it.
