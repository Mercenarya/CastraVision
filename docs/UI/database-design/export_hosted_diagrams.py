"""Export observed schema diagrams/dictionary; never connects to a database."""
import json
import math
import subprocess
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.graphics import renderPDF, renderSVG
from reportlab.graphics.shapes import Drawing, Line, Polygon, Rect, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak

HERE = Path(__file__).resolve().parent
OUT = HERE / '2026-12-03-hosted'
DATA = json.loads((OUT / 'hosted-schema-metadata.json').read_text(encoding='utf-8'))
TABLES = {t['schema'] + '.' + t['name']: t for t in DATA['tables']}
BASELINE = json.loads((HERE / 'schema-inventory.json').read_text(encoding='utf-8'))['tables']
NAVY, TEAL, GRAY = '#183153', '#087E8B', '#EAF0F6'


def target_name(key):
    return key if '.' in key else 'public.' + key


def edges(table):
    return [k for k in table['constraints'] if k['kind'] == 'f']


def alias(name):
    return name.replace('.', '__')


def badges(table, column):
    return '/'.join(tag for kind, tag in [('p', 'PK'), ('f', 'FK'), ('u', 'UQ')]
                    if any(k['kind'] == kind and column in (k['columns'] or [])
                           for k in table['constraints']))


def draw_group(title, names):
    """Full-field boxes plus external FK stubs; actual FK edges only."""
    local = set(names)
    external = sorted({target_name(k['target']) for name in names
                       for k in edges(TABLES[name])} - local)
    all_names = names + external
    cols, box_w, gap, row_gap = 3, 375, 45, 80
    rows = math.ceil(len(all_names) / cols)
    heights = [max(65 + 15 * len(TABLES[n]['columns']) if n in local else 65
                   for n in all_names[r*cols:(r+1)*cols]) for r in range(rows)]
    width, height = cols * (box_w + gap) + 40, sum(heights) + rows * row_gap + 80
    drawing = Drawing(width, height)
    drawing.add(Rect(0, 0, width, height, fillColor=colors.white, strokeColor=None))
    drawing.add(String(25, height-28, title, fontName='Helvetica-Bold', fontSize=18,
                       fillColor=colors.HexColor(NAVY)))
    drawing.add(String(25, height-48, 'Observed hosted catalog | 03 Dec 2026 | solid arrows: child FK -> parent | NULL shown explicitly',
                       fontSize=10, fillColor=colors.HexColor(TEAL)))
    positions = {}
    top = height - 85
    for r, row_h in enumerate(heights):
        for col, name in enumerate(all_names[r*cols:(r+1)*cols]):
            h = 65 + 15*len(TABLES[name]['columns']) if name in local else 65
            positions[name] = (25 + col*(box_w+gap), top-h, h)
        top -= row_h + row_gap
    for name in names:
        x, y, h = positions[name]
        for k in edges(TABLES[name]):
            tx, ty, th = positions[target_name(k['target'])]
            # Route edges through the gaps; full FK columns are in Markdown/PDF registers.
            sx, sy = x+box_w, y+h-38
            ex, ey = tx+box_w, ty+th-44
            lane = max(sx, ex)+12
            drawing.add(Line(sx, sy, lane, sy, strokeColor=colors.HexColor(TEAL), strokeWidth=.8))
            drawing.add(Line(lane, sy, lane, ey, strokeColor=colors.HexColor(TEAL), strokeWidth=.8))
            drawing.add(Line(lane, ey, ex+3, ey, strokeColor=colors.HexColor(TEAL), strokeWidth=.8))
            drawing.add(Polygon([ex,ey,ex+7,ey+3,ex+7,ey-3], fillColor=colors.HexColor(TEAL), strokeColor=None))
    for name in all_names:
        x, y, h = positions[name]
        drawing.add(Rect(x, y, box_w, h, fillColor=colors.white, strokeColor=colors.HexColor(NAVY)))
        drawing.add(Rect(x, y+h-29, box_w, 29, fillColor=colors.HexColor(NAVY), strokeColor=None))
        drawing.add(String(x+9, y+h-19, name, fontName='Helvetica-Bold', fontSize=11, fillColor=colors.white))
        if name not in local:
            drawing.add(String(x+9, y+17, 'External parent; full fields in its own diagram / dictionary', fontSize=10))
            continue
        for i, c in enumerate(TABLES[name]['columns']):
            label = f"{c['name']} : {c['type'].replace('timestamp with time zone','timestamptz')}"
            label += (' [NULL]' if c['nullable'] else ' [NOT NULL]')
            mark = badges(TABLES[name], c['name'])
            if mark:
                label += ' ' + mark
            drawing.add(String(x+9, y+h-47-i*15, label, fontName='Helvetica', fontSize=9))
    return drawing


