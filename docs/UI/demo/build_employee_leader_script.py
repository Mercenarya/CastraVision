"""Expand only the Employee/Leader draft; retain other OOXML package parts."""
from copy import deepcopy
from pathlib import Path
import re
import zipfile
from lxml import etree

ROOT = Path(__file__).resolve().parent
SOURCE = Path('C:/Users/Admin/Downloads/Kịch-bản-demo.docx')
OUTPUT = ROOT / 'Kich-ban-demo-GreenStep-Eco-cap-nhat.docx'
MARKDOWN = ROOT / '2026-11-30-loi-thuyet-trinh-employee-leader.md'
NS = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
W = '{' + NS['w'] + '}'


def text_of(paragraph):
    return ''.join(paragraph.itertext()) if paragraph is None else ''.join(paragraph.xpath('.//w:t/text()', namespaces=NS))


def paragraph(text, level=0):
    p = etree.Element(W + 'p')
    props = etree.SubElement(p, W + 'pPr')
    if level:
        etree.SubElement(props, W + 'pStyle', {W + 'val': f'Heading{min(level, 3)}'})
        etree.SubElement(props, W + 'keepNext')
    etree.SubElement(props, W + 'widowControl')
    etree.SubElement(props, W + 'spacing', {W + 'before': str(160 if level else 0), W + 'after': str(80 if level else 65), W + 'line': '260', W + 'lineRule': 'auto'})
    run = etree.SubElement(p, W + 'r')
    fmt = etree.SubElement(run, W + 'rPr')
    etree.SubElement(fmt, W + 'rFonts', {W + 'ascii': 'Arial', W + 'hAnsi': 'Arial', W + 'eastAsia': 'Arial'})
    etree.SubElement(fmt, W + 'color', {W + 'val': '000000'})
    etree.SubElement(fmt, W + 'sz', {W + 'val': str({1: 30, 2: 27, 3: 24}.get(level, 22))})
    etree.SubElement(fmt, W + 'lang', {W + 'val': 'vi-VN'})
    if level or text.startswith(('Lời nói:', 'Lời chuyển', 'Lời nói về', 'Chuyển ý:')):
        etree.SubElement(fmt, W + ('b' if level else 'i'))
    t = etree.SubElement(run, W + 't')
    t.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
    t.text = text
    return p


with zipfile.ZipFile(SOURCE) as z:
    tree = etree.fromstring(z.read('word/document.xml'))
    body = tree.find('w:body', NS)
    original = list(body.findall('w:p', NS))
    start = next(p for p in original if 'MẪU TRÌNH BÀY VÍ DỤ - EMPLOYEEE' in text_of(p))
    end = next(p for p in original if 'Đi vào chi tiết role manager' in text_of(p))
    start_index = body.index(start)
    preserved_tail = [etree.tostring(p) for p in list(body)[body.index(end):]]
    for p in list(body)[start_index:body.index(end)]:
        body.remove(p)
    additions = []
    for line in MARKDOWN.read_text(encoding='utf-8').splitlines():
        if not line.strip():
            continue
        match = re.match(r'^(#{1,3}) (.+)$', line)
        additions.append(paragraph(match.group(2), len(match.group(1))) if match else paragraph('• ' + line[2:] if line.startswith('- ') else line))
    for i, p in enumerate(additions):
        body.insert(start_index + i, p)
    # Only the main document part changes; keep the source package/style system.
    with zipfile.ZipFile(OUTPUT, 'w', zipfile.ZIP_DEFLATED) as out:
        for entry in z.infolist():
            data = etree.tostring(tree, xml_declaration=True, encoding='UTF-8', standalone=True) if entry.filename == 'word/document.xml' else z.read(entry.filename)
            out.writestr(entry, data)
    assert [etree.tostring(p) for p in list(body)[body.index(end):]] == preserved_tail

with zipfile.ZipFile(SOURCE) as a, zipfile.ZipFile(OUTPUT) as b:
    changed = [n for n in a.namelist() if a.read(n) != b.read(n)]
    assert changed == ['word/document.xml'], changed
print(f'Created {OUTPUT.name}; changed package parts: {changed}; original retained.')
