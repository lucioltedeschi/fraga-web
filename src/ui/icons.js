const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

export const ICON = {
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  back: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  next: svg('<path d="M9 6l6 6-6 6"/>'),
  prev: svg('<path d="M15 6l-6 6 6 6"/>'),
  replay: svg('<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/>'),
  play: svg('<path d="M8 5l11 7-11 7z"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  points: svg('<circle cx="12" cy="12" r="2.4"/><circle cx="12" cy="12" r="7.5" stroke-dasharray="2.5 3"/>'),
  sun: svg('<circle cx="12" cy="12" r="3.6"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>'),
  dish: svg('<path d="M3 16h18M5 16a7 7 0 0 1 14 0M12 9V7M10 7h4"/>'),
  eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
  eyeOff: svg('<path d="M3 3l18 18M10.6 6a9 9 0 0 1 1.4-.1c6 0 9.5 6.1 9.5 6.1a16 16 0 0 1-2.7 3.4M6.2 7.4C3.8 9.1 2.5 12 2.5 12s3.5 6.5 9.5 6.5a9 9 0 0 0 3.6-.7"/>'),
  expand: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  shrink: svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
  video: svg('<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/>'),
  layers: svg('<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>'),
  isolate: svg('<rect x="8" y="8" width="8" height="8" rx="1.5"/><path d="M3 7V3h4M21 7V3h-4M3 17v4h4M21 17v4h-4"/>'),
  reset: svg('<path d="M12 4a8 8 0 1 1-7.6 5.5"/><path d="M4 4v5h5"/>'),
  home: svg('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'),
};
