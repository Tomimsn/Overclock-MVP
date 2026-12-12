'use client';

import React, { useState } from 'react';
import { Bookmark, Disc3, Music2, Radio, Settings2 } from 'lucide-react';
import { AmbientPlayerPanel } from '@/components/music/AmbientPlayerPanel';
import { MusicFavoritesPanel } from '@/components/music/MusicFavoritesPanel';
import { MusicSettingsPanel } from '@/components/music/MusicSettingsPanel';
import { SpotifyEmbedPanel } from '@/components/music/SpotifyEmbedPanel';
import { YouTubeMusicPanel } from '@/components/music/YouTubeMusicPanel';
import { HudHeader, Tag } from '@/components/ui/Primitives';
import { useMusic } from '@/state/MusicContext';

type MusicTab = 'ambient' | 'spotify' | 'youtube' | 'favorites' | 'settings';

export default function MusicPage() {
  const { prefs, isPlaying, setActiveSource } = useMusic();
  const [selectedTab, setSelectedTab] = useState<MusicTab | null>(null);
  const activeTab: MusicTab = selectedTab ?? prefs.activeSource;

  const handleTabSelect = (tab: MusicTab) => {
    setSelectedTab(tab);
    // Switching between music sources enforces single active source automatically
    if (tab === 'ambient' || tab === 'spotify' || tab === 'youtube') {
      if (prefs.activeSource !== tab) {
        setActiveSource(tab);
      }
    }
  };

  const sourceTagLabel =
    prefs.activeSource === 'ambient'
      ? isPlaying
        ? 'FUENTE ACTIVA: OVERCLOCK AMBIENT'
        : 'FUENTE: OVERCLOCK AMBIENT'
      : prefs.activeSource === 'spotify'
        ? 'FUENTE ACTIVA: SPOTIFY'
        : 'FUENTE ACTIVA: YOUTUBE MUSIC';

  const tabs: { id: MusicTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: 'ambient', label: 'OVERCLOCK AMBIENT', icon: Disc3 },
    { id: 'spotify', label: 'SPOTIFY', icon: Music2 },
    { id: 'youtube', label: 'YOUTUBE MUSIC', icon: Radio },
    { id: 'favorites', label: `FAVORITOS (${prefs.favorites.length})`, icon: Bookmark },
    { id: 'settings', label: 'AJUSTES', icon: Settings2 },
  ];

  return (
    <div className="max-w-[1160px] mx-auto space-y-5">
      <HudHeader
        title="OVERCLOCK"
        accent="MUSIC"
        subtitle="AMBIENTE NATIVO, SPOTIFY EMBED Y YOUTUBE MUSIC EN UNA SOLA CABINA"
        right={
          <Tag variant={prefs.activeSource === 'ambient' && isPlaying ? 'green' : 'cyan'}>
            {sourceTagLabel}
          </Tag>
        }
      />

      {/* Unified Source & Section Navigation */}
      <nav
        aria-label="Fuentes y secciones de música"
        className="flex border-b border-[var(--border)] overflow-x-auto gap-1.5 pb-1"
      >
        {tabs.map(({ id, label, icon: Icon }) => {
          const selected = activeTab === id;
          const isCurrentSource = prefs.activeSource === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleTabSelect(id)}
              aria-current={selected ? 'page' : undefined}
              data-testid={`music-tab-${id}`}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] font-hud text-[11px] font-bold tracking-[1.5px] uppercase border cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                selected
                  ? 'text-[var(--accent)] border-[var(--accent)] bg-[var(--accent-glow)]'
                  : 'text-[var(--text3)] border-transparent hover:text-[var(--text)] hover:bg-[var(--surface)]'
              }`}
            >
              <Icon size={13} />
              <span>{label}</span>
              {isCurrentSource && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]"
                  title="Fuente activa"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Section Content — Only active external source iframe is ever mounted */}
      {activeTab === 'ambient' && <AmbientPlayerPanel />}
      {activeTab === 'spotify' && <SpotifyEmbedPanel />}
      {activeTab === 'youtube' && <YouTubeMusicPanel />}
      {activeTab === 'favorites' && (
        <MusicFavoritesPanel onActivated={(provider) => setSelectedTab(provider)} />
      )}
      {activeTab === 'settings' && <MusicSettingsPanel />}
    </div>
  );
}