GROUPS = [
    ('01-meta-ads', 'Meta Ads: hosted entities and identifiers',
     ['public.campaigns', 'public.meta_ad_sets', 'public.meta_ads',
      'public.meta_ad_accounts', 'public.meta_ad_creatives', 'public.meta_sync_logs']),
    ('02-identity-teams', 'Identity, Workspace and Team scope',
     ['public.profiles', 'public.workspaces', 'public.workspace_members',
      'public.workspace_teams', 'public.workspace_team_members', 'public.business_profiles']),
    ('03-content-workflow', 'Marketing content and approval workflow',
     ['public.strategies', 'public.ad_contents', 'public.budget_proposals',
      'public.approvals', 'public.proposal_revisions', 'public.workspace_tasks']),
    ('04-measurement', 'Performance, reports and notifications',
     ['public.campaign_performance', 'public.reports', 'public.competitor_insights',
      'public.notifications', 'public.audit_logs', 'public.strategy_context_embeddings']),
    ('05-membership', 'Invitations and join requests',
     ['public.workspace_invitations', 'public.workspace_join_requests',
      'public.workspace_recruitment_settings', 'public.membership_notifications',
      'membership_private.password_setup']),
    ('06-platform', 'Platform administration and workspace configuration',
     ['platform_private.companies', 'platform_private.manager_invitations',
      'platform_private.audit_events', 'platform_private.event_receipts',
      'public.workspace_env_settings']),
]
covered = {n for _, _, names in GROUPS for n in names}
legacy = sorted(set(TABLES) - covered)
for i in range(0, len(legacy), 6):
    GROUPS.append((f'07-legacy-{i//6+1}', 'Existing Django / auxiliary persistence', legacy[i:i+6]))

MAPPING = [
    ('Campaign identity', 'campaign_id / campaign_name', 'campaigns.meta_campaign_id / campaigns.name', 'Internal campaigns.id remains UUID; Meta ID is text. Existing API still uses JSON store.'),
    ('Campaign configuration', 'objective / status / daily_budget', 'campaigns.objective / status / daily_budget', 'Fields exist; adapter and write path not yet connected to hosted tables.'),
    ('Account association', 'ad_account_id', 'campaigns.ad_account_id; meta_ad_accounts.ad_account_id', 'Text association only; no FK from campaigns to meta_ad_accounts was observed.'),
    ('Ad set identity', 'adset_id / adset_name', 'meta_ad_sets.meta_adset_id / name', 'meta_ad_sets.id is internal UUID; campaign_id FK points to campaigns.id.'),
    ('Targeting', 'targeting / targeting_summary', 'meta_ad_sets.targeting (jsonb)', 'Current UI sends a text summary; needs an explicit structured mapping.'),
    ('Ad identity', 'ad_id / ad_name', 'meta_ads.meta_ad_id / name', 'meta_ads.adset_id references internal UUID, not the external text ID.'),
    ('Creative', 'headline / body / cta / image_url', 'meta_ad_creatives.title / body / cta_type / media_url', 'Candidate field mapping; image/video/media selection and CTA semantics need adapter validation.'),
    ('Creative linkage', 'creative identity / content', 'meta_ads.creative_id; meta_ad_creatives.ad_content_id', 'Declared physical FKs; Meta external IDs stored separately.'),
    ('Product presentation', 'product_name / product_sku / product_price', 'No dedicated matching columns in captured Meta tables', 'Do not silently store in name/body or claim persisted; explicit product model/mapping needed.'),
    ('Media presentation', 'creative_type / video_url / thumbnail_url', 'media_url / video_id / image_hash (partial)', 'Not a one-to-one mapping; absent UI aliases must be documented.'),
    ('Daily metrics', 'spend / impressions / clicks / conversions / revenue', 'campaign_performance (campaign/day/channel)', 'No Meta ad/ad-set FK or Meta daily insights table observed; not equivalent to ad-level storage.'),
    ('Derived metrics', 'total_* / avg_roas / avg_cpa / avg_ctr', 'Calculated projections from raw metrics', 'No matching persisted aggregate columns; use sum(revenue)/sum(spend), not mean of ROAS.'),
    ('UI state', 'toggle_active / delivery_status / period', 'Derived from status/effective_status and dates', 'Presentation fields are not separate observed DB columns.'),
    ('Synchronization', 'meta_synced / sync errors', 'sync_status / last_synced_at / sync_error_log; meta_sync_logs', 'Columns exist; presence alone does not prove the existing API writes them.'),
]


