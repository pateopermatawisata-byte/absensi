import React, { useEffect, useRef, useState } from 'react';
import type * as Leaflet from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DEFAULT_MAP_CENTER } from '../../config/constants';

interface OfficeMapPickerProps {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  onChangeLocation: (lat: number, lng: number) => void;
}

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

export const OfficeMapPicker: React.FC<OfficeMapPickerProps> = ({
  latitude,
  longitude,
  radiusMeters,
  onChangeLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const markerRef = useRef<Leaflet.Marker | null>(null);
  const circleRef = useRef<Leaflet.Circle | null>(null);
  const onChangeRef = useRef(onChangeLocation);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  onChangeRef.current = onChangeLocation;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let disposed = false;
    let map: Leaflet.Map | null = null;

    void import('leaflet').then((leafletModule) => {
      if (disposed || !containerRef.current) return;

      const L = leafletModule.default;
      const initialLat = Number.isFinite(latitude) ? latitude : DEFAULT_MAP_CENTER.lat;
      const initialLng = Number.isFinite(longitude) ? longitude : DEFAULT_MAP_CENTER.lng;
      const initialRadius =
        Number.isFinite(radiusMeters) && radiusMeters > 0
          ? radiusMeters
          : DEFAULT_MAP_CENTER.radiusMeters;

      map = L.map(containerRef.current, {
        center: [initialLat, initialLng],
        zoom: 17,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const pinIcon = L.divIcon({
        className: 'office-pin-marker',
        html: '<div style="width:18px;height:18px;border-radius:9999px;background:#171717;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      const marker = L.marker([initialLat, initialLng], {
        icon: pinIcon,
        draggable: true,
      }).addTo(map);

      const circle = L.circle([initialLat, initialLng], {
        radius: initialRadius,
        color: '#171717',
        weight: 1.5,
        opacity: 0.65,
        fillColor: '#171717',
        fillOpacity: 0.12,
      }).addTo(map);

      const updatePoint = (lat: number, lng: number) => {
        const roundedLat = Number(lat.toFixed(6));
        const roundedLng = Number(lng.toFixed(6));
        marker.setLatLng([roundedLat, roundedLng]);
        circle.setLatLng([roundedLat, roundedLng]);
        onChangeRef.current(roundedLat, roundedLng);
      };

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        updatePoint(pos.lat, pos.lng);
      });

      map.on('click', (event: Leaflet.LeafletMouseEvent) => {
        updatePoint(event.latlng.lat, event.latlng.lng);
      });

      mapRef.current = map;
      markerRef.current = marker;
      circleRef.current = circle;
    });

    return () => {
      disposed = true;
      map?.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !circleRef.current) return;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const nextLatLng: L.LatLngExpression = [latitude, longitude];
    markerRef.current.setLatLng(nextLatLng);
    circleRef.current.setLatLng(nextLatLng);

    if (Number.isFinite(radiusMeters) && radiusMeters > 0) {
      circleRef.current.setRadius(radiusMeters);
    }

    mapRef.current.panTo(nextLatLng);
  }, [latitude, longitude, radiusMeters]);

  const handleSearch = async () => {
    const trimmed = query.trim();
    if (!trimmed) return;

    setSearching(true);
    setSearchError(null);
    setResults([]);

    try {
      const params = new URLSearchParams({
        q: trimmed,
        format: 'json',
        limit: '5',
      });

      const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        headers: {
          Accept: 'application/json',
        },
      });

      if (!res.ok) {
        throw new Error('Layanan pencarian lokasi sedang tidak merespons.');
      }

      const data = (await res.json()) as NominatimResult[];
      if (!Array.isArray(data) || data.length === 0) {
        setSearchError('Lokasi tidak ditemukan. Coba kata kunci jalan, desa, atau kota.');
        return;
      }

      setResults(data);
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Gagal mencari nama tempat atau alamat.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSelectResult = (item: NominatimResult) => {
    const parsedLat = Number(item.lat);
    const parsedLng = Number(item.lon);
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) return;

    const roundedLat = Number(parsedLat.toFixed(6));
    const roundedLng = Number(parsedLng.toFixed(6));

    onChangeRef.current(roundedLat, roundedLng);
    setResults([]);
    setSearchError(null);

    if (mapRef.current) {
      mapRef.current.setView([roundedLat, roundedLng], 17);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSearch();
            }
          }}
          placeholder="Cari nama tempat, jalan, atau alamat..."
          className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-900"
        />
        <button
          type="button"
          disabled={searching}
          onClick={handleSearch}
          className="shrink-0 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          {searching ? 'Mencari...' : 'Cari'}
        </button>
      </div>

      {searchError && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{searchError}</p>
      )}

      {results.length > 0 && (
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-xl border border-neutral-200 bg-white text-xs">
          {results.map((item) => (
            <li key={item.place_id}>
              <button
                type="button"
                onClick={() => handleSelectResult(item)}
                className="w-full px-3 py-2 text-left text-neutral-800 hover:bg-neutral-50"
              >
                {item.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div
        ref={containerRef}
        className="z-0 h-72 w-full rounded-2xl border border-neutral-200 bg-neutral-100"
      />
      <p className="text-[11px] text-neutral-500">
        Cari lokasi, klik pada peta OpenStreetMap, atau geser pin untuk menentukan titik dan radius kantor.
      </p>
    </div>
  );
};