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
| Home | One board per job: BOD, all transactions (admin), Finance, HR, Projects, What you run, and My dashboard for everyone. The week's agenda is on it, with the company's Google calendars |
| Approvals | Everything that waits for a signature, for people who sign. Money shows what its budget item has left before and after |
| Job order | A BOD member hands a new project, a new initiative or a running one to a project manager, signed by hand. Only for the BOD and people who have received one |
| Human Resource | Off days, medical reimbursement, business trips, payslips, assets, people |
| The Financier | Submissions, payments, trip settlement, payroll |
| The Project | Client projects, office budgets, a Kanban board and agenda. Budgets can be filled from an Excel template |
| The Initiative | Only for the Research and Creative teams, and those who sign or review. Budget per item |
| The Report | Own allowances and requests, billing and cost per month, budget used and remaining per project and per item, all transactions for admin and BOD, company report |
| Settings | Theme, language and font size for everyone. People, roles, teams, levels, the background and the company calendars for a settings admin only. Rules and activity log by role |

All menus sit in one bar. Next to it, everyone can switch between Bahasa Indonesia and English and between light and dark. The app opens in Bahasa Indonesia. Names, titles and notes people typed are never translated.

## Roles

Each person has a separate role (User, Approval or Admin) for each menu, and one more for payroll.

People also have a team and a level in it. Members of the board carry a BOD mark instead of a level.

| Team | Levels, lowest first |
|---|---|
| HQ | Officer, Specialist / SPV, Manager |
| Consultant | G1, G2, G3 |
| AE / Marcom | Junior AE, Senior AE |
| Research | Research Officer, Program Director |
| Creative | Junior Creative, Creative Specialist, Head of Creative |

| Request | Signatures, in order |
|---|---|
| Off days | Project manager, HR, one BOD member. In the HQ Team, or without a project: one level up, HR, one BOD member |
| Medical claim | HR, finance manager. Finance does not see the category or notes |
| Fund request, reimbursement, vendor payment | Finance manager, one BOD member. Above Rp 100 million, two BOD members |
| Project, initiative or office budget | Sent by the project manager only. Same signatures as a fund request |
| Business trip | HR, finance manager, BOD by the same limit. A finance admin settles the real costs |
| New project, initiative or office budget | A settings admin. If the only admin is the one proposing, a BOD member |
| Job order | The BOD member who gives it, then the project manager accepts or sends it back. It does not go to the admin |

- Every approval is signed by hand on screen. A signature is never saved for reuse. Rejecting needs a reason instead.
- Nobody signs their own request, and nobody signs the same request twice. If the only holder of a role is the one asking, a BOD member signs that step.
- A project's progress and money are open to its project manager, the division lead, BOD, admin, finance and project approvers. Other members see the team and tasks.
- A settings admin can review every request but signs only new projects and initiatives, or with the matching role. Health details and salaries stay closed to them.
- A task on a project can be left without a name. Anyone on that project's team can take it from the Kanban board.
- Invoices count in the month they are due, and costs in the month they were filed.
- Everyone in the app sees the connected company calendars. Private events show as "Busy".
- Payroll: a payroll admin prepares it, and a different person with the payroll role approves it. Nobody else sees salaries, not even a finance or settings admin. A settings admin can hand out the payroll role, and that is recorded in the activity log.
- Only a finance admin can mark something paid.
- A fund request or reimbursement names a project, initiative or office budget and one item of it. It is refused when the item has less left. A waiting request already holds its amount, and a rejected one gives it back. Anyone may use an office budget.
- A person who files sees the balance only if they may open that budget. Whoever signs always sees it.
- One document per request: PDF, JPG, PNG, Excel or Word, up to 5 MB, checked by its content. It is stored in a private Drive folder and opened only through the app.

## Code

| Path | Purpose |
|---|---|
| `src/core.js` | Every rule and permission check |
| `src/mores.js` | Reads the existing Mores sheets, never writes |
| `src/Server.gs` | Google sign-in, Sheet storage, email |
| `src/app.*` | The interface, written in English |
| `src/lang.js`, `src/bahasa.txt` | Bahasa Indonesia. One `English => Indonesian` line per text |
| `src/demo.js`, `src/mock.js` | Demo only |
| `assets/MORES-Project-Budget.xlsx` | The budget template. `tools/make_template.py` builds it |

```bash
npm test        # rules, permissions and the Google adapter
npm run build   # writes dist/apps-script and dist/demo
```

Plus Jakarta Sans is used under the SIL Open Font License (`assets/PlusJakartaSans-LICENSE.txt`).
