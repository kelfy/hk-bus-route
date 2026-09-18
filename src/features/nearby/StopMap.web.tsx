import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import { type Map as MapInstance, type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { stopGeoJSON } from '../../data/repositories/demoMapStops';
import { color } from '../../ui/tokens/color';
import { mapStyle } from './mapStyle';
import type { StopMapProps } from './StopMap.types';
export function StopMap(props: StopMapProps) {
  const container = useRef<HTMLDivElement>(null); const instance = useRef<MapInstance | null>(null);
  const handlers = useRef(props);
  useEffect(() => { handlers.current = props; }, [props]);
  useEffect(() => {
    if (!container.current) return;
    maplibregl.setWorkerUrl(new URL('/maplibre/maplibre-gl-worker.mjs', window.location.href).href);
    let map: MapInstance;
    try { map = new maplibregl.Map({ container: container.current, style: mapStyle, center: [handlers.current.camera.longitude, handlers.current.camera.latitude], zoom: handlers.current.camera.zoom, minZoom: 9, maxZoom: 19, maxBounds: [[113.8, 22.1], [114.55, 22.65]], attributionControl: { compact: false }, locale: { 'NavigationControl.ZoomIn': handlers.current.zoomInLabel, 'NavigationControl.ZoomOut': handlers.current.zoomOutLabel, 'Map.Title': handlers.current.accessibilityLabel }, dragRotate: false, pitchWithRotate: false }); }
    catch { handlers.current.onError(); return; }
    instance.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    const report = () => { const bounds = map.getBounds(); handlers.current.onBounds({ west: bounds.getWest(), east: bounds.getEast(), south: bounds.getSouth(), north: bounds.getNorth() }); };
    map.on('error', () => handlers.current.onError());
    map.on('load', () => {
      // Our rounded-square pin, never operator signage or a brand icon.
      const canvas = document.createElement('canvas'); canvas.width = 56; canvas.height = 56;
      const ctx = canvas.getContext('2d');
      if (!ctx) { handlers.current.onError(); return; }
      ctx.fillStyle = color.surface; ctx.strokeStyle = color.accent; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(2, 2, 52, 52, 16); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color.textPrimary; ctx.fillRect(21, 16, 14, 18); ctx.fillRect(18, 34, 20, 4);
      map.addImage('stop-pin', ctx.getImageData(0, 0, 56, 56), { pixelRatio: 2 });
      map.addSource('stops', { type: 'geojson', data: handlers.current.data ?? stopGeoJSON, cluster: !handlers.current.data, clusterRadius: 44, clusterMaxZoom: 15 });
      // Cluster numbers are generated locally: no remote glyph/font dependency.
      map.on('styleimagemissing', event => {
        if (!event.id.startsWith('cluster-')) return;
        const count = event.id.slice(8);
        const image = document.createElement('canvas'); image.width = 88; image.height = 88;
        const context = image.getContext('2d'); if (!context) return;
        context.fillStyle = color.surface; context.strokeStyle = color.accent; context.lineWidth = 4;
        context.beginPath(); context.arc(44, 44, 38, 0, Math.PI * 2); context.fill(); context.stroke();
        context.fillStyle = color.textPrimary; context.font = 'bold 28px sans-serif'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(count, 44, 44, 64);
        if (!map.hasImage(event.id)) map.addImage(event.id, context.getImageData(0, 0, 88, 88), { pixelRatio: 2 });
      });
      map.addLayer({ id: 'clusters', type: 'symbol', source: 'stops', filter: ['has', 'point_count'], layout: { 'icon-image': ['concat', 'cluster-', ['to-string', ['get', 'point_count']]], 'icon-allow-overlap': true } });
      map.addLayer({ id: 'stops', type: 'symbol', source: 'stops', filter: ['!', ['has', 'point_count']], layout: { 'icon-image': 'stop-pin', 'icon-allow-overlap': true } });
      map.on('click', 'stops', event => { const id: unknown = event.features?.[0]?.properties?.id; if (typeof id === 'string') handlers.current.onSelect(id); });
      map.on('click', 'clusters', async event => {
        const feature = event.features?.[0]; const id: unknown = feature?.properties?.cluster_id;
        if (typeof id !== 'number' || feature?.geometry.type !== 'Point') return;
        try { const zoom = await (map.getSource('stops') as GeoJSONSource).getClusterExpansionZoom(id); map.jumpTo({ center: [feature.geometry.coordinates[0], feature.geometry.coordinates[1]], zoom }); } catch { handlers.current.onError(); }
      });
      for (const layer of ['stops', 'clusters']) {
        map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; });
      }
      map.addLayer({ id: 'selected-stop', type: 'circle', source: 'stops', filter: ['==', ['get', 'id'], handlers.current.selectedId ?? ''], paint: { 'circle-radius': 19, 'circle-opacity': 0, 'circle-stroke-color': color.accent, 'circle-stroke-width': 4 } });
      const bounds = handlers.current.routeBounds;
      if (bounds) map.fitBounds([[bounds[0], bounds[1]], [bounds[2], bounds[3]]], { padding: 40, maxZoom: 15, duration: 0 });
      report(); handlers.current.onReady();
    });
    map.on('moveend', report);

    const observer = new ResizeObserver(() => map.resize()); observer.observe(container.current);
    return () => { observer.disconnect(); instance.current = null; map.remove(); };
  }, []);
  const { longitude, latitude, zoom, revision } = props.camera;
  useEffect(() => { instance.current?.jumpTo({ center: [longitude, latitude], zoom }); }, [longitude, latitude, zoom, revision]);
  useEffect(() => { const source = instance.current?.getSource<GeoJSONSource>('stops'); source?.setData(props.data ?? stopGeoJSON); }, [props.data]);
  useEffect(() => { const map = instance.current; if (map?.getLayer('selected-stop')) map.setFilter('selected-stop', ['==', ['get', 'id'], props.selectedId ?? '']); }, [props.selectedId]);
  return <div ref={container} aria-label={props.accessibilityLabel} role="region" style={{ width: '100%', height: '100%', touchAction: 'none' }} />;
}
