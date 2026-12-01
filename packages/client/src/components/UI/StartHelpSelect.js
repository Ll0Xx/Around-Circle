import React from 'react';
import { START_HELP } from 'around-circle-shared';

export const START_HELP_OPTIONS = [
  { value: START_HELP.OFF, label: 'Off (standard rules)' },
  { value: START_HELP.FIRST_ROLL, label: 'First roll of the game' },
  { value: START_HELP.ALL_IN_START, label: 'While all your pins are in Start' }
];

export const startHelpLabel = (value) =>
  START_HELP_OPTIONS.find(option => option.value === value)?.label ?? START_HELP_OPTIONS[0].label;

const styles = {
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  label: {
    fontSize: '14px',
    fontWeight: 'bold'
  },
  select: {
    padding: '10px 12px',
    fontSize: '15px',
    borderRadius: '8px',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    background: '#2a2a44',
    color: 'white'
  },
  help: {
    fontSize: '13px',
    lineHeight: 1.4,
    color: '#aaaaaa'
  }
};

// Picker for the "easy start" rule: when one die is a guaranteed 1, so nobody waits
// turn after turn for the 1 that brings the first pin out
function StartHelpSelect({ id, value, onChange }) {
  return (
    <div style={styles.field}>
      <label htmlFor={id} style={styles.label}>Easy start</label>
      <select id={id} style={styles.select} value={value} onChange={(event) => onChange(event.target.value)}>
        {START_HELP_OPTIONS.map(option => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
      <div style={styles.help}>
        When it applies, one die always shows 1 and the other is rolled as usual, so a pin can leave Start.
      </div>
    </div>
  );
}

export default StartHelpSelect;
