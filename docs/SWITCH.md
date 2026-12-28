# Leaving the Mores App

Installing this app does not turn the old one off. Keep the old app running until each row below is settled.

## What this app replaces

| In the Mores App | Here | What is different |
|---|---|---|
| Persetujuan Pengajuan | Approvals, one menu for everything that waits for a signature | |
| Pengajuan Cuti | Human Resource, Off days | |
| Klaim Medis | Human Resource, Medical reimbursement | The receipt is uploaded |
| Business Trip | Human Resource, Business trips | Estimate, advance, real costs, settlement |
| Gaji & Fee Proyek | The Financier, Payroll, and Human Resource, Payslips | Final figures are pasted in. Payslips are read in the app, not emailed as PDF |
| Pengajuan Keuangan | The Financier | One document is uploaded. The amount comes off one budget item |
| Manajemen Proyek | The Project, and The Initiative for Research and Creative | Budget per item, spending and billing |
| Project Task | The Project, Kanban board | Drag cards, take a task, comments. No live chat |
| Agenda & Presensi | Home, and The Project, Agenda | Shows the company's Google calendars. Check-in by code instead of QR, minutes included |
| Inventaris Aset | Human Resource, Assets | No barcode labels |
| Laporan & Analitik | The Report | |
| Database Karyawan | Pengaturan, Orang dan peran | Name, title, team, join date, roles and allowances only |
| Konfigurasi, Ganti Password | Pengaturan | No passwords. Google signs people in |

## Not here yet

- Family members and outside experts as their own lists
- Signed PDF forms with QR verification. Approvals carry a drawn signature inside the app, not a certified electronic signature
- More than one file per request
- Changes made in Google Calendar do not change a meeting planned here, and no Meet links are created
- Reminders for ending contracts and payment terms
- PPh 21 and BPJS calculation
- Old leave, medical, payroll and trip history. It stays in the old sheets

If any of these is required by law, an auditor or a client, settle it before you turn the old app off.

## The plan: switch on 1 January 2027

| When | What | Who |
|---|---|---|
| Mon 28 Dec | Install and connect ([DEPLOY.md](DEPLOY.md)). Share the company calendars with the installing account. Add people, set two admins, BOD, approvers, teams, levels, division leads and project managers, set up the open projects | Settings admin |
| Mon 28 to Wed 30 Dec | Three to five people sign in and check their projects and submissions. A project manager sends one real budget, and finance and the BOD sign it, on the phones they will really use. Requests, trips, payroll, tasks, agenda and assets stay in the old app until the switch | Pilot group |
| By Wed 30 Dec | Pengaturan, Aturan: leave days, medical allowance, one-BOD limit, 2027 holidays (below) | HR and finance admins |
| By Wed 30 Dec | Every running project, every initiative and the office have an approved budget. Enter the full budget: money already spent through the old app comes off the total, not off one item | Project managers, finance, BOD |
| Wed 30 Dec | Go or no-go. If someone cannot sign in, a budget is missing, a signature fails, or a project total looks wrong, move the date | Whoever owns the decision |
| Fri 1 Jan | Run `switchOver` once in the script editor, signed in as a settings admin. It copies each project's spending total and disconnects the old sheets without changing them | Settings admin |
| Fri 1 Jan | New requests stop in the old app, except payroll | Owner of the old app |
| Mon 4 Jan | First working day. Everyone files here | Everyone |
| By Fri 15 Jan | People enter 2027 leave the old app already approved, and HR approves it again here. Leave that has already begun can be entered until this day | Everyone, HR |
| End of January | Pay from the old app, prepare the same month here, compare every person to the rupiah | Payroll |
| After they match | Pay from here. The owner archives the old app. Keep its sheets, read only, for as long as your records must be kept | Payroll, owner of the old app |

## Requests that cross the date

- **2026 medical receipts** are claimed in the old app, even in January. This app refuses them, because it does not know what was already used in 2026.
- **2027 leave approved in the old app** is not copied. Each person enters it here, or their balance shows too many days.
- **Pending requests** are finished in the old app. If a project submission is approved there after the switch, file it here too on the right budget item and say in the note that it was paid from the old app, so the project total stays right and nobody pays twice.

If you switch on another date, also enter what each person has left as their own allowance in Pengaturan, and clear it at the new year.

## Holidays for 2027

From the joint decree of three ministers (SKB 1205/2026, 3/2026 and 2/2026), compiled from ministry pages and news reports. Compare it with the decree itself before relying on it. Eid dates can still move. Weekend holidays are left out because weekends never count as leave.

National holidays on weekdays, ready to paste into Pengaturan, Aturan:

```
2027-01-01
2027-01-05
2027-03-08
2027-03-10
2027-03-11
2027-03-26
2027-05-06
2027-05-17
2027-05-20
2027-06-01
2027-08-17
```

Joint leave (cuti bersama). Private companies decide for themselves. Add these only if the office closes and the day does not use annual leave:

```
2027-02-05
2027-03-09
2027-03-12
2027-03-15
2027-03-25
2027-05-18
2027-05-19
2027-12-24
```

## Going back

Until the old app is archived, it still works. Requests filed here after the switch would have to be entered there by hand, so decide early.
