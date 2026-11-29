import { defineTheme } from '@astryxdesign/core/theme';

/**
 * Primed theme for Astryx.
 *
 * Every colour points at a variable from design/tokens.css instead of a hex
 * value, so tokens.css stays the single source of truth (CLAUDE.md). Light and
 * dark are resolved by `data-theme` on the surrounding frame, which is why the
 * values are plain strings and not [light, dark] tuples.
 */
export const primedTheme = defineTheme({
  name: 'primed',
  typography: {
    scale: { base: 15, ratio: 1.2 },
    body: { family: 'Inter', fallbacks: 'system-ui, sans-serif' },
    heading: {
      family: 'Bricolage Grotesque',
      fallbacks: "'Helvetica Neue', Arial, sans-serif",
      weights: { 1: 'bold', 2: 'bold', 3: 'bold', 4: 'bold' },
    },
    code: { family: 'ui-monospace', fallbacks: 'monospace' },
  },
  // D-187: short, soft transitions.
  motion: { fast: 100, medium: 240, slow: 300, ratio: 0.75 },
  tokens: {
    // Surfaces
    '--color-background-body': 'var(--bg)',
    '--color-background-surface': 'var(--surface)',
    '--color-background-card': 'var(--surface)',
    '--color-background-popover': 'var(--tonal)',
    '--color-background-muted': 'var(--tonal)',
    '--color-neutral': 'var(--tonal)',
    '--color-overlay': 'var(--scrim)',
    '--color-overlay-hover': 'var(--divider)',
    '--color-overlay-pressed': 'var(--bar-track)',
    '--color-skeleton': 'var(--tonal)',
    // DESIGN.md §3: no hard shadows.
    '--color-shadow': 'transparent',

    // Accent: protein, primary actions, training marker only
    '--color-accent': 'var(--accent)',
    '--color-accent-muted': 'var(--accent-track)',
    '--color-on-accent': 'var(--on-accent)',
    '--color-text-accent': 'var(--accent-text)',
    '--color-icon-accent': 'var(--accent-text)',

    // Text and icons
    '--color-text-primary': 'var(--text)',
    '--color-text-secondary': 'var(--text-muted)',
    '--color-text-disabled': 'var(--text-muted)',
    '--color-icon-primary': 'var(--text)',
    '--color-icon-secondary': 'var(--text-muted)',
    '--color-border': 'var(--input-border)',
    '--color-border-emphasized': 'var(--input-border)',
    '--focus-outline-color': 'var(--accent-text)',

    // Rating (kcal ±5 %), mapped onto Astryx status roles at token level only.
    // Primed semantics: "unter Soll" and "über Soll" are not errors.
    // Badge reads the strong fills: without these, Astryx shows a traffic light
    // (full green/yellow/red), which DESIGN.md §3 rules out.
    '--color-success': 'var(--status-ok-bg)',
    '--color-on-success': 'var(--status-ok-fg)',
    '--color-warning': 'var(--status-low-bg)',
    '--color-on-warning': 'var(--status-low-fg)',
    '--color-error': 'var(--status-high-bg)',
    '--color-on-error': 'var(--status-high-fg)',
    '--color-success-muted': 'var(--status-ok-bg)',
    '--color-on-success-muted': 'var(--status-ok-fg)',
    '--color-text-success': 'var(--status-ok-fg)',
    '--color-warning-muted': 'var(--status-low-bg)',
    '--color-on-warning-muted': 'var(--status-low-fg)',
    '--color-text-warning': 'var(--status-low-fg)',
    '--color-error-muted': 'var(--status-high-bg)',
    '--color-on-error-muted': 'var(--status-high-fg)',
    '--color-text-error': 'var(--status-high-fg)',

    // Shape (DESIGN.md §5)
    '--radius-inner': '10px',
    '--radius-element': 'var(--r-input)',
    '--radius-container': 'var(--r-card)',
    '--radius-page': 'var(--r-sheet)',
  },
});
