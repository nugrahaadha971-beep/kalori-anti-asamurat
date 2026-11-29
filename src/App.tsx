import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Camera, Home, Sparkles, User } from 'lucide-react';
import { AiLoggerView } from './components/AiLoggerView';
import { DashboardView } from './components/DashboardView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnboardingModal } from './components/OnboardingModal';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TkpiCatalogView } from './components/TkpiCatalogView';
import {
  addFoodLogs,
  completeFastingSession,
  createDefaultProfile,
  deleteFoodLog,
  ensureDatabaseInitialized,
  getActiveFastingSession,
  getLogsByDate,
  getProfile,
  getRecentFastingSessions,
  saveProfile,
  startFastingSession,
  updateFastingSessionTimes,
  updateFoodLog,
} from './db/database';
import { getTodayIsoDate } from './lib/nutritionMath';
import type {
  FastingProtocol,
  FastingSession,
  FoodLogEntry,
  UserProfile,
} from './types/nutrition';

type AppTab = 'dashboard' | 'ai' | 'catalog' | 'profile';

export default function App() {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [aiInitialMode, setAiInitialMode] = useState<'photo' | 'text' | 'recommend'>('photo');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIsoDate());
  const [profile, setProfile] = useState<UserProfile>(createDefaultProfile());
  const [logs, setLogs] = useState<FoodLogEntry[]>([]);
  const [activeFastingSession, setActiveFastingSession] = useState<FastingSession | null>(null);
  const [recentFastingSessions, setRecentFastingSessions] = useState<FastingSession[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  const refreshFastingData = useCallback(async () => {
    const [active, recent] = await Promise.all([
      getActiveFastingSession(),
      getRecentFastingSessions(5),
    ]);
    setActiveFastingSession(active);
    setRecentFastingSessions(recent);
  }, []);

  const refreshDayData = useCallback(async (dateStr: string) => {
    const dayLogs = await getLogsByDate(dateStr);
    setLogs(dayLogs);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await ensureDatabaseInitialized();
      const loadedProfile = await getProfile();
      if (!mounted) return;
      setProfile(loadedProfile);
      document.documentElement.classList.toggle('dark', loadedProfile.theme === 'dark');
      await Promise.all([refreshDayData(selectedDate), refreshFastingData()]);
      if (mounted) setReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, [refreshDayData, refreshFastingData, selectedDate]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', profile.theme === 'dark');
  }, [profile.theme]);

  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    const next = await saveProfile(updates);
    setProfile(next);
  };

  const handleAddLogs = async (entries: FoodLogEntry[]) => {
    await addFoodLogs(entries);
    await refreshDayData(selectedDate);
    setActiveTab('dashboard');
    showToast(`${entries.length} item berhasil dicatat.`);
  };

  const handleAddSingleLog = async (entry: FoodLogEntry) => {
    await addFoodLogs([entry]);
    await refreshDayData(selectedDate);
    showToast(`${entry.name} ditambahkan ke catatan.`);
  };

  const handleUpdateLog = async (entry: FoodLogEntry) => {
    await updateFoodLog(entry);
    await refreshDayData(selectedDate);
    showToast('Catatan makanan diperbarui.');
  };

  const handleDeleteLog = async (id: string) => {
    await deleteFoodLog(id);
    await refreshDayData(selectedDate);
    showToast('Catatan dihapus.');
  };

  const handleChangeFastingProtocol = async (protocol: FastingProtocol, customHours: number) => {
    const next = await saveProfile({
      fastingProtocol: protocol,
      customFastingHours: customHours,
    });
    setProfile(next);
  };

  const handleStartFasting = async (params: {
    protocol: FastingProtocol;
    customHours: number;
    startTime?: number;
    targetEndTime?: number;
  }) => {
    await startFastingSession(params);
    await refreshFastingData();
    showToast('Sesi puasa dimulai.');
  };

  const handleCompleteFasting = async (sessionId: string, actualEndTime?: number) => {
    await completeFastingSession(sessionId, actualEndTime);
    await refreshFastingData();
    showToast('Puasa selesai. Selamat memasuki jendela makan.');
  };

  const handleUpdateFastingTimes = async (
    sessionId: string,
    updates: { protocol?: FastingProtocol; startTime: number; targetEndTime: number }
  ) => {
    await updateFastingSessionTimes(sessionId, updates);
    await refreshFastingData();
    showToast('Jam jendela puasa diperbarui.');
  };

  const openAiHub = (mode: 'photo' | 'text' | 'recommend') => {
    setAiInitialMode(mode);
    setActiveTab('ai');
  };

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-sm font-medium text-slate-600 dark:text-slate-400">
          Menyiapkan database lokal TKPI...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 pb-24 lg:pb-12">
      {/* Desktop & Mobile Top Navigation Bar (3-Zone Contract) */}
      <header className="sticky top-0 z-30 pt-safe border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="max-w-6xl mx-auto h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            KaloriNusantara
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {[
              { id: 'dashboard' as const, label: 'Beranda' },
              { id: 'ai' as const, label: 'Catat AI' },
              { id: 'catalog' as const, label: 'Katalog TKPI' },
              { id: 'profile' as const, label: 'Profil & TDEE' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'text-emerald-700 font-semibold border-b-2 border-emerald-700 dark:text-emerald-400 dark:border-emerald-400'
                    : 'hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => openAiHub('photo')}
              className="hidden lg:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-4 h-4" />
              <span>Foto Makanan</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {activeTab === 'dashboard' && (
          <DashboardView
            profile={profile}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            logs={logs}
            activeFastingSession={activeFastingSession}
            recentFastingSessions={recentFastingSessions}
            onChangeFastingProtocol={handleChangeFastingProtocol}
            onStartFasting={handleStartFasting}
            onCompleteFasting={handleCompleteFasting}
            onUpdateFastingTimes={handleUpdateFastingTimes}
            onUpdateLog={handleUpdateLog}
            onDeleteLog={handleDeleteLog}
            onNavigateToAi={openAiHub}
            onNavigateToCatalog={() => setActiveTab('catalog')}
          />
        )}

        {activeTab === 'ai' && (
          <AiLoggerView
            key={aiInitialMode}
            initialMode={aiInitialMode}
            selectedDate={selectedDate}
            profile={profile}
            logs={logs}
            onSaveLogs={handleAddLogs}
            onGoToProfile={() => setActiveTab('profile')}
          />
        )}

        {activeTab === 'catalog' && (
          <TkpiCatalogView selectedDate={selectedDate} onAddLog={handleAddSingleLog} />
        )}

        {activeTab === 'profile' && (
          <ProfileSettingsView profile={profile} onSaveProfile={handleSaveProfile} />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          {[
            { id: 'dashboard' as const, label: 'Beranda', icon: Home },
            { id: 'ai' as const, label: 'Catat AI', icon: Sparkles },
            { id: 'catalog' as const, label: 'Katalog', icon: BookOpen },
            { id: 'profile' as const, label: 'Profil', icon: User },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-semibold tracking-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Onboarding Modal for first-time setup */}
      {!profile.onboardingCompleted && (
        <OnboardingModal initialProfile={profile} onComplete={handleSaveProfile} />
      )}

      {/* Offline Status Banner */}
      <OfflineIndicator />

      {/* Completion Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg dark:bg-white dark:text-slate-900"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
