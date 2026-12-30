# User guide

For BDEs, developers and admins. To install and start the app, see the [README](../README.md).

**Demo only:** use made-up job descriptions and made-up developer details. The free AI service may use the text to improve its products.

## BDE

### 1. Add the client's request

1. Open **Requests** and choose **New request**.
2. Enter the client, then paste the job description or choose **Upload PDF or DOCX**.
3. Choose **Read requirements with AI**. It can take up to a minute.
4. Correct the list. You can edit, add, remove, or move an item between must have and nice to have.
5. Choose **Save and find developers**.

### 2. Pick a developer

Developers are ranked by how many must-haves their confirmed projects show.

| You see | It means |
|---|---|
| Project names | A confirmed project shows it. This counts |
| Project name (not confirmed yet) | It will count once the developer confirms |
| Listed as a skill, no project | Only the skills list mentions it. This doesn't count |
| No project | Nothing shows it |

Choose **Build ...'s resume**.

### 3. Settle what is missing

The resume page lists each requirement that no confirmed project shows. For each one:

1. **Ask the developer.** Edit the question, or choose **Draft with AI** to get a question and a project idea. The developer sees the idea as an example only.
2. When they answer, reload the page:
   - They did it: once they confirm the project, it appears under **Other projects**. Choose **Add**.
   - They will build it: it can be added later as a demo project.
   - They haven't: choose **Propose an approach** or **Leave out**.
3. **Propose an approach** adds a section that says how you would do it and that it is not past project experience. You can use it once the question has been sent.

The page also names other developers who do have the experience.

### 4. Tune the wording

1. Choose **Reword with AI**.
2. Open **Compare** for each part and read it against the original.
3. Clear the checkbox to go back to the original wording for that part.

AI text with a tool, name or number that isn't in the library is thrown away and listed under "not used". The app can't judge meaning, so always read the result.

### 5. Download

Choose **Download PDF** or **Download DOCX**. Every file is kept under **Already made**, exactly as it was.

## Developer

1. Sign in. **Questions for you** is at the top of your profile when a BDE has asked something.
2. Choose an answer:
   - **I did something like this:** describe your own project. The app writes it up from your words.
   - **I'll build it:** the question stays open. Come back and choose **It's built, add it**.
   - **No, I haven't.**
3. Under **Projects**, open each one and read it. Correct anything wrong, then choose **Confirm this is my work**.

Only you can confirm your projects. If anyone edits one, you'll need to confirm it again.

## Admin

Admins can do everything a BDE can, except that only developers confirm projects. Add people under **Accounts**. A developer account must be linked to a developer profile. Passwords can't be changed or reset in the app yet.

## If something goes wrong

| Message | What to do |
|---|---|
| AI is not set up | Add `GEMINI_API_KEY` to `.env` and restart |
| The AI limit has been reached | Wait a minute and try again, or do that step by hand |
| AI could not ... | The free service is probably busy. Try again, or do that step by hand |
| Someone changed this since you opened it | Reload the page |
| Not confirmed any more | Ask the developer to confirm the project, or take it off the resume |
