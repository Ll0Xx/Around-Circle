import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { DEFAULT_RULES, normalizeRules } from 'around-circle-shared';

const STORAGE_KEY = 'aroundCircle.settings';

export const DEFAULT_SETTINGS = {
  showMoveTargets: true,              // mark the spots a selected pin can move to
  startHelp: DEFAULT_RULES.startHelp  // rule for games against bots (online, the host picks it)
};

// Saved settings may be missing, outdated or unreadable (private windows, blocked storage)
const loadSettings = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    return {
      showMoveTargets: typeof saved.showMoveTargets === 'boolean' ? saved.showMoveTargets : DEFAULT_SETTINGS.showMoveTargets,
      startHelp: normalizeRules(saved).startHelp
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

const saveSettings = (settings) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Nowhere to keep them; they last until the page is closed
  }
};

const SettingsContext = createContext(null);

// The player's own settings, kept in this browser
export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(loadSettings);

  const updateSetting = useCallback((key, value) => {
    setSettings(current => {
      const next = { ...current, [key]: value };
      saveSettings(next);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ settings, updateSetting }), [settings, updateSetting]);

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
