"""Makes assets/MORES-Project-Budget.xlsx, the budget template people download from the app.
Run: python3 tools/make_template.py   then recalculate it in Excel or LibreOffice so the totals are stored.
The app reads the sheet "Budget": a section starts where column A reads "1. ", "2. ", "3. " or "4. ".
"""
import os
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

SECTIONS = [('Direct cost', 'People who do the project work: consultants, researchers, creatives, field staff'),
            ('Non-direct / technical cost', 'What supports the work: travel, tools, software, equipment, printing'),
            ('Material / vendor / subcontract', 'Goods and services bought from someone else'),
            ('Commitment / other cost', 'Promised or shared costs that fit nowhere else, and reserves')]
ROWS = 12
F = 'Arial'
TEAL, PALE, INPUT = PatternFill('solid', fgColor='0D3138'), PatternFill('solid', fgColor='E3EFF1'), PatternFill('solid', fgColor='FFFBE0')
thin = Side(style='thin', color='C9CFD3'); box = Border(bottom=thin, top=thin, left=thin, right=thin)
RP = '#,##0;(#,##0);-'

def put(ws, ref, v, bold=False, color='1A1E22', size=10, fill=None, fmt=None, wrap=False, align=None):
    c = ws[ref]; c.value = v; c.font = Font(name=F, bold=bold, color=color, size=size)
    if fill: c.fill = fill
    if fmt: c.number_format = fmt
    c.alignment = Alignment(wrap_text=wrap, vertical='center' if not wrap else 'top', horizontal=align)
    return c

wb = Workbook()
b = wb.active; b.title = 'Budget'
for col, w in zip('ABCDEFGH', (6, 44, 9, 12, 9, 18, 20, 38)): b.column_dimensions[col].width = w
put(b, 'A1', 'Project budget', True, size=16)
put(b, 'A2', 'Fill the yellow cells only. All amounts in rupiah. Totals work themselves out.', color='59626A')
for i, (label, ref) in enumerate((('Project', 'C4'), ('Project code', 'C5'), ('Project manager', 'C6'), ('Date', 'C7'))):
    put(b, f'A{4+i}', label, True); b.merge_cells(f'{ref}:E{4+i}'); put(b, ref, None, color='0000FF', fill=INPUT, align='left')
    for col in 'CDE': b[f'{col}{4+i}'].border = box
b['C7'].number_format = 'd mmm yyyy'
put(b, 'F4', 'Total budget', True); 
for col, h in zip('ABCDEFGH', ('No', 'Item', 'Qty', 'Unit', 'Times', 'Unit price (Rp)', 'Total (Rp)', 'Note')):
    put(b, f'{col}9', h, True, 'FFFFFF', fill=TEAL, align='right' if col in 'CEFG' else None)
row, heads = 10, []
for n, (name, hint) in enumerate(SECTIONS, 1):
    first, last = row + 1, row + ROWS
    for col in 'ABCDEFGH': b[f'{col}{row}'].fill = PALE; b[f'{col}{row}'].border = box
    put(b, f'A{row}', f'{n}. {name}', True, fill=PALE)
    put(b, f'G{row}', f'=SUM(G{first}:G{last})', True, fill=PALE, fmt=RP); put(b, f'H{row}', hint, color='59626A', size=9, fill=PALE, wrap=True)
    b.row_dimensions[row].height = 27
    for i, r in enumerate(range(first, last + 1), 1):
        put(b, f'A{r}', i, color='59626A', align='center')
        for col in 'BCDEFH': put(b, f'{col}{r}', None, color='0000FF', fill=INPUT, fmt=RP if col == 'F' else '#,##0.##' if col in 'CE' else None)
        put(b, f'G{r}', f'=IF(F{r}="",0,IF(C{r}="",1,C{r})*IF(E{r}="",1,E{r})*F{r})', fmt=RP)
        for col in 'ABCDEFGH': b[f'{col}{r}'].border = box
    heads.append(row); row = last + 1
put(b, 'G4', '=' + '+'.join(f'G{h}' for h in heads), True, size=12, fmt=RP)
dv = DataValidation(type='decimal', operator='greaterThanOrEqual', formula1='0', allow_blank=True, showErrorMessage=True, errorTitle='Numbers only', error='Type a number, without Rp or dots.')
b.add_data_validation(dv)
for h in heads: dv.add(f'C{h+1}:C{h+ROWS}'); dv.add(f'E{h+1}:F{h+ROWS}')
b.freeze_panes = 'A10'; b.sheet_view.showGridLines = False
b.page_setup.orientation = 'landscape'; b.page_setup.paperSize = 9; b.page_setup.fitToWidth = 1; b.page_setup.fitToHeight = 0; b.sheet_properties.pageSetUpPr.fitToPage = True; b.print_title_rows = '9:9'

