# MORES Ecosystem

One web app for employees: off days, medical claims, finance submissions, projects and personal reports.
It runs on Google Apps Script with a Google Sheet as the database, like the other Mores apps.

## Try the mock-up on Windows

1. Double-click `desktop/Start-MORES.bat`. It needs no install and no internet.
2. To put an icon on the desktop, run `desktop/Create-Desktop-Shortcut.bat` once.

The mock-up uses invented people and amounts, saved only in that browser. It runs the same rules as the live app.

## Put it live

See [docs/DEPLOY.md](docs/DEPLOY.md).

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
| `src/Server.gs` | Google sign-in, Sheet storage, email |
| `src/app.*` | The interface |
| `src/demo.js`, `src/mock.js` | Mock-up only |

```bash
npm test        # rules, permissions and the Google adapter
npm run build   # writes dist/apps-script and desktop/app
```

Plus Jakarta Sans is used under the SIL Open Font License (`assets/PlusJakartaSans-LICENSE.txt`).
