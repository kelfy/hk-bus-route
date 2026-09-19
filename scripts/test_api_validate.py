import copy
import json
from pathlib import Path
import unittest
import tempfile
from unittest.mock import patch
import api_smoke
from api_validate import InvalidPayload, validate

ROOT=Path(__file__).resolve().parent.parent

def fixture(name):
    return json.loads((ROOT/'fixtures'/name).read_text())

class SmokeValidationTests(unittest.TestCase):
    def test_captured_responses(self):
        for kind,name in [('kmb-routes','kmb_route_list.json'),('kmb-stops','kmb_stop_list.json'),
          ('kmb-route-stops','kmb_route_stop_1A_O.json'),('kmb-eta','kmb_stop_eta.json'),
          ('ctb-routes','ctb_route_list.json'),('ctb-route-stops','ctb_route_stop.json'),
          ('ctb-stop','ctb_stop_001027.json'),('ctb-eta','ctb_eta.json'),
          ('mtr','mtr_schedule_TML_TWW.json'),('lrt','mtr_lrt_600.json'),
          ('gmb-routes','gmb_route_list.json'),('gmb-eta','gmb_stop_eta.json'),
          ('mtrbus-eta','mtr_bus_eta_K12.json')]:
            with self.subTest(kind=kind): self.assertIn(validate(kind,fixture(name)),('ok','empty'))

    def test_empty_object_and_http_200_error_are_not_success(self):
        for kind in ('kmb-eta','gmb-eta','mtr','lrt'):
            for payload in ({},{'error':'provider unavailable'}):
                with self.subTest(kind=kind,payload=payload), self.assertRaises(InvalidPayload):
                    validate(kind,payload)

    def test_null_eta_and_empty_services_are_normal(self):
        d=fixture('kmb_stop_eta.json'); d['data'][0]['eta']=None
        self.assertEqual(validate('kmb-eta',d),'ok')
        d['data']=[]; self.assertEqual(validate('kmb-eta',d),'empty')
        d=fixture('gmb_stop_eta.json')
        for row in d['data']: row['eta']=[]
        self.assertEqual(validate('gmb-eta',d),'empty')

    def test_unknown_error_status_is_rejected(self):
        d=fixture('mtr_schedule_TML_TWW.json'); d['status']=0
        with self.assertRaises(InvalidPayload): validate('mtr',d)
        d=fixture('mtr_lrt_600.json'); d['status']=0
        with self.assertRaises(InvalidPayload): validate('lrt',d)
        d=fixture('mtr_bus_eta_K12.json'); d['status']='unknown'
        with self.assertRaises(InvalidPayload): validate('mtrbus-eta',d)

    def test_mtr_bus_rejects_invalid_seconds_and_accepts_an_empty_service(self):
        d=fixture('mtr_bus_eta_K12.json'); d['busStop'][0]['bus'][0]['arrivalTimeInSecond']='soon'
        with self.assertRaises(InvalidPayload): validate('mtrbus-eta',d)
        d=fixture('mtr_bus_eta_K12.json'); d['busStop']=[]
        self.assertEqual(validate('mtrbus-eta',d),'empty')

    def test_mtr_bus_smoke_uses_the_required_post_body(self):
        response=unittest.mock.MagicMock(); response.status=200
        response.__enter__.return_value=response
        response.read.return_value=json.dumps(fixture('mtr_bus_eta_K12.json')).encode()
        with patch('urllib.request.urlopen',return_value=response) as opened:
            result=api_smoke.capture(next(check for check in api_smoke.CHECKS if check[2]=='mtrbus-eta'))
        request=opened.call_args.args[0]
        self.assertEqual(request.get_method(),'POST')
        self.assertEqual(json.loads(request.data),{'language':'zh','routeName':'K12'})
        self.assertEqual(result[3]['request']['body']['routeName'],'K12')

    def test_documented_mtr_empty_envelope(self):
        # Synthetic documented edge input, not a captured response.
        d={'resultCode':0,'status':0,'error':{'errorCode':'NT-204','errorMsg':'The contents are empty!'}}
        self.assertEqual(validate('mtr',d),'empty')
        d['error']['errorCode']='UNKNOWN'
        with self.assertRaises(InvalidPayload): validate('mtr',d)

    def test_gmb_uses_timestamp_not_invented_eta_field(self):
        d=fixture('gmb_stop_eta.json')
        row=next(row for row in d['data'] if row['eta'])['eta'][0]
        row['eta']=row.pop('timestamp')
        with self.assertRaises(InvalidPayload): validate('gmb-eta',d)

    def test_bad_coordinate_and_timestamp_fail(self):
        d=fixture('ctb_stop_001027.json'); d['data']['lat']={}
        with self.assertRaises(InvalidPayload): validate('ctb-stop',d)
        d=fixture('kmb_stop_eta.json'); d['data'][0]['eta']='yesterday'
        with self.assertRaises(InvalidPayload): validate('kmb-eta',d)

    def test_ctb_missing_simplified_names_are_allowed_but_tc_en_required(self):
        d=fixture('ctb_route_list.json')
        self.assertEqual(validate('ctb-routes',d),'ok')
        del d['data'][0]['orig_en']
        with self.assertRaises(InvalidPayload): validate('ctb-routes',d)

    def test_gmb_disabled_rows_need_reason(self):
        d=fixture('gmb_stop_eta.json'); d['data']=[copy.deepcopy(d['data'][0])]
        d['data'][0]={'route_id':1,'route_seq':1,'stop_seq':1,'enabled':False,
                     'description_tc':'暫停','description_sc':'暂停','description_en':'Suspended'}
        self.assertEqual(validate('gmb-eta',d),'empty')
        del d['data'][0]['description_tc']
        with self.assertRaises(InvalidPayload): validate('gmb-eta',d)

class SmokeSaveTests(unittest.TestCase):
    def test_failed_check_leaves_fixtures_untouched(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); directory=root/'fixtures'; directory.mkdir()
            original=directory/'sample.json'; original.write_text('original')
            with patch.object(api_smoke,'ROOT',root), patch.object(api_smoke,'CHECKS',[('sample.json','https://example.invalid','kmb-eta')]), patch.object(api_smoke,'capture',side_effect=ValueError('bad envelope')), patch('sys.argv',['api_smoke.py','--save']):
                self.assertEqual(api_smoke.main(),1)
            self.assertEqual(original.read_text(),'original')
            self.assertEqual(list(directory.iterdir()),[original])

    def test_successful_save_preserves_other_provenance(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); directory=root/'fixtures'; directory.mkdir()
            old={'file':'other.json','url':'https://example.invalid/old','capturedAt':'2026-09-17T00:00:00+00:00','trimmed':False}
            (directory/'capture-index.json').write_text(json.dumps([old]))
            payload=fixture('kmb_stop_eta.json')
            record={'file':'sample.json','url':'https://example.invalid/new','capturedAt':'2026-09-17T00:01:00+00:00','trimmed':False}
            result=('sample.json',payload,'ok',record)
            with patch.object(api_smoke,'ROOT',root), patch.object(api_smoke,'CHECKS',[('sample.json',record['url'],'kmb-eta')]), patch.object(api_smoke,'capture',return_value=result), patch('sys.argv',['api_smoke.py','--save']):
                self.assertEqual(api_smoke.main(),0)
            self.assertEqual(json.loads((directory/'sample.json').read_text()),payload)
            self.assertEqual(json.loads((directory/'capture-index.json').read_text()),[old,record])

if __name__=='__main__': unittest.main()
