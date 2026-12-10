export type Screen =
  | { name: 'login' }
  | { name: 'home' }
  | { name: 'x01-setup' }
  | { name: 'x01-game' }
  | { name: 'atc-setup' }
  | { name: 'atc-game' }
  | { name: '121-setup' }
  | { name: '121-game' }
  | { name: 'shanghai-setup' }
  | { name: 'shanghai-game' }
  | { name: 'halveit-setup' }
  | { name: 'halveit-game' }
  | { name: 'stats' }
  | { name: 'history' };

export type Navigate = (s: Screen) => void;
