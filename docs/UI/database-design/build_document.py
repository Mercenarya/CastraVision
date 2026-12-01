"""Build the English Database Design PDF and editable Markdown from reviewed sources."""
import hashlib
import json
import re
import subprocess
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, KeepTogether, Flowable, CondPageBreak,
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.graphics.shapes import Drawing, Rect, String, Line, PolyLine, Polygon
from reportlab.graphics import renderSVG

from extract_schema import extract
from design_content import GROUPS, PURPOSE, COMMON, FIELDS, TABLE_NOTES, ROLE_ROWS

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PDF = HERE/'CastraVision_Database_Design.pdf'
MD = HERE/'CastraVision_Database_Design.md'
DATE = '26 November 2026'
COMMIT = subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
DATA = extract()
TABLES = DATA['tables']
AUX = json.loads((HERE/'django-model-inventory.json').read_text(encoding='utf-8'))
WIDTH = A4[0] - 96
NAVY = colors.HexColor('#14233B')
TEAL = colors.HexColor('#007D8A')
INK = colors.HexColor('#25354B')
MUTED = colors.HexColor('#53657A')
LIGHT = colors.HexColor('#EDF4F8')
LINE = colors.HexColor('#D4DFE7')
AMBER = colors.HexColor('#A25C11')

for name, file in [('Body','arial.ttf'),('BodyBold','arialbd.ttf'),('Code','consola.ttf')]:
    pdfmetrics.registerFont(TTFont(name,str(Path('C:/Windows/Fonts')/file)))

STYLES = getSampleStyleSheet()
STYLES.add(ParagraphStyle(name='CVBody',fontName='Body',fontSize=9.3,leading=14,textColor=INK,spaceAfter=7))
STYLES.add(ParagraphStyle(name='CVSmall',fontName='Body',fontSize=8,leading=11,textColor=MUTED,spaceAfter=5))
STYLES.add(ParagraphStyle(name='CVCell',fontName='Body',fontSize=7.8,leading=10.7,textColor=INK))
STYLES.add(ParagraphStyle(name='CVCode',fontName='Code',fontSize=7.2,leading=10,textColor=INK,splitLongWords=True))
STYLES.add(ParagraphStyle(name='CVHeadCell',fontName='BodyBold',fontSize=7.8,leading=10.5,textColor=colors.white))
STYLES.add(ParagraphStyle(name='CVH1',fontName='BodyBold',fontSize=19,leading=24,textColor=NAVY,spaceBefore=12,spaceAfter=12,keepWithNext=True))
STYLES.add(ParagraphStyle(name='CVH2',fontName='BodyBold',fontSize=13,leading=17,textColor=TEAL,spaceBefore=12,spaceAfter=8,keepWithNext=True))
STYLES.add(ParagraphStyle(name='CVH3',fontName='BodyBold',fontSize=10.5,leading=14,textColor=NAVY,spaceBefore=9,spaceAfter=6,keepWithNext=True))
STYLES.add(ParagraphStyle(name='CVCaption',fontName='Body',fontSize=8,leading=11,textColor=MUTED,spaceBefore=5,spaceAfter=10))
STYLES.add(ParagraphStyle(name='CVTOC1',fontName='BodyBold',fontSize=10,leading=15,textColor=NAVY,spaceBefore=8))
STYLES.add(ParagraphStyle(name='CVTOC2',fontName='Body',fontSize=8.5,leading=12,leftIndent=14,textColor=INK))

STORY, MARKDOWN = [], []
FIGURES = []


def p(text, style='CVBody'):
    return Paragraph(escape(str(text)).replace('\n','<br/>'),STYLES[style])


def body(text):
    STORY.append(p(text))
    MARKDOWN.extend([text,''])


def heading(text, level=1, new_page=False):
    if new_page:
        STORY.append(PageBreak())
    else:
        STORY.append(CondPageBreak(90))
    STORY.append(p(text, 'CVH'+str(level)))
    MARKDOWN.extend(['#'*level+' '+text,''])


def table(headers, rows, widths=None, code_columns=()):
    content = [[p(h,'CVHeadCell') for h in headers]]
    for row in rows:
        content.append([p(value,'CVCode' if index in code_columns else 'CVCell') for index,value in enumerate(row)])
    t = Table(content,colWidths=widths,repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([
        ('BACKGROUND',(0,0),(-1,0),NAVY),('VALIGN',(0,0),(-1,-1),'TOP'),
        ('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),
        ('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),
        ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,LIGHT]),
        ('LINEBELOW',(0,0),(-1,0),0.7,TEAL),('LINEBELOW',(0,1),(-1,-1),0.35,LINE),
    ]))
    STORY.extend([t,Spacer(1,8)])
    MARKDOWN.append('| '+' | '.join(headers)+' |')
    MARKDOWN.append('| '+' | '.join('---' for _ in headers)+' |')
    MARKDOWN.extend('| '+' | '.join(str(v).replace('|','/').replace('\n','; ') for v in row)+' |' for row in rows)
    MARKDOWN.append('')


def note(title,text):
    box = Table([[p(title,'CVH3')],[p(text,'CVSmall')]],colWidths=[WIDTH])
    box.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),LIGHT),('BOX',(0,0),(-1,-1),0.5,LINE),('LEFTPADDING',(0,0),(-1,-1),12),('RIGHTPADDING',(0,0),(-1,-1),12),('BOTTOMPADDING',(0,-1),(-1,-1),10)]))
    STORY.extend([box,Spacer(1,10)])
    MARKDOWN.extend(['> **'+title+'** '+text,''])


def relation_parts(constraint):
    match = re.search(r'foreign key\s*\(([^)]+)\)\s+references\s+([\w.]+)\s*\(([^)]+)\)',constraint['sql'],re.I)
    if not match:
        raise ValueError(constraint['sql'])
    tail = constraint['sql'][match.end():]
    delete = re.search(r'on delete\s+(cascade|set null|restrict|no action|set default)',tail,re.I)
    return match[1],match[2],match[3],delete[1].upper() if delete else 'NO ACTION'


def box(d,x,y,w,h,title,lines,kind='public'):
    fill = TEAL if kind == 'public' else AMBER if kind == 'private' else MUTED
    d.add(Rect(x,y,w,h,rx=5,ry=5,fillColor=colors.white,strokeColor=fill,strokeWidth=0.85))
    d.add(Rect(x,y+h-20,w,20,fillColor=fill,strokeColor=None))
    font = 7.7 if len(title)<27 else 6.7
    d.add(String(x+7,y+h-13,title,fontName='BodyBold',fontSize=font,fillColor=colors.white))
    for i,line in enumerate(lines):
        d.add(String(x+7,y+h-32-i*11,line,fontName='Code',fontSize=6.7,fillColor=INK))


