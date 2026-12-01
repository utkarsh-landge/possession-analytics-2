from pathlib import Path
import json,math,statistics,collections,hashlib
ROOT=Path(__file__).resolve().parent
DATA=ROOT/'public/data'
source=json.loads((DATA/'beta-source.json').read_text())
survey_source=json.loads((DATA/'beta-survey.json').read_text())
LEVELS=['Tutorial','Level_01','Level_02','Level_03','Level_03_Warehouse']
def unique(rows):
    seen=set();out=[]
    for row in rows:
        key=json.dumps(row,sort_keys=True)
        if key not in seen:out.append(row);seen.add(key)
    return out
s=unique([r for r in source['sessions'] if r.get('levelName') in LEVELS])
t=unique([r for r in source['timings'] if r.get('levelName') in LEVELS])
ids=collections.Counter(r['attemptId'] for r in t if r.get('attemptId'))
conflicts={k for k,v in ids.items() if v>1}
t=[r for r in t if r.get('attemptId') not in conflicts]
def numeric(n):return type(n) in [int,float] and math.isfinite(n)
p=[];invalid=0
for row in s:
    for item in row.get('possessions',[]):
        if item.get('enemyType') in ['Guard','Heavy'] and numeric(item.get('duration')) and item['duration']>=0 and isinstance(item.get('forcedEject'),bool):
            p.append(dict(item,levelName=row['levelName']))
        else:invalid+=1
b1=[]
for host in ['Guard','Heavy']:
    for forced in [False,True]:
        values=[r['duration'] for r in p if r['enemyType']==host and r['forcedEject']==forced]
        b1.append({'host':host,'ending':'Forced' if forced else 'Manual','mean':statistics.mean(values) if values else None,'n':len(values)})
b2=[];b3=[];b4=[]
def quantile(values,q):
    if not values:return None
    a=sorted(values);i=(len(a)-1)*q;lo=math.floor(i);hi=math.ceil(i);return a[lo]+(a[hi]-a[lo])*(i-lo)
for level in LEVELS:
    possessions=[r for r in p if r['levelName']==level]
    ts=[r for r in t if r.get('levelName')==level]
    forced=sum(r['forcedEject'] for r in possessions)
    b2.append({'level':level,'forced':forced,'possessions':len(possessions),'rate':100*forced/len(possessions) if possessions else None})
    b3.append({'level':level,'n':len(ts),'outcomes':dict(collections.Counter(r.get('outcome','Unknown') for r in ts))})
    times=[r['elapsedSeconds'] for r in ts if r.get('outcome')=='Completed' and numeric(r.get('elapsedSeconds')) and r['elapsedSeconds']>0]
    b4.append({'level':level,'n':len(times),'min':min(times) if times else None,'max':max(times) if times else None,'p25':quantile(times,.25),'median':quantile(times,.5),'p75':quantile(times,.75),'mean':statistics.mean(times) if times else None,'subsecond':sum(v<1 for v in times)})
responses=survey_source['responses'];keys=list(responses[0])
q1=next(k for k in keys if k.startswith('Before you'));q2=next(k for k in keys if k.startswith('Right after'));q3=next(k for k in keys if k.startswith('How did'))
counts=lambda key:collections.Counter(str(r.get(key,'')) for r in responses if r.get(key,''))
s1=[{'label':str(n),'count':counts(q1)[str(n)]} for n in range(1,6)]
s2=[{'label':name,'count':counts(q2)[raw]} for raw,name in [
 ('The body I just left attacked me','Old host attacked'),('I moved on without being attacked','No attack'),('A different enemy attacked me','Other enemy'),('I am not sure','Not sure')]]
c3=counts(q3)
s3=[{'label':'Planned around pickups','count':c3['It made me plan my route around the charge pickups']},{'label':'Explored for pickups','count':c3['It made me explore to find pickups']},{'label':'Did not notice limit','count':c3['I did not notice possessions were limited']}]
s3.append({'label':'Other','count':sum(c3.values())-sum(r['count'] for r in s3)})
def quote(row,needle,field=None):
    r=next(x for x in responses if x['source_csv_row']==row)
    for key,value in r.items():
        if field and not key.startswith(field):continue
        if isinstance(value,str) and needle.lower() in value.lower():
            start=value.lower().index(needle.lower());text=value[start:]
            first=text.split('. ')[0]
            if len(first.split())<=23:text=first.rstrip('.')+'.' if '. ' in text else first
            else:text=' '.join(text.split()[:23])
            return {'row':row,'timestamp':r['Timestamp'],'question':key,'quote':text,'excerpt':text not in value or len(value)>len(text)}
    raise ValueError(f'Missing exact survey evidence {row}: {needle}')
