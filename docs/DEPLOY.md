# Put the app live

Use the company account that should own the data, not a personal one. The files are in `dist/apps-script`.

1. Open https://script.google.com and create a project named `Mores_SC_Ecosystem`.
2. In Project Settings, turn on "Show appsscript.json manifest file in editor".
3. Replace or create these files with the ones in `dist/apps-script`: `appsscript.json`, `Core.gs`, `Mores.gs`, `Server.gs`, and an HTML file named `Index`.
4. Choose the function `setup` and press Run once. Approve the permissions. It creates the Sheet `Mores_DB_Ecosystem` and makes you the first admin.
5. To bring over people, projects and past project spending, do "Connect the Mores App" below now. To start empty, skip it.
6. Choose Deploy, New deployment, Web app. Execute as **Me**. Access: **Anyone within your company**.
7. Open the link, go to Settings, People and roles, and press "Add ... from Mores". Everyone arrives in the HQ Team as a User. Set their teams and roles.

Anyone signed in with a company account who has not been added sees a "not registered" page and no data.

## Connect the Mores App, for the move only

The app reads the Mores finance sheet and project list. It never writes to them.

1. The account that runs `setup` must be able to open both sheets. View access is enough.
2. Add a script file named `Connect` and paste `connect/Connect.gs`. That file names the real sheets, so it is not in Git.
3. Run `connectMores` once. The log shows how many submissions and projects it could read.

These Script Properties hold the connection: `MORES_FINANCE_SHEET`, `MORES_PROJECT_SHEET`, `MORES_APP_URL`, `MORES_FINANCE_URL`. Run `switchOver` to end the connection: see [SWITCH.md](SWITCH.md).

| Part | While connected |
|---|---|
| Off days, medical, trips, payroll | Open in the Mores App |
| Finance submissions | Shown here live. Filed and signed in the Mores finance app |
| Projects | Name, client and code come from the Mores project list. Team, dates, budget and billing are kept here |
| Project spending | Added up from finance submissions that name the project code |

A submission shows "Paid" only when every item is marked Transferred in the finance sheet. Many approved items there are not marked, so "Approved" does not mean unpaid.

If a sheet is renamed, or a column changes, the app says so at the top of every page instead of showing empty lists.

## Keep these as they are

- **Execute as Me.** Employees then never need access to the Sheet. If it runs as the visiting user, everyone needs edit access to the Sheet and could open all medical claims directly.
- **Do not share the Sheet.** Anyone who can open it bypasses every role in the app, and it holds salaries. Whoever owns the Google account that runs `setup` can always read it, so choose that account with care.

## Before real use

- Set leave days, medical allowance, public holidays and the two-approver limit in Settings, Rules.
- Give the payroll role to at least two people: one Admin to prepare, one Approval to approve.
- Name at least two finance approvers besides the people who usually submit.
- Email notices are off until an admin turns them on in Settings, Rules.

## Updating

Run `npm run build`, paste the changed files, then Deploy, Manage deployments, Edit, New version. The link stays the same.
