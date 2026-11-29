import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 shadow-md dark:border-amber-700/60 dark:bg-amber-950/90 dark:text-amber-200"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400" />
      <span>Mode Offline · Katalog TKPI & catatan tetap aktif</span>
    </div>
  );
};