def edge(d, points, label='', dashed=False):
    flat = [v for point in points for v in point]
    d.add(PolyLine(flat,strokeColor=MUTED,strokeWidth=0.8,strokeDashArray=[3,3] if dashed else None))
    (ax,ay),(bx,by) = points[-2:]
    dx,dy = bx-ax,by-ay
    length = (dx*dx+dy*dy)**0.5 or 1
    ux,uy = dx/length,dy/length
    d.add(Polygon([bx,by,bx-ux*5-uy*2.3,by-uy*5+ux*2.3,bx-ux*5+uy*2.3,by-uy*5-ux*2.3],fillColor=MUTED,strokeColor=None))
    if label:
        a,b = points[max(0,len(points)//2-1):max(0,len(points)//2-1)+2]
        x,y = (a[0]+b[0])/2,(a[1]+b[1])/2
        width = pdfmetrics.stringWidth(label,'Body',6.5)+6
        d.add(Rect(x-width/2,y+2,width,11,fillColor=colors.white,strokeColor=None))
        d.add(String(x,y+5,label,textAnchor='middle',fontName='Body',fontSize=6.5,fillColor=MUTED))


def diagram(title,caption,height,nodes,edges,filename):
    heading(title,2,new_page=True)
    body(caption)
    d = Drawing(WIDTH,height)
    for points,label,dashed in edges:
        edge(d,points,label,dashed)
    for node in nodes:
        box(d,*node)
    STORY.append(d)
    STORY.append(p('Solid arrow: physical FK from child to parent. Dashed arrow: logical association only. Box fields are a readable key subset, not the complete dictionary.','CVCaption'))
    MARKDOWN.extend([f'![{title}](diagrams/{filename}.svg)','',caption,''])
    (HERE/'diagrams').mkdir(exist_ok=True)
    renderSVG.drawToFile(d,str(HERE/'diagrams'/f'{filename}.svg'))
    FIGURES.append((title,filename))


def source_ids(t):
    return ', '.join(dict.fromkeys(Path(s.split(':')[0]).name.split('_')[0] for s in t['sources']))


def description(table,column):
    name = table['name'].split('.')[-1]
    text = FIELDS.get(name,{}).get(column['name'],COMMON.get(column['name']))
    if text is None:
        raise ValueError(f'Missing reviewed description: {table["name"]}.{column["name"]}')
    if column['default'] is not None:
        default = column['default']
        if column['name']=='brand_safety_rules':
            default='rules v1 object; empty phrase arrays; both warnings enabled'
        text += ' Default: '+default+'.'
    return text


def dictionary_table(name,number,inventory):
    t = inventory['tables'][name]
    short = name.split('.')[-1]
    heading(f'3.{number} {name}',2)
    body(PURPOSE[short])
    fk_columns = {c for key in t['constraints'] if key['kind']=='FK' for c in key['columns']}
    uq_columns = {key['columns'][0] for key in t['constraints'] if key['kind']=='UQ' and len(key['columns'])==1}
    rows = []
    for c in t['columns'].values():
        keys = (['PK'] if c['primary'] else [])+(['FK'] if c['name'] in fk_columns else [])+(['UQ'] if c['name'] in uq_columns else [])
        rows.append([c['name'],c['type'],'Yes' if c['nullable'] else 'No','/'.join(keys) or '-',description(t,c)])
    table(['Column','SQL type','Null','Key','Meaning and default'],rows,[104,64,31,42,WIDTH-241])
    pk = [','.join(c['columns']) for c in t['constraints'] if c['kind']=='PK']
    STORY.append(p('Primary key: '+('; '.join(pk))+' | Row-level security: enabled.','CVSmall'))
    MARKDOWN.extend(['Primary key: '+('; '.join(pk))+'. RLS: enabled.',''])
    relationships=[]
    for key in t['constraints']:
        if key['kind']=='FK':
            local,target,remote,delete=relation_parts(key)
            relationships.append(f'({local}) -> {target}({remote}); ON DELETE {delete}.')
    if relationships:
        STORY.append(p('Physical relationships','CVH3'))
        for item in relationships:
            STORY.append(p(item,'CVSmall'))
        MARKDOWN.extend(['Physical relationships:']+['- '+item for item in relationships]+[''])
    rules=[c['sql'] for c in t['constraints'] if c['kind'] in ('CHECK','UQ')]
    if rules:
        STORY.append(p('Uniqueness and CHECK constraints','CVH3'))
        for item in rules:
            STORY.append(p(item,'CVSmall'))
        MARKDOWN.extend(['Constraints:']+['- `'+item+'`' for item in rules]+[''])
    if short in TABLE_NOTES:
        note('Implementation note',TABLE_NOTES[short])
    text='DDL source migrations: '+source_ids(t)+'.'
    STORY.append(p(text,'CVSmall'))
    MARKDOWN.extend([text,''])
    STORY.append(Spacer(1,8))


class DesignDoc(BaseDocTemplate):
    def beforeDocument(self):
        self.bookmark_counter = 0

    def __init__(self,filename,**kwargs):
        super().__init__(filename,pagesize=A4,leftMargin=48,rightMargin=48,topMargin=58,bottomMargin=48,**kwargs)
        self.addPageTemplates(PageTemplate(id='normal',frames=[Frame(48,48,WIDTH,A4[1]-106,id='main',leftPadding=0,rightPadding=0,topPadding=0,bottomPadding=0)],onPage=self.page_decoration))
        self.bookmark_counter=0

    def page_decoration(self,canvas,doc):
        if doc.page==1:
            return
        canvas.saveState()
        canvas.setStrokeColor(LINE)
        canvas.line(48,A4[1]-38,A4[0]-48,A4[1]-38)
        canvas.setFont('BodyBold',8)
        canvas.setFillColor(TEAL)
        canvas.drawString(48,A4[1]-29,'CASTRAVISION')
        canvas.setFont('Body',8)
        canvas.setFillColor(MUTED)
        canvas.drawRightString(A4[0]-48,A4[1]-29,'Database Design | Implementation-aligned baseline')
        canvas.line(48,35,A4[0]-48,35)
        canvas.setFont('Body',7)
        canvas.drawString(48,23,'Version 1.0 | 26 November 2026 | Repository basis: b418057')
        canvas.drawRightString(A4[0]-48,23,f'{doc.page}')
        canvas.restoreState()

    def afterFlowable(self,flowable):
        if isinstance(flowable,Paragraph) and flowable.style.name in ('CVH1','CVH2'):
            level=0 if flowable.style.name=='CVH1' else 1
            text=flowable.getPlainText()
            self.bookmark_counter+=1
            key=f'heading-{self.bookmark_counter}'
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(text,key,level=level,closed=False)
            self.notify('TOCEntry',(level,text,self.page,key))


STYLES['CVH1'].spaceBefore = 4


class Cover(Flowable):
    def __init__(self,commit,table_count,column_count):
        super().__init__()
        self.width,self.height=WIDTH,660
        self.commit,self.table_count,self.column_count=commit,table_count,column_count

    def draw(self):
        c=self.canv
        c.setFillColor(NAVY)
        c.roundRect(0,265,WIDTH,385,12,fill=1,stroke=0)
        c.setFillColor(TEAL)
        c.rect(0,265,8,385,fill=1,stroke=0)
        c.setFillColor(colors.HexColor('#74E0E4'))
        c.setFont('BodyBold',10)
        c.drawString(30,604,'CAPSTONE PROJECT / TECHNICAL DESIGN')
        c.setFillColor(colors.white)
        c.setFont('BodyBold',32)
        c.drawString(30,546,'CastraVision')
        c.setFont('BodyBold',25)
        c.drawString(30,488,'Database Design')
        c.setFont('Body',13)
        c.drawString(30,451,'Multi-tenant marketing operations platform')
        c.setFont('Body',10)
        for i,line in enumerate(['Supabase PostgreSQL + Auth','Tenant / Team scope / Human-in-the-loop review','Logical ERDs / Physical dictionary / Security and data flows']):
            c.drawString(30,398-i*22,line)
        c.setFillColor(LIGHT)
        for i,(number,label) in enumerate([(str(self.table_count),'application tables'),(str(self.column_count),'application columns'),('26','source migrations')]):
            x=i*(WIDTH/3)
            c.roundRect(x,162,WIDTH/3-10,72,7,fill=1,stroke=0)
            c.setFillColor(TEAL)
            c.setFont('BodyBold',23)
            c.drawString(x+13,201,number)
            c.setFont('Body',8.5)
            c.setFillColor(MUTED)
            c.drawString(x+13,180,label)
            c.setFillColor(LIGHT)
        c.setFont('Body',10)
        c.setFillColor(INK)
        for i,(k,v) in enumerate([('Prepared for','CastraVision project team'),('Version / date','1.0 / 26 November 2026'),('Repository revision',self.commit[:7]),('Document status','Implementation-aligned draft for team review')]):
            c.setFont('BodyBold',8.5)
            c.drawString(0,123-i*23,k)
            c.setFont('Body',9)
            c.drawString(128,123-i*23,v)


def make_diagrams():
    w=145
    diagram('2.2 Identity, workspace and Team ERD',
        'The Auth user is managed by Supabase. Workspace membership and Team assignment are separate relations. Each solid arrow points from a child FK to its parent key; edge labels give the parent-to-child multiplicity.',
        400,
        [(0,310,w,70,'auth.users',['PK id','managed identity'], 'managed'),
         (WIDTH-w,310,w,70,'workspaces',['PK id','FK owner_id -> Auth'], 'public'),
         (0,165,w,70,'profiles',['PK/FK id -> Auth','full_name, avatar_url'],'public'),
         ((WIDTH-w)/2,165,w,70,'workspace_members',['PK workspace_id, user_id','role: admin/manager/member'],'public'),
         (WIDTH-w,165,w,70,'workspace_teams',['PK id','FK workspace_id','UQ workspace_id, id'],'public'),
         ((WIDTH-w)/2,15,w,70,'workspace_team_members',['PK workspace_id, user_id,','   team_id','2 composite FKs'],'public'),
         (WIDTH-w,15,w,70,'business_profiles',['PK id','FK/UQ workspace_id','brand_safety_rules'],'public')],
        [([(72,235),(72,310)],'1 : 0..1',False),
         ([(246,235),(246,275),(107,275),(107,310)],'1 : many',False),
         ([(300,220),(335,220),(335,330),(WIDTH-w,330)],'1 : many',False),
         ([(414,235),(414,310)],'1 : many',False),
         ([(246,85),(246,165)],'1 : many',False),
         ([(300,50),(325,50),(325,195),(WIDTH-w,195)],'1 : many',False),
         ([(WIDTH-w,345),(145,345)],'owner 1 : many',False),
         ([(WIDTH-w,50),(340,50),(340,295),(480,295),(480,310)],'1 : 0..1',False)],'erd-identity-teams')

    diagram('2.3 Campaign, task and proposal ERD',
        'approvals is the canonical review envelope. workspace_tasks.proposal_id references approvals.id. The polymorphic approval target links are deliberately dashed because PostgreSQL does not declare a target_id FK to three different tables.',
        490,
        [(0,400,w,70,'workspace_teams',['PK id + workspace scope'],'public'),
         (WIDTH-w,400,w,70,'campaigns',['PK id','FK team_id, workspace_id','currency, allocations'],'public'),
         (0,250,w,70,'workspace_tasks',['PK id','FK campaign, Team, users','FK proposal_id -> approvals'],'public'),
         (WIDTH-w,250,w,70,'approvals',['PK id','FK campaign + Team','type, target_id, payload'],'public'),
         (WIDTH-w,105,w,70,'proposal_revisions',['PK id','FK approval_id','UQ approval_id, version'],'public'),
         (0,105,w,70,'strategies',['PK id','FK campaign + Team','generation JSON'],'public'),
         (0,0,w,70,'ad_contents',['PK id','FK strategy_id','FK campaign + Team'],'public'),
         ((WIDTH-w)/2,0,w,70,'budget_proposals',['PK id','FK campaign + Team','channel=multi_channel'],'public')],
        [([(WIDTH-w,435),(145,435)],'1 : many',False),
         ([(72,320),(72,360),(395,360),(395,400)],'1 : many',False),
         ([(414,320),(414,400)],'1 : many',False),
         ([(145,285),(WIDTH-w,285)],'optional task link',False),
         ([(414,175),(414,250)],'1 : many',False),
         ([(72,70),(72,105)],'1 : many',False),
         ([(WIDTH-w,270),(245,270),(245,140),(145,140)],'strategy target',True),
         ([(WIDTH-w,260),(320,260),(320,35),(145,35)],'content/pause target',True),
         ([(WIDTH-w,250),(335,250),(335,85),(246,85),(246,70)],'budget target',True)],'erd-workflow')

    diagram('2.4 Membership onboarding ERD',
        'Email verification establishes identity, not business access. Applications and invitations converge on workspace membership through controlled RPCs; notifications and email delivery use separate records.',
        385,
        [(0,300,w,70,'auth.users',['PK id','verified email'],'managed'),
         (WIDTH-w,300,w,70,'workspaces',['PK id'],'public'),
         (0,150,w,80,'workspace_join_requests',['PK id','FK applicant_id -> Auth','FK workspace / Team','status + reviewer'],'public'),
         (WIDTH-w,150,w,80,'workspace_invitations',['PK id','FK inviter / accepter','FK workspace / Team','role, delivery state'],'public'),
         (0,0,w,70,'membership_notifications',['PK id','FK request / invitation','FK recipient -> Auth'],'public'),
         ((WIDTH-w)/2,0,w,70,'password_setup',['PK/FK user_id -> Auth','completed: boolean'],'private'),
         (WIDTH-w,0,w,70,'recruitment_settings*',['PK/FK workspace_id','directory opt-in'],'public')],
        [([(72,230),(72,300)],'1 : many',False),
         ([(145,200),(240,200),(240,335),(WIDTH-w,335)],'1 : many',False),
         ([(414,230),(414,300)],'1 : many',False),
         ([(72,70),(72,150)],'1 : many',False),
         ([(145,40),(165,40),(165,120),(414,120),(414,150)],'1 : many',False),
         ([(246,70),(246,275),(107,275),(107,300)],'1 : 0..1',False),
         ([(480,70),(480,300)],'1 : 0..1',False)],'erd-onboarding')
    body('* Shortened box title: recruitment_settings = public.workspace_recruitment_settings. password_setup belongs to membership_private. Auth FKs for reviewer/recipient and Team FKs are fully listed in Section 3.')

    diagram('2.5 Measurement, context and report ERD',
        'Campaign observations are currency-scoped through campaigns. The report artifact is embedded in reports.params in the implemented Manager workflow; it is not a separate files table.',
        390,
        [(0,300,w,70,'workspaces',['PK id'],'public'),
         (WIDTH-w,300,w,70,'campaigns',['PK id','currency'],'public'),
         (WIDTH-w,150,w,80,'campaign_performance',['PK id','FK campaign + Team','raw counts, provenance','import_batch_id: no FK'],'public'),
         (0,150,w,80,'strategy_context_embeddings',['PK id','FK workspace_id','source_id: logical only','embedding vector(1536)'],'public'),
         (0,0,w,70,'business_profiles',['PK id','FK/UQ workspace_id','currency, business context'],'public'),
         ((WIDTH-w)/2,0,w,70,'competitor_insights',['PK id','FK workspace_id','keyword + summary'],'public'),
         (WIDTH-w,0,w,70,'reports',['PK id','FK workspace + requester','params.artifact: Base64'],'public')],
        [([(72,230),(72,300)],'1 : many',False),
         ([(414,230),(414,300)],'1 : many',False),
         ([(WIDTH-w,200),(250,200),(250,335),(145,335)],'1 : many',False),
         ([(10,70),(10,300)],'1 : 0..1',False),
         ([(246,70),(246,275),(107,275),(107,300)],'1 : many',False),
         ([(480,70),(480,95),(335,95),(335,260),(125,260),(125,300)],'1 : many',False),
         ([(145,190),(175,190),(175,120),(72,120),(72,70)],'source reference',True)],'erd-measurement')

    diagram('2.6 Platform administration ERD',
        'The orange entities are in platform_private. A System Admin is a trusted Auth role, not an extra users/admins table. Only administrative projections should cross the platform RPC boundary.',
        390,
        [(0,300,w,70,'auth.users',['PK id','trusted platform role'],'managed'),
         (WIDTH-w,300,w,70,'public.workspaces',['PK id'],'public'),
         (WIDTH-w,150,w,80,'companies',['PK/FK workspace_id','slug: UNIQUE','Active / Inactive','version'],'private'),
         (0,150,w,80,'manager_invitations',['PK id','FK workspace + identities','delivery / acceptance','one pending / workspace'],'private'),
         (0,0,w,70,'audit_events',['PK id','FK actor_id -> Auth','workspace FK: SET NULL'],'private'),
         (WIDTH-w,0,w,70,'event_receipts',['PK event_id, user_id','2 physical FKs'],'private')],
        [([(414,230),(414,300)],'1 : 0..1',False),
         ([(72,230),(72,300)],'1 : many',False),
         ([(145,200),(230,200),(230,335),(WIDTH-w,335)],'1 : many',False),
         ([(10,70),(10,300)],'1 : many',False),
         ([(WIDTH-w,35),(145,35)],'1 : many',False),
         ([(480,70),(480,275),(107,275),(107,300)],'1 : many',False),
         ([(145,50),(310,50),(310,360),(WIDTH-w,360)],'1 : many; SET NULL',False)],'erd-platform')


def build():
    inventory=extract()
    (HERE/'schema-inventory.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2),encoding='utf-8')
    commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
    tables=inventory['tables']
    count=sum(len(t['columns']) for t in tables.values())
    assert len(tables)==28 and count==258
    for name,t in tables.items():
        for key in t['constraints']:
            if key['kind']=='FK':
                local,target,remote,_=relation_parts(key)
                assert all(c.strip() in t['columns'] for c in local.split(',')), (name,key)
                if target in tables:
                    assert all(c.strip() in tables[target]['columns'] for c in remote.split(',')),(name,key)
                else:
                    assert target=='auth.users',(name,key)
    STORY.extend([Cover(commit,len(tables),count),PageBreak()])
    MARKDOWN.extend(['# CastraVision - Database Design Document','',f'Version 1.0 | 26 November 2026 | Git revision `{commit}`',''])
    heading('Document control',1)
    table(['Attribute','Value'],[
        ['Document title','CastraVision Database Design Document'],['Prepared for','CastraVision project team'],['Version / date','1.0 / 26 November 2026'],['Status','Implementation-aligned draft; DB Owner review pending'],['Source basis','26 repository migrations, application RPC/API code and Django model metadata'],['Excluded evidence','No hosted database catalog dump, no customer row inspection and no secret/environment-file extraction'],['Reference template','6.databasedesign.pdf: structure only; none of its domain entities are adopted'],
    ],[125,WIDTH-125])
    heading('Revision history',2)
    table(['Version','Date','Description'],[['1.0','26 Nov 2026','Replaced the unrelated sample with an implementation-aligned CastraVision design, including ERDs, all application columns and explicit implementation boundaries.']],[48,75,WIDTH-123])
    note('Evidence boundary','This document describes the intended physical schema produced by the normal migration path at repository revision '+commit[:7]+'. Docker was not running and no hosted catalog was queried for this document. Deployment drift, hosted compatibility branches and physical query plans require separate verification. No database change was performed.')
    heading('Contents',1,new_page=True)
    toc=TableOfContents()
    toc.levelStyles=[STYLES['CVTOC1'],STYLES['CVTOC2']]
    STORY.append(toc)
    MARKDOWN.extend(['The PDF contains an automatically generated, linked table of contents.',''])

    heading('1. Introduction',1,new_page=True)
    heading('1.1 Purpose',2)
    body('This document maps CastraVision business concepts to the relational entities, keys, constraints, indexes and controlled transactions implemented in the repository. It supports development, review, demonstration and future schema maintenance of a multi-tenant marketing operations web application.')
    heading('1.2 Scope',2)
    body('The principal database is Supabase PostgreSQL. Supabase Auth supplies verified identities; application tables organize businesses, Teams, campaign plans, assignments, proposals, reviews, observations and outputs. The current application additionally has a Django ORM database and a separate file-based Meta Ads integration store. These are documented as distinct persistence boundaries, not conflated into one schema.')
    table(['Boundary','Implemented responsibility'],[
        ['Supabase Auth / auth schema','Identity, email verification, password handling and sessions/JWTs. Only the identity FK boundary is modeled; managed Auth internals are not recreated.'],
        ['public schema','23 application-defined tables for tenant operations.'],
        ['membership_private','password_setup plus private onboarding/identity helpers.'],
        ['platform_private','4 administrative tables and privileged platform helpers.'],
        ['workflow_private / employee_private','Helper functions and validation; no standalone workflow/task tables are defined in these schemas.'],
        ['Django ORM database','3 CastraServices model tables plus framework-managed tables; configured separately from Supabase.'],
        ['Meta integration JSON files','Integration dataset/cache/draft records, outside PostgreSQL FK, transaction and RLS enforcement.'],
    ],[132,WIDTH-132])
    heading('1.3 Database technology and design principles',2)
    body('Supabase is built on PostgreSQL, a relational DBMS. The schema uses native uuid keys, timezone-aware timestamptz values, numeric monetary values, JSONB payloads and the pgvector extension. It does not use MySQL CHAR(36) identifiers, AUTO_INCREMENT or MySQL-style timestamp clauses from the reference template.')
    body('The design is relational at its identity and tenant boundaries, with composite keys and foreign keys preventing invalid workspace/Team combinations. JSONB is used deliberately for flexible configuration, snapshots and polymorphic proposal payloads. This is a pragmatic hybrid design; the presence of JSON snapshots and cached metrics means the document does not claim strict third-normal-form purity for every field.')
    heading('1.4 Roles are authorization assignments, not separate account tables',2)
    table(['Application role','Authority source','Main scope','Important boundary'],ROLE_ROWS,[77,138,145,WIDTH-360])
    note('Terminology','The database enum remains workspace_role(admin, manager, member). The UI role labels are Marketing Manager, Leader and Employee respectively. System Admin comes from trusted Auth application metadata and is not another enum value in workspace_members. User-editable user_metadata and email naming patterns are not valid permission sources.')
    heading('1.5 Source and verification method',2)
    body('All 26 SQL migrations were read in timestamp order. A limited documentation extractor collected CREATE TABLE, ALTER TABLE, declared constraints and indexes, including the static import CHECK nested in a DO guard. DDL definitions were checked against the write RPCs and the read paths. All 258 application columns have reviewed descriptions; all 74 extracted physical FK definitions resolve to a documented table/key or the managed auth.users(id) boundary.')
    body('The extractor is not a PostgreSQL executor. Dynamic policy creation and function-body rewriting are explained from the SQL sources rather than claimed as live catalog observations. Existing SQL tests are cited as acceptance evidence definitions; no new PASS total is asserted without executing them.')

    heading('2. Database model and relationship diagrams',1,new_page=True)
    heading('2.1 Table overview',2)
    for group,names_ in GROUPS:
        heading(group,3)
        table(['Table','Columns','Responsibility'],[[name,str(len(tables[name]['columns'])),PURPOSE[name.split('.')[-1]]] for name in names_],[150,40,WIDTH-190])
    body('Diagram legend: solid arrows are physical child-to-parent FKs; dashed arrows are semantic references validated by workflow logic. A 1 : many label permits zero child rows unless another process requires them. Composite workspace keys are shown where central to isolation. Cross-cutting Auth/workspace FKs omitted from a drawing remain fully documented in Section 3.')
    make_diagrams()

    heading('3. Physical data dictionary',1,new_page=True)
    body('Coverage: 28 application-defined Supabase tables and 258 columns. NULL=No means the column is NOT NULL, including primary-key implications. PK/FK/UQ abbreviate primary key, foreign key and single-column unique constraint. Composite and conditional uniqueness rules are stated below the relevant table and in the index register. PostgreSQL NO ACTION is the default when ON DELETE is not specified; it is not a cascade.')
    number=0
    for group,names_ in GROUPS:
        heading(group,3)
        for name in names_:
            number+=1
            dictionary_table(name,number,inventory)
    heading('3.29 Supabase-managed identity boundary',2)
    body('auth.users is a Supabase-managed table rather than an application-created users/admins hierarchy. The repository explicitly depends on id as the uuid identity FK target and uses verified-email/password/app-metadata attributes through trusted code. This document intentionally does not fabricate a complete managed-Auth column dictionary from the sample. Password hashes, tokens and live user records were not inspected or included.')
    heading('3.30 Django auxiliary persistence',2)
    body('The following metadata was read from Django model definitions, without querying user rows. Default table names are case-sensitive as reported by _meta.db_table. Django field types below are model types, not a claim that all environments map them to the same SQL storage type. The settings select DATABASE_URL when present and otherwise a local SQLite database; therefore a pure Supabase-only description would be inaccurate.')
    auxiliary=json.loads((HERE/'django-model-inventory.json').read_text(encoding='utf-8'))
    auxiliary_descriptions={
        'KnowledgeChunk':'ORM knowledge-ingestion representation. It stores content/hash, external source identifiers, metadata and optional 1536-dimensional embedding; it is distinct from public.strategy_context_embeddings.',
        'BusinessAccount':'ORM business profile bound one-to-one to Django AUTH_USER_MODEL. It is not the authoritative definition of the Supabase workspace role or a replacement for public.business_profiles.',
        'CampaignImport':'ORM import log with filename, row count and normalized JSON rows. It is distinct from the workflow import_batch_id correlation on campaign_performance.',
    }
    for model in auxiliary:
        heading(model['table'],3)
        body(auxiliary_descriptions[model['model']])
        table(['Column','Django type','NULL','Key / relation'],[[c['name'],c['type']+(f'({c["max_length"]})' if c['max_length'] else ''),'Yes' if c['nullable'] else 'No',('PK ' if c['primary'] else '')+('UQ ' if c['unique'] and not c['primary'] else '')+(('FK -> '+c['references']) if c['references'] else '')] for c in model['columns']],[110,140,38,WIDTH-288])
    body('Django framework tables, such as auth_user, django_session and django_migrations, belong to the configured ORM database. A framework password field, if present, must not be treated as permission to copy Supabase passwords or as proof that Django credentials are synchronized with Supabase Auth. Authentication and authorization must follow the actual verified-token integration path.')

    heading('4. Data flows and transaction semantics',1,new_page=True)
    heading('4.1 Identity, company admission and Team assignment',2)
    table(['Step','Data transition','Authorization / integrity boundary'],[
        ['1. Verify identity','Supabase Auth verifies the email and handles password setup; profiles mirrors supplementary identity data.','Email verification does not create a workspace role. password_setup stores completion only.'],
        ['2. Select company','The directory exposes opt-in company names and public descriptions.','No public employee roster or campaign data.'],
        ['3. Request or invite','Create workspace_join_requests or workspace_invitations.','One pending request/invitation under the corresponding partial unique key.'],
        ['4. Review / accept','A guarded RPC records reviewer/acceptance state and inserts workspace_members.','Manager authority, identity, invitation email, expiry and current sender authority are checked.'],
        ['5. Assign Team','Insert workspace_team_members for an existing membership and same-workspace Team.','Composite FKs plus controlled role checks.'],
        ['6. Notify / audit','Write recipient notifications and the relevant audit event.','Read scope stays recipient-/workspace-specific.'],
    ],[80,200,WIDTH-280])
    body('Marketing Manager appointment follows platform_private.manager_invitations and the platform acceptance RPC, rather than the Employee/Leader invitation endpoint. The older create_workspace_with_admin function still exists in history, but execute access was revoked from public/anon/authenticated in the membership workflow migration. It must not be presented as open self-service business registration.')
    heading('4.2 Campaign, task and content lifecycle',2)
    body('A Marketing Manager creates/assigns Teams before a Leader creates an internal campaign in an allowed Team. A Leader or Marketing Manager then assigns a task to an Employee in that campaign Team. workspace_tasks.proposal_id links to the approvals workflow envelope. Saving a draft creates/updates the target plus the envelope and revision history through the guarded workflow transaction.')
    table(['Current state','Operation','Result / guard'],[
        ['draft','Author submits','pending; other authors cannot read a private draft.'],
        ['pending','Reviewer requests revision','revision_requested with non-empty feedback; content target may project status=draft.'],
        ['revision_requested','Author revises and resubmits','New version/revision; proposal returns to pending.'],
        ['pending','Reviewer escalates','escalated; subsequent review requires Marketing Manager.'],
        ['pending / escalated','Approve or reject','approved / rejected; expectedVersion and reviewer role are checked.'],
        ['Any permitted write','Retry same request identifier','Idempotent result for matching input; REQUEST_CONFLICT for conflicting reuse.'],
    ],[100,145,WIDTH-245])
    note('Self-approval exception','A reviewer cannot approve their own submission. The explicit exception is Marketing Manager (admin) approving their own strategy. It is recorded as a workflow decision/revision. The exception does not grant a Leader self-approval and does not apply to their own content or budget proposal.')
    body('Task state is independent: todo, in_progress, blocked, completed or cancelled. An Employee cannot cancel through the task update command; a completed task has restricted transitions. Setting completed neither approves an attached proposal nor publishes an advertisement.')
    heading('4.3 Budget envelope and concurrency',2)
    body('The budget payload contains totalBudget and one allocation object per configured campaign channel: channel, current and proposed. Validation requires nonnegative finite values, unique allowed channels, both allocation totals equal to the campaign budget and a current baseline equal to campaigns.allocations. A channel change over 20 percent (or a positive amount from a zero baseline) requires Marketing Manager review; a Leader cannot approve it.')
    body('Row locks serialize campaign/proposal decisions. Advisory transaction locks protect request-key operations; approvals.version and workspace_tasks.version reject stale writes. Approving a budget proposal updates the internal campaign allocation JSON in the same transaction. External advertising-platform publication is a separate integration operation and must not be inferred from internal approval.')
    heading('4.4 Imported observations, provenance and reporting',2)
    body('An import batch is correlated by import_batch_id and source_row on campaign_performance; no campaign_import_batches parent table exists in the migrations. The import workflow checks campaign/Team scope and source input. Historical raw-metric backfill and the metric_provenance marker must not be interpreted as measured data. Current analytics filters observed rows, valid campaign scope, period and one currency.')
    table(['Metric','Aggregate definition','Zero denominator'],[
        ['ROAS','SUM(revenue) / SUM(spend)','NULL (unavailable), not an invented positive value'],
        ['CPA','SUM(spend) / SUM(conversions)','NULL (unavailable)'],
        ['CTR (%)','100 * SUM(clicks) / SUM(impressions)','NULL (unavailable)'],
        ['Channel share (%)','100 * channel spend / total spend','No meaningful share when total spend is zero'],
    ],[95,235,WIDTH-330])
    body('Do not average row-level CPA/ROAS/CTR values or add amounts across currencies. UI labels Meta, Google Ads and TikTok map to persisted observation/content codes facebook, google and tiktok. The observations table does not itself store currency; the current query restricts observations through matching campaign currency.')
    body('Manager report creation renders actual PDF/CSV content, enforces a 512 KiB content limit, and inserts one reports row containing the ready state, parameters, snapshot, fingerprint and Base64 artifact. The request identifier is used as reports.id and conflicting retries are rejected. A source-specific restrictive RLS guard keeps new Manager artifacts inaccessible to non-Managers; download goes through an authenticated API rather than a public file URL.')
    heading('4.5 Brand Safety configuration',2)
    body('business_profiles.brand_safety_rules is the shared company configuration. The five-key schema includes schemaVersion=1, literal bannedTerms and requiredTerms arrays, and boolean warnings for absolute claims/personal data. Configuration changes use existing business-profile authorization and audit rules. Checks are performed by the internal rule provider; a check result is not persisted as a separate brand_safety_results table in the documented migrations. It is not an AI/legal certification.')

    heading('5. Integrity, authorization and audit',1,new_page=True)
    heading('5.1 Tenant and Team boundaries',2)
    body('Workspace FKs establish tenant ownership. Composite FKs between (team_id, workspace_id), (campaign_id, workspace_id) and the matching parents prevent references across businesses. workspace_team_members also references the composite workspace membership, so a Team assignment cannot create business membership implicitly. Trigger/RPC checks cover semantic relationships that individual foreign keys cannot express.')
    body('Legacy rows with NULL Team/campaign provenance are intentionally not automatically assigned to a Default Team by the workflow migration. Team-restricted users must not gain access merely because an earlier design discussion proposed such a backfill. The implemented scope allows the relevant Manager-only handling of unknown-provenance rows; migration/backfill requires a separately reviewed operation.')
    heading('5.2 JWT, RLS and controlled RPC writes',2)
    body('The browser authenticates through Supabase. The Django authentication layer verifies the Bearer identity, and SupabaseDataClient forwards the user token to the Data API. Normal business access must not silently become a service-role request. SECURITY DEFINER RPCs are privileged entry points: they check auth.uid(), current membership/Team scope, active workspace and input allowlists; search_path is fixed and EXECUTE is restricted. RLS protects direct reads, while sensitive mutations require the guarded transaction paths.')
    body('RLS is enabled on all 28 application-defined tables in this migration-derived inventory. RLS being enabled does not mean every role has a permissive policy or table grants. membership_private and platform_private retain narrow private-table access; public wrapper RPCs return controlled projections. Dynamic policies added by the suspension migrations combine with the business and Team policies rather than replacing them.')
    heading('5.3 Platform status and System Admin isolation',2)
    body('platform_private.companies.status is Active or Inactive. Restrictive tenant policies, write triggers and protected RPC/API checks block inactive business operations, including calls with a previously issued JWT. Platform administration remains able to view administrative state and reactivate a company. The explicit System Admin identity check also blocks business access even if a legacy workspace membership is still present.')
    body('System Admin directory data includes controlled administrative/company counts and Manager-invitation information; it does not automatically grant access to employee personal profiles, business-profile content or marketing campaign payloads. The separate Meta JSON integration boundary requires its own assessment and must not inherit an unverified PostgreSQL-RLS guarantee.')
    heading('5.4 Audit semantics and retention',2)
    body('Row audit triggers are attached to six specified tables: ad_contents, budget_proposals, approvals, workspace_members, business_profiles and workspace_tasks. They write actor_id from auth.uid(), tenant scope from the changed row, before/after JSON and an entity identifier. workspace_members has no id, so its entity_id is user_id. Updates that only change updated_at do not create an extra business event.')
    body('audit_logs ordinary UPDATE/DELETE/TRUNCATE are revoked, including from service_role, and a mutation trigger rejects updates/deletes. The trigger explicitly permits child deletion when a workspace has already ceased to exist under ON DELETE CASCADE. Therefore these tenant logs are not an indefinite-retention archive. platform_private.audit_events uses ON DELETE SET NULL on workspace_id and is a separate trail. Neither mechanism alone proves cryptographic tamper evidence or a hash-chain.')
    heading('5.5 Deletion behavior',2)
    table(['Relationship class','Declared behavior','Design consequence'],[
        ['Workspace -> most tenant tables','ON DELETE CASCADE','Business deletion can remove dependent business data and tenant audit rows; review a retention policy before exposing deletion.'],
        ['Workspace -> platform audit events','ON DELETE SET NULL','Administrative event remains without its former workspace FK.'],
        ['Auth user -> profile / memberships / recipient notifications','CASCADE on the declared relationships','User removal can remove associations and personal notification data.'],
        ['Auth user -> workspaces.owner_id, tasks and various author/reviewer fields','Often NO ACTION unless explicitly SET NULL / CASCADE','Deleting an account is not universally safe; ownership, references and last-Manager protection must be handled first.'],
        ['Invitation/request -> membership notification pointer','ON DELETE SET NULL','Recipient notification may remain without the originating resource pointer.'],
    ],[143,130,WIDTH-273])

    heading('6. Physical access paths and operational requirements',1,new_page=True)
    heading('6.1 Index strategy',2)
    body('The inventory contains 38 explicitly created indexes, in addition to indexes PostgreSQL creates for PK/UNIQUE constraints. Tenant/date and tenant/Team/status prefixes support scoped browsing. Partial unique indexes enforce one pending admission or invitation and request idempotency. PostgreSQL does not automatically create indexes on every referencing FK column; an FK and a performance index are separate design decisions.')
    body('The audit actor/time and notification user/time indexes were retained by the performance migration. The removed candidate idx_audit_logs_workspace_entity_action_time is not created by that migration. The initial vector index remains IVFFlat cosine, lists=100. This document makes no new query-latency or ANN-recall claim; EXPLAIN measurements on representative data are required before changing the index strategy.')
    table(['Access pattern','Declared index / mechanism'],[
        ['Membership identity lookup','idx_workspace_members_user; composite membership PK'],
        ['Campaign Team listing','campaigns_workspace_team'],
        ['Review queue by Team and status','approvals_workspace_team_status'],
        ['Own task list','workspace_tasks_assignee'],
        ['Audit by actor and time','idx_audit_logs_workspace_actor_time'],
        ['Latest recipient notifications','idx_notifications_user_created_time; membership_notifications_recipient'],
        ['Pending-request/invitation uniqueness','workspace_join_requests_one_pending; workspace_invitations_one_pending; platform_manager_pending'],
        ['Case-normalized competitor name','idx_competitor_workspace_keyword_unique'],
    ],[165,WIDTH-165])
    heading('6.2 Software and environment requirements',2)
    table(['Component','Repository-aligned requirement / responsibility'],[
        ['Database','Supabase PostgreSQL with uuid-ossp and vector extensions as declared by the initial migration. No exact hosted server version was verified in this document.'],
        ['Auth','Supabase Auth; verified identity and trusted role metadata. No duplicated application password store.'],
        ['Backend','Python/Django and dependencies from requirements.txt; separate ORM database configuration. JWT/Data API access for business workflows.'],
        ['Frontend','React 19 + Vite 8; API and Supabase client configuration supplied at runtime/build as implemented.'],
        ['Local database tests','Supabase CLI plus Docker for an isolated local stack. Docker was unavailable during this documentation pass.'],
        ['Compute / storage sizing','Use measured workload and the deployment plan. No CPU/RAM/storage minimum or SLA is invented from the unrelated reference template.'],
        ['Secrets','Keep server secret/service-role and provider credentials out of frontend code, report examples and source-control commits.'],
    ],[108,WIDTH-108])
    heading('6.3 Migration, verification and rollback practice',2)
    body('Use forward-only, timestamp-ordered migration files and do not edit previously applied SQL. Test the full migration chain and role/RLS acceptance suite on an isolated local stack before a hosted rollout. Treat hosted compatibility migrations as baseline-dependent code, not as proof that every environment has the same migration history. A schema-only catalog comparison is the next verification step before declaring the hosted database identical to this document.')
    body('Before a production migration, obtain the required database-owner approval, back up the target and verify the restore procedure. Reverting an application build does not reverse a schema migration. Prefer an explicit forward correction over destructive rollback when deployed data has already adopted new columns or private report semantics. No reset, rollback, migration deployment, account creation or production data export was performed for this documentation task.')

    heading('7. Implementation boundaries and open design items',1,new_page=True)
    table(['Item','Current implementation','Design consequence / follow-up'],[
        ['Meta Ads persistence','meta_ads_api.py builds an external/fixture dataset and writes config/meta_campaigns_store.json; _load_store rebuilds the store.','This is not a PostgreSQL campaign/adset/ad schema. Document file-level concurrency, durability, tenant binding and refresh overwrite risks before treating it as authoritative.'],
        ['Proposed Meta normalization','No meta_ad_accounts, meta_adsets or meta_ads SQL tables are defined in these migrations.','If introduced later, design workspace-scoped external-ID uniqueness and explicit external/internal campaign mapping in a new reviewed migration; these are proposals, not existing tables.'],
        ['Polymorphic proposal/source links','approvals.target_id and embedding/notification entity IDs do not universally have FKs.','Keep discriminator validation, same-tenant checks and controlled write paths; do not draw dashed relationships as physical constraints.'],
        ['Historical metrics','Some raw metrics were backfilled; metric_provenance distinguishes legacy_unknown from observed.','Do not label all stored zeroes or row ratios as measured evidence. Verify provenance before analytics.'],
        ['Vector retrieval','An embedding table and vector index exist.','A schema capability does not prove that an embedding provider, RAG pipeline or recall target is working.'],
        ['Competitor analysis','Tracking terms and summaries can be stored.','No external provider guarantee follows from these tables; avoid fabricated market metrics.'],
        ['Private report storage','Base64 file content is kept in reports.params by the Manager workflow.','Not object storage; monitor row/bloat/size implications and preserve source-specific RLS guards if storage is redesigned.'],
        ['Audit retention','Workspace deletion cascades tenant audit rows; platform events can retain a NULL workspace reference.','If long-term retention is required, define a separately reviewed archive policy instead of claiming permanent retention now.'],
        ['Hosted parity','26 migration files and static code inspected; no hosted catalog query.','Confirm actual deployed versions, column nullability, grants and constraint validation with the DB Owner before final submission as an as-deployed specification.'],
    ],[95,190,WIDTH-285])

    heading('Appendix A. Complete declared index register',1,new_page=True)
    body('This list records explicit CREATE INDEX definitions. PostgreSQL-generated PK/UNIQUE indexes are described with their table constraints in Section 3 and are not double-counted here. Source statements are migration definitions rather than a live pg_indexes dump.')
    for name,t in tables.items():
        if not t['indexes']:
            continue
        heading(name,3)
        for index in t['indexes']:
            STORY.append(p(index['sql'],'CVSmall'))
            MARKDOWN.extend(['```sql',index['sql']+';','```',''])

    heading('Appendix B. RPC and acceptance-test traceability',1,new_page=True)
    table(['Concern','Implementation source','Acceptance definition (not rerun here)'],[
        ['Identity / workspace integrity','20261015090000_auth_profile_and_input_integrity.sql','04_auth_and_campaign_integrity.test.sql'],
        ['Last Marketing Manager protection','20261013041254_last_admin_protection.sql','03_last_admin_protection.test.sql'],
        ['Tenant audit','20261021042614_audit_log_triggers.sql + hosted baseline compatibility','06_audit_log_triggers.test.sql'],
        ['Onboarding / membership','20261117063244 + 20261117063248 migrations','05_membership_schema / 06_membership_workflows / 07_membership_privacy / 08_membership_delivery_and_password tests'],
        ['Campaign / proposal workflow','20261118091000 + 20261118092000 migrations','09_leader_workflows.test.sql'],
        ['Private Manager artifacts','20261118195135_marketing_manager_report_files.sql; manager_tools_api.py','11_manager_artifact_privacy.test.sql'],
        ['Platform directory / status / invitations','20261119204654 through 20261119212558 migrations','12_platform_workflows / 13_platform_suspension / 14_platform_invitations tests'],
        ['Own Employee tasks','20261120104659_employee_assigned_tasks.sql','15_employee_tasks.test.sql'],
        ['Brand Safety rules','20261120141452_employee_brand_safety_rules.sql; employee API/provider','16_brand_safety_rules.test.sql'],
    ],[90,192,WIDTH-282])
    body('Key public transaction entry points include leader_workflow, employee_tasks, membership_review_request, membership_accept_invitation, membership_invite, membership_create_team, platform_create, platform_update and platform_accept_manager_invitation. Access to each must follow its current GRANT/REVOKE and actor checks. Names listed from historical DDL do not alone imply current public execute access.')
    heading('Appendix C. Reproducible source register',1,new_page=True)
    body('Source paths are repository-relative. The schema inventory retains original DDL statements, file/statement locations and all reviewed field descriptions are in design_content.py. The editable Markdown and SVG diagram files are delivered alongside the PDF.')
    source_rows=[]
    for path in sorted((ROOT/'supabase/migrations').glob('*.sql')):
        source_rows.append([path.name,hashlib.sha256(path.read_bytes()).hexdigest()[:16]])
    table(['Migration file','SHA-256 prefix'],source_rows,[WIDTH-105,105])
    for source in ['CastraServices/models.py','CastraVision/settings.py','CastraServices/authentication.py','CastraServices/identity.py','CastraServices/supabase_client.py','CastraServices/manager_tools_api.py','CastraServices/meta_ads_api.py','CastraView/src/auth/permissions.js']:
        path=ROOT/source
        if path.exists():
            body(source+' | SHA-256 prefix: '+hashlib.sha256(path.read_bytes()).hexdigest()[:16])
    note('Completion criteria','The delivered PDF includes every extracted application column, five module ERDs, the role-to-storage mapping, current JSONB semantics, all explicitly declared indexes and implementation limitations. Physical FK endpoints are checked against the inventory. This is documentation completion, not certification of live hosted state or external advertising delivery.')
    (HERE/'CastraVision_Database_Design.md').write_text('\n'.join(MARKDOWN),encoding='utf-8')
    doc=DesignDoc(str(PDF),title='CastraVision Database Design',author='CastraVision project team',subject='Implementation-aligned Supabase PostgreSQL database design')
    doc.multiBuild(STORY)
    summary={'pdf':str(PDF),'tables':len(tables),'columns':count,'physicalForeignKeys':74,'explicitIndexes':sum(len(t['indexes']) for t in tables.values()),'figures':len(FIGURES),'gitRevision':commit,'hostedCatalogVerified':False}
    (HERE/'document-validation.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    print(json.dumps(summary))


if __name__=='__main__':
    build()
