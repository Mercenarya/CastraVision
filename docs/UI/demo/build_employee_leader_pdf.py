"""Create a standalone rehearsal PDF from the expanded, reviewed script."""
from pathlib import Path
from html import escape
from reportlab.platypus import SimpleDocTemplate, Paragraph
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from PIL import Image, ImageDraw
import pypdfium2 as pdfium

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / '2026-11-30-loi-thuyet-trinh-employee-leader.md'
OUT = ROOT / 'Kich-ban-thuyet-trinh-Employee-Leader.pdf'
QA = ROOT.parent / '.tmp' / 'demo-pdf-qa-20261130'
QA.mkdir(parents=True, exist_ok=True)
for name, file in [('Arial', 'arial.ttf'), ('ArialBold', 'arialbd.ttf'), ('ArialItalic', 'ariali.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(Path('C:/Windows/Fonts') / file)))
styles = getSampleStyleSheet()
body = ParagraphStyle('DemoBody', fontName='Arial', fontSize=10.8, leading=15.1, spaceAfter=7.5, alignment=TA_LEFT)
spoken = ParagraphStyle('DemoSpoken', parent=body, fontName='ArialItalic')
headings = {
    1: ParagraphStyle('DemoTitle', parent=body, fontName='ArialBold', fontSize=18, leading=23, spaceAfter=13, keepWithNext=True),
    2: ParagraphStyle('DemoSection', parent=body, fontName='ArialBold', fontSize=14, leading=18, spaceBefore=12, spaceAfter=9, keepWithNext=True),
    3: ParagraphStyle('DemoHeading', parent=body, fontName='ArialBold', fontSize=12, leading=16, spaceBefore=9, spaceAfter=7, keepWithNext=True),
}


def footer(c, doc):
    c.saveState()
    c.setFont('Arial', 8)
    c.setFillColor(HexColor('#555555'))
    c.drawString(52, 30, 'CastraVision  |  GreenStep Eco  |  Bản hướng dẫn diễn tập')
    c.drawRightString(560, 30, str(doc.page))
    c.restoreState()


itera = SOURCE.read_text(encoding='utf-8').splitlines()
story = []
for line in itera:
    if not line.strip():
        continue
    if line.startswith('#'):
        level = len(line) - len(line.lstrip('#'))
        story.append(Paragraph(escape(line[level:].strip()), headings[level]))
        continue
    line = '• ' + line[2:] if line.startswith('- ') else line
    style = spoken if line.startswith(('Lời nói:', 'Lời chuyển', 'Lời nói về')) else body
    text = escape(line)
    if ': ' in line and line.split(': ', 1)[0] in ('Thao tác', 'Thao tác tiếp', 'Thao tác chính', 'Thao tác bổ sung', 'Kết quả cần chỉ', 'Trọng tâm marketing', 'Lưu ý', 'Chuyển ý', 'Phân biệt khi trình bày'):
        lead, rest = text.split(': ', 1)
        text = f'<font name="ArialBold">{lead}:</font> {rest}'
    story.append(Paragraph(text, style))

doc = SimpleDocTemplate(str(OUT), pagesize=(612, 792), rightMargin=52, leftMargin=52, topMargin=45, bottomMargin=50,
                        title='Kịch bản trình bày Employee và Leader cho GreenStep Eco', author='CastraVision')
doc.build(story, onFirstPage=footer, onLaterPages=footer)
pdf = pdfium.PdfDocument(str(OUT))
thumbs = []
for i, page in enumerate(pdf):
    image = page.render(scale=1.45).to_pil().convert('RGB')
    image.save(QA / f'page-{i+1:02}.png')
    thumb = image.copy()
    thumb.thumbnail((300, 390))
    tile = Image.new('RGB', (320, 420), 'white')
    tile.paste(thumb, ((320-thumb.width)//2, 10))
    ImageDraw.Draw(tile).text((12, 402), f'Page {i+1}', fill='black')
    thumbs.append(tile)
sheet = Image.new('RGB', (320 * 3, 420 * ((len(thumbs)+2)//3)), '#dddddd')
for i, tile in enumerate(thumbs):
    sheet.paste(tile, ((i%3)*320, (i//3)*420))
sheet.save(QA / 'contact-sheet.jpg')
print(f'Created PDF: {len(pdf)} pages; rendered every page for QA.')
