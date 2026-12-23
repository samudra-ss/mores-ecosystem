# MORES Ecosystem

The new front of the Mores App: finance submissions, projects, budgets, people and personal reports, with links into the Mores App for off days, medical, trips and payroll.
It runs on Google Apps Script with a Google Sheet as the database, like the other Mores apps.

## Try the mock-up on Windows

Double-click `desktop/Install-MORES.bat`. It needs no install rights, no unzipping and no internet. It puts a MORES Ecosystem icon on the desktop and opens the app. That one file is all you need to pass on.

`desktop/Start-MORES.bat` opens the copy in `desktop/app` without adding an icon.

The first screen switches between two versions: "Front of the Mores App", which is what goes live now, and "Everything in one app", where leave and medical are also kept here.

The mock-up uses invented people and amounts, saved only in that browser. It runs the same rules as the live app.

## Put it live

See [docs/DEPLOY.md](docs/DEPLOY.md).

## Two ways to run it

- **Connected** (Script Properties name the Mores sheets): the Mores apps keep their records. This app reads them, adds project teams, budgets and billing, and refuses to file anything Mores already owns.
- **Standalone** (no properties set): every record lives in this app's own Sheet. The rules under Roles describe this mode.

While connected, who can see or sign a finance submission follows the Mores finance settings. Roles in this app never widen it.

## Menus

| Menu | What is in it |
|---|---|
| Dashboard | Allowances left, approvals waiting, teams, and people as a table or cards |
| Human Resource | Off days, medical reimbursement, people, approvals |
| The Financier | Submissions, approvals, payments |
| The Project | Projects, each with Budget, Spending and Billing |
| The Report | Own allowances, requests and projects, plus a company report for approvers |
| Settings | Theme, font size, people and roles, teams, rules, activity log |

## Roles

Each person has a separate role (User, Approval or Admin) for each menu.

- Nobody can approve their own request.
- Off days: HR approves.
- Medical claims: HR, then finance. Finance does not see the category or notes.
- Finance submissions: one finance approver, or two different ones from Rp 100 million. The limit is in Settings.
- Project budgets: the project approver, then finance. Only teams marked "Adds projects and budgets" can create them.
- Only a finance admin can mark something paid.

## Code

| Path | Purpose |
|---|---|
| `src/core.js` | Every rule and permission check |
| `src/mores.js` | Reads the existing Mores sheets, never writes |
| `src/Server.gs` | Google sign-in, Sheet storage, email |
| `src/app.*` | The interface |
| `src/demo.js`, `src/mock.js` | Mock-up only |

```bash
npm test        # rules, permissions and the Google adapter
npm run build   # writes dist/apps-script and desktop/app
```

Plus Jakarta Sans is used under the SIL Open Font License (`assets/PlusJakartaSans-LICENSE.txt`).
