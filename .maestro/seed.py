"""Creates test accounts and data through the dev-auth API, much faster than through the screens.

Usage: seed.py BASE_URL pair|lesson|invite|request|shots|gym|gymclass|gymfull|gympack|gymseries|nutrition. Prints NAME=value lines that run.sh passes to Maestro.
"""
import datetime
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

BASE, KIND = sys.argv[1], sys.argv[2]
PRIVACY_VERSION = '2026-12-31'  # src/lib/privacy.ts


def call(email, method, path, body=None):
    req = urllib.request.Request(
        BASE + path,
        method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={'Authorization': f'Bearer dev:{email}', 'Content-Type': 'application/json'},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            text = res.read()
    except urllib.error.HTTPError as e:
        sys.exit(f'seed: {method} {path} -> {e.code} {e.read().decode()[:300]}')
    return json.loads(text) if text else None


def account(email, name, trainer):
    call(email, 'GET', '/api/me')
    call(email, 'PATCH', '/api/me', {'displayName': name, 'isTrainer': trainer})
    call(email, 'POST', '/api/me/privacy-consent', {'version': PRIVACY_VERSION})


def create_gym(org, gym, manager):
    """Organizations are opened by the platform owner: run the server's own script on the throwaway database."""
    server = os.environ.get('SERVER_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../java/pt-server')
    with open(os.path.join(server, 'scripts/create-gym.sql'), 'rb') as script:
        res = subprocess.run(['docker', 'exec', '-i', 'fitle-smoke-db', 'psql', '-q', '-U', 'postgres',
                              '-v', f'org={org}', '-v', f'gym={gym}', '-v', f'manager={manager}'],
                             stdin=script, capture_output=True)
    if res.returncode or b'HATA' in res.stdout:
        sys.exit(f'seed: create-gym.sql -> {res.stdout.decode()} {res.stderr.decode()}')


run = int(time.time() * 1000)
if KIND == 'shots':
    # Made-up people for the store screenshots. Lessons are created for tomorrow; sql/shots-today.sql moves them.
    trainer = 'deniz@ornek.com'
    account(trainer, 'Deniz Yılmaz', True)
    exercises = call(trainer, 'GET', '/api/exercises')
    wanted = ['Incline Bench Press', 'Lat Pulldown', 'Squat']
    picked = [next((e for e in exercises if w.lower() in e['name'].lower()), exercises[i]) for i, w in enumerate(wanted)]
    program = call(trainer, 'POST', '/api/programs', {'name': 'Tüm Vücut', 'days': [{'name': 'Gün 1', 'exercises': [
        {'exerciseId': e['id'], 'sets': 3, 'targetReps': 10} for e in picked]}]})
    now = datetime.datetime.now().astimezone()
    tomorrow = (now + datetime.timedelta(days=1)).replace(minute=0, second=0, microsecond=0)
    for i, (name, hour) in enumerate([('Ece Kaya', now.hour), ('Mert Demir', 9), ('Selin Arslan', 19)]):
        email = name.split()[0].lower() + '@ornek.com'
        account(email, name, False)
        code = call(trainer, 'POST', '/api/invites')['code']
        rel = call(email, 'POST', '/api/invites/accept', {'code': code})['id']
        call(trainer, 'PUT', f'/api/relationships/{rel}/program', {'programId': program['id']})
        call(trainer, 'POST', f'/api/relationships/{rel}/packages', {'credits': 12, 'price': 6000, 'paid': True})
        lesson = call(trainer, 'POST', '/api/sessions',
                      {'relationshipId': rel, 'startsAt': tomorrow.replace(hour=hour).isoformat()})[0]
        call(email, 'POST', f"/api/sessions/{lesson['id']}/respond", {'accept': True})
        if i == 0:
            call(trainer, 'PUT', f"/api/sessions/{lesson['id']}/workout", {'programDayId': program['days'][0]['id']})
            call(email, 'PATCH', '/api/me', {'healthDataConsent': True})
            call(email, 'POST', f'/api/relationships/{rel}/parq',
                 {'answers': {f'g{n}': False for n in range(1, 8)}, 'details': {}, 'declared': True})
            for days, kg, fat, waist in [(84, 68.4, 29.0, 79), (56, 66.9, 27.6, 77), (28, 65.7, 26.1, 75), (1, 64.8, 24.9, 73)]:
                call(trainer, 'POST', f'/api/relationships/{rel}/measurements', {
                    'measuredOn': (now.date() - datetime.timedelta(days=days)).isoformat(), 'weightKg': kg,
                    'bodyFatPct': fat, 'waistCm': waist, 'hipCm': waist + 22, 'heightCm': 168})
    print(f'TRAINER={trainer}')
    sys.exit()


trainer, student = f'hoca-{run}@test.local', f'ogrenci-{run}@test.local'
account(trainer, 'Test Hoca', True)
account(student, 'Test Ogrenci', False)
if KIND in ('gym', 'gymclass', 'gymfull', 'gympack', 'gymseries'):
    # A manager with one branch. The trainer and the student are not connected to each other.
    manager = f'yonetici-{run}@test.local'
    account(manager, 'Test Yonetici', False)
    create_gym(f'Test Kurum {run}', 'Merkez', manager)
    if KIND != 'gym':
        # Trainer and member are already in the branch: the flow is about the class itself.
        gym = call(manager, 'GET', '/api/gyms')[0]['id']
        staff = call(manager, 'POST', f'/api/gyms/{gym}/trainer-invites', {'otherGymIds': []})['code']
        call(trainer, 'POST', '/api/gyms/join', {'code': staff, 'phone': '0532 111 22 33'})
        member = call(manager, 'POST', f'/api/gyms/{gym}/student-code')['code']
        call(student, 'POST', '/api/gyms/join', {'code': member, 'phone': '0532 444 55 66'})
    tomorrow = (datetime.datetime.now().astimezone() + datetime.timedelta(days=1)).replace(
        hour=10, minute=0, second=0, microsecond=0)
    if KIND == 'gymfull':
        # A class for one person, already taken by another member.
        other = f'diger-{run}@test.local'
        account(other, 'Test Diger', False)
        call(other, 'POST', '/api/gyms/join', {'code': member, 'phone': '0532 777 88 99'})
        lesson = call(trainer, 'POST', f'/api/gyms/{gym}/classes',
                      {'title': 'Pilates', 'startsAt': tomorrow.isoformat(), 'capacity': 1})
        call(other, 'POST', f"/api/classes/{lesson['id']}/join")
    if KIND == 'gymseries':
        # A weekly class from tomorrow, four weeks; the member has joined the first two.
        call(trainer, 'POST', f'/api/gyms/{gym}/classes', {
            'title': 'Pilates', 'startsAt': tomorrow.isoformat(), 'capacity': 10,
            'repeat': {'weekdays': [tomorrow.isoweekday()],
                       'until': (tomorrow.date() + datetime.timedelta(days=21)).isoformat()}})
        utc = lambda t: t.astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        classes = call(student, 'GET', f'/api/classes?from={utc(tomorrow)}&to={utc(tomorrow + datetime.timedelta(days=13))}')
        for lesson in classes:
            call(student, 'POST', f"/api/classes/{lesson['id']}/join")
    if KIND == 'gympack':
        # The member is also the trainer's student, with one confirmed lesson and no package yet.
        code = call(trainer, 'POST', '/api/invites')['code']
        rel = call(student, 'POST', '/api/invites/accept', {'code': code})['id']
        lesson = call(trainer, 'POST', '/api/sessions', {'relationshipId': rel, 'startsAt': tomorrow.isoformat()})[0]
        call(student, 'POST', f"/api/sessions/{lesson['id']}/respond", {'accept': True})
    print(f'MANAGER={manager}\nTRAINER={trainer}\nSTUDENT={student}')
    sys.exit()
if KIND == 'nutrition':
    # Two students whose target was set by a trainer who no longer follows them, and whose weight then dropped:
    # one has a new following trainer (who is asked), the other has none (the student is asked).
    lone = f'tek-{run}@test.local'
    account(lone, 'Test Tek', False)
    newer = f'yeni-{run}@test.local'
    account(newer, 'Yeni Hoca', True)

    def connect(who, coach):
        invite = call(coach, 'POST', '/api/invites')['code']
        return call(who, 'POST', '/api/invites/accept', {'code': invite})['id']

    def follow(who, rel):
        call(who, 'PATCH', '/api/me', {'gender': 'male', 'birthDate': '1995-01-01', 'healthDataConsent': True})
        call(who, 'PUT', '/api/nutrition', {'goal': 'lose', 'activity': 'medium', 'healthRisk': False,
                                            'heightCm': 180, 'weightKg': 80, 'relationshipId': rel})

    old_rel = connect(student, trainer)
    follow(student, old_rel)
    call(trainer, 'PUT', f'/api/relationships/{old_rel}/nutrition/target', {'kcal': 2100, 'proteinG': 140})
    new_rel = connect(student, newer)
    call(student, 'PUT', '/api/nutrition/sharing', {'relationshipId': new_rel})
    call(student, 'POST', '/api/nutrition/weight', {'weightKg': 76})

    lone_rel = connect(lone, trainer)
    follow(lone, lone_rel)
    call(trainer, 'PUT', f'/api/relationships/{lone_rel}/nutrition/target', {'kcal': 2100, 'proteinG': 140})
    call(lone, 'POST', f'/api/relationships/{lone_rel}/end')
    call(lone, 'POST', '/api/nutrition/weight', {'weightKg': 76})
    print(f'TRAINER={newer}\nSTUDENT={lone}')
    sys.exit()
code = call(trainer, 'POST', '/api/invites')['code']
if KIND == 'invite':
    # Not connected yet: the flow accepts the code itself.
    print(f'TRAINER={trainer}\nSTUDENT={student}\nCODE={code}')
    sys.exit()
rel = call(student, 'POST', '/api/invites/accept', {'code': code})['id']

if KIND == 'request':
    # An unanswered request from the student, for tomorrow.
    start = (datetime.datetime.now().astimezone() + datetime.timedelta(days=1)).replace(
        hour=10, minute=0, second=0, microsecond=0)
    call(student, 'POST', '/api/sessions', {'relationshipId': rel, 'startsAt': start.isoformat()})

if KIND == 'lesson':
    # A confirmed lesson tomorrow with a ten-credit package and the program's first day attached.
    exercises = call(trainer, 'GET', '/api/exercises')
    exercise = next(e for e in exercises if e['name'] == 'Incline Bench Press')
    program = call(trainer, 'POST', '/api/programs', {
        'name': 'Test Program',
        'days': [{'name': 'Gün 1', 'exercises': [{'exerciseId': exercise['id'], 'sets': 3, 'targetReps': 10}]}],
    })
    call(trainer, 'PUT', f'/api/relationships/{rel}/program', {'programId': program['id']})
    call(trainer, 'POST', f'/api/relationships/{rel}/packages', {'credits': 10})
    start = (datetime.datetime.now().astimezone() + datetime.timedelta(days=1)).replace(
        hour=10, minute=0, second=0, microsecond=0)
    lesson = call(trainer, 'POST', '/api/sessions', {'relationshipId': rel, 'startsAt': start.isoformat()})[0]
    call(student, 'POST', f"/api/sessions/{lesson['id']}/respond", {'accept': True})
    call(trainer, 'PUT', f"/api/sessions/{lesson['id']}/workout", {'programDayId': program['days'][0]['id']})

print(f'TRAINER={trainer}')
print(f'STUDENT={student}')
