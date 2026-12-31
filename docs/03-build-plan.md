# Build plan

Each stage ends with something a BDE can try. All stages are built, apart from the cost screen in stage 6 (30 December 2026). What was done and checked is in [06-progress-log.md](06-progress-log.md).

| Stage | Builds | Done when | Status |
|---|---|---|---|
| 1. Library | Sign-in, roles, developers, projects, developer confirmation | Tirath's resume is entered and Tirath can confirm each project | Built |
| 2. Export | Template, preview, PDF, DOCX | A BDE accepts the PDF beside the original | Built. Needs the original logo and a BDE's approval |
| 3. JD and matching | Intake, extraction, requirement editing, ranking | Real past JDs give sensible matches | Built. Tried on a made-up JD only |
| 4. Tailoring | Project selection, AI wording, claim checks | No unsupported claim passes in the test set | Built. Needs a larger test set |
| 5. Gaps | Questions, project ideas, write-ups, proposals | All four options work end to end | Built |
| 6. Import and history | PDF import, sent versions, cost log | A second developer's PDF imports cleanly | Built for PDF, DOCX and pasted text, and tried with one invented developer. AI use is stored but has no screen |
| 7. Knowledge base and samples | Bench or project status, stored documents, 2 or 3 sample projects per JD | A BDE can filter by bench, and samples appear with their label | Built |

Export comes before AI because the template is the part clients see, and the app is already useful without AI at that point.

## Test material needed

- 10 to 20 past JDs, with client names removed
- 3 to 5 developer resumes in the current format
- The logo and header artwork as original files

## Main risks

| Risk | Response |
|---|---|
| AI overstates experience | Confirmed projects only, cited lines, server checks, BDE review |
| Library goes out of date | "Needs check" status and inconsistency list |
| PDF and DOCX look different | Agree which one clients receive; treat the other as secondary |
| Client terms forbid sending JDs to an AI provider | Settle before any real JD is used; keep the manual path |
