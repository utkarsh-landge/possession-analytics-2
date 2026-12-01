from pathlib import Path
import json,zipfile
ROOT=Path(__file__).resolve().parent
PUBLIC=ROOT/'public'
d=json.loads((PUBLIC/'data/beta-review.json').read_text())
lines=['# Hypothesized Issues from Feedback (Gold)','', 'Analytics rubric companion: actual Beta-window graphs (6 points) and four issues with the required six-point structure (24 points). Content coverage is checked; course staff award points.','', '## Cohort','', 'November 10 00:00 PST to November 18 00:00 PST, end exclusive. 363 session summaries, 658 timing attempts and 664 typed ended possessions. Survey: 53 non-team responses; S1/S2/S3 n=50/50/51. Mixed builds and possible automation remain; no clean human-only or causal Gold improvement is claimed.','', '## Graphs','']
figures=[('B1-possession-duration.png','B1 — Ended-possession duration by host and ending'),('B2-forced-ejection.png','B2 — Forced flags / typed ended possessions'),('B3-attempt-outcomes.png','B3 — Actual timing outcomes, n=658'),('B4-completion-time.png','B4 — Positive completed times, n=200; 28 below 1 second'),('S1-S3-beta-survey.png','S1–S3 — Original Beta survey results; n=50/50/51')]
for file,caption in figures:lines += [f'![{caption}](beta-assets/{file})',caption,'']
for i in d['issues']:
    lines += ['## '+i['id']+' — '+i['title'],'','**Issue (0.5):** '+i['description'],'','**Significance (1):** '+i['significance'],'',f"![{i['beforeLabel']}](beta-assets/{i['before']})",i['beforeLabel'],'',f"![{i['afterLabel']}](beta-assets/{i['after']})",i['afterLabel'],'',i['visualLimit'],'','**Analytics + survey (2):** '+i['analytics'],'','Graph references: '+', '.join(i['charts'])+'.','']
    for q in i['feedback']:lines += ['> '+q['quote'],'','Original Beta CSV row '+str(q['row'])+' · '+q['timestamp']+' · '+q['question'],'']
    lines += ['**Two viable solutions (1):**','']
    for option in i['solutions']:lines += ['- **'+option['id']+'. '+option['name']+':** '+option['tradeoff']]
    lines += ['','**Implemented choice / reason (1.5):** '+i['chosen']+'. '+i['implemented']+' '+i['reason'],'','Merged source verified reachable at integration `5285f07`: '+', '.join('['+h+'](https://github.com/ruturaj-mohalkar-25/POSESSION/commit/'+h+')' for h in i['commits'])+'.','', '**Remaining check:** '+i['remaining'],'','**Chronology:** '+i['chronology'],'']
    if i.get('motion'):lines += [f"![Native staged warning](beta-assets/{i['motion']})",i['motionNote'],'']
lines += ['## Source audit','','405 sessions / 675 timings in the window before exclusions. Exclude 35 named cleanup/init sessions and Gold prototype 7 sessions / 17 timings. Keep subsecond records and raw legacy scenes; exclude 33 untyped possessions from B1/B2. Zero exact duplicates or conflicting attempt IDs detected. Do not substitute the live/history default >=1-second cohort for this fixed baseline.','', 'Beta Warehouse screenshot: supplied Beta GDD PDF page18, second image object68/X68, extracted unchanged. Body/door image pairs: original actual-scene reference captures from Docs/GoldPart1. Tutorial pair: actual gameplay, different lesson states. Gold vault panel: staged native UI capture. No gameplay screenshot is AI-generated.','', 'Sources: data/beta-source.json, data/beta-survey.json, data/beta-review.json. CSV header counts as row1; known internal row2 is excluded.']
lines += ['', '## Preparation note', '', 'AI assisted source organization, dashboard/code/chart implementation, calculation checks and review drafting. Values and quotes were checked against original records; gameplay screenshots are original captures.']
(PUBLIC/'Beta_Gold_Analytics_Review.md').write_text('\n'.join(lines)+'\n')
with zipfile.ZipFile(PUBLIC/'beta-evidence.zip','w',zipfile.ZIP_DEFLATED) as archive:
    for p in [PUBLIC/'Beta_Gold_Analytics_Review.md',*sorted((PUBLIC/'beta-assets').iterdir()),*sorted((PUBLIC/'data').glob('beta-*.json'))]:archive.write(p,p.relative_to(PUBLIC))
print('Rebuilt visual review and beta-evidence.zip')
