"""Apply the supplied academic template to the reviewed report content."""
import re
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Frame, PageTemplate, Paragraph, Table, TableStyle, PageBreak, Spacer, Flowable, CondPageBreak
from reportlab.platypus.tableofcontents import TableOfContents

import build_document as b

LEFT, RIGHT, TOP, BOTTOM = 99.36, 53.6, 58, 58
WIDTH = b.A4[0] - LEFT - RIGHT
OLD_WIDTH = b.WIDTH
GRAY = colors.HexColor('#D9D9D9')
BLUE = colors.HexColor('#365F91')
for name, filename in [('Template','times.ttf'),('TemplateBold','timesbd.ttf'),('TemplateBI','timesbi.ttf')]:
    pdfmetrics.registerFont(TTFont(name,'C:/Windows/Fonts/'+filename))

for name in ['CVBody','CVSmall','CVCell','CVCode','CVHeadCell','CVH1','CVH2','CVH3','CVCaption','CVTOC1','CVTOC2']:
    s=b.STYLES[name]
    s.fontName='TemplateBold' if name in ['CVHeadCell','CVH1','CVH2','CVH3'] else 'Template'
    s.fontSize=12.96
    s.leading=22.44 if name in ['CVBody','CVSmall'] else 15
    s.textColor=colors.black
    s.spaceBefore=0
    s.spaceAfter=0
    s.alignment=TA_JUSTIFY if name in ['CVBody','CVSmall'] else TA_LEFT
    s.firstLineIndent=14.16 if name=='CVBody' else 0
    s.leftIndent=0
    s.keepWithNext=name in ['CVH1','CVH2','CVH3']
    s.splitLongWords=True
for name in ['CVH1','CVH2','CVH3']:
    b.STYLES[name].spaceBefore=8
    b.STYLES[name].spaceAfter=6
for name in ['CVTOC1','CVTOC2']:
    b.STYLES[name].leading=16
    b.STYLES[name].spaceBefore=0
b.STYLES['CVCaption'].alignment=TA_CENTER
b.STYLES.add(ParagraphStyle(name='TemplateFront',fontName='TemplateBold',fontSize=15.96,leading=20,alignment=TA_CENTER,textColor=BLUE,spaceAfter=25))


def template_table(headers,rows,widths=None,code_columns=()):
    if headers==['Table','Columns','Responsibility']:
        headers=['Table Name','Short Description']
        rows=[[row[0],row[2]+' ('+row[1]+' columns.)'] for row in rows]
        widths=[155,OLD_WIDTH-155]
    if widths:
        widths=[v*WIDTH/OLD_WIDTH for v in widths]
    else:
        widths=[WIDTH/len(headers)]*len(headers)
    data=[[b.p(x,'CVHeadCell') for x in headers]]+[[b.p(x,'CVCell') for x in row] for row in rows]
    t=Table(data,colWidths=widths,repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),GRAY),('GRID',(0,0),(-1,-1),.4,colors.black),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),2),('RIGHTPADDING',(0,0),(-1,-1),2),('TOPPADDING',(0,0),(-1,-1),1),('BOTTOMPADDING',(0,0),(-1,-1),1)]))
    b.STORY.extend([t,Spacer(1,8)])
    b.MARKDOWN.extend(['| '+' | '.join(headers)+' |','| '+' | '.join('---' for _ in headers)+' |'])
    b.MARKDOWN.extend('| '+' | '.join(str(x).replace('|','/').replace('\n','; ') for x in row)+' |' for row in rows)
    b.MARKDOWN.append('')


def template_note(title,text):
    b.STORY.extend([b.p(title,'CVH3'),b.p(text,'CVSmall'),Spacer(1,8)])
    b.MARKDOWN.extend(['> **'+title+'** '+text,''])


