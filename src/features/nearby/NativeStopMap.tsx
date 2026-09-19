import { useEffect, useRef } from 'react';
import { Camera, Map, GeoJSONSource, Layer, Images, TransformRequestManager, type CameraRef, type GeoJSONSourceRef } from '@maplibre/maplibre-react-native';
import { stopGeoJSON } from '../../data/repositories/demoMapStops';
import { color } from '../../ui/tokens/color';
import { mapStyle } from './mapStyle';
import type { StopMapProps } from './StopMap.types';
// Identify native tile requests; default client cache honours provider cache headers.
TransformRequestManager.addHeader({ id: 'hktransit-user-agent', match: '^https://tile\\.openstreetmap\\.org/', name: 'User-Agent', value: 'HKTransitETA/0.1 (+https://netguru.net.nz)' });
export function NativeStopMap(props: StopMapProps) {
  const initialCamera = useRef(props.camera);
  const camera = useRef<CameraRef>(null); const source = useRef<GeoJSONSourceRef>(null);
  const { longitude, latitude, zoom, revision } = props.camera; const hasRouteBounds = !!props.routeBounds;
  useEffect(() => { if (hasRouteBounds && longitude === initialCamera.current.longitude && latitude === initialCamera.current.latitude && zoom === initialCamera.current.zoom && revision === initialCamera.current.revision) return; camera.current?.jumpTo({ center: [longitude, latitude], zoom }); }, [longitude, latitude, zoom, revision, hasRouteBounds]);
  return <Map style={{ flex: 1 }} mapStyle={mapStyle} dragPan touchZoom onDidFinishLoadingMap={props.onReady} onDidFailLoadingMap={props.onError} onRegionDidChange={event => {
    const [west, south, east, north] = event.nativeEvent.bounds; props.onBounds({ west, south, east, north });
  }}>
    <Images images={{ 'stop-pin': require('../../../assets/stop-pin.png') }} />
    <Camera ref={camera} initialViewState={props.routeBounds ? { bounds: props.routeBounds, padding: { top: 40, bottom: 40, left: 40, right: 40 } } : { center: [props.camera.longitude, props.camera.latitude], zoom: props.camera.zoom }} />
    <GeoJSONSource id="stops" ref={source} data={props.data ?? stopGeoJSON} cluster={props.cluster ?? !props.data} clusterRadius={44} clusterMaxZoom={15} onPress={async event => {
      const feature = event.nativeEvent.features[0]; const id: unknown = feature?.properties?.id; const clusterId: unknown = feature?.properties?.cluster_id;
      if (typeof id === 'string') props.onSelect(id);
      else if (typeof clusterId === 'number' && feature.geometry.type === 'Point') {
        try { const zoom = await source.current?.getClusterExpansionZoom(clusterId); if (zoom !== undefined) camera.current?.jumpTo({ center: [feature.geometry.coordinates[0], feature.geometry.coordinates[1]], zoom }); } catch { props.onError(); }
      }
    }}>
      <Layer id="clusters" type="circle" filter={['has', 'point_count']} paint={{ 'circle-color': color.surface, 'circle-radius': 18, 'circle-stroke-width': 2, 'circle-stroke-color': color.accent }} />
      <Layer id="stops" type="symbol" filter={['!', ['has', 'point_count']]} layout={{ 'icon-image': 'stop-pin', 'icon-allow-overlap': true }} />
      <Layer id="selected-stop" type="circle" filter={['==', ['get', 'id'], props.selectedId ?? '']} paint={{ 'circle-radius': 19, 'circle-opacity': 0, 'circle-stroke-color': color.accent, 'circle-stroke-width': 4 }} />
    </GeoJSONSource>
  </Map>;
}
