#!/usr/bin/env python3
"""Structural smoke validation; app adapters will use Zod in T0.3/T0.5."""
import datetime as dt
import json
import math
import sys

class InvalidPayload(ValueError):
    pass

def require(ok, message):
    if not ok:
        raise InvalidPayload(message)

def obj(value):
    require(isinstance(value, dict), 'expected object')
    return value

def rows(value):
    require(isinstance(value, list), 'expected array')
    return value

def string(value):
    require(isinstance(value, str), 'expected string')

def integer(value):
    require(type(value) is int and value >= 0, 'expected nonnegative integer')

def decimal(value):
    require(isinstance(value, (str, int, float)) and not isinstance(value, bool), 'invalid coordinate')
    try:
        require(math.isfinite(float(value)), 'non-finite coordinate')
    except (ValueError, TypeError):
        raise InvalidPayload('invalid numeric string') from None

def timestamp(value, offset=True):
    string(value)
    try:
        parsed = dt.datetime.fromisoformat(value)
    except ValueError:
        raise InvalidPayload('invalid timestamp') from None
    require((parsed.tzinfo is not None) if offset else (parsed.tzinfo is None), 'unexpected timezone')
    if offset:
        require(parsed.utcoffset() == dt.timedelta(hours=8), 'expected HKT offset')

def names(row, prefix):
    for lang in ('tc', 'sc', 'en'):
        string(row[prefix + '_' + lang])

def wrapper(d):
    string(d['type']); string(d['version']); timestamp(d['generated_timestamp'])
    return d['data']

