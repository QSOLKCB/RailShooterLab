"""Drive both campaigns from public observations with a Python standard library client."""
from contextlib import contextmanager
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
FORMAT = 'railshooterlab.agent/1'


@contextmanager
def connect():
    with subprocess.Popen(['bun', 'tools/workbench.js'], cwd=ROOT, text=True, encoding='utf-8',
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE) as child:
        def send(op, *, expect_error=None, **fields):
            request = dict(format=FORMAT, op=op, **fields)
            child.stdin.write(json.dumps(request, allow_nan=False) + '\n')
            child.stdin.flush()
            response = json.loads(child.stdout.readline())
            if response['format'] != FORMAT or response['op'] != op:
                raise ValueError('Unrecognised response')
            if not response['ok'] and response['error']['code'] == expect_error:
                return response['error']
            if not response['ok'] or expect_error:
                raise ValueError(response)
            return response['result']

        try:
            yield send
        finally:
            child.stdin.close()
            if child.wait(timeout=10):
                raise RuntimeError('Workbench process failed')


def play(send, game):
    config = dict(game=game)
    state = send('start', config=config)['state']
    rejected = send('advance', tick=0, input={'slot': 4}, expect_error='input')
    if state != send('observe')['state']:
        raise ValueError('Rejected input changed the simulation')

    # Select targets independently, before requesting a reference tape.
    focus = None
    first = None
    while not state['outcome']:
        targets = [t for t in state['targets'] if t['vulnerable'] and not t['neutral'] and t['y'] < 515]
        target = next((t for t in targets if t['id'] == focus), None)
        if target is None:
            target = min(targets, key=lambda t: t['x'], default=None)
        focus = target and target['id']
        command = dict(x=640, y=280, dx=0, dy=0, fire=False, guard=False, reload=False, bomb=False)
        if target:
            y = target['y'] - target['r'] * .82 if target['kind'] == 'R' else target['y']
            command.update(x=target['x'], y=y, fire=True)
            if first is None:
                first = dict(tick=state['tick'], input=command)
        state = send('advance', tick=state['tick'], count=24, input=command)['state']

    result = send('finish')
    reference = send('pilot', config=config)
    if result != reference or first != result['firstAction']:
        raise ValueError(f'{game} disagrees with fixed policy')
    run = result['run']
    report = send('inspect', run=run, ticks=[run['ticks'], first['tick'], first['tick']+1, 0])
    _, before, after, initial = report['samples']
    if before['next'] != first['input'] or after['previous'] != first['input'] or initial['previous'] is not None:
        raise ValueError('Replay sample indexed incorrectly')
    if report['summary'] != {key: value for key, value in run.items() if key != 'inputs'}:
        raise ValueError('Replay summary differs')
    return dict(game=game, rejected=rejected, firstAction=first, summary=report['summary'])


if __name__ == '__main__':
    with connect() as send:
        for game in ['pier', 'star']:
            print(json.dumps(play(send, game), separators=(',', ':')))
