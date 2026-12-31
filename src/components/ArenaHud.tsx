import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Play,
  RotateCw,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  HERO_MAP,
  TEAM_META,
  getHeroesByTeam,
  type GearKey,
  type HeroId,
  type TeamId,
} from '../arena/roster';

interface ArenaHudProps {
  heroId: HeroId;
  activeSkill: number;
  spin: boolean;
  auto: boolean;
  muted: boolean;
  gear: Record<GearKey, boolean>;
  progressRef: React.RefObject<HTMLDivElement | null>;
  onSelectHero: (id: HeroId) => void;
  onTriggerSkill: (tier: number) => void;
  onToggleSpin: () => void;
  onToggleAuto: () => void;
  onToggleMute: () => void;
  onToggleGear: (key: GearKey) => void;
  onScreenshot: () => void;
}

const TEAMS: (TeamId | 'all')[] = ['all', 'doomsday', 'antman', 'f4', 'xmen'];

export function ArenaHud({
  heroId,
  activeSkill,
  spin,
  auto,
  muted,
  gear,
  progressRef,
  onSelectHero,
  onTriggerSkill,
  onToggleSpin,
  onToggleAuto,
  onToggleMute,
  onToggleGear,
  onScreenshot,
}: ArenaHudProps) {
  const [teamFilter, setTeamFilter] = useState<TeamId | 'all'>('all');
  const [collapsed, setCollapsed] = useState(false);
  const heroScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const hero = HERO_MAP[heroId];
  const accent = hero.palette.fxMain;
  const visibleHeroes = getHeroesByTeam(teamFilter);
  const skillDef = activeSkill > 0 ? hero.skills[activeSkill - 1] : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4">
      {/* TOP BAR: Minimal Hero Identity Lockup + Compact Square Utility Controls */}
      <div className="flex items-start justify-between gap-4">
        <div
          className="pointer-events-auto border-l-4 px-4 py-2.5"
          style={{
            backgroundColor: 'rgba(8, 12, 18, 0.86)',
            borderLeftColor: accent,
            boxShadow: '0 8px 28px rgba(0,0,0,0.45)',
          }}
        >
          <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-slate-400 uppercase">
            <span>{hero.teamLabel}</span>
            <span>·</span>
            <span>R15 Arena</span>
          </div>
          <h1 className="font-display text-2xl leading-tight font-bold tracking-wide text-white uppercase sm:text-3xl">
            {hero.name}
          </h1>
          <div className="text-xs font-medium text-slate-300">{hero.subtitle}</div>
        </div>

        {/* Active Skill Readout (only shown while firing) */}
        {skillDef && (
          <div
            className="hidden border-b-2 px-5 py-2 text-center md:block"
            style={{
              backgroundColor: 'rgba(8, 12, 18, 0.84)',
              borderBottomColor: accent,
            }}
          >
            <div className="text-[10px] font-bold tracking-[0.22em] uppercase" style={{ color: accent }}>
              {skillDef.label}
            </div>
            <div className="font-display text-lg font-bold tracking-wider text-white uppercase">
              {skillDef.name}
            </div>
            <div className="text-[11px] text-slate-300">{skillDef.desc}</div>
          </div>
        )}

        {/* Top-Right Compact Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSpin();
            }}
            aria-label={spin ? 'Pause auto orbit' : 'Resume auto orbit'}
            title="Toggle Auto-Orbit (Space)"
            className="flex h-10 w-10 items-center justify-center border text-slate-200 transition-colors hover:text-white"
            style={{
              backgroundColor: spin ? 'rgba(20, 32, 48, 0.92)' : 'rgba(8, 12, 18, 0.86)',
              borderColor: spin ? accent : 'rgba(148,163,184,0.22)',
            }}
          >
            <RotateCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleAuto();
            }}
            aria-label={auto ? 'Stop auto showcase' : 'Start auto showcase'}
            title="Auto Showcase T1–T6"
            className="flex h-10 w-10 items-center justify-center border text-slate-200 transition-colors hover:text-white"
            style={{
              backgroundColor: auto ? 'rgba(20, 32, 48, 0.92)' : 'rgba(8, 12, 18, 0.86)',
              borderColor: auto ? accent : 'rgba(148,163,184,0.22)',
            }}
          >
            {auto ? <Square className="h-3.5 w-3.5" /> : <Play className="h-4 w-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title="Toggle Sound (M)"
            className="flex h-10 w-10 items-center justify-center border text-slate-200 transition-colors hover:text-white"
            style={{
              backgroundColor: 'rgba(8, 12, 18, 0.86)',
              borderColor: 'rgba(148,163,184,0.22)',
            }}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onScreenshot();
            }}
            aria-label="Save screenshot"
            title="Save PNG Snapshot"
            className="flex h-10 w-10 items-center justify-center border text-slate-200 transition-colors hover:text-white"
            style={{
              backgroundColor: 'rgba(8, 12, 18, 0.86)',
              borderColor: 'rgba(148,163,184,0.22)',
            }}
          >
            <Camera className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* BOTTOM COLLAPSIBLE DOCK — Zero Left/Right Occlusion */}
      <div className="mx-auto flex w-full max-w-[1040px] flex-col items-center">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            setCollapsed((v) => !v);
          }}
          aria-expanded={!collapsed}
          className="pointer-events-auto mb-0 flex items-center gap-1.5 border border-b-0 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] text-slate-300 uppercase transition-colors hover:text-white"
          style={{
            backgroundColor: 'rgba(8, 12, 18, 0.9)',
            borderColor: 'rgba(148,163,184,0.26)',
          }}
        >
          {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{collapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
        </button>

        {!collapsed && (
          <div
            className="pointer-events-auto w-full border px-3 py-2.5"
            style={{
              backgroundColor: 'rgba(8, 12, 18, 0.9)',
              borderColor: 'rgba(148,163,184,0.24)',
              boxShadow: '0 12px 36px rgba(0,0,0,0.55)',
            }}
          >
            {/* Row 1: Team Tabs + Contextual Gear Toggles */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/60 pb-2">
              <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Hero teams">
                {TEAMS.map((tid) => {
                  const active = teamFilter === tid;
                  const meta = TEAM_META[tid];
                  return (
                    <button
                      key={tid}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTeamFilter(tid)}
                      className="border px-2.5 py-1 text-[11px] font-semibold tracking-wider uppercase transition-colors"
                      style={{
                        backgroundColor: active ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 34, 0.72)',
                        borderColor: active ? meta.accent : 'rgba(148,163,184,0.2)',
                        color: active ? '#ffffff' : '#94a3b8',
                      }}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              {/* Hero-specific toggleable weapons / forms */}
              {hero.gear.length > 0 && (
                <div className="flex items-center gap-1.5">
                  {hero.gear.map((g) => {
                    const isOn = gear[g.key];
                    return (
                      <button
                        key={g.key}
                        type="button"
                        aria-pressed={isOn}
                        onClick={() => onToggleGear(g.key)}
                        className="border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase transition-colors"
                        style={{
                          backgroundColor: isOn ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 34, 0.6)',
                          borderColor: isOn ? accent : 'rgba(148,163,184,0.24)',
                          color: isOn ? '#ffffff' : '#94a3b8',
                        }}
                      >
                        {g.label}: {isOn ? 'ON' : 'OFF'}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Row 2: Scrollable Hero Switcher Strip */}
            <div
              ref={heroScrollRef}
              className="no-scrollbar mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5"
            >
              {visibleHeroes.map((h) => {
                const isSelected = h.id === heroId;
                return (
                  <button
                    key={h.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectHero(h.id)}
                    className="flex shrink-0 items-center gap-2 border px-2.5 py-1.5 text-xs font-semibold tracking-wide transition-colors"
                    style={{
                      backgroundColor: isSelected ? 'rgba(26, 36, 52, 0.98)' : 'rgba(12, 18, 28, 0.8)',
                      borderColor: isSelected ? h.palette.fxMain : 'rgba(148,163,184,0.18)',
                      color: isSelected ? '#ffffff' : '#cbd5e1',
                    }}
                  >
                    <span
                      className="h-3 w-1 shrink-0"
                      style={{ backgroundColor: h.palette.fxMain }}
                    />
                    <span>{h.shortName}</span>
                  </button>
                );
              })}
            </div>

            {/* Row 3: 6 Unique Skill Cards (T1–T6) */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-6">
              {hero.skills.map((sk) => {
                const isAct = activeSkill === sk.tier;
                return (
                  <button
                    key={sk.tier}
                    type="button"
                    aria-pressed={isAct}
                    onClick={() => onTriggerSkill(sk.tier)}
                    className="group relative flex flex-col items-start overflow-hidden border px-2.5 py-2 text-left transition-colors"
                    style={{
                      backgroundColor: isAct ? 'rgba(28, 38, 54, 0.98)' : 'rgba(13, 19, 28, 0.84)',
                      borderColor: isAct ? accent : 'rgba(148,163,184,0.2)',
                    }}
                  >
                    <div className="flex w-full items-center justify-between text-[10px] font-bold tracking-wider uppercase">
                      <span style={{ color: isAct ? accent : '#94a3b8' }}>T{sk.tier}</span>
                      <span className="border border-slate-600/80 px-1 text-[9px] text-slate-300">
                        {sk.tier}
                      </span>
                    </div>
                    <div className="font-display mt-0.5 text-[10.5px] leading-tight font-bold tracking-wide text-white uppercase">
                      {sk.name}
                    </div>
                    {isAct && (
                      <div className="absolute right-0 bottom-0 left-0 h-1 bg-slate-800">
                        <div
                          ref={progressRef}
                          className="h-full origin-left"
                          style={{
                            backgroundColor: accent,
                            transform: 'scaleX(0)',
                          }}
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-1.5 flex items-center justify-between text-[10px] tracking-wider text-slate-400">
              <span>Drag Orbit · Scroll Zoom · Keys 1–6 Powers · Space Auto-Orbit · M Mute · H Toggle HUD</span>
              <span className="hidden sm:inline">14 Carved Heroes · 84 Powers</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