def main():
    changes, added, missing = [], sorted(set(TABLES)-set(BASELINE)), sorted(set(BASELINE)-set(TABLES))
    for name in sorted(set(TABLES) & set(BASELINE)):
        before = set(BASELINE[name]['columns'])
        after = {c['name'] for c in TABLES[name]['columns']}
        if before != after:
            changes.append((name, sorted(after-before), sorted(before-after)))
    fk_count = sum(len(edges(t)) for t in TABLES.values())
    count = sum(len(t['columns']) for t in TABLES.values())
    lines = ['# CastraVision Database Design - Hosted Schema Refresh', '',
             'Version 1.2 supplement | 03 December 2026 | English capstone report', '',
             f"Repository: `{DATA['repository_revision']}`. Project: `{DATA['project_ref']}`.",
             f"Catalog captured at: `{DATA['database_time']}`.", '',
             '## 1. Evidence and scope', '',
             f'The hosted catalog contains **{len(TABLES)} tables, {count} columns and {fk_count} declared foreign keys** in public, platform_private and membership_private. This total includes existing Django/framework tables; it is not the count of newly designed application entities.', '',
             'Read-only catalog inspection only: no business records, credentials, environment files, migration bodies or Meta API payloads were extracted. Auth internals are excluded; auth.users is shown only as an external identity boundary. RLS is enabled on all captured tables; enabled RLS alone is not proof that all policies or RPCs are correct.', '',
             '## 2. Repository and migration reconciliation', '',
             'origin/main and local HEAD both resolve to 198538f at the time of inspection. The fetch found no newer main commit. Existing uncommitted work was preserved.', '',
             f"The hosted migration history has {len(DATA['migrations'] or [])} entries. It contains no Meta-named migration. The new Meta tables/fields are therefore observable schema drift, but their creating SQL/version cannot be inferred from the catalog. Request the exact migration files from the team lead; do not fabricate migration timestamps or replay initial migrations against hosted.", '',
             'The local uncommitted 20261202060000 content-policy migration is not recorded in hosted history. Absence of a history entry does not by itself prove whether equivalent SQL was run manually.', '',
             '### Tables absent from the previous 26-November application inventory', '',
             *['- `' + n + '`' for n in added], '',
             'Django/framework tables in this list were excluded from the old application inventory; they must not automatically be described as newly created.', '',
             '### Column-name differences against the previous inventory', '']
    for name, new, removed in changes:
        lines.append(f"- `{name}`: added {', '.join('`'+x+'`' for x in new) or 'none'}; absent {', '.join('`'+x+'`' for x in removed) or 'none'}.")
    if missing:
        lines.extend(['', 'Previous inventory tables absent from this catalog: ' + ', '.join(missing)])
    lines.extend(['', 'Historical raw metric columns are nullable in hosted. This differs from normal-path assumptions in the previous report; use this catalog dictionary for the as-deployed nullability.', '',
                  '## 3. Meta component-to-database field alignment', '',
                  '| Component | UI / API field | Observed DB destination | Status / limitation |',
                  '|---|---|---|---|'])
    lines.extend('| '+' | '.join(row)+' |' for row in MAPPING)
    lines.extend(['', '### Critical relation boundaries', '',
                  '- Internal primary keys are UUIDs. External Meta IDs are text and must not be substituted into UUID foreign keys.',
                  '- campaigns.ad_account_id and meta_ad_sets.meta_campaign_id are not declared foreign keys to their text-ID counterparts.',
                  '- Individual workspace_id FKs do not, by themselves, enforce same-workspace pairing of every campaign/ad-set/creative reference. Additional policies/triggers/RPC checks require separate review.',
                  '- The current meta_ads_api.py reads/writes config/meta_campaigns_store.json. The local scoped-connector guard remains in place; schema existence does not prove an operational scoped Meta connector.',
                  '- workspace_env_settings contains encrypted_payload/configured_keys metadata columns. No contents were read and the encryption implementation was not verified by this schema inspection.', '',
                  '## 4. Relationship diagrams', '',
                  'SVGs show full fields, nullability and physical FK links. External parent boxes intentionally omit fields. The Mermaid source includes all captured tables and declared FK links; it does not invent polymorphic or text-ID relations.', ''])
    drawings = []
    mmd = ['erDiagram']
    for name, table in TABLES.items():
        mmd.append(f'    {alias(name)} {{')
        for c in table['columns']:
            typ = c['type'].replace(' ', '_').replace('[]', '_array').replace(',', '_').replace('(', '_').replace(')', '')
            mark = badges(table, c['name']).replace('/', ',')
            mmd.append(f"        {typ} {c['name']}" + (' '+mark if mark else '') + f' "{ "NULL" if c["nullable"] else "NOT NULL" }"')
        mmd.append('    }')
    for name, table in TABLES.items():
        for k in edges(table):
            parent = target_name(k['target'])
            optional = any(c['nullable'] for c in table['columns'] if c['name'] in k['columns'])
            relation = '|o' if optional else '||'
            mmd.append(f'    {alias(parent)} {relation}--o{{ {alias(name)} : "{", ".join(k["columns"])}"')
    (OUT/'all-relations.mmd').write_text('\n'.join(mmd)+'\n', encoding='utf-8')
    for slug, title, names in GROUPS:
        d = draw_group(title, names)
        renderSVG.drawToFile(d, str(OUT/(slug+'.svg')))
        drawings.append((title, d))
        lines.extend([f'### {title}', '', f'![{title}]({slug}.svg)', ''])
    lines.extend(['## 5. Complete as-deployed data dictionary', '',
                  'PK/FK/UQ are column memberships in declared constraints. Composite uniqueness must be read from the constraint register; a member column alone is not necessarily unique.', ''])
    for name, table in TABLES.items():
        lines.extend([f'### {name}', '', '| Column | PostgreSQL type | Nullable | Key membership |', '|---|---|---|---|'])
        lines.extend(f"| {c['name']} | {c['type']} | {'Yes' if c['nullable'] else 'No'} | {badges(table,c['name']) or '-'} |" for c in table['columns'])
        lines.append('')
        for k in table['constraints']:
            if k['kind'] in ('p', 'u', 'f'):
                target = f" -> {target_name(k['target'])}({', '.join(k['target_columns'])})" if k['kind']=='f' else ''
                deletion = {'a':'NO ACTION','r':'RESTRICT','c':'CASCADE','n':'SET NULL','d':'SET DEFAULT'}.get(k['on_delete'], '')
                lines.append(f"- {k['kind'].upper()} `{k['name']}` ({', '.join(k['columns'] or [])}){target}" + (f'; ON DELETE {deletion}' if deletion else '') + '.')
        lines.append('')
    lines.extend(['## 6. Hosted migration history (recorded versions only)', '', '| Version | Name |', '|---|---|'])
    lines.extend(f"| {x['version']} | {x['name']} |" for x in DATA['migrations'] or [])
    (OUT/'CastraVision_Database_Design_2026-12-03.md').write_text('\n'.join(lines)+'\n', encoding='utf-8')
    build_pdf(lines, drawings)
    pdf = OUT/'CastraVision_Database_Design_2026-12-03.pdf'
    pdf_check = subprocess.check_output(['rtk','proxy','python','-c',
        'from pypdf import PdfReader; import sys; r=PdfReader(sys.argv[1]); '
        'assert all(p.extract_text().strip() for p in r.pages); print(len(r.pages))',
        str(pdf)],text=True).strip()
    assert {n for _,_,names in GROUPS for n in names} == set(TABLES)
    result = {'tables':len(TABLES),'columns':count,'foreign_keys':fk_count,
              'diagrams':len(drawings),'pdf_pages':int(pdf_check),
              'all_tables_diagrammed':True,'blank_pdf_pages':0,
              'scope':'Hosted metadata only; no database mutations or business-row reads'}
    (OUT/'validation.json').write_text(json.dumps(result,indent=2)+'\n', encoding='utf-8')
    print(json.dumps(result))


