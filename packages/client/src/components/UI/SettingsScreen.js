import React from 'react';
import { useSettings } from '../../context/SettingsContext';
import StartHelpSelect from './StartHelpSelect';

const styles = {
  container: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    background: '#1a1a2e',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    fontFamily: 'Arial, sans-serif',
    color: 'white',
    overflowY: 'auto'
  },
  title: {
    fontSize: '32px',
    fontWeight: 'bold',
    marginBottom: '24px'
  },
  card: {
    background: 'rgba(255,255,255,0.1)',
    borderRadius: '16px',
    padding: '30px',
    width: '400px',
    maxWidth: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: '22px'
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  sectionTitle: {
    fontSize: '12px',
    letterSpacing: '1.5px',
    textTransform: 'uppercase',
    color: '#8f94b8'
  },
  toggle: {
    display: 'flex',
    gap: '12px',
    alignItems: 'flex-start',
    cursor: 'pointer'
  },
  checkbox: {
    width: '18px',
    height: '18px',
    marginTop: '1px',
    accentColor: '#4488ff',
    cursor: 'pointer'
  },
  toggleLabel: {
    fontSize: '14px',
    fontWeight: 'bold'
  },
  help: {
    fontSize: '13px',
    lineHeight: 1.4,
    color: '#aaaaaa',
    marginTop: '4px'
  },
  backButton: {
    padding: '14px',
    fontSize: '16px',
    fontWeight: 'bold',
    borderRadius: '8px',
    border: 'none',
    cursor: 'pointer',
    background: '#4488ff',
    color: 'white'
  }
};

// Settings kept in this browser: how the board helps you, and the rules for games against bots
function SettingsScreen({ onBack }) {
  const { settings, updateSetting } = useSettings();

  return (
    <div style={styles.container}>
      <div style={styles.title}>Settings</div>

      <div style={styles.card}>
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Board</div>
          <label style={styles.toggle} htmlFor="setting-move-targets">
            <input
              id="setting-move-targets"
              type="checkbox"
              style={styles.checkbox}
              checked={settings.showMoveTargets}
              onChange={(event) => updateSetting('showMoveTargets', event.target.checked)}
            />
            <span>
              <span style={styles.toggleLabel}>Show where a pin can move</span>
              <div style={styles.help}>
                Marks the spots a selected pin can reach. Turn it off to count the moves yourself, as on
                a real board. Clicking a correct spot still moves the pin.
              </div>
            </span>
          </label>
        </div>

        <div style={styles.section}>
          <div style={styles.sectionTitle}>Rules for games against bots</div>
          <StartHelpSelect
            id="setting-start-help"
            value={settings.startHelp}
            onChange={(value) => updateSetting('startHelp', value)}
          />
          <div style={styles.help}>In online games the room's host picks the rules in the waiting room.</div>
        </div>

        <button style={styles.backButton} onClick={onBack}>Done</button>
      </div>
    </div>
  );
}

export default SettingsScreen;
