# How the app works, in simple terms

This explains the whole app from start to finish without assuming you know the code. For collections, API paths and file names, see [02-architecture.md](02-architecture.md).

## The idea in one paragraph

The app keeps a library of developers and the projects they have really done. When a client sends a job description (JD), AI turns it into a list of requirements. Ordinary code then finds the developers whose confirmed projects fit best. The BDE builds a resume from those projects, AI helps with the wording, and the app makes a PDF or Word file.

## The four parts

```
  BDE or developer
        |
        v
 +--------------+      +--------------+      +--------------+
 |   Website    | ---> |    Server    | ---> |   Database   |
 |   (React)    | <--- |  (Node.js,   | <--- |  (MongoDB)   |
 |              |      |   Express)   |      |              |
 +--------------+      +--------------+      +--------------+
                              |  ^
                              v  |
                       +--------------+
                       |      AI      |
                       |   (Gemini)   |
                       +--------------+
```

| Part | Its job | Compare it to |
|---|---|---|
| Website | Shows screens and collects what people type | The front desk |
| Server | Applies every rule and does the work | The office manager |
| Database | Remembers everything | The filing cabinet |
| AI | Reads and writes text when the server asks | An outside assistant whose work is always checked |

The website never talks to the database or the AI directly. Everything goes through the server, so nobody can get around the rules, and the AI key stays private.

MongoDB, Express, React and Node.js together are what "MERN" means.

## What the database stores

| Record | What is in it |
|---|---|
| User | Name, email, scrambled password, and role: BDE, developer or admin |
| Developer | Title, experience, synopsis, skills, certificates, and whether they are on the bench or on a project |
| Document | The text of an uploaded resume or other file about a developer |
| Project | What it was, what the developer did, technologies, and whether it is confirmed |
| Request | The client, the JD and its list of requirements |
| Question | What a BDE asked a developer, and the answer |
| Resume | Which projects are on it, their order, the wording chosen, and its sample projects |
| Export | An exact copy of every file made |
| AI run | Which AI model was used, how long it took, and how much text it handled |

## One request from start to finish

Example: a client wants Next.js, AWS and MCP.

### 1. Sign in

The server checks the password and gives the browser a sign-in pass that lasts 12 hours. The pass tells the server who you are, and the server looks up what you may do.

### 2. The knowledge base is filled, and developers confirm their projects

A BDE or admin uploads a developer's resume. AI sorts it into skills, projects and so on, the server drops anything that is not in the document, and a person checks it before saving. The admin marks who is on the bench.

Each project starts as unconfirmed. Only the developer it belongs to can confirm it. If anyone edits it later, the confirmation is removed.

**This is the most important rule in the app: only confirmed projects can go on a resume as past work.**

### 3. The BDE adds the JD

The BDE pastes the text or uploads a PDF or Word file. The server takes the text out of the file and sends it to AI, which returns a list:

- Next.js: must have
- AWS: must have
- MCP: must have

Each item comes with the sentence it was taken from. If that sentence is not really in the JD, the server removes the quote. The BDE corrects the list and saves it.

### 4. The app finds developers

No AI is used here. The code looks for each requirement in every developer's projects and gives one of four results:

| Result | Counts? |
|---|---|
| A confirmed project shows it | Yes |
| Only an unconfirmed project shows it | Not yet |
| It is only in the skills list | No |
| It is nowhere | No |

Developers with the most must-haves come first. The BDE can choose to see only developers on the bench. Because this is plain code, the app can always show why someone was ranked where they are.

### 5. The BDE builds the resume

The server selects the confirmed projects and puts the best match first. The BDE can reorder or remove them and sees a live preview.

AI also writes 2 or 3 sample projects that would suit the client. They go in a separate section, and the app always prints that they are ideas and not past projects.

### 6. Missing requirements are settled

Say no project shows MCP. The BDE asks the developer, and AI can suggest a project idea as an example.

```
             Has the developer used MCP?
                        |
      +-----------------+------------------+
      |                 |                  |
 "I did this"     "I'll build it"        "No"
      |                 |                  |
 They describe     They add it once    BDE proposes an
 it, AI writes     it exists, as a     approach, or
 it up             "Demo project"      leaves it out
      |                 |
      +--------+--------+
               |
     The developer confirms it
               |
     It can go on the resume
```

A proposed approach goes in its own section. The app always prints that it is not past project experience.

### 7. AI improves the wording

AI gets the requirements and the confirmed text, and rewrites it to put what the client wants first. The server then compares each new sentence with the original facts:

- Original: "Built the shop in Next.js."
- AI writes "Built an online shop using Next.js": every tool and name has a source, so it is **used**.
- AI writes "Led a team building the shop on Kubernetes": "Led" and "Kubernetes" have no source, so it is **thrown away**.

The BDE compares old and new and can switch off any part. The developer's own record never changes.

### 8. Download

- **PDF:** the server opens the preview design in a hidden Edge or Chrome window and prints it.
- **Word:** the server builds the document piece by piece.

Before either one, the server checks again that every project is still confirmed. It then stores an exact copy, so you can always see what file was made for a client.

## Where AI is used, and where it is not

| Step | AI or code? |
|---|---|
| Read the JD | AI, then the BDE corrects it |
| Sort a developer's document into a profile | AI, then code checks it against the document and a person corrects it |
| Match and rank developers | Code |
| Write sample projects | AI, then code checks for claims of past work and the BDE edits them |
| Find gaps | Code |
| Draft a question and a project idea | AI, then the BDE edits it |
| Write up a developer's answer | AI, then the developer confirms it |
| Reword the resume | AI, then code checks it and the BDE reads it |
| Draft a proposed approach | AI, then the BDE edits it |
| Make the PDF or Word file | Code |

AI never saves anything by itself or decides who gets picked. The code check compares words, not meaning, so a person must still read AI text.

### When AI is slow or down

The app tries a better Gemini model first. If that fails or takes more than 40 seconds, it tries a faster one. If both fail, every step except rewording and sample projects can be done by hand, and the resume simply keeps its original wording.

## How information is protected

- Passwords are stored scrambled, so nobody can read them from the database.
- Developers see only their own profile. Client requests and resumes are open to BDEs and admins only.
- If two people edit the same thing, the second is asked to reload, so nobody's work is silently overwritten.
- The developer's name is not sent to AI for rewording, but the project text is. JD text is sent as it is.
- **The free Gemini service may use what it receives to improve Google's products.** ManekTech has agreed to this for developer resumes. Use made-up client JDs until a paid service is chosen.

## Why it was built this way

| Choice | Reason |
|---|---|
| MongoDB | A resume is a nested document with lists inside lists, which MongoDB stores naturally |
| One language, TypeScript, everywhere | The website and server share the same rules, so they can't disagree |
| Matching in code, not AI | Same answer every time, free, and easy to explain |
| Projects confirmed by the developer | The client relies on the resume to choose whom to hire, so it has to be true |
| AI service can be swapped | Moving from Gemini to Claude is a change in settings. Claude has not been tried with a real key yet |

## Where it runs today

Everything runs on one computer: the website, the server and the database. Only the AI is on the internet. To let the whole team use it, the app would need to be hosted on a company server or in the cloud. That has not been decided yet.
