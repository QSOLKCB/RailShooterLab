"""Compare trusted, committed trees offline. Never read a user's build/ or recordings."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
from statistics import mean
import subprocess
import sys
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[1]
RELEASE = '04d35d0040df13b5b9a322e530a56b60d766b1f9'
PREVIOUS = '8c9ec23f12a509a29abbf00b2772622dfba9db87'


def require(ok, label):
    if not ok:
        raise ValueError(label)


def archive(directory, revision):
    data = subprocess.check_output(['git', 'archive', revision], cwd=ROOT)
    dest = directory / revision
    with tarfile.open(fileobj=io.BytesIO(data)) as files:
        files.extractall(dest, filter='data')
    return dest


def bun(root, *args, **settings):
    env = {k: v for k, v in os.environ.items() if not k.startswith('RSL_')}
    return subprocess.check_output(['bun', *map(str, args)], cwd=root, env={**env, **settings})


def rows(output, length):
    result = [json.loads(line) for line in output.splitlines()]
    require(len(result) == length, f'Expected {length} rows, got {len(result)}')
    return result


def digest(data):
    return dict(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())


def package(root):
    bun(root, 'tools/build.js')
    html = root / 'build/RailShooterLab.html'
    first = html.read_bytes()
    html.unlink()
    bun(root/'build', '../tools/build.js')
    require(html.read_bytes() == first, 'Offline builds differ')
    return digest(first)


def fresh(rows):
    groups = {}
    for run in rows:
        key = (run['game'], run['mode'], run['weapon'], run['assist'])
        groups.setdefault(key, []).append(run)
    require(len(groups) == 48, 'Missing balance condition')
    result = []
    for (game, mode, weapon, assist), runs in groups.items():
        require([r['seed'] for r in runs] == list(range(7701, 7725)), 'Missing or duplicate seed')
        wins = [r for r in runs if r['cleared']]
        buyers = [r for r in runs if r['firstMod'] is not None]

        def avg(key, subset=runs):
            return round(mean(r[key] for r in subset), 2) if subset else None

        result.append(dict(game=game, mode=mode, weapon=weapon, assist=assist, wins=len(wins),
                           attempts=len(runs), clearSeconds=avg('seconds', wins), damage=avg('damage'),
                           score=avg('score'), shots=avg('shots'), hits=avg('hits'), reserves=avg('reserves'),
                           buyers=len(buyers), firstModTick=avg('firstMod', buyers),
                           fullyUpgraded=sum(r['fullMods'] is not None for r in runs)))
    return result


def qualify(directory, stress):
    head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    print('Testing git HEAD', head, 'in fresh directories', file=sys.stderr)
    current, previous, release = [archive(directory, rev) for rev in (head, PREVIOUS, RELEASE)]
    result = dict(format='railshooterlab.qualification/1', revision=head, previous=PREVIOUS, release=RELEASE,
                  bun=bun(current, '--version').decode().strip())
    result['packages'] = {name: package(root) for name, root in (
        ('release', release), ('previous', previous), ('current', current))}
    print('Testing recording compatibility', file=sys.stderr)
    result['replay'] = json.loads(bun(current, 'tests/compatibility.js', RSL_RELEASE=release, RSL_COMPARE=previous))
    print('Checking archived pilots and balance conditions', file=sys.stderr)
    result['matched'] = {}
    for script, count in [('qualification', 192), ('orders', 576), ('encounters', 36), ('pressure', 36), ('spacing', 30)]:
        path = f'tests/{script}.js'
        output = bun(current, path)
        rows(output, count)
        require(output == bun(previous, path), f'{script} disagrees with PR #13')
        result['matched'][script] = dict(rows=count, **digest(output))

    result['sweeps'] = {}
    for version in [4, 5, 6]:
        args = ('tests/balance.js', version, 24, 12)
        output = bun(current, *args)
        require(output == bun(previous, *args), f'Sweep {version} disagrees with PR #13')
        if version == 4:
            require(output == bun(release, *args), 'Standard sweep disagrees with v1.0.0')
        trials = rows(output, 6 if version == 6 else 12)
        result['sweeps'][version] = dict(wins=sum(w['wins'] for t in trials for w in t['results']),
                                        attempts=sum(t['count'] * len(t['results']) for t in trials),
                                        **digest(output))
    print('Checking individual agent summaries and independent seeds', file=sys.stderr)
    parity = rows(bun(current, 'tests/agent-parity.js', RSL_COMPARE=previous), 120)
    result['agentTrials'] = sum(t['verified'] for t in parity)
    require(result['agentTrials'] == 2880, 'Incomplete agent sweep')
    result['seeds'] = [7701, 7724]
    result['standard'] = fresh(rows(bun(current, 'tests/qualification.js', 24, 1000), 1152))
    result['stress'] = []
    if stress:
        for version, starts in [(4, [0, 3, 6]), (1, [1]), (5, [0, 3, 6]), (6, [0, 3])]:
            for start in starts:
                print('Stress', version, start, file=sys.stderr)
                output = bun(current, 'tests/stress.js', start, version)
                require(output.startswith(b'1,000 seeded'), 'Incomplete stress run')
                result['stress'].append(dict(version=version, start=start, cases=1000))
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--stress', action='store_true', help='also run all nine stress conditions')
    with tempfile.TemporaryDirectory() as temp:
        report = qualify(Path(temp), parser.parse_args().stress)
        print(json.dumps(report, indent=2))
