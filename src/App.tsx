import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import type { DeathInfo, LocalPlayer, ServerInfo, Settings, Wear } from './types';
import { DEFAULT_WEAR, FREE_SKIN_IDS, SKINS } from './lib/catalog';
import { applyDocumentLanguage, makeTranslator } from './lib/i18n';
import { playSound } from './lib/sound';
import { Backdrop } from './components/Backdrop';
import { MenuScreen } from './components/MenuScreen';
import { GameScreen } from './components/GameScreen';
import { SettingsModal } from './components/SettingsModal';
import { LeadersModal } from './components/LeadersModal';
import { ProfileModal } from './components/ProfileModal';
import { VIPModal } from './components/VIPModal';
import { StoreModal } from './components/StoreModal';
import { InfoModal, NameModal, SignInModal } from './components/SimpleModals';

type ModalState =
  | { type: 'settings' | 'leaders' | 'profile' | 'vip' | 'store' | 'signin' | 'name' }
  | { type: 'info'; page: 'about' | 'howto' | 'privacy' }
  | null;

interface AccountState {
  signedIn: boolean;
  player: LocalPlayer;
}

const ACCOUNT_KEY = 'wormabsi-local-account-v1';
const SETTINGS_KEY = 'wormabsi-local-settings-v1';
const SERVER_KEY = 'wormabsi-local-server-v1';

function makeDefaultPlayer(name = 'Demo Worm'): LocalPlayer {
  return {
    id: 'local-player',
    google: true,
    name,
    googleName: name,
    nickname: name,
    picture: '',
    skin: 0,
    wear: [...DEFAULT_WEAR] as Wear,
    km: 0,
    level: 12,
    xp: 4200,
    xpLevel: 3500,
    xpForNext: 5500,
    registeredAt: '2026-12-01T00:00:00Z',
    vip: null,
    reserved: [],
    stats: { highScore: 12450, bestSurvivalMs: 180000, headshots: 6, gamesPlayed: 24, totalPlayMs: 720000 },
  };
}

function loadAccount(): AccountState {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AccountState>;
      if (parsed.player && typeof parsed.player.name === 'string' && parsed.player.stats) {
        const base = makeDefaultPlayer(parsed.player.name);
        return {
          signedIn: Boolean(parsed.signedIn),
          player: {
            ...base,
            ...parsed.player,
            wear: Array.isArray(parsed.player.wear) ? ([...parsed.player.wear] as Wear) : base.wear,
            stats: { ...base.stats, ...parsed.player.stats },
          },
        };
      }
    }
  } catch {
    /* Corrupt storage falls back to a fresh demo profile. */
  }
  return { signedIn: false, player: makeDefaultPlayer() };
}

function loadSettings(): Settings {
  const fallbackLang: 'en' | 'ar' = document.documentElement.lang === 'ar' ? 'ar' : 'en';
  const defaults: Settings = { lang: fallbackLang, music: true, sfx: true, showNames: true, showValues: true };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Settings>;
      return {
        lang: parsed.lang === 'ar' ? 'ar' : parsed.lang === 'en' ? 'en' : fallbackLang,
        music: parsed.music !== false,
        sfx: parsed.sfx !== false,
        showNames: parsed.showNames !== false,
        showValues: parsed.showValues !== false,
      };
    }
  } catch {
    /* use defaults */
  }
  return defaults;
}

