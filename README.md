# Resume maker

Turns a client's job description into a tailored developer resume.

1. Sign-in, accounts, the developer library, and project confirmation by the developer
2. Resume builder with preview, PDF and DOCX export, and a stored copy of every file made
3. JD upload, requirements read by AI, and developers ranked by confirmed projects
4. AI wording for each client, checked against the library
5. For requirements no project shows: questions to the developer with a project idea, write-ups of their answers, and proposed approaches
6. Knowledge base: BDEs and admins upload developer resumes, AI sorts each into a profile, and a switch says who is on the bench
7. Two or three AI sample projects for each job description, labelled as ideas and not past work

## Documents

- [Requirements](docs/01-requirements.md)
- [Architecture](docs/02-architecture.md)
- [Build plan](docs/03-build-plan.md)
- [Open questions](docs/04-open-questions.md)
- [User guide](docs/05-user-guide.md)
- [Progress log](docs/06-progress-log.md)
- [How the app works, in simple terms](docs/07-architecture-explained.md)

## AI

Add `GEMINI_API_KEY` to `.env` and restart. The app tries `gemini-helium` for up to 40 seconds, then `gemini-3.5-flash-lite`. After a failure it goes straight to the second model for five minutes. Reading a resume uses the second, faster model first. Without a key, everything can be done by hand except AI wording.

**This is a demo setup.** Google may use free-tier text to improve its products, so do not use real client JDs with it. ManekTech has agreed to send real developer resumes. For real JDs, set `AI_PROVIDER=claude` and `ANTHROPIC_API_KEY` (written, but not yet tried with a real key), or use a paid Gemini plan. The warnings on the request and resume pages are fixed text, so change them too.

PDF export uses Microsoft Edge or Google Chrome from the computer it runs on. Set `PDF_BROWSER_PATH` to use another Chromium.

## Run it

Needs Node 22 or later.

```
npm install
npm run setup     # creates .env
npm run db        # local MongoDB, keep it running; the first run downloads it
npm run seed      # in a second terminal: adds Tirath's profile and prints three sign-ins
npm run dev       # opens the API on 4000 and the app on http://127.0.0.1:5173
```

To use your own MongoDB, change `MONGODB_URI` in `.env` and skip `npm run db`.

## Check it

```
npm test
npm run typecheck
npm run build
```

## Layout

- `shared/`: input rules and types used by both sides
- `server/`: Express API and MongoDB models
- `client/`: React app
