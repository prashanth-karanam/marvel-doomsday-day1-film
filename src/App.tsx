import { useEffect, useRef, useState } from 'react';
import { ArenaEngine } from './arena/engine';
import { getDefaultGear, type GearKey, type HeroId } from './arena/roster';
import { ArenaHud } from './components/ArenaHud';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ArenaEngine | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);

  const [heroId, setHeroId] = useState<HeroId>(() => {
    const param = new URLSearchParams(window.location.search).get('hero') as HeroId | null;
    return param || 'doom';
  });
  const [activeSkill, setActiveSkill] = useState<number>(0);
  const [spin, setSpin] = useState<boolean>(true);
  const [auto, setAuto] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [gear, setGear] = useState<Record<GearKey, boolean>>(getDefaultGear);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    document.body.dataset.state = 'playing';

    // Support URL query params (e.g. ?hero=thor&skill=6) directly on initial frame
    const params = new URLSearchParams(window.location.search);
    const paramHero = (params.get('hero') as HeroId | null) || 'doom';

    const engine = new ArenaEngine(
      container,
      {
        onSkillProgress: (progress) => {
          if (progressRef.current) {
            progressRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, progress))})`;
          }
        },
        onSkillChange: (skill) => {
          setActiveSkill(skill);
        },
        onHeroChange: (id) => {
          setHeroId(id);
          document.body.dataset.hero = id;
        },
        onFlashChange: (alpha, color) => {
          if (flashRef.current) {
            flashRef.current.style.opacity = `${alpha}`;
            flashRef.current.style.backgroundColor = color;
          }
        },
      },
      paramHero
    );
    engineRef.current = engine;

    const paramSkill = Number(params.get('skill'));
    if (paramSkill >= 1 && paramSkill <= 6) {
      window.setTimeout(() => engine.triggerSkill(paramSkill), 120);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key >= '1' && e.key <= '6') {
        engine.triggerSkill(Number(e.key));
      } else if (e.key === ' ') {
        e.preventDefault();
        setSpin((prev) => {
          const next = !prev;
          engine.setSpin(next);
          return next;
        });
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((prev) => {
          const next = !prev;
          engine.setMuted(next);
          return next;
        });
      } else if (e.key === 'Escape') {
        engine.clearSkill();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectHero = (id: HeroId) => {
    engineRef.current?.setHero(id, true);
  };

  const handleTriggerSkill = (tier: number) => {
    engineRef.current?.triggerSkill(tier);
  };

  const handleToggleSpin = () => {
    setSpin((prev) => {
      const next = !prev;
      engineRef.current?.setSpin(next);
      return next;
    });
  };

  const handleToggleAuto = () => {
    setAuto((prev) => {
      const next = !prev;
      engineRef.current?.setAuto(next);
      return next;
    });
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  };

  const handleToggleGear = (key: GearKey) => {
    setGear((prev) => {
      const nextVal = !prev[key];
      engineRef.current?.setGear(key, nextVal);
      return { ...prev, [key]: nextVal };
    });
  };

  const handleScreenshot = () => {
    const dataUrl = engineRef.current?.captureScreenshot();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `${heroId}-skill-${activeSkill || 'idle'}.png`;
    link.href = dataUrl;
    link.click();
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#05080c]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        data-testid="arena-canvas-mount"
        className="absolute inset-0 h-full w-full"
      />

      {/* Subtle Impact Flash Overlay */}
      <div
        ref={flashRef}
        className="pointer-events-none fixed inset-0 z-20"
        style={{ opacity: 0, mixBlendMode: 'screen' }}
      />

      {/* Crisp World-Matched Collapsible Bottom-Dock HUD */}
      <ArenaHud
        heroId={heroId}
        activeSkill={activeSkill}
        spin={spin}
        auto={auto}
        muted={muted}
        gear={gear}
        progressRef={progressRef}
        onSelectHero={handleSelectHero}
        onTriggerSkill={handleTriggerSkill}
        onToggleSpin={handleToggleSpin}
        onToggleAuto={handleToggleAuto}
        onToggleMute={handleToggleMute}
        onToggleGear={handleToggleGear}
        onScreenshot={handleScreenshot}
      />
    </div>
  );
}
