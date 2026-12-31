# User guide

For BDEs, developers and admins. To install and start the app, see the [README](../README.md).

**Demo only:** use made-up job descriptions. Real developer resumes are allowed. The free AI service may use any text it receives to improve its products.

## Finding your way

The menu is on the left. On a phone or a narrow window, choose **Menu** at the top.

| Page | What it is for |
|---|---|
| Home | Requests by send-by date, who is on the bench, and projects waiting to be confirmed |
| Requests | Every request, newest first |
| Knowledge base | Developers, their skills and projects |
| Accounts | Who can sign in. Admins only |

Developers see only **My profile**. A request leaves Home once a PDF or DOCX has been made for it. It stays under **Requests**, marked **Resume made**.

## BDE

### 1. Add the client's request

1. Open **Requests** and choose **New request**.
2. Enter the client, then paste the job description or choose **Upload PDF or DOCX**.
3. Choose **Read requirements with AI**. It can take up to a minute.
4. Correct the list on the right. You can move an item between must have and nice to have, or choose **Edit** to change or remove it.
5. Choose **Save and find developers**.

### 2. Pick a developer

Developers are ranked by how many must-haves their confirmed projects show. Each has a bar with one block for each must-have: green is shown by a confirmed project, striped is waiting for the developer, and empty is not shown.

| You see | It means |
|---|---|
| Project names | A confirmed project shows it. This counts |
| Project name (not confirmed yet) | It will count once the developer confirms |
| Listed as a skill, no project | Only the skills list mentions it. This doesn't count |
| No project | Nothing shows it |

Each developer is marked **On the bench**, **On a project** or **Availability not set**. Tick **Only developers on the bench** to hide the rest.

Choose **Build ...'s resume**. The app then writes 2 or 3 sample projects by itself, which can take a minute.

### Check the sample projects

The resume page has tabs on the left and the resume on the right. Open **Samples**.

AI invents these from the job description. They print in their own section, which says they are ideas and not past work. Read each one, then edit it, clear its checkbox to leave it off, or choose **Replace with new ones**. If a sample covers a missing requirement, you can still ask the developer about it.

### 3. Settle what is missing

The **Missing** tab lists each requirement that no confirmed project shows. For each one:

1. **Ask the developer.** Edit the question, or choose **Draft with AI** to get a question and a project idea. The developer sees the idea as an example only.
2. When they answer, reload the page:
   - They did it: once they confirm the project, it appears under **Other projects** on the **Projects** tab. Choose **Add**.
   - They will build it: it can be added later as a demo project.
   - They haven't: choose **Propose an approach** or **Leave out**.
3. **Propose an approach** adds a section that says how you would do it and that it is not past project experience. You can use it once the question has been sent.

The page also names other developers who do have the experience.

### 4. Tune the wording

1. Open the **Wording** tab and choose **Reword with AI**.
2. Open **Compare** for each part and read it against the original.
3. Clear the checkbox to go back to the original wording for that part.

AI text with a tool, name or number that isn't in the library is thrown away and listed under "not used". The app can't judge meaning, so always read the result.

### 5. Choose projects and summary points

Use the arrows on the **Projects** tab to change the order, and the cross to take a project off. The **Summary** tab has the title and the summary points.

### 6. Download

Choose **Download PDF** or **Download DOCX**. Both buttons are at the top of the page. Every file is kept under **Already made**, below the tabs, exactly as it was.

## Developer

1. Sign in. **Questions for you** is at the top of your profile when a BDE has asked something.
2. Choose an answer:
   - **I did something like this:** describe your own project. The app writes it up from your words.
   - **I'll build it:** the question stays open. Come back and choose **It's built, add it**.
   - **No, I haven't.**
3. Under **Projects**, open each one and read it. Correct anything wrong, then choose **Confirm this is my work**.

Only you can confirm your projects. If anyone edits one, you'll need to confirm it again.

## BDE and admin: add developers from their resumes

1. Open **Knowledge base** and choose **Upload resumes**.
2. Upload one or more PDF or DOCX files, or paste the text. Use one document for each developer.
3. Choose **Read with AI**. It can take a minute or two.
4. Check the profile and the projects found. **Not used** lists anything incomplete or not found in the document.
5. Choose **Save profile**. The next file opens, if you chose several.
6. An admin adds an account for the developer, who then signs in and confirms each project.

To add more later, open the developer and choose **Add from a document**. New details are added and nothing already there is removed. Uploaded text is kept on the **Documents** tab.

## Admin

### Bench or project

Choose **On the bench** or **On a project** beside a developer, in the list or on their profile. It saves straight away.

### Accounts

Admins can do everything a BDE can. Only developers confirm projects. Add people under **Accounts**. A developer account must be linked to a developer profile. Passwords can't be changed or reset in the app yet.

## If something goes wrong

| Message | What to do |
|---|---|
| AI is not set up | Add `GEMINI_API_KEY` to `.env` and restart |
| The free AI limit has been reached | Try again in a few minutes, or do that step by hand. If it keeps failing, the daily limit is used up until tomorrow |
| AI could not ... | The free service is probably busy. Try again, or do that step by hand |
| Someone changed this since you opened it | Reload the page |
| Not confirmed any more | Ask the developer to confirm the project, or take it off the resume |
