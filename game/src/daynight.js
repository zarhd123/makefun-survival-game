// Day and night: where the clock is, how bright the world is, what the sky looks like.
import { DAY_FRACTION, DAY_LENGTH, DUSK_FRACTION, NIGHT_FRACTION } from './config.js';

export function phaseOf(dayTime) {
  const f = dayTime / DAY_LENGTH;
  if (f < DAY_FRACTION) return 'day';
  if (f < DAY_FRACTION + DUSK_FRACTION) return 'dusk';
  if (f < DAY_FRACTION + DUSK_FRACTION + NIGHT_FRACTION) return 'night';
  return 'dawn';
}

export function lightLevel(dayTime) {
  const phase = phaseOf(dayTime);
  if (phase === 'day') return 1;
  if (phase === 'dusk') return 0.55;
  if (phase === 'night') return 0.22;
  return 0.7;
}

export function isNight(dayTime) {
  return phaseOf(dayTime) === 'night';
}

export function skyPalette(dayTime) {
  const phase = phaseOf(dayTime);
  if (phase === 'day') return { top: '#7fb8e8', bottom: '#cfe8b8', ground: '#6f9a4e', fog: 'rgba(200,220,230,0.10)' };
  if (phase === 'dusk') return { top: '#5a4a7a', bottom: '#e8915a', ground: '#5d7a42', fog: 'rgba(230,160,110,0.14)' };
  if (phase === 'night') return { top: '#0c1226', bottom: '#1d2b4a', ground: '#2e4426', fog: 'rgba(120,140,190,0.16)' };
  return { top: '#8a7ab8', bottom: '#f2c98a', ground: '#5d7a42', fog: 'rgba(240,200,140,0.12)' };
}

export function clockLabel(day, dayTime) {
  const phase = phaseOf(dayTime);
  const names = { day: 'Day', dusk: 'Dusk', night: 'Night', dawn: 'Dawn' };
  return `Day ${day} · ${names[phase]}`;
}
