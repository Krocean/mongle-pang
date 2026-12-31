# 폰트 서브셋 만들기 (개발용). 게임에 실제로 나오는 글자는 '첫 파일'에, 나머지 한글은 필요할 때만 받는 '둘째 파일'에 담는다.
#   pip install fonttools brotli
#   python3 tools/build-fonts.py <폰트 원본 폴더>
import sys, os, glob, re, subprocess
from fontTools import subset
from fontTools.ttLib import TTFont
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); src = sys.argv[1]; out = os.path.join(root, 'assets/fonts'); os.makedirs(out, exist_ok=True)
text = ''
for f in glob.glob(root + '/js/**/*.js', recursive=True) + [root + '/index.html', root + '/css/style.css']:
    if os.path.exists(f): text += open(f, encoding='utf-8').read()
used = {c for c in text if ord(c) > 0x7e}
ascii_ = {chr(c) for c in range(0x20, 0x7f)}
ks = set()
for hi in range(0xB0, 0xC9):
    for lo in range(0xA1, 0xFF): ks.add(bytes([hi, lo]).decode('euc-kr'))
jamo = {chr(c) for c in range(0x3131, 0x3164)}
every = {chr(c) for c in range(0xAC00, 0xD7A4)}
def ranges(cs):
    c = sorted(ord(x) for x in cs); o = []; i = 0
    while i < len(c):
        j = i
        while j + 1 < len(c) and c[j + 1] == c[j] + 1: j += 1
        o.append('U+%X' % c[i] if i == j else 'U+%X-%X' % (c[i], c[j])); i = j + 1
    return ','.join(o)
def cut(path, name, chars):
    opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['kern', 'liga', 'ccmp', 'palt'] ; opt.name_IDs = [0, 1, 2, 13, 14]; opt.notdef_outline = True; opt.desubroutinize = True
    font = subset.load_font(path, opt); have = set(map(chr, font.getBestCmap())); chars = chars & have
    s = subset.Subsetter(opt); s.populate(unicodes=[ord(c) for c in chars]); s.subset(font); p = os.path.join(out, name + '.woff2'); subset.save_font(font, p, opt); print(name, len(chars), os.path.getsize(p)); return chars
css = '/* tools/build-fonts.py 가 만든 파일. 모두 OFL 라이선스 폰트 */\n'
for fam, file, weight, more in [('Bagel Fat One', 'bagel.woff2', 400, ks), ('NSR', 'nsr-b.woff2', 700, every), ('NSR', 'nsr-eb.woff2', 800, ks), ('Gaegu', 'gaegu.woff2', 700, every)]:
    key = file.split('.')[0]; a = cut(os.path.join(src, file), key + '-1', used | ascii_ | jamo); b = cut(os.path.join(src, file), key + '-2', more - used)
    for n, cs in (('1', a), ('2', b)): css += "@font-face{font-family:'%s';font-weight:%d;font-display:swap;src:url(../assets/fonts/%s-%s.woff2) format('woff2');unicode-range:%s}\n" % (fam, weight, key, n, ranges(cs))
open(os.path.join(root, 'css/fonts.css'), 'w', encoding='utf-8').write(css); print('fonts.css', len(css))