def validate(kind, value):
    """Return 'ok' or 'empty'; malformed/unknown error envelopes raise InvalidPayload."""
    try:
        d = obj(value)
        if kind == 'mtr':
            if d.get('status') == 0:
                require(d.get('resultCode') == 0 and obj(d.get('error')).get('errorCode') == 'NT-204', 'unknown MTR error')
                string(d['error']['errorMsg'])
                return 'empty'
            require(d.get('status') == 1, 'unknown MTR status')
            timestamp(d['sys_time'], False); timestamp(d['curr_time'], False)
            data = obj(d['data']); count = 0
            for station in data.values():
                obj(station); timestamp(station['curr_time'], False); timestamp(station['sys_time'], False)
                for direction in ('UP', 'DOWN'):
                    for train in rows(station.get(direction, [])):
                        obj(train)
                        for field in ('seq', 'dest', 'plat', 'ttnt', 'valid', 'source'):
                            string(train[field])
                        require(train['ttnt'].isdigit(), 'invalid ttnt')
                        timestamp(train['time'], False)
                        require(train['valid'] in ('Y', 'N'), 'invalid validity')
                        count += train['valid'] == 'Y'
            return 'ok' if count else 'empty'
        if kind == 'lrt':
            require(d.get('status') == 1, 'LRT service failure/unknown status')
            timestamp(d['system_time'], False); count = 0
            for platform in rows(d['platform_list']):
                integer(platform['platform_id'])
                for train in rows(platform['route_list']):
                    obj(train)
                    for field in ('route_no', 'dest_en', 'dest_ch', 'time_en', 'time_ch', 'arrival_departure'):
                        string(train[field])
                    require(train['arrival_departure'] in ('A', 'D'), 'invalid arrival/departure')
                    for field in ('train_length', 'special', 'stop'):
                        integer(train[field])
                    count += 1
            return 'ok' if count else 'empty'
        if kind == 'mtrbus-eta':
            require(d.get('status') in ('0', '1'), 'unknown MTR bus status')
            string(d['routeName']); timestamp(d['routeStatusTime'].replace('/', '-').replace('/', '-'), False)
            require(d.get('footerRemarks') is None or isinstance(d.get('footerRemarks'), str), 'invalid footer remarks')
            count = 0
            for stop in rows(d['busStop']):
                obj(stop); string(stop['busStopId']); require(stop['isSuspended'] in ('0', '1'), 'invalid suspension flag')
                for bus in rows(stop['bus']):
                    obj(bus)
                    for field in ('arrivalTimeInSecond', 'arrivalTimeText', 'departureTimeInSecond', 'departureTimeText', 'lineRef'):
                        string(bus[field])
                    require(bus['arrivalTimeInSecond'].lstrip('-').isdigit() and bus['departureTimeInSecond'].lstrip('-').isdigit(), 'invalid seconds')
                    require(bus['lineRef'] != '' and bus['isScheduled'] in ('0', '1'), 'invalid bus service')
                    count += 1
            return 'ok' if count else 'empty'
        data = wrapper(d)
        if kind == 'gmb-routes':
            obj(data); timestamp(data['data_timestamp'])
            regions = obj(data['routes'])
            for region in ('HKI', 'KLN', 'NT'):
                for code in rows(regions[region]): string(code)
            return 'ok' if any(regions.values()) else 'empty'
        if kind == 'ctb-stop':
            obj(data); string(data['stop']); names(data, 'name')
            decimal(data['lat']); decimal(data['long']); timestamp(data['data_timestamp'])
            return 'ok'
        count = 0
        for row in rows(data):
            obj(row)
            if kind == 'kmb-routes':
                string(row['route']); require(row['bound'] in ('O','I'), 'invalid bound')
                require(isinstance(row['service_type'],str) and row['service_type'].isdigit(), 'invalid service type')
                names(row,'orig'); names(row,'dest')
            elif kind == 'ctb-routes':
                require(row['co'] == 'CTB', 'invalid operator'); string(row['route'])
                
                for prefix in ('orig','dest'):
                    string(row[prefix+'_tc']); string(row[prefix+'_en'])
                    if prefix+'_sc' in row: string(row[prefix+'_sc'])
                timestamp(row['data_timestamp'])
            elif kind == 'kmb-stops':
                string(row['stop']); names(row,'name'); decimal(row['lat']); decimal(row['long'])
            elif kind in ('kmb-route-stops','ctb-route-stops'):
                string(row['route']); string(row['stop'])
                if kind.startswith('kmb'):
                    require(row['bound'] in ('O','I'), 'invalid bound')
                    require(isinstance(row['seq'],str) and row['seq'].isdigit(), 'invalid seq')
                    require(isinstance(row['service_type'],str) and row['service_type'].isdigit(), 'invalid service type')
                else:
                    require(row['co']=='CTB' and row['dir'] in ('O','I'), 'invalid CTB identity')
                    integer(row['seq']); timestamp(row['data_timestamp'])
            elif kind in ('kmb-eta','ctb-eta'):
                require(row['co'] == ('KMB' if kind=='kmb-eta' else 'CTB'), 'invalid operator')
                string(row['route']); require(row['dir'] in ('O','I'), 'invalid dir')
                integer(row['seq']); integer(row['eta_seq']); names(row,'dest'); names(row,'rmk')
                if row['eta'] is not None: timestamp(row['eta'])
                timestamp(row['data_timestamp'])
                if kind=='kmb-eta': integer(row['service_type'])
                else: string(row['stop'])
            elif kind == 'gmb-eta':
                for field in ('route_id','route_seq','stop_seq'): integer(row[field])
                require(type(row['enabled']) is bool, 'invalid enabled')
                if row['enabled']:
                    for arrival in rows(row['eta']):
                        integer(arrival['eta_seq']); require(type(arrival['diff']) is int, 'invalid diff')
                        timestamp(arrival['timestamp'])
                        for lang in ('tc','sc','en'):
                            if arrival['remarks_'+lang] is not None: string(arrival['remarks_'+lang])
                        count += 1
                else:
                    names(row,'description')
                continue
            else:
                raise InvalidPayload('unknown validation kind: '+kind)
            count += 1
        return 'ok' if count else 'empty'
    except (KeyError, TypeError, ValueError) as e:
        raise InvalidPayload(str(e)) from None

if __name__ == '__main__':
    try:
        print(validate(sys.argv[1], json.load(sys.stdin)))
    except (InvalidPayload, json.JSONDecodeError, IndexError) as e:
        print('invalid: '+str(e), file=sys.stderr)
        sys.exit(1)
