# Put the app live

Use the company account that should own the data, not a personal one. The files are in `dist/apps-script`.

The app opens in Bahasa Indonesia, so this guide uses those menu names. The ID / EN switch at the top changes the language.

1. Open https://script.google.com and create a project named `Mores_SC_Ecosystem`.
2. In Project Settings, turn on "Show appsscript.json manifest file in editor".
3. Replace or create these files with the ones in `dist/apps-script`: `appsscript.json`, `Core.gs`, `Mores.gs`, `Server.gs`, and an HTML file named `Index`.
4. Choose the function `setup` and press Run once. Approve the permissions, Google Drive and Google Calendar included. It creates the Sheet `Mores_DB_Ecosystem` and the Drive folder `Mores_Files_Ecosystem`, and makes you the first admin.
5. To bring over people, projects and past project spending, do "Connect the Mores App" below now. To start empty, skip it.
6. Choose Deploy, New deployment, Web app. Execute as **Me**. Access: **Anyone within your company**.
7. Open the link, go to Pengaturan, Orang dan peran, and press "Tambah ... dari Mores". Everyone arrives in the HQ Team as a User. Set their team, level and roles (see "Before real use").

Anyone signed in with a company account who has not been added sees a page that says "Anda belum bisa masuk" and no data.

## Connect the Mores App, for the move only

The app reads the Mores finance sheet and project list. It never writes to them.

1. The account that runs `setup` must be able to open both sheets. View access is enough. Share the company calendars with it too: see all event details, or make changes for the calendar that should receive meetings.
2. Add a script file named `Connect` and paste `connect/Connect.gs`. That file names the real sheets, so it is not in Git.
3. Run `connectMores` once. The log shows how many submissions and projects it could read. It also puts the company calendars in the agenda. An admin can change them in Pengaturan, Kalender perusahaan.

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
- **Do not share the Sheet or the folder `Mores_Files_Ecosystem`.** The folder holds receipts, medical ones included. People open files through the app, which checks who may see them. Anyone who can open the Sheet bypasses every role in the app, and it holds salaries. Whoever owns the Google account that runs `setup` can always read it, so choose that account with care.

## Before real use

Requests are refused, with the reason, until the people who must sign them exist. Do these in order:

1. **BOD:** mark at least two people as BOD in Orang dan peran. Above the limit, two of them must sign. If a BOD member asks for that much themselves, a third is needed.
2. **Admins:** make at least two people Admin of Pengaturan. They sign every new project and initiative, so one person on leave would stop them all.
3. **Approvers:** give HR and finance roles. Each needs at least one person. Choose Admin for the finance manager who also marks things paid.
4. **Teams and levels:** give everyone a level. Leave without a level above it goes straight to HR.
5. **Division leads:** choose one per team in Tim dan level. They can open every project dashboard in the division.
6. **Project managers:** check the project manager of each project. Only that person can send its budget.
7. **Budgets:** get each project, initiative and office budget sent and signed before people file money requests. Every fund request and reimbursement comes off one budget item, so without an approved budget it is refused. Include an office budget for costs that belong to no project.

Then:

- Set leave days, medical allowance and public holidays (HR admin), and the one-BOD limit (finance admin), in Pengaturan, Aturan.
- Give the payroll role to at least two people: one Admin to prepare, one Approval to approve.
- A second finance approver keeps requests moving when the first is away.
- The background for everyone is in Pengaturan, Latar belakang.
- The company calendars are in Pengaturan, Kalender perusahaan. The agenda says so when it cannot read one: share that calendar with the account that runs the app.
- Email notices are off until an admin turns them on in Pengaturan, Aturan.

## Updating

1. Run `npm run build` and paste all the files again, `appsscript.json` included.
2. Choose the function `upgrade` and press Run. Approve any new permission: this version adds Google Calendar. It adds new columns and keeps all data. If the app is still connected to the Mores App, paste the new `Connect` file as well and run `connectMores` again: it adds the company calendars.
3. Deploy, Manage deployments, Edit, New version. The link stays the same.

Do not run `setup` again.
