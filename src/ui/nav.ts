export type Screen =
  | { name: 'login' }
  | { name: 'home' }
  | { name: 'players' }
  | { name: 'x01-setup' }
  | { name: 'x01-game' }
  | { name: 'atc-setup' }
  | { name: 'atc-game' }
  | { name: 'stats' }
  | { name: 'history' };

export type Navigate = (s: Screen) => void;
