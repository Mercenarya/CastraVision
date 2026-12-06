"""Replace only the unfinished Manager section in the current demo DOCX."""
from copy import deepcopy
from pathlib import Path
import re
import shutil
import zipfile

from lxml import etree

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'Kich-ban-demo-GreenStep-Eco-cap-nhat.docx'
OUTPUT = ROOT / 'Kich-ban-demo-GreenStep-Eco-hoan-chinh.docx'
CONTENT = ROOT / '2026-11-30-kich-ban-marketing-manager.md'
BACKUP = ROOT.parent / '.tmp/manager-word-before.docx'
NS = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
W = '{' + NS['w'] + '}'


def text(p):
    return ''.join(p.xpath('.//w:t/text()', namespaces=NS))


def replace_text(p, value):
    runs = p.findall('w:r', NS)
    template = deepcopy(runs[0].find('w:rPr', NS)) if runs and runs[0].find('w:rPr', NS) is not None else None
    for child in list(p):
        if child.tag != W + 'pPr':
            p.remove(child)
    run = etree.SubElement(p, W + 'r')
    if template is not None:
        run.append(template)
    node = etree.SubElement(run, W + 't')
    node.text = value


def paragraph(value, level=0):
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
    if level or value.startswith(('Lời nói', 'Lời kết')):
        etree.SubElement(fmt, W + ('b' if level else 'i'))
    node = etree.SubElement(run, W + 't')
    node.text = value
    return p


def main():
    BACKUP.parent.mkdir(parents=True, exist_ok=True)
    if not BACKUP.exists():
        shutil.copy2(SOURCE, BACKUP)
    with zipfile.ZipFile(SOURCE) as archive:
        tree = etree.fromstring(archive.read('word/document.xml'))
        body = tree.find('w:body', NS)
        paras = list(body.findall('w:p', NS))
        start = next(p for p in paras if text(p) in ('Đi vào chi tiết role manager', 'Phần Marketing Manager'))
        end = next(p for p in paras if text(p).strip() == 'KẾT THÚC:')
        position = body.index(start)
        for p in list(body)[position:body.index(end)]:
            body.remove(p)
        for offset, line in enumerate(line for line in CONTENT.read_text(encoding='utf-8').splitlines() if line.strip()):
            heading = re.match(r'^(#{1,3}) (.+)$', line)
            p = paragraph(heading.group(2), len(heading.group(1))) if heading else paragraph('• ' + line[2:] if line.startswith('- ') else line)
            body.insert(position + offset, p)
        for p in list(body.findall('w:p', NS)):
            value = text(p)
            if value == 'Kịch bản trình bày Employee và Leader cho GreenStep Eco':
                replace_text(p, 'Kịch bản trình bày Employee Leader và Marketing Manager cho GreenStep Eco')
            elif value.startswith('Thời lượng gợi ý: Employee'):
                replace_text(p, value + ' Phần Marketing Manager bổ sung kéo dài 8–10 phút; có phương án rút gọn 5 phút ngay đầu phần đó.')
            elif 'Trong bản Word gốc, đoạn Marketing Manager nói duyệt nội dung' in value:
                replace_text(p, '• Phê duyệt nội bộ không tự phát hành quảng cáo hoặc tự thực thi ngân sách trên Meta. Chỉ giới thiệu thao tác tích hợp ngoài nền tảng khi đã kiểm chứng đúng chức năng đó.')
            elif 'nhấn Enter hoặc Search' in value:
                replace_text(p, value.replace('nhấn Enter hoặc Search', 'nhấn Enter trên bàn phím'))
        with zipfile.ZipFile(OUTPUT, 'w', zipfile.ZIP_DEFLATED) as target:
            for item in archive.infolist():
                data = etree.tostring(tree, xml_declaration=True, encoding='UTF-8', standalone=True) if item.filename == 'word/document.xml' else archive.read(item.filename)
                target.writestr(item, data)
    with zipfile.ZipFile(SOURCE) as before, zipfile.ZipFile(OUTPUT) as after:
        changed = [name for name in before.namelist() if before.read(name) != after.read(name)]
        assert changed == ['word/document.xml'], changed
        all_text = ''.join(etree.fromstring(after.read('word/document.xml')).itertext())
        assert 'Role này P ko nắm rõ QM fill giùm' not in all_text
        assert 'Phần Marketing Manager' in all_text and 'Câu trả lời ngắn khi thầy hỏi' in all_text
        assert 'THẦY 30' not in all_text
    print('Updated Manager section; only word/document.xml changed; original backup retained.')


if __name__ == '__main__':
    main()
