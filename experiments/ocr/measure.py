from pathlib import Path
from statistics import median
import re
import subprocess

root = Path(__file__).parent
target = root / 'target'
ocr = target / 'release' / 'justmark-ocr-probe.exe'
baseline = target / 'decode.exe'

def run(exe, name, *options):
    proc = subprocess.run([exe, *options, target / (name + '.png')], text=True, capture_output=True, check=True)
    return proc.stdout, proc.stderr

for exe in [baseline, ocr]:
    print(exe.name, exe.stat().st_size, 'bytes')
    for case in ['grid','screen']:
        samples = []
        for _ in range(5):
            _, log = run(exe, case)
            memory = re.findall(r'working=(\d+) peak=(\d+) private=(\d+)', log)
            elapsed = re.search(r'(?:total|decode) ([0-9.]+)ms', log) if exe == baseline else re.search(r'total ([0-9.]+)ms', log)
            samples.append([int(memory[0][0]), int(memory[-1][1]), int(memory[-1][0]), int(memory[-1][2]), round(float(elapsed[1]), 1)])
        print(case, 'idle, peak, released WS, released private (KiB), elapsed ms:', *map(median,zip(*samples)))

expected = (target / 'grid.tsv').read_text().splitlines()
cases = [('large',[]),('grid',[]),('small',[]),('small',['--2x']),('lanczos',[])]
if (target / 'canvas.png').exists():
    cases.append(('canvas', []))
for case, options in cases:
    actual = run(ocr, case, *options)[0].splitlines()
    cells = [line.split('\t') for line in actual]
    exact = sum(i < len(cells) and j < len(cells[i]) and cells[i][j] == value
                for i,row in enumerate(expected) for j,value in enumerate(row.split('\t')))
    print(case, options, exact, '/ 20 exact cells, dimensions correct:', len(cells)==5 and all(len(row)==4 for row in cells))
print('Text:',run(ocr,'text','--text')[0])