issues=[
 {'id':'I1','title':'First possession is hard to learn','description':'Players miss possession eligibility or the first ability while blocking cards hide the action.','significance':'Failure at the first encounter blocks access to every later puzzle.','charts':['B3','S1'],'analytics':'B3: Tutorial has 57 abandoned and 40 died outcomes in 155 attempts. S1: 20/50 clarity ratings are 1–3. These patterns support investigating onboarding; they do not prove its cause.','feedback':[quote(46,'I initially missed'),quote(33,'The Guard tutorial card')],
 'solutions':[{'id':'A','name':'Contextual, non-blocking practice','tradeoff':'Keep three rooms; put valid-action hints near the relevant object. Small scope; mastery gates still need work.'},{'id':'B','name':'Teach inside the first campaign route','tradeoff':'Avoid menu skipping with a protected first encounter; requires route restructuring.'}],
 'chosen':'A','implemented':'Non-blocking tutorial guide and possession-selector-matched E / approach / ability prompts.','reason':'Keeps enemies and targets visible while explaining the action at the moment it is useful.','commits':['8d8576c','0a8cb91'],'before':'tutorial-before.jpg','after':'tutorial-after.jpg','beforeLabel':'Before · Beta tutorial charge lesson','afterLabel':'After · Gold ready-to-possess prompt','visualLimit':'Actual gameplay captures of different lesson states, not a matched timing experiment.','remaining':'Exit mastery does not require every tracked skill; no measured human learning gain is claimed.','chronology':'Some survey comments follow the first guide changes and corroborate further tuning.'},
 {'id':'I2','title':'Body changes and expiry are easy to miss','description':'Players lose track of the controlled body, remaining possession time or recovery state.','significance':'An unexpected eject interrupts planning and can make nearby attacks feel unfair.','charts':['B1','B2','S2'],'analytics':'B1 separates short manual uses from longer forced endings. B2 varies by scene. S2: 25/50 report an old-host attack after ejecting; the question combines manual and forced eject.','feedback':[quote(55,'Getting kicked out'),quote(42,'making the possession')],
 'solutions':[{'id':'A','name':'Central status strip','tradeoff':'Distinct HP, timer and charge labels; adds HUD work and draws gaze away from the body.'},{'id':'B','name':'Body-centered identity and warnings','tradeoff':'Collar, transfer pulse, fixed rim and progressive blink; needs motion visibility checks.'}],
 'chosen':'B','implemented':'Removed the diamond; added a 0.55-second transfer pulse, fixed countdown rim and progressive warning from 65% time remaining.','reason':'Keeps warning and identity information where the player already watches the host.','commits':['3157656','104dabc','a90387d','0a8cb91'],'before':'body-before.png','after':'body-after.png','beforeLabel':'Before · overhead diamond, Hunted','afterLabel':'After · same room, body-centered identity','visualLimit':'Matched actual-scene stills show diamond removal. Use the linked native motion clip to inspect the blink.','motion':'blink-guard.gif','motionNote':'Native QA capture; enemies held still. First warning was measured at 3.27 → 6.47 seconds remaining on the same 10-second timer. Not a human survival result.','remaining':'S2 does not isolate damage inside the two-second shield. A survival improvement is not established.','chronology':'November 17 feedback corroborates earlier warning work; it is not credited as causing the earlier commit.'},
 {'id':'I3','title':'Puzzle actions and room changes are unclear','description':'Players cannot reliably read wall range, the affected gate, or room boundaries.','significance':'A correct host choice can still feel like failure when the result is hard to see.','charts':['B3','B4'],'analytics':'B3: Warehouse has 87 abandoned attempts out of 135. B4 shows variable and contaminated clear times. Survey descriptions identify the readability problem that timing alone cannot diagnose.','feedback':[quote(21,'I couldn’t tell'),quote(50,'The gray walls')],
 'solutions':[{'id':'A','name':'Brief target-to-door reveal','tradeoff':'Highlight the gate or show a camera reveal after a hit; explicit causality, but interrupts control.'},{'id':'B','name':'Persistent environment cues','tradeoff':'Clear gate handles, room boards, floor contrast and range cues; visible during ordinary traversal.'}],
 'chosen':'B','implemented':'Wooden gate faces/handles and room boards, disjoint floors, body shadows and solid sight-blocking cover. Existing targets and unlock rules remain.','reason':'Persistent cues improve readability during movement without taking control away from the player.','commits':['3157656','104dabc'],'before':'door-before.png','after':'door-after.png','beforeLabel':'Before · emblemmed sci-fi gate','afterLabel':'After · handles and room labels','visualLimit':'Matched actual-scene captures. Before already had sliding panels; images demonstrate presentation, not a new unlock mechanic.','remaining':'Still images cannot prove target-hit causality or reliable aiming. Do not count unverified aiming/hammer candidate work as completed.','chronology':'Later survey comments corroborate the earlier presentation work; source history establishes implementation.'},
 {'id':'I4','title':'Borrowed powers need more meaningful uses','description':'Repeated shoot / smash interactions and easy refill can weaken route decisions.','significance':'A larger map needs a new decision, not only more walking between familiar obstacles.','charts':['B2','S3'],'analytics':'S3: 18/51 did not notice the possession limit, while 29/51 planned or explored around pickups. B2 is below the initial 15% design hypothesis in four scene groups; that does not prove mastery.','feedback':[quote(38,"there wasn't"),quote(31,'such as passcode'),quote(30,'The shards keep')],
 'solutions':[{'id':'A','name':'Richer branches with existing hosts','tradeoff':'Vary host order, optional barriers and pickup detours; reuses learned controls.'},{'id':'B','name':'Engineer access / cipher / vault sequence','tradeoff':'Adds a distinct non-combat job and persistent mechanism decisions; increases teaching cost.'}],
 'chosen':'B','implemented':'Gold Split Vault: Engineer-only access and vault operation, recovered cipher, persistent bolts and alternate Guard/Heavy service access.','reason':'Introduces an interaction that cannot be replaced by shooting or smashing, while retaining older host roles.','commits':['6faf51d','c822d20','5b01094','1838ce2'],'before':'warehouse-beta.png','after':'vault-gold.jpg','beforeLabel':'Before · Beta Warehouse gameplay','afterLabel':'After · Gold Engineer vault interface','visualLimit':'Different stages demonstrate added mechanic scope. Before: supplied Beta GDD PDF p18, image X68. After: staged native UI capture, not a completed human run.','remaining':'Global charge scarcity and a compulsory protected Engineer lesson are not established as fixed.','chronology':'Engineer prototype began November 15. November 15–17 replies support later evaluation, not the origin of that prototype.'}
]
summary={'windowSessions':len(source['sessions']),'windowTimings':len(source['timings']),'retainedSessions':len(s),'retainedTimings':len(t),'typedPossessions':len(p),'invalidPossessions':invalid,'completedTimings':sum(r['n'] for r in b4),'subsecondCompleted':sum(r['subsecond'] for r in b4),'subsecondTimings':sum(numeric(r.get('elapsedSeconds')) and 0<=r['elapsedSeconds']<1 for r in t),'outcomes':dict(collections.Counter(r.get('outcome') for r in t)),'excludedSessionScenes':dict(collections.Counter(r['levelName'] for r in source['sessions'] if r.get('levelName') not in LEVELS)),'excludedTimingScenes':dict(collections.Counter(r['levelName'] for r in source['timings'] if r.get('levelName') not in LEVELS)),'conflictingAttemptIds':len(conflicts)}
out={'meta':{**source['meta'],'windowLabel':'10–17 November 2026 · PST','frozen':True,'implementationBaseline':'5285f07','gradeDisclaimer':'Content coverage is checked here; points are awarded by the course staff.'},'summary':summary,'graphs':{'B1':b1,'B2':b2,'B3':b3,'B4':b4,'S1':s1,'S2':s2,'S3':s3},'survey':{'raw':survey_source['meta']['rawResponses'],'excludedKnownTeamRows':survey_source['meta']['excludedKnownTeamRows'],'retained':len(responses),'sampleSizes':{'S1':sum(r['count'] for r in s1),'S2':sum(r['count'] for r in s2),'S3':sum(r['count'] for r in s3)}},'issues':issues}
assert (len(s),len(t),len(p),invalid)==(363,658,664,33)
assert summary['outcomes']=={'Completed':200,'Died':134,'Failed':9,'Abandoned':315}
assert [r['count'] for r in s1]==[3,6,11,16,14]
assert [r['count'] for r in s2]==[25,15,1,9]
assert [r['count'] for r in s3]==[16,13,18,4]
for issue in issues:
    for key in ['before','after']:
        assert (ROOT/'public/beta-assets'/issue[key]).is_file()
(DATA/'beta-review.json').write_text(json.dumps(out,separators=(',',':')))
print(json.dumps({'cohort':summary,'survey':out['survey'],'issues':len(issues),'graphs':len(out['graphs'])},indent=2))
