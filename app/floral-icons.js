// Loom's garden line icons. Geometry is local, lightweight and inherits text color.
const SVG_NS = 'http://www.w3.org/2000/svg';
const iconPaths = Object.freeze({
  today: [
    'M12 8.8c-2.6-2.5-2.3-5.2 0-5.2s2.6 2.7 0 5.2Z',
    'M14.9 10.1c.2-3.7 2.7-4.8 4.1-3.1s-.1 3.9-4.1 3.1Z',
    'M14 13.8c3.4 1.1 3.8 3.9 1.8 4.8s-4-.9-3.8-4.1',
    'M10 13.8c-3.4 1.1-3.8 3.9-1.8 4.8s4-.9 3.8-4.1',
    'M9.1 10.1C8.9 6.4 6.4 5.3 5 7s.1 3.9 4.1 3.1Z',
    'M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z'
  ],
  insights: [
    'M4 19.5h16M6.5 16v-3M10 16v-5M13.5 16V9',
    'M12.7 10.4c.1-5.1 3.8-6.2 7.3-6.1-.3 4.1-2.4 7-6.8 6.3M13.5 10.1l3.4-3'
  ],
  guides: [
    'M12 8.4C9.3 6.1 6.8 5.8 3.5 6.7v12.1c3.5-.9 6-.6 8.5 1.2 2.5-1.8 5-2.1 8.5-1.2V6.7c-3.3-.9-5.8-.6-8.5 1.7ZM12 8.4V20',
    'M6.3 10.5c1.5-.1 2.5.3 3.3 1.1m-3.3 2.3c1.5-.1 2.5.3 3.3 1.1M14.7 15.2l2.6-2.6m-2.9 1.9c-.4-2.2.8-3.8 3.6-4.1-.1 2.6-1.5 4-3.6 4.1Z'
  ],
  bookmark: ['M6.5 5.5A1.5 1.5 0 0 1 8 4h8a1.5 1.5 0 0 1 1.5 1.5v14L12 16l-5.5 3.5Z'],
  journal: [
    'M6 3.6h11.5A1.5 1.5 0 0 1 19 5.1v14a1.5 1.5 0 0 1-1.5 1.5H6A2 2 0 0 1 4 18.6v-13a2 2 0 0 1 2-2Zm1.2 0v17',
    'M12.8 12.5v4.4m0-4.4c-2.8-.5-3.3-2.5-2.2-3.2.8-.5 1.8.1 2.2 1 .4-.9 1.4-1.5 2.2-1 1.1.7.6 2.7-2.2 3.2Z'
  ],
  mood: [
    'M12 19.6C8 16.9 4 13.5 4 9.8c0-2.5 1.7-4.1 4.1-4.1 1.7 0 3 .9 3.9 2.3.9-1.4 2.2-2.3 3.9-2.3 2.4 0 4.1 1.6 4.1 4.1 0 3.7-4 7.1-8 9.8Z',
    'M9.6 12.1c.6 1.5 1.4 2.2 2.4 2.2s1.8-.7 2.4-2.2'
  ],
  energy: [
    'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4',
    'M12.9 7.1 8.4 13h3.2l-.5 3.9 4.5-5.9h-3.2l.5-3.9Z'
  ],
  symptoms: [
    'M9 14.9v4.8m0-4.8C5.7 15.2 4 12.8 4 9.5c3.6.1 5.3 1.8 5 5.4Zm0 2.1c.9-3.5 3.1-4.7 6.1-4.7-.3 3.1-2.4 5.2-6.1 4.7Z',
    'M15.5 4.2v5.6m-2.8-2.8h5.6M19.5 12v.1M6 5.6v.1'
  ],
  flow: [
    'M12 3.7C10.1 7.4 6.4 11.2 6.4 15a5.6 5.6 0 1 0 11.2 0c0-3.8-3.7-7.6-5.6-11.3Z',
    'M9.1 15.1c0 1.4.8 2.5 2 2.9'
  ],
  notes: [
    'M12 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5M7.5 16.5h5',
    'm10.6 11.9 6.6-6.6c.5-.5 1.3-.5 1.8 0l.7.7c.5.5.5 1.3 0 1.8l-6.6 6.6-3.1.6.6-3.1Zm5.6-5.6 2.5 2.5'
  ],
  pill: [
    'M6.3 17.7a4.2 4.2 0 0 1 0-6l5.4-5.4a4.2 4.2 0 0 1 6 6l-5.4 5.4a4.2 4.2 0 0 1-6 0Zm2.7-8.7 6 6',
    'm14.4 7.5-1.3 1.3'
  ],
  'calendar-drop': ['M12 2.7C9.4 7 5 11.4 5 15.7a7 7 0 0 0 14 0c0-4.3-4.4-8.7-7-13Z'],
  'calendar-mood': ['M12 21 4.4 13.7C-1.3 8.2 6.5 1.4 12 7c5.5-5.6 13.3 1.2 7.6 6.7L12 21Z'],
  'calendar-pill': ['m5.4 11.3 5.9-5.9a5.1 5.1 0 0 1 7.3 7.3l-5.9 5.9a5.1 5.1 0 0 1-7.3-7.3Zm2.6-2.6 7.3 7.3'],
  'calendar-pill-skipped': ['M7 16.8a3.7 3.7 0 0 1 0-5.3l4.5-4.5a3.7 3.7 0 0 1 5.3 5.3l-4.5 4.5a3.7 3.7 0 0 1-5.3 0ZM9.6 8.9l5.5 5.5M4 20 20 4'],
  'cycle-poppy': [
    'M12 6.9C8 1.3 2.9 5.1 5.6 9.1c-5.4.6-5.2 6.3-.2 6.7-1.7 4.7 3.9 6.8 6.6 2.8 2.7 4 8.3 1.9 6.6-2.8 5-.4 5.2-6.1-.2-6.7 2.7-4-2.4-7.8-6.4-2.2Z',
    'M12 9.2c-1.1 1.6-2.5 3.1-2.5 4.6a2.5 2.5 0 0 0 5 0c0-1.5-1.4-3-2.5-4.6Z'
  ],
  'cycle-tulip': [
    'M12 13.6c-4.4 0-7-3.6-7-8.8l3.6 2.5L12 3l3.4 4.3L19 4.8c0 5.2-2.6 8.8-7 8.8Z',
    'M12 13.6V22m0-2.4c-1-3.2-3.6-4.8-7.6-4.5.7 3.3 3.2 5.2 7.6 5.2m0-1.6c1.2-2.6 3.8-3.9 7.2-3.8-.7 3-3.2 4.7-7.2 4.9'
  ],
  'cycle-peony': [
    'M12 4.8C9.5 1.2 5.5 2.2 5.4 6c-3.9 0-4.8 4.3-1.7 6.3-1.7 3.6 1.4 6.5 4.9 4.9.7 3.8 5.9 3.8 6.7 0 3.6 1.6 6.6-1.3 4.9-4.9 3.1-2 2.2-6.3-1.7-6.3-.1-3.8-4.1-4.8-6.5-1.2Z',
    'M12 7.1v7.8m-3.9-3.9h7.8m-6.3-2.4 4.8 4.8m0-4.8-4.8 4.8'
  ],
  'cycle-cosmos': [
    'M14.8 2.5a8.3 8.3 0 0 0 6.6 12 9.5 9.5 0 1 1-6.6-12Z',
    'M18.8 3.2v5.6m-2.8-2.8h5.6M8.6 13.6c-1.7-2.2-3.3-1.1-2.9.2.2.7 1.3 1.4 2.9 2.2 1.6-.8 2.7-1.5 2.9-2.2.4-1.3-1.2-2.4-2.9-.2Z'
  ],
  'cycle-paused': [
    'M4.6 6.6h14.8v12.2a1.8 1.8 0 0 1-1.8 1.8H6.4a1.8 1.8 0 0 1-1.8-1.8Z',
    'M8 3.6v5.1m8-5.1v5.1m-6.6 3.3v4.3m5.2-4.3v4.3'
  ],
  dates: [
    'M7 3.8v3.2m10-3.2v3.2M4 9.6h16M6 5.5h12a2 2 0 0 1 2 2v11.2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2Z',
    'M12 17.7v-1.9m0 0c-2.9-.1-3.7-1.9-3.7-3.3 1.6-.2 2.8.3 3.7 1.7.9-1.4 2.1-1.9 3.7-1.7 0 1.4-.8 3.2-3.7 3.3Z'
  ],
  cycle: [
    'M20 10.5a8.1 8.1 0 0 0-13.8-4.6L4 8.3m0 0h4.2M4 8.3V4m0 9.5a8.1 8.1 0 0 0 13.8 4.6l2.2-2.4m0 0h-4.2m4.2 0V20',
    'M12 7.8c-.9 1.7-2.7 3.4-2.7 5.1a2.7 2.7 0 1 0 5.4 0c0-1.7-1.8-3.4-2.7-5.1Z'
  ],
  patterns: [
    'M4 18h16M5 15l4-4 3.4 2.6L18.5 7M15.5 7h3v3',
    'M5 7.7v.1M8 5.1v.1M11 7.7v.1'
  ],
  personal: [
    'M12 18.8c-3.2-2.1-6.3-4.8-6.3-7.5a3.3 3.3 0 0 1 6.3-1.4 3.3 3.3 0 0 1 6.3 1.4c0 2.7-3.1 5.4-6.3 7.5Z',
    'M12 3v3m-1.5-1.5h3M4 15.4v2m-1-1h2m15-1v2m-1-1h2'
  ],
  nutrition: ['M4 12h16a7.2 7.2 0 0 1-7.2 7.2h-1.6A7.2 7.2 0 0 1 4 12Zm5.5 9h5','M12 10.5c-2-.5-3.5-2-3.5-4.5 2.2.1 3.8 1.1 4.1 3.4m-.5 1c.5-3.2 2-4.9 5-5.4-.1 2.7-1.8 4.4-5 5.4Z'],
  close: ['m6.7 6.7 10.6 10.6m0-10.6L6.7 17.3'],
  'back-arrow': ['M19 12H5m7-7-7 7 7 7'],
  previous: ['m14.3 5.8-6.2 6.2 6.2 6.2'],
  next: ['m9.7 5.8 6.2 6.2-6.2 6.2'],
  tools:['M12 3.5c0 4.7-2.6 7.4-7.5 8.5 4.9 1.2 7.5 3.9 7.5 8.5 0-4.6 2.6-7.3 7.5-8.5-4.9-1.1-7.5-3.8-7.5-8.5Z','M4 5.5h4m-2-2v4m11 11h3m-1.5-1.5v3'],
  night:['M19.9 15.4A8.2 8.2 0 0 1 9 4a8.4 8.4 0 1 0 10.9 11.4Z','M17.5 4v5m-2.5-2.5h5'],
  games:['M12 4.5c-3.2-2.3-6.4.1-5.6 3.7-3.9.7-4.5 5.1-.8 6.7-.7 3.9 3.1 6.5 6.4 4 3.3 2.5 7.1-.1 6.4-4 3.7-1.6 3.1-6-.8-6.7.8-3.6-2.4-6-5.6-3.7Z','M14.7 12a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 0 1 5.4 0Z'],
  store: ['M5 9h14l1.4 11H3.6ZM9 9V6a3 3 0 0 1 6 0v3','M12 12v5m-2.5-2.5h5'],
  settings: [
    'M12 7.5V4.3m0 15.4v-3.2m4.5-4.5h3.2m-15.4 0h3.2m7.7-3.2 2.3-2.3m-11 11 2.3-2.3m0-6.4L6.5 6.5m11 11-2.3-2.3',
    'M15.8 12a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 0 1 7.6 0Z'
  ]
});

export function floralIcon(name, extraClass = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '1em');
  svg.setAttribute('height', '1em');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.65');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', extraClass ? 'floral-icon ' + extraClass : 'floral-icon');
  const key = typeof name === 'string' ? name.toLowerCase() : '';
  for (const d of Object.hasOwn(iconPaths, key) ? iconPaths[key] : iconPaths.today) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

export function tabIcon(name) {
  if (name !== 'Today') return floralIcon(name, 'tab-glyph');
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '1em');
  svg.setAttribute('height', '1em');
  svg.setAttribute('class', 'tab-glyph loom-today-glyph');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const mark = document.createElementNS(SVG_NS, 'rect');
  mark.setAttribute('width', '24');
  mark.setAttribute('height', '24');
  svg.append(mark);
  return svg;
}

export function backArrow(button,onBack,label='Back',className=''){
  const control=button('',onBack,'quiet loom-back-arrow'+(className?' '+className:''));
  control.setAttribute('aria-label',label);
  control.title=label;
  control.append(floralIcon('back-arrow'));
  return control;
}