s = wb.create_sheet('Summary'); s.sheet_view.showGridLines = False
for col, w in zip('ABC', (40, 22, 12)): s.column_dimensions[col].width = w
put(s, 'A1', 'Budget summary', True, size=16); put(s, 'A2', '=IF(Budget!C4="","Project name not filled in yet",Budget!C4)', color='008000')
for col, h in zip('ABC', ('Cost group', 'Total (Rp)', 'Share')): put(s, f'{col}4', h, True, 'FFFFFF', fill=TEAL, align='right' if col != 'A' else None)
for i, h in enumerate(heads):
    r = 5 + i; put(s, f'A{r}', SECTIONS[i][0]); put(s, f'B{r}', f'=Budget!G{h}', color='008000', fmt=RP); put(s, f'C{r}', f'=IF($B$9=0,0,B{r}/$B$9)', fmt='0.0%;-0.0%;-')
put(s, 'A9', 'Total budget', True); put(s, 'B9', '=SUM(B5:B8)', True, fmt=RP); put(s, 'C9', '=SUM(C5:C8)', True, fmt='0.0%;-0.0%;-')
put(s, 'A11', 'Who must approve', True); put(s, 'A12', 'Finance manager'); put(s, 'B12', 1, align='right')
put(s, 'A13', 'BOD members'); put(s, 'B13', '=IF(B9>B14,2,1)', align='right')
put(s, 'A14', 'One BOD member is enough up to (Rp)'); put(s, 'B14', 100000000, color='0000FF', fmt=RP); put(s, 'A15', 'Company rule given by Mores management. If it changes in the app, change it here too.', color='59626A', size=9)
for r in list(range(5, 10)) + [12, 13, 14]:
    for col in 'ABC' if r < 10 else 'AB': s[f'{col}{r}'].border = box

g = wb.create_sheet('How to use'); g.sheet_view.showGridLines = False
for col, w in zip('ABCDEFGH', (6, 44, 9, 12, 9, 18, 20, 38)): g.column_dimensions[col].width = w
put(g, 'A1', 'How to use this template', True, size=16)
steps = ['Go to the sheet "Budget". Type in the yellow cells only.', 'Put each cost under its group. Need more rows? Insert one inside the group and copy the row above it.',
         'Total = Qty x Times x Unit price. An empty Qty or Times counts as 1.', 'Save the file as .xlsx.',
         'In the app, open the project, then Budget, then "Fill from Excel". Check the lines and send them for approval.', 'Only the project manager can send a budget. The finance manager signs first, then the BOD.']
for i, t in enumerate(steps): put(g, f'A{3+i}', i + 1, align='center'); put(g, f'B{3+i}', t)
put(g, 'A11', 'Example of a filled row', True)
for col, h in zip('ABCDEFGH', ('No', 'Item', 'Qty', 'Unit', 'Times', 'Unit price (Rp)', 'Total (Rp)', 'Note')): put(g, f'{col}12', h, True, 'FFFFFF', fill=TEAL, align='right' if col in 'CEFG' else None)
for col, v in zip('ABCDEFH', (1, 'Field researchers', 4, 'people', 3, 6500000, 'Three months in Makassar and Medan')): put(g, f'{col}13', v, color='0000FF' if col != 'A' else '59626A', fmt=RP if col == 'F' else None)
put(g, 'G13', '=C13*E13*F13', fmt=RP)
put(g, 'A15', 'Cost groups', True)
for i, (n, h) in enumerate(SECTIONS): put(g, f'A{16+i}', i + 1, align='center'); put(g, f'B{16+i}', n); put(g, f'C{16+i}', h, color='59626A')
for ws in (b, g):
    for line in ws.iter_rows(min_row=9):
        for c in line:
            if c.column_letter in 'DH': c.alignment = Alignment(horizontal='left', indent=1, vertical='center', wrap_text=c.alignment.wrap_text)
for ws in (s, g): ws.page_setup.orientation = 'landscape'; ws.page_setup.paperSize = 9; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0; ws.sheet_properties.pageSetUpPr.fitToPage = True
out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'MORES-Project-Budget.xlsx')
wb.save(out)