original_dictionary=b.dictionary_table
def dictionary(name,number,inventory):
    start=len(b.STORY)
    original_dictionary(name,number,inventory)
    for i in range(start,len(b.STORY)):
        item=b.STORY[i]
        if not isinstance(item,Table):
            continue
        t=inventory['tables'][name]
        columns=list(t['columns'].values())
        rows=[[b.p(name,'CVHeadCell'),'','','',''],[b.p(x,'CVCell') for x in ['Id','Field','Type','Constraint','Description']]]
        for j,c in enumerate(columns,1):
            keys=[]
            for k in t['constraints']:
                if c['name'] in k['columns'] and k['kind'] in ['PK','FK','UQ']:
                    label={'PK':'Primary Key','FK':'Foreign Key','UQ':'UNIQUE'}[k['kind']]
                    if label not in keys: keys.append(label)
            keys.append('NULL allowed' if c['nullable'] else 'NOT NULL')
            if c['default'] is not None:
                keys.append('Default: '+('rules v1 object' if c['name']=='brand_safety_rules' else c['default']))
            meaning=b.FIELDS.get(name.split('.')[-1],{}).get(c['name'],b.COMMON.get(c['name']))
            rows.append([b.p(str(j),'CVCell'),b.p(c['name'],'CVCell'),b.p(c['type'],'CVCell'),b.p(', '.join(keys),'CVCell'),b.p(meaning,'CVCell')])
        replacement=Table(rows,colWidths=[16,91,76,115,WIDTH-298],repeatRows=2,hAlign='LEFT')
        replacement.setStyle(TableStyle([('SPAN',(0,0),(-1,0)),('BACKGROUND',(0,0),(-1,0),GRAY),('ALIGN',(0,0),(-1,0),'CENTER'),('GRID',(0,0),(-1,-1),.4,colors.black),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),1),('RIGHTPADDING',(0,0),(-1,-1),1),('TOPPADDING',(0,0),(-1,-1),1),('BOTTOMPADDING',(0,0),(-1,-1),1)]))
        replacement._cellvalues[0][0]=Paragraph(escape(name),ParagraphStyle('tableTitle',parent=b.STYLES['CVHeadCell'],alignment=TA_CENTER))
        b.STORY[i]=replacement
        break


class FrontPage(Flowable):
    width=WIDTH
    height=680
    def __init__(self,*args): super().__init__()
    def draw(self):
        c=self.canv
        y=self.height-4
        c.setFont('TemplateBold',12.96)
        c.drawCentredString(WIDTH/2,y,'DOCUMENT NAME')
        values=[['Document\nTitle','Database Design Document','',''],['Author(s)','CastraVision project team','',''],['Role','Project Team','',''],['Date','26/11/2026','File\nname:','CastraVision_Database_Design.pdf']]
        cells=[[b.p(v,'CVHeadCell' if (j==0 or (i==3 and j==2)) else 'CVCell') for j,v in enumerate(row)] for i,row in enumerate(values)]
        t=Table(cells,colWidths=[86,87,51,WIDTH-224])
        t.setStyle(TableStyle([('SPAN',(1,0),(-1,0)),('SPAN',(1,1),(-1,1)),('SPAN',(1,2),(-1,2)),('GRID',(0,0),(-1,-1),.4,colors.black),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),5),('RIGHTPADDING',(0,0),(-1,-1),5),('TOPPADDING',(0,0),(-1,-1),0),('BOTTOMPADDING',(0,0),(-1,-1),0)]))
        _,h=t.wrap(WIDTH,680)
        t.drawOn(c,0,y-10-h)
        y-=h+45
        c.drawCentredString(WIDTH/2,y,'REVISION HISTORY')
        history=[[b.p(v,'CVHeadCell') for v in ['Version','Date','Comments','Author','Approval']],[b.p(v,'CVCell') for v in ['1.0','26/11/2026','Initial report','Project team','Pending review']],[b.p(v,'CVCell') for v in ['1.1','26/11/2026','Template formatting','Project team','Pending review']]]
        t=Table(history,colWidths=[52,89,96,100,WIDTH-337])
        t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#F2F2F2')),('GRID',(0,0),(-1,-1),.4,colors.black),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),2),('RIGHTPADDING',(0,0),(-1,-1),2),('TOPPADDING',(0,0),(-1,-1),1),('BOTTOMPADDING',(0,0),(-1,-1),1)]))
        _,h=t.wrap(WIDTH,680)
        t.drawOn(c,0,y-12-h)


class FigureList(TableOfContents):
    def notify(self,kind,stuff):
        if kind=='FigureEntry': self.addEntry(*stuff)


