import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Layers, LocateFixed, Search } from 'lucide-react';
import { CLINIC_LOCATION, LocationPoint } from '../data/clinicData';

interface LocationMapPickerProps {
  lat: number;
  lng: number;
  radiusMeters: number;
  otherPoints?: LocationPoint[];
  onChangeCoords: (lat: number, lng: number) => void;
}

type TileLayerKind = 'street' | 'satellite';

const TILE_CONFIG: Record<TileLayerKind, { url: string; attribution: string; maxZoom: number }> = {
  street: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 19,
  },
};

function createPinIcon(isPrimary: boolean, label?: string): L.DivIcon {
  if (isPrimary) {
    return L.divIcon({
      className: 'ks-leaflet-pin',
      html: `<div style="position:relative;width:32px;height:32px;display:flex;align-items:center;justify-content:center;">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="#c81e1e" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.35));">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
          <circle cx="12" cy="10" r="3" fill="#ffffff" stroke="none"></circle>
        </svg>
      </div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 30],
    });
  }
  const safeLabel = (label || '').replace(/[<>&"']/g, '');
  return L.divIcon({
    className: 'ks-leaflet-ref-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;">
      <div style="width:14px;height:14px;border-radius:9999px;background:#0f766e;border:2px solid #ffffff;box-shadow:0 2px 4px rgba(0,0,0,0.3);"></div>
      ${safeLabel ? `<span style="margin-top:2px;padding:1px 5px;border-radius:4px;background:rgba(255,255,255,0.92);color:#0f172a;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.18);">${safeLabel}</span>` : ''}
    </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 7],
  });
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function LocationMapPicker({
  lat,
  lng,
  radiusMeters,
  otherPoints = [],
  onChangeCoords,
}: LocationMapPickerProps) {
  const safeLat = isValidLatLng(lat, lng) ? lat : CLINIC_LOCATION.lat;
  const safeLng = isValidLatLng(lat, lng) ? lng : CLINIC_LOCATION.lng;
  const safeRadius = Number.isFinite(radiusMeters) && radiusMeters >= 10 ? radiusMeters : 150;

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const refLayerRef = useRef<L.LayerGroup | null>(null);
  const onChangeCoordsRef = useRef(onChangeCoords);
  onChangeCoordsRef.current = onChangeCoords;

  const [layerKind, setLayerKind] = useState<TileLayerKind>('street');
  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState<string | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [safeLat, safeLng],
      zoom: 17,
      zoomControl: true,
      attributionControl: true,
    });

    const cfg = TILE_CONFIG.street;
    const tiles = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);

    const refLayer = L.layerGroup().addTo(map);

    const circle = L.circle([safeLat, safeLng], {
      radius: safeRadius,
      color: '#c81e1e',
      weight: 2,
      fillColor: '#c81e1e',
      fillOpacity: 0.14,
    }).addTo(map);

    const marker = L.marker([safeLat, safeLng], {
      draggable: true,
      icon: createPinIcon(true),
      autoPan: true,
    }).addTo(map);

    const emitPoint = (nextLat: number, nextLng: number) => {
      onChangeCoordsRef.current(
        Number(nextLat.toFixed(7)),
        Number(nextLng.toFixed(7))
      );
    };

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      circle.setLatLng(pos);
      emitPoint(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      circle.setLatLng(e.latlng);
      emitPoint(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    tileRef.current = tiles;
    markerRef.current = marker;
    circleRef.current = circle;
    refLayerRef.current = refLayer;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
      refLayerRef.current = null;
    };
  }, []);

  // Switch Street / Satellite tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const cfg = TILE_CONFIG[layerKind];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
    tileRef.current.bringToBack();
  }, [layerKind]);

  // Keep marker & circle synced when user types lat/lng or presses GPS button
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const circle = circleRef.current;
    if (!map || !marker || !circle || !isValidLatLng(lat, lng)) return;

    const current = marker.getLatLng();
    const moved =
      Math.abs(current.lat - lat) > 0.0000005 ||
      Math.abs(current.lng - lng) > 0.0000005;

    if (moved) {
      marker.setLatLng([lat, lng]);
      circle.setLatLng([lat, lng]);
      map.panTo([lat, lng], { animate: true });
    }
  }, [lat, lng]);

  // Keep visual radius circle synced with radius input / presets
  useEffect(() => {
    if (circleRef.current) {
      circleRef.current.setRadius(safeRadius);
    }
  }, [safeRadius]);

  // Render reference markers for other saved location points
  useEffect(() => {
    const layer = refLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const pt of otherPoints) {
      if (!pt.active || !isValidLatLng(pt.lat, pt.lng)) continue;
      L.circle([pt.lat, pt.lng], {
        radius: pt.radiusMeters,
        color: '#0f766e',
        weight: 1.5,
        dashArray: '4 4',
        fillColor: '#0f766e',
        fillOpacity: 0.08,
      }).addTo(layer);

      L.marker([pt.lat, pt.lng], {
        interactive: false,
        icon: createPinIcon(false, pt.name),
      }).addTo(layer);
    }
  }, [otherPoints]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map || !isValidLatLng(lat, lng)) return;
    map.setView([lat, lng], Math.max(map.getZoom(), 17), { animate: true });
  };

  const handleSearchPlace = async () => {
    const q = searchText.trim();
    if (!q || searching) return;
    setSearching(true);
    setSearchMsg(null);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error('Gagal mencari lokasi.');
      }
      const data = (await res.json()) as Array<{ lat: string; lon: string; display_name?: string }>;
      const first = data[0];
      if (!first) {
        setSearchMsg('Alamat atau tempat tidak ditemukan. Coba kata kunci lebih spesifik.');
        return;
      }
      const nextLat = Number(Number(first.lat).toFixed(7));
      const nextLng = Number(Number(first.lon).toFixed(7));
      if (!isValidLatLng(nextLat, nextLng)) {
        setSearchMsg('Hasil koordinat tidak valid.');
        return;
      }
      onChangeCoords(nextLat, nextLng);
      mapRef.current?.setView([nextLat, nextLng], 17, { animate: true });
      setSearchMsg(first.display_name ? `Ditemukan: ${first.display_name}` : 'Lokasi ditemukan.');
    } catch {
      setSearchMsg('Tidak dapat terhubung ke layanan pencarian peta. Geser peta secara manual.');
    } finally {
      setSearching(false);
    }
  };

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleSearchPlace();
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--ks-ink)' }}>
          <Crosshair className="h-3.5 w-3.5" style={{ color: 'var(--ks-accent)' }} />
          Pilih Titik di Peta (ketuk atau geser pin merah)
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLayerKind((prev) => (prev === 'street' ? 'satellite' : 'street'))}
            className="inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-lg border text-[11px] font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--ks-card)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          >
            <Layers className="h-3 w-3" />
            {layerKind === 'street' ? 'Satelit' : 'Peta Jalan'}
          </button>
          <button
            type="button"
            onClick={handleRecenter}
            aria-label="Fokus ke pin lokasi"
            title="Fokus ke pin lokasi"
            className="inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-lg border text-[11px] font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--ks-card)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-accent)',
            }}
          >
            <LocateFixed className="h-3 w-3" />
            Pusatkan
          </button>
        </div>
      </div>

      {/* Optional Place Search (uses button + Enter keydown to avoid submitting outer form) */}
      <div className="flex gap-1.5">
        <div className="relative flex-1 min-w-0">
          <Search
            className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--ks-mut)' }}
          />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Cari nama tempat / desa / jalan (opsional)…"
            className="w-full min-h-[36px] pl-8 pr-3 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-[var(--ks-accent)]/35"
            style={{
              backgroundColor: 'var(--ks-card)',
              borderColor: 'var(--ks-line)',
              color: 'var(--ks-ink)',
            }}
          />
        </div>
        <button
          type="button"
          disabled={searching}
          onClick={() => void handleSearchPlace()}
          className="px-3 min-h-[36px] rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
          style={{ backgroundColor: 'var(--ks-accent)' }}
        >
          {searching ? 'Cari…' : 'Cari'}
        </button>
      </div>

      {searchMsg && (
        <p className="text-[11px] leading-snug" style={{ color: 'var(--ks-mut)' }}>
          {searchMsg}
        </p>
      )}

      {/* Map Container */}
      <div
        className="relative z-0 w-full h-[290px] sm:h-[340px] rounded-xl border overflow-hidden shadow-inner"
        style={{ borderColor: 'var(--ks-line)', backgroundColor: 'var(--ks-card)' }}
      >
        <div ref={containerRef} className="w-full h-full" />
      </div>

      <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ks-mut)' }}>
        Lingkaran merah menunjukkan area radius <strong className="tabular-nums">{safeRadius} m</strong>.
        {otherPoints.length > 0 && ' Titik hijau putus-putus adalah lokasi lain yang sudah tersimpan.'}
      </p>
    </div>
  );
}
