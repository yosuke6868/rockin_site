"""Extract the driven centre lines from MLIT's N06-25_GML.zip (2025 snapshot)."""
from pathlib import Path
import json
import sys
import zipfile

with zipfile.ZipFile(sys.argv[1]) as source:
    features = json.loads(source.read('N06-25_GML/UTF-8/N06-25_HighwaySection.geojson'))['features']

ways = {}
for f in features:
    prop = f['properties']
    if prop['N06_003'] == 9999 and prop['N06_007'] in (
        '首都高速湾岸線', '首都高速11号台場線', '首都高速1号羽田線', '首都高速都心環状線',
    ):
        (line,) = f['geometry']['coordinates']
        ways[prop['N06_004'].removeprefix('EA02_')] = line

def join(*lines):
    merged = list(lines[0])
    for segment in lines[1:]:
        assert merged[-1] == segment[0], (merged[-1], segment[0])
        merged.extend(segment[1:])
    return merged

def slice_way(code, start=None, end=None):
    line = ways[code]
    lo = 0 if start is None else line.index(list(start))
    hi = len(line) if end is None else line.index(list(end)) + 1
    return line[lo:hi]

oi_minami = (139.755339, 35.595379)
ariake = (139.784062, 35.630984)
kasai = (139.850555, 35.646818)
shibaura = (139.757343, 35.646961)
shared = join(slice_way('186007', oi_minami), ways['186008'], slice_way('186009', end=ariake))
bay = join(slice_way('186009', start=ariake), ways['186010'], ways['186011'], slice_way('186012', end=kasai))
inner = join(ways['184001'], slice_way('174001', end=shibaura)[::-1],
             *[ways[f'17100{i}'] for i in range(5, 10)], *[ways[f'17100{i}'] for i in range(1, 5)])
landmarks = {
    'oi': (139.757254, 35.612738), 'rinkaifukutoshin': (139.772081, 35.624285),
    'ariake': ariake, 'shinonome': (139.79709, 35.638003), 'tatsumi': (139.812775, 35.64426),
    'shinkiba': (139.830714, 35.646968), 'arakawa': (139.837836, 35.647542), 'kasai': kasai,
    'daiba': (139.77499, 35.636344), 'rainbow': (139.768103, 35.635037),
    'rainbowWest': (139.759544, 35.637812), 'shibaura': shibaura,
    'hamazaki': (139.760171, 35.652605), 'ichinohashi': (139.737919, 35.65582),
    'tanimachi': (139.738477, 35.666628), 'miyakezaka': (139.745828, 35.679798),
    'takebashi': (139.757128, 35.69135), 'edobashi': (139.778736, 35.684078),
    'kyobashi': (139.772674, 35.674519), 'shiodome': (139.761967, 35.662323),
}
for p in landmarks.values():
    assert any(list(p) in a for a in (shared, bay, inner)), p

def compact(v):
    return json.dumps(v, ensure_ascii=False, separators=(',', ':'))

out = [
    '// 国土数値情報（高速道路時系列データ・2025年版、国土交通省）を加工して作成。',
    '// https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N06-2025.html',
    '// 2025年末時点の現況データ（CC BY 4.0）。座標は経度、緯度の順。',
    'export const SHUTO_COORDS={',
]
for name, line in [('shared', shared), ('bay', bay), ('inner', inner)]:
    out.extend([f' {name}:[', *['  '+','.join(compact(a) for a in line[i:i+6])+',' for i in range(0,len(line),6)], ' ],'])
out += ['};', 'export const ROAD_ANCHORS={', *[f' {k}:{compact(a)},' for k,a in landmarks.items()], '};', '']
Path(sys.argv[2] if len(sys.argv)>2 else 'bayshore-map.mjs').write_text('\n'.join(out),encoding='utf-8')