const INITIAL_SERVERS: ServerInfo[] = [
  { id: 1, players: 18, bots: 188 },
  { id: 2, players: 0, bots: 200 },
  { id: 3, players: 0, bots: 200 },
  { id: 4, players: 1, bots: 199 },
];

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [account, setAccount] = useState<AccountState>(loadAccount);
  const [selectedSkin, setSelectedSkin] = useState<number>(() => loadAccount().player.skin ?? 0);
  const [servers] = useState<ServerInfo[]>(INITIAL_SERVERS);
  const [selectedServer, setSelectedServer] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(SERVER_KEY));
      if (INITIAL_SERVERS.some((s) => s.id === saved && s.players < 300)) return saved;
    } catch { /* ignore */ }
    return 1;
  });
  const [capacity] = useState(300);
  const [liveMuted, setLiveMuted] = useState(true);
  const [modal, setModal] = useState<ModalState>(null);
  const [screen, setScreen] = useState<'menu' | 'playing'>('menu');
  const [status, setStatus] = useState('');
  const t = useMemo(() => makeTranslator(settings.lang), [settings.lang]);

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-acct', account.signedIn ? 'in' : 'out');
  }, [account.signedIn]);

  useEffect(() => {
    applyDocumentLanguage(settings.lang);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* private mode */ }
  }, [settings]);

  useEffect(() => {
    try { localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account)); } catch { /* private mode */ }
  }, [account]);

  useEffect(() => {
    try { localStorage.setItem(SERVER_KEY, String(selectedServer)); } catch { /* private mode */ }
  }, [selectedServer]);

  useEffect(() => {
    if (!account.signedIn || screen !== 'menu') return;
    const id = window.setInterval(() => {
      // Local mock of the public /api/servers feed: a touch of movement in the player counts.
      // Servers come from the snapshot observed during inspection; this never contacts the live game.
    }, 8000);
    return () => window.clearInterval(id);
  }, [account.signedIn, screen]);

  const stepSkin = useCallback((delta: number) => {
    setSelectedSkin((current) => {
      const idx = Math.max(0, FREE_SKIN_IDS.indexOf(current));
      const next = FREE_SKIN_IDS[(idx + delta + FREE_SKIN_IDS.length) % FREE_SKIN_IDS.length];
      if (account.signedIn) {
        setAccount((prev) => ({ ...prev, player: { ...prev.player, skin: next } }));
      }
      return next;
    });
  }, [account.signedIn]);

  const changeSettings = (patch: Partial<Settings>) => {
    if (patch.lang) applyDocumentLanguage(patch.lang);
    setSettings((prev) => ({ ...prev, ...patch }));
    if (patch.lang) setStatus('');
  };

  const toggleSetting = (key: 'showValues') => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openModal = (type: 'settings' | 'leaders' | 'profile' | 'vip' | 'store' | 'signin' | 'name') => {
    setModal({ type });
    playSound('click', settings.sfx);
  };

  const openInfo = (page: 'about' | 'howto' | 'privacy') => {
    setModal({ type: 'info', page });
  };

  const closeModal = () => setModal(null);

  const signIn = (name: string) => {
    const clean = Array.from(name.trim()).slice(0, 10).join('') || 'Demo Worm';
    setAccount((prev) => ({
      signedIn: true,
      player: { ...prev.player, google: true, name: clean, googleName: clean, nickname: clean },
    }));
    setSelectedSkin((current) => {
      const target = account.player.skin;
      return Number.isInteger(target) && SKINS[target] ? target : current;
    });
    setSelectedServer((current) => (INITIAL_SERVERS.some((s) => s.id === current && s.players < capacity) ? current : 1));
    setModal(null);
    setStatus('');
  };

  const signOut = () => {
    setAccount((prev) => ({ ...prev, signedIn: false }));
    setModal(null);
    setStatus('');
  };

  const saveName = (name: string) => {
    setAccount((prev) => ({ ...prev, player: { ...prev.player, name, googleName: name, nickname: name } }));
  };

  const updateStore = (patch: { skin?: number; wear?: Wear; km?: number }) => {
    if (patch.skin !== undefined) setSelectedSkin(patch.skin);
    setAccount((prev) => ({ ...prev, player: { ...prev.player, ...patch } }));
  };

  const startPlay = () => {
    if (!account.signedIn) {
      setModal({ type: 'signin' });
      return;
    }
    const current = servers.find((s) => s.id === selectedServer);
    if (!current || current.players >= capacity) {
      const firstOpen = servers.find((s) => s.players < capacity);
      if (!firstOpen) {
        setStatus('Every server is full, try again in a moment');
        return;
      }
      setSelectedServer(firstOpen.id);
    }
    setStatus('');
    setModal(null);
    setScreen('playing');
    playSound('click', settings.sfx);
  };

  const exitGame = () => {
    setScreen('menu');
    setStatus('');
  };

  const onRoundEnd = (info: DeathInfo) => {
    setAccount((prev) => {
      const p = prev.player;
      let level = p.level;
      let xpLevel = p.xpLevel;
      let xpForNext = p.xpForNext;
      const xp = p.xp + Math.max(0, info.score);
      while (xp >= xpForNext && level < 999) {
        level += 1;
        xpLevel = xpForNext;
        xpForNext = xpLevel + Math.max(500, Math.round((xpForNext - xpLevel) * 1.32));
      }
      return {
        ...prev,
        player: {
          ...p,
          level,
          xp,
          xpLevel,
          xpForNext,
          stats: {
            highScore: Math.max(p.stats.highScore, Math.max(0, info.score)),
            bestSurvivalMs: Math.max(p.stats.bestSurvivalMs, Math.max(0, info.durationMs)),
            headshots: p.stats.headshots + Math.max(0, info.headshots ?? 0),
            gamesPlayed: p.stats.gamesPlayed + 1,
            totalPlayMs: p.stats.totalPlayMs + Math.max(0, info.durationMs),
          },
        },
      };
    });
  };

  const toggleLanguage = () => changeSettings({ lang: settings.lang === 'en' ? 'ar' : 'en' });

  return (
    <>
      {screen === 'menu' && (
        <>
          <Backdrop />
          <MenuScreen
            signedIn={account.signedIn}
            player={account.player}
            settings={settings}
            skinId={selectedSkin}
            onStepSkin={stepSkin}
            servers={servers}
            capacity={capacity}
            selectedServer={selectedServer}
            onSelectServer={(id) => {
              const srv = servers.find((s) => s.id === id);
              if (!srv || srv.players >= capacity) return;
              setSelectedServer(id);
              playSound('click', settings.sfx);
            }}
            liveMuted={liveMuted}
            onToggleLive={() => setLiveMuted((m) => !m)}
            onOpenModal={openModal}
            onOpenInfo={openInfo}
            onPlay={startPlay}
            onToggleLanguage={toggleLanguage}
            modalOpen={modal !== null}
            status={status}
            t={t}
          />
        </>
      )}

      {screen === 'playing' && (
        <GameScreen
          player={account.player}
          settings={settings}
          t={t}
          onExit={exitGame}
          onRoundEnd={onRoundEnd}
          onToggleSetting={toggleSetting}
        />
      )}

      {modal?.type === 'settings' && (
        <SettingsModal settings={settings} onChange={changeSettings} onClose={closeModal} t={t} />
      )}
      {modal?.type === 'leaders' && <LeadersModal onClose={closeModal} t={t} currentName={account.signedIn ? account.player.name : undefined} />}
      {modal?.type === 'profile' && account.signedIn && (
        <ProfileModal player={account.player} onClose={closeModal} onSignOut={signOut} t={t} />
      )}
      {modal?.type === 'vip' && <VIPModal onClose={closeModal} t={t} />}
      {modal?.type === 'store' && (
        <StoreModal
          skin={account.player.skin}
          wear={account.player.wear}
          km={account.player.km}
          onUpdate={updateStore}
          onClose={closeModal}
          onOpenVIP={() => setModal({ type: 'vip' })}
          t={t}
        />
      )}
      {modal?.type === 'signin' && (
        <SignInModal defaultName={account.player.name.slice(0, 10)} onClose={closeModal} onSignIn={signIn} t={t} />
      )}
      {modal?.type === 'name' && account.signedIn && (
        <NameModal currentName={account.player.name} onClose={closeModal} onSave={saveName} t={t} />
      )}
      {modal?.type === 'info' && <InfoModal page={modal.page} onClose={closeModal} t={t} />}
    </>
  );
}