def build_pdf(lines, drawings):
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name='Field',fontName='Times-Roman',fontSize=9,leading=12))
    styles['BodyText'].fontName='Times-Roman'
    styles['BodyText'].fontSize=11
    styles['BodyText'].leading=15
    story = []
    def para(text, style='BodyText'):
        return Paragraph(escape(text.replace('`','').replace('**','')),styles[style])
    i = 0
    while i < len(lines):
        line = lines[i]
        if line.startswith('## 4.'):
            story.extend([PageBreak(),para('4. Relationship diagrams','Heading1'),
                          para('Full-resolution vector diagrams are supplied as SVG files. The complete field dictionary follows.')])
            # Place diagrams in separate landscape vector PDF to avoid unreadably reduced A4 figures.
            for title, _ in drawings:
                story.append(para(title))
            while i < len(lines) and not lines[i].startswith('## 5.'):
                i += 1
            continue
        if line.startswith('|'):
            rows=[]
            while i<len(lines) and lines[i].startswith('|'):
                values=[x.strip() for x in lines[i].strip('|').split('|')]
                if not all(set(v)<=set('-: ') for v in values):
                    rows.append([para(x,'Field') for x in values])
                i+=1
            widths = [85,100,155,145] if len(rows[0])==4 and rows[0][0].text == 'Component' else None
            if len(rows[0])==4 and widths is None:
                widths=[160,155,60,110]
            t=Table(rows,colWidths=widths or [485/len(rows[0])]*len(rows[0]),repeatRows=1,hAlign='LEFT')
            t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor(GRAY)),('GRID',(0,0),(-1,-1),.3,colors.lightgrey),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),5),('BOTTOMPADDING',(0,0),(-1,-1),5)]))
            story.extend([t,Spacer(1,10)])
            continue
        if line.startswith('### '): story.append(para(line[4:],'Heading2'))
        elif line.startswith('## '): story.append(para(line[3:],'Heading1'))
        elif line.startswith('# '): story.append(para(line[2:],'Title'))
        elif line: story.append(para(line))
        else: story.append(Spacer(1,5))
        i+=1
    def footer(canvas, doc):
        canvas.setFont('Times-Roman',8)
        canvas.drawString(55,27,'CastraVision | Hosted catalog refresh | 03 December 2026')
        canvas.drawRightString(A4[0]-55,27,str(doc.page))
    SimpleDocTemplate(str(OUT/'CastraVision_Database_Design_2026-12-03.pdf'),pagesize=A4,
                      leftMargin=55,rightMargin=55,topMargin=48,bottomMargin=45).build(story,onFirstPage=footer,onLaterPages=footer)
    canvas = __import__('reportlab.pdfgen.canvas',fromlist=['Canvas']).Canvas(str(OUT/'CastraVision_ERD_2026-12-03.pdf'),pagesize=landscape(A4))
    for title, drawing in drawings:
        # Preserve a readable 9-point field size in this vector export.
        width,height=drawing.width+40,drawing.height+65
        canvas.setPageSize((width,height))
        canvas.setFont('Helvetica-Bold',12)
        canvas.drawString(20,height-22,title)
        scale=min((width-40)/drawing.width,(height-65)/drawing.height)
        canvas.saveState()
        canvas.translate(20,height-40-drawing.height*scale)
        canvas.scale(scale,scale)
        renderPDF.draw(drawing,canvas,0,0)
        canvas.restoreState()
        canvas.showPage()
    canvas.save()


if __name__ == '__main__':
    main()
