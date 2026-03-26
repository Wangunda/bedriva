import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Map as LeafletMap, LayerGroup } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { appFonts, theme } from '../constants/theme';
import { Coordinates, Place } from '../types';

type RouteMapProps = {
  points: Coordinates[];
  pickup: Place;
  destination: Place;
  movingPoint?: Coordinates;
  movingLabel?: string;
  height?: number;
};

export default function RouteMap({
  points,
  pickup,
  destination,
  movingPoint,
  movingLabel = 'Driver',
  height = 280,
}: RouteMapProps) {
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerGroupRef = useRef<LayerGroup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const signature = useMemo(
    () =>
      JSON.stringify({
        destination,
        movingLabel,
        movingPoint,
        pickup,
        points,
      }),
    [destination, movingLabel, movingPoint, pickup, points]
  );

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const L = await import('leaflet');

        if (!active || !mapElementRef.current) {
          return;
        }

        if (!mapRef.current) {
          mapRef.current = L.map(mapElementRef.current, {
            attributionControl: true,
            zoomControl: true,
          });

          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19,
          }).addTo(mapRef.current);

          layerGroupRef.current = L.layerGroup().addTo(mapRef.current);
        }

        const map = mapRef.current;
        const layerGroup = layerGroupRef.current;

        if (!map || !layerGroup) {
          return;
        }

        layerGroup.clearLayers();

        const routeLine = L.polyline(
          points.map((point) => [point.latitude, point.longitude]),
          {
            color: theme.colors.primary,
            opacity: 0.9,
            weight: 5,
          }
        ).addTo(layerGroup);

        L.circleMarker([pickup.coordinates.latitude, pickup.coordinates.longitude], {
          color: theme.colors.primaryDark,
          fillColor: '#FFFFFF',
          fillOpacity: 1,
          radius: 8,
          weight: 3,
        })
          .bindPopup(`<strong>Pickup</strong><br/>${pickup.name}`)
          .addTo(layerGroup);

        L.circleMarker([destination.coordinates.latitude, destination.coordinates.longitude], {
          color: theme.colors.accent,
          fillColor: '#FFFFFF',
          fillOpacity: 1,
          radius: 8,
          weight: 3,
        })
          .bindPopup(`<strong>Destination</strong><br/>${destination.name}`)
          .addTo(layerGroup);

        if (movingPoint) {
          L.circleMarker([movingPoint.latitude, movingPoint.longitude], {
            color: theme.colors.primary,
            fillColor: theme.colors.primary,
            fillOpacity: 0.95,
            radius: 7,
            weight: 2,
          })
            .bindPopup(`<strong>${movingLabel}</strong>`)
            .addTo(layerGroup);
        }

        const bounds = routeLine.getBounds();

        if (bounds.isValid()) {
          map.fitBounds(bounds.pad(0.2), {
            animate: true,
          });
        }

        setError(null);
      } catch (loadError) {
        if (active) {
          setError('Web map could not be rendered in this browser session.');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [signature, points, pickup, destination, movingPoint, movingLabel]);

  useEffect(() => {
    return () => {
      layerGroupRef.current?.clearLayers();
      mapRef.current?.remove();
      layerGroupRef.current = null;
      mapRef.current = null;
    };
  }, []);

  return (
    <div style={{ width: '100%' }}>
      <div
        ref={mapElementRef}
        style={{
          border: `1px solid ${theme.colors.border}`,
          borderRadius: theme.radius.md,
          height,
          overflow: 'hidden',
          width: '100%',
        }}
      />
      {error ? (
        <p
          style={{
            color: theme.colors.textMuted,
            fontFamily: appFonts.body,
            fontSize: 12,
            lineHeight: '18px',
            marginTop: theme.spacing.sm,
          }}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
