"""Build the offline Shuto atlas from MLIT's end-of-2025 road snapshot."""

from collections import defaultdict
from pathlib import Path
import json
import sys
import zipfile

with zipfile.ZipFile(sys.argv[1]) as source:
    def features(name):
        return json.loads(source.read(f'N06-25_GML/UTF-8/N06-25_{name}.geojson'))['features']

    sections, joints = features('HighwaySection'), features('Joint')


def quant(pt):
    return tuple(round(v * 1_000_000) for v in pt)


ways = defaultdict(list)
for f in sections:
    p = f['properties']
    if p['N06_003'] == 9999 and ('首都高速' in p['N06_007'] or p['N06_007'] == '高速横浜環状北西線'):
        ways[p['N06_004'].removeprefix('EA02_')].extend(
            [quant(pt) for pt in part] for part in f['geometry']['coordinates']
        )
# Separate slips of the same official section are not part of the signed mainline.
lines = {k: max(v, key=len) for k, v in ways.items()}
names = {
    quant(f['geometry']['coordinates']): f['properties']['N06_018']
    for f in joints if f['properties']['N06_014'] == 9999 and f['properties']['N06_018']
}


def join(*parts):
    v = list(parts[0])
    for p in parts[1:]:
        if v[-1] != p[0]:
            raise ValueError(f'Unconnected mainline: {v[-1]} / {p[0]}')
        v.extend(p[1:])
    return v


def seq(*ids):
    return join(*[lines[k[1:]][::-1] if k.startswith('-') else lines[k] for k in ids])


def numbered(prefix, first, last, reverse_each=False):
    step = 1 if last >= first else -1
    return seq(*[('-' if reverse_each else '') + f'{prefix}{i:03}' for i in range(first, last + step, step)])


def sub(v, a, b):
    return v[v.index(quant(a)):v.index(quant(b)) + 1]


bay = join(numbered('186', 1, 12), lines['186013'][::-1])
# Split the two official B sections inside the Tama River tunnel, near the prefectural line.
border = quant((139.795391, 35.533486))
b = bay.index(border)
c2_overlap = sub(lines['178004'], (139.708493, 35.750791), (139.706806, 35.741182))[::-1]
c2 = join(seq('-172010', '-172001', '-172002'), c2_overlap, numbered('172', 3, 9, True))

routes = [
    ('c1', 'C1', '都心環状線', 'tokyo', numbered('171', 5, 9) + numbered('171', 1, 4)[1:], '浜崎橋JCT', '浜崎橋JCT', 'canyon'),
    ('c2', 'C2', '中央環状線', 'tokyo', c2, '大井JCT', '葛西JCT', 'city'),
    ('ueno', '1', '上野線', 'tokyo', numbered('173', 1, 3, True), '江戸橋JCT', '入谷', 'canyon'),
    ('haneda', '1', '羽田線', 'tokyo', numbered('174', 1, 4), '浜崎橋JCT', '羽田', 'city'),
    ('meguro', '2', '目黒線', 'tokyo', seq('175001'), '一ノ橋JCT', '戸越', 'canyon'),
    ('shibuya', '3', '渋谷線', 'tokyo', seq('-176001', '-176002', '-176003'), '谷町JCT', '用賀', 'canyon'),
    ('shinjuku', '4', '新宿線', 'tokyo', numbered('177', 1, 3, True), '三宅坂JCT', '高井戸', 'canyon'),
    ('ikebukuro', '5', '池袋線', 'tokyo', seq('-178001', '-178002', '-178003', '-178004', '-178005', '-178006'), '竹橋JCT', '美女木JCT', 'city'),
    ('mukojima', '6', '向島線', 'tokyo', seq('-179001', '-179002'), '江戸橋JCT', '堀切JCT', 'city'),
    ('misato', '6', '三郷線', 'tokyo', seq('180001'), '小菅JCT', '三郷JCT', 'open'),
    ('komatsugawa', '7', '小松川線', 'tokyo', seq('-181001'), '両国JCT', '谷河内', 'city'),
    ('fukagawa', '9', '深川線', 'tokyo', seq('-182001'), '箱崎JCT', '辰巳JCT', 'city'),
    ('harumi', '10', '晴海線', 'tokyo', seq('-183001', '-183002'), '東雲JCT', '晴海', 'east'),
    ('daiba', '11', '台場線', 'tokyo', seq('184001'), '有明JCT', '芝浦JCT', 'city'),
    ('bay-east', 'B', '湾岸線・東京／千葉', 'tokyo', bay[b:], '都県境', '高谷JCT', 'east'),
    ('bay-spur', 'B', '湾岸分岐線', 'tokyo', seq('186014'), '昭和島JCT', '東海JCT', 'east'),
    ('yaesu', 'Y', '八重洲線（記録走行）', 'archive', seq('-185001'), '神田橋JCT', '西銀座JCT', 'tunnel'),
    ('bay-west', 'B', '湾岸線・神奈川', 'yokohama', bay[:b + 1], '並木', '都県境', 'east'),
    ('yokohane', 'K1', '横羽線', 'yokohama', numbered('187', 1, 5), '羽田', '石川町JCT', 'city'),
    ('mitsuzawa', 'K2', '三ツ沢線', 'yokohama', seq('-188001', '-188002'), '金港JCT', '三ツ沢', 'city'),
    ('kariba', 'K3', '狩場線', 'yokohama', numbered('189', 1, 5, True), '本牧JCT', '狩場', 'city'),
    ('daikoku', 'K5', '大黒線', 'yokohama', seq('190001'), '大黒JCT', '生麦JCT', 'east'),
    ('kawasaki', 'K6', '川崎線', 'yokohama', seq('191001', '191002'), '川崎浮島JCT', '大師JCT', 'east'),
    ('k7-north', 'K7', '横浜北線', 'yokohama', seq('-347001'), '生麦JCT', '横浜港北JCT', 'city'),
    ('k7-northwest', 'K7', '横浜北西線', 'yokohama', seq('373001'), '横浜港北JCT', '横浜青葉JCT', 'open'),
    ('kawaguchi', 'S1', '川口線', 'saitama', seq('193001'), '江北JCT', '川口JCT', 'open'),
    ('shintoshin', 'S2', '埼玉新都心線', 'saitama', seq('194001', '194002'), '与野', 'さいたま見沼', 'city'),
    ('omiya', 'S5', '埼玉大宮線', 'saitama', seq('195001'), '美女木JCT', '与野', 'open'),
]
expected = {key for key in ways if key not in {'171010', '174005'}}
assert expected == {k for k in expected if any(lines[k][0] in r[4] and lines[k][-1] in r[4] for r in routes) or k == '186005'}

alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

def encode(points):
    # Signed microdegree deltas, base-32 varints. Decode lazily in the client.
    result = ''
    last = (139_500_000, 35_600_000)
    for point in points:
        for raw in [point[i] - last[i] for i in range(2)]:
            n = raw * 2 if raw >= 0 else -raw * 2 - 1
            while n >= 32:
                result += alphabet[(n & 31) | 32]
                n >>= 5
            result += alphabet[n]
        last = point
    return result


def label(s):
    return {'大黒ふ頭/大黒JCT': '大黒JCT', '浮島/川崎浮島JCT': '川崎浮島JCT',
            '大師JCT/IC': '大師JCT', '三郷JCT/IC': '三郷JCT'}.get(s, s)


def intervals(route_id, v):
    # Index-aligned scenic ranges. Portal positions and profiles are illustrative.
    i = v.index
    def start(section, idx):
        return i(lines[section][idx])
    out = []
    def add(a, b, kind, name='', height=0):
        if a != b:
            out.append([min(a, b), max(a, b), kind, name, height])
    match route_id:
        case 'c2':
            add(start('172010', 57), start('172002', 2), 'tunnel', '山手トンネル', -48)
        case 'bay-east':
            add(0, start('186005', 97), 'tunnel', '多摩川トンネル', -18)
            add(start('186008', 0), start('186008', -1), 'tunnel', '東京港トンネル', -15)
        case 'bay-west':
            add(start('186004', 21), start('186004', 26), 'bridge', '横浜ベイブリッジ', 53)
            add(start('186005', 14), start('186005', 19), 'bridge', '鶴見つばさ橋', 38)
            add(start('186005', 58), start('186005', 75), 'tunnel', '川崎航路トンネル', -18)
            add(start('186005', 80), len(v)-1, 'tunnel', '多摩川トンネル', -18)
        case 'daiba':
            add(v.index(quant((139.768103, 35.635037))), v.index(quant((139.759544, 35.637812))),
                'bridge', 'レインボーブリッジ', 42)
        case 'k7-north':
            add(start('347001', 16), start('347001', 57), 'tunnel', '横浜北トンネル', -22)
        case 'k7-northwest':
            add(start('373001', 5), start('373001', 31), 'tunnel', '横浜北西トンネル', -26)
        case 'kawasaki':
            add(start('191001', 12), len(v)-2, 'tunnel', '川崎線地下区間', -18)
        case 'shintoshin':
            add(start('194001', 15), start('194002', 7), 'tunnel', '新都心トンネル', -12)
    return out


records = []
for key, code, title, area, v, first, last, kind in routes:
    stops = [[idx, label(names[p])] for idx, p in enumerate(v)
             if idx not in (0, len(v) - 1) and p in names]
    records.append([key, code, title, area, first, last, kind, encode(v), stops, intervals(key, v)])

out = [
    '// 国土数値情報（高速道路時系列データ・2025年版、国土交通省）を加工して作成。',
    '// https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N06-2025.html',
    '// 2025年末時点の現況データ（CC BY 4.0）。大橋JCTの立体ランプは別モデル。',
    'export const SHUTO_ATLAS=[',
]
out.extend(' '+json.dumps(r, ensure_ascii=False, separators=(',', ':'))+',' for r in records)
out += ['];', '']
Path(sys.argv[2] if len(sys.argv) > 2 else 'shuto-atlas.mjs').write_text('\n'.join(out), encoding='utf-8')
