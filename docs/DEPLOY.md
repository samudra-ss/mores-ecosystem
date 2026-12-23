# Put the app live

Use the company account that should own the data, not a personal one. The files are in `dist/apps-script`.

1. Open https://script.google.com and create a project named `Mores_SC_Ecosystem`.
2. In Project Settings, turn on "Show appsscript.json manifest file in editor".
3. Replace or create these files with the ones in `dist/apps-script`: `appsscript.json`, `Core.gs`, `Server.gs`, and an HTML file named `Index`.
4. Choose the function `setup` and press Run once. Approve the permissions. It creates the Sheet `Mores_DB_Ecosystem` and makes you the first admin.
5. Choose Deploy, New deployment, Web app. Execute as **Me**. Access: **Anyone within your company**.
6. Open the link, go to Settings, and add people and roles.

Anyone signed in with a company account who has not been added sees a "not registered" page and no data.

## Keep these as they are

- **Execute as Me.** Employees then never need access to the Sheet. If it runs as the visiting user, everyone needs edit access to the Sheet and could open all medical claims directly.
- **Do not share the Sheet.** Anyone who can open it bypasses every role in the app.

## Before real use

- Set leave days, medical allowance, public holidays and the two-approver limit in Settings, Rules.
- Name at least two finance approvers besides the people who usually submit.
- Email notices are off until an admin turns them on in Settings, Rules.

## Updating

Run `npm run build`, paste the changed files, then Deploy, Manage deployments, Edit, New version. The link stays the same.