original_diagram=b.diagram
def template_box(d,x,y,w,h,title,lines,kind='public'):
    d.add(b.Rect(x,y,w,h,rx=4,ry=4,fillColor=colors.white,strokeColor=colors.HexColor('#8D9CA4'),strokeWidth=.8))
    d.add(b.Rect(x,y+h-20,w,20,fillColor=colors.HexColor('#9FC5D8'),strokeColor=None))
    d.add(b.Rect(x,y,w,7,fillColor=colors.HexColor('#D9D9D9'),strokeColor=None))
    d.add(b.String(x+6,y+h-13,title,fontName='BodyBold',fontSize=7.7 if len(title)<27 else 6.7,fillColor=colors.black))
    for i,line in enumerate(lines):
        d.add(b.String(x+6,y+h-32-i*11,line,fontName='Code',fontSize=6.7,fillColor=colors.black))


def diagram(title,caption,height,nodes,edges,filename):
    # Keep vector diagrams readable while fitting the template's narrower margins.
    caption=caption.replace('The orange entities are in platform_private.','The administrative entities are in platform_private.')
    original_diagram(title,caption,height,nodes,edges,filename)
    number=len(b.FIGURES)
    b.STORY.append(b.p(f'Figure {number}.: '+title.split(' ',1)[1],'CVCaption'))
    drawing=next(x for x in reversed(b.STORY) if isinstance(x,b.Drawing))
    factor=WIDTH/OLD_WIDTH
    drawing.scale(factor,factor)
    drawing.width=WIDTH
    drawing.height=height*factor


