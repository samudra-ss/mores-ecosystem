# MORES Ecosystem

The employee app that replaces the Mores App: off days, claims, trips, payslips, finance, payroll, projects, tasks, meetings, assets and reports.
It runs on Google Apps Script with a Google Sheet as the database, like the other Mores apps.

## Try the demo

The demo is one web page, `dist/demo/index.html`. Host it anywhere, or open the file in a browser. There is nothing to install.

The demo uses invented people and amounts. What you change is saved only in your own browser. It runs the same rules as the live app.

## Put it live

See [docs/DEPLOY.md](docs/DEPLOY.md) to install it, and [docs/SWITCH.md](docs/SWITCH.md) for what it replaces and how to leave the Mores App safely.

## Two ways to run it

- **On its own** (the goal): every record lives in this app's own Sheet. The rules under Roles describe this.
- **Connected** (only while moving over): Script Properties name the old Mores sheets. The app reads them, never writes to them, and refuses to file anything the old app still owns. `switchOver()` ends this.

## Menus

| Menu | What is in it |
|---|---|
| Dashboard | Allowances left, approvals waiting, teams, and people as a table or cards |
| Human Resource | Off days, medical reimbursement, business trips, payslips, assets, people, approvals |
| The Financier | Submissions, approvals, payments, trip settlement, payroll |
| The Project | Projects, each with Tasks, Budget, Spending and Billing, plus a task board and agenda |
| The Report | Own allowances, requests and projects, plus a company report for approvers |
| Settings | Theme, font size, people and roles, teams, rules, activity log |

## Roles

Each person has a separate role (User, Approval or Admin) for each menu, and one more for payroll.

- Nobody can approve their own request.
- Off days: HR approves.
- Medical claims: HR, then finance. Finance does not see the category or notes.
- Finance submissions: one finance approver, or two different ones from Rp 100 million. The limit is in Settings.
- Project budgets: the project approver, then finance. Only teams marked "Adds projects and budgets" can create them.
- Business trips: HR, then finance. A finance admin settles the real costs against the advance.
- Payroll: a payroll admin prepares it, and a different person with the payroll role approves it. Nobody else sees salaries, not even a finance or settings admin. A settings admin can hand out the payroll role, and that is recorded in the activity log.
- Only a finance admin can mark something paid.

## Code

| Path | Purpose |
|---|---|
| `src/core.js` | Every rule and permission check |
| `src/mores.js` | Reads the existing Mores sheets, never writes |
| `src/Server.gs` | Google sign-in, Sheet storage, email |
| `src/app.*` | The interface |
| `src/demo.js`, `src/mock.js` | Demo only |

```bash
npm test        # rules, permissions and the Google adapter
npm run build   # writes dist/apps-script and dist/demo
```

Plus Jakarta Sans is used under the SIL Open Font License (`assets/PlusJakartaSans-LICENSE.txt`).
