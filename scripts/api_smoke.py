#!/usr/bin/env python3
"""Manual live smoke, staged optional fixture refresh with capture provenance."""
import argparse
import concurrent.futures
import datetime
import json
import os
from pathlib import Path
import tempfile
import urllib.request
from api_validate import validate

ROOT = Path(__file__).resolve().parent.parent
KMB = 'https://data.etabus.gov.hk/v1/transport/kmb'
CTB = 'https://rt.data.gov.hk/v2/transport/citybus'
CHECKS = [
 ('kmb_route_list.json', KMB+'/route/', 'kmb-routes'),
 ('kmb_stop_list.json', KMB+'/stop', 'kmb-stops'),
 ('kmb_route_stop_1A_O.json', KMB+'/route-stop/1A/outbound/1', 'kmb-route-stops'),
 ('kmb_stop_eta.json', KMB+'/stop-eta/A3ADFCDF8487ADB9', 'kmb-eta'),
 ('ctb_route_list.json', CTB+'/route/CTB', 'ctb-routes'),
 ('ctb_route_stop.json', CTB+'/route-stop/CTB/1/outbound', 'ctb-route-stops'),
 ('ctb_stop_001027.json', CTB+'/stop/001027', 'ctb-stop'),
 ('ctb_eta.json', CTB+'/eta/CTB/001027/1', 'ctb-eta'),
 ('mtr_schedule_TML_TWW.json', 'https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=TML&sta=TWW', 'mtr'),
 ('mtr_lrt_600.json', 'https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=600&with_special=1', 'lrt'),
 ('gmb_route_list.json', 'https://data.etagmb.gov.hk/route', 'gmb-routes'),
 ('gmb_stop_eta.json', 'https://data.etagmb.gov.hk/eta/stop/20000010', 'gmb-eta'),
 ('mtr_bus_eta_K12.json', 'https://rt.data.gov.hk/v1/transport/mtr/bus/getSchedule', 'mtrbus-eta',
  {'method':'POST', 'body':{'language':'zh', 'routeName':'K12'}}),
]

def capture(check):
    name, url, kind, *request_options = check
    options = request_options[0] if request_options else {}
    body = json.dumps(options['body']).encode() if 'body' in options else None
    headers={'User-Agent':'hkbus-eta-smoke/1.0','Accept':'application/json'}
    if body is not None: headers['Content-Type']='application/json'
    request = urllib.request.Request(url, data=body, method=options.get('method','GET'), headers=headers)
    with urllib.request.urlopen(request, timeout=25) as response:
        if response.status != 200:
            raise ValueError('HTTP '+str(response.status))
        payload = json.load(response)
    outcome = validate(kind,payload)
    record = {'file':name, 'url':url, 'capturedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(), 'trimmed':False}
    if options: record['request'] = options
    return name, payload, outcome, record

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--save', action='store_true', help='replace checked fixtures only if all checks validate')
    args = parser.parse_args()
    results=[]; failures=0
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
        future_checks={executor.submit(capture,c):c for c in CHECKS}
        for future in concurrent.futures.as_completed(future_checks):
            name = future_checks[future][0]
            try:
                result = future.result(); results.append(result)
                print(f'OK {name}: {result[2]}')
            except Exception as error:
                failures += 1; print(f'FAIL {name}: {error}')
    print(f'PASS: {len(results)} FAIL: {failures}')
    if args.save and not failures:
        directory = ROOT/'fixtures'
        index_path = directory/'capture-index.json'
        index = {r['file']:r for r in json.loads(index_path.read_text())} if index_path.exists() else {}
        # Stage every validated response first. Each file replaces atomically; this is not a
        # production SQLite snapshot transaction. Re-run integrity tests after fixture refresh.
        with tempfile.TemporaryDirectory(prefix='.smoke-',dir=directory) as tmp:
            for name, payload, _, record in results:
                (Path(tmp)/name).write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
                index[name]=record
            (Path(tmp)/'capture-index.json').write_text(json.dumps(sorted(index.values(),key=lambda r:r['file']),indent=2)+'\n')
            for name, _, _, _ in results:
                os.replace(Path(tmp)/name,directory/name)
            os.replace(Path(tmp)/'capture-index.json',index_path)
        print('Saved validated fixtures; run npm test to check joins.')
    elif args.save:
        print('No fixtures changed because one or more checks failed.')
    return min(failures,1)

if __name__ == '__main__':
    raise SystemExit(main())