class TemplateDoc(b.DesignDoc):
    def __init__(self,filename,**kwargs):
        b.BaseDocTemplate.__init__(self,filename,pagesize=b.A4,leftMargin=LEFT,rightMargin=RIGHT,topMargin=TOP,bottomMargin=BOTTOM,**kwargs)
        self.addPageTemplates(PageTemplate(id='template',frames=[Frame(LEFT,BOTTOM,WIDTH,b.A4[1]-TOP-BOTTOM,leftPadding=0,rightPadding=0,topPadding=0,bottomPadding=0,id='body')],onPage=self.page_decoration))
    def beforeDocument(self):
        self.bookmark_counter=0
        self.main_start=None
    def page_decoration(self,canvas,doc):
        if self.main_start is None: return
        canvas.saveState()
        canvas.setFillColor(colors.black)
        canvas.setFont('TemplateBI',12.96)
        canvas.drawString(LEFT,b.A4[1]-48,'Database Design')
        canvas.drawRightString(b.A4[0]-RIGHT,b.A4[1]-48,'Capstone Project - 2026')
        canvas.setLineWidth(.5)
        canvas.line(LEFT,b.A4[1]-52,b.A4[0]-RIGHT,b.A4[1]-52)
        canvas.line(LEFT,36,b.A4[0]-RIGHT,36)
        canvas.drawString(LEFT,37,'CastraVision')
        canvas.drawRightString(b.A4[0]-RIGHT-8,37,'Page '+str(doc.page-self.main_start+1))
        canvas.restoreState()
    def afterFlowable(self,f):
        if not isinstance(f,Paragraph): return
        text=f.getPlainText()
        if text=='1. Introduction':
            self.main_start=self.page
            # onPage precedes flowables, so draw the first numbered header now.
            self.page_decoration(self.canv,self)
        if self.main_start is None or f.style.name not in ['CVH1','CVH2']: return
        self.bookmark_counter+=1
        key='section-'+str(self.bookmark_counter)
        self.canv.bookmarkPage(key)
        level=0 if f.style.name=='CVH1' else 1
        self.canv.addOutlineEntry(text,key,level)
        self.notify('TOCEntry',(level,text,self.page-self.main_start+1,key))
        if re.match(r'2\.[2-6] ',text):
            n=int(text[2])-1
            self.notify('FigureEntry',(0,f'Figure {n}.: '+text.split(' ',1)[1],self.page-self.main_start+1,key))
    def multiBuild(self,story,**kwargs):
        starts=[(i,f.getPlainText()) for i,f in enumerate(story) if isinstance(f,Paragraph) and f.style.name=='CVH1' and f.getPlainText()!='Contents']
        blocks={}
        for j,(i,title) in enumerate(starts):
            end=starts[j+1][0] if j+1<len(starts) else len(story)
            block=story[i:end]
            while block and isinstance(block[-1],(PageBreak,CondPageBreak)): block.pop()
            blocks[title]=block
        intro=next(i for i,f in enumerate(story) if isinstance(f,Paragraph) and f.getPlainText()=='1. Introduction')
        compact=TableStyle([('LEFTPADDING',(0,0),(-1,-1),0),('RIGHTPADDING',(0,0),(-1,-1),0),('TOPPADDING',(0,0),(-1,-1),0),('BOTTOMPADDING',(0,0),(-1,-1),0)])
        toc=TableOfContents(dotsMinLevel=0,tableStyle=compact)
        toc.levelStyles=[ParagraphStyle('TemplateTOC'+str(i),parent=b.STYLES[name],leftIndent=42) for i,name in enumerate(['CVTOC1','CVTOC2'])]
        lof=FigureList(dotsMinLevel=0,tableStyle=compact)
        lof.levelStyles=[ParagraphStyle('TemplateLOF',parent=b.STYLES['CVTOC1'],leftIndent=26.5)]
        result=[FrontPage(),PageBreak(),Spacer(1,24),Paragraph('TABLE OF CONTENT',b.STYLES['TemplateFront']),toc,PageBreak(),Spacer(1,24),Paragraph('LIST OF FIGURE',b.STYLES['TemplateFront']),lof,PageBreak()]
        order=['1. Introduction','2. Database model and relationship diagrams','3. Physical data dictionary','6. Physical access paths and operational requirements','4. Data flows and transaction semantics','5. Integrity, authorization and audit','7. Implementation boundaries and open design items','Appendix A. Complete declared index register','Appendix B. RPC and acceptance-test traceability','Appendix C. Reproducible source register']
        rename={'2. Database model and relationship diagrams':'2. Database Diagram','3. Physical data dictionary':'3. Database Design for Sprint','6. Physical access paths and operational requirements':'4. Hardware and Software Requirements','4. Data flows and transaction semantics':'Appendix A. Data flows and transaction semantics','5. Integrity, authorization and audit':'Appendix B. Integrity, authorization and audit','7. Implementation boundaries and open design items':'Appendix C. Implementation boundaries and open design items','Appendix A. Complete declared index register':'Appendix D. Complete declared index register','Appendix B. RPC and acceptance-test traceability':'Appendix E. RPC and acceptance-test traceability','Appendix C. Reproducible source register':'Appendix F. Reproducible source register'}
        for section_number,title in enumerate(order):
            block=blocks[title]
            for j,f in enumerate(block):
                if not isinstance(f,Paragraph) or f.style.name not in ['CVH1','CVH2']: continue
                text=f.getPlainText()
                if text in rename: text=rename[text]
                elif title.startswith('6.') and text.startswith('6.'): text='4.'+text[2:]
                elif title.startswith('4.') and text.startswith('4.'): text='A.'+text[2:]
                elif title.startswith('5.') and text.startswith('5.'): text='B.'+text[2:]
                elif title.startswith('7.') and text.startswith('7.'): text='C.'+text[2:]
                elif re.match(r'3\.\d+ public\.|3\.\d+ (membership_private|platform_private)\.',text): text=re.sub(r'^(3\.\d+) ',r'\1. Table ',text)
                block[j]=b.p(text,f.style.name)
            if section_number: result.append(PageBreak())
            result.extend(block)
        b.BaseDocTemplate.multiBuild(self,result,**kwargs)


b.table=template_table
b.note=template_note
b.dictionary_table=dictionary
b.diagram=diagram
b.box=template_box
b.DesignDoc=TemplateDoc
b.build()

validation_path=b.HERE/'document-validation.json'
validation=__import__('json').loads(validation_path.read_text(encoding='utf-8'))
validation.update({'documentVersion':'1.1','formatReference':'6.databasedesign.pdf','font':'Times New Roman','bodyFontSize':12.96,'bodyLeading':22.44,'pageSize':'A4','leftMargin':LEFT,'rightMargin':RIGHT,'formatEntryPoint':'format_template.py'})
validation_path.write_text(__import__('json').dumps(validation,indent=2),encoding='utf-8')
