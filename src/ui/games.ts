import type { Screen } from './nav';

export type GameKey = 'x01' | 'atc' | '121' | 'shanghai' | 'halveit';

export interface GameMeta {
  key: GameKey;
  name: string;
  image: string;
  setup: Screen['name'];
  game: Screen['name'];
  available: boolean;
}

// Home order. 121, Shanghai and Halve-It stay unavailable until their screens (Task B7) land.
export const GAMES: GameMeta[] = [
  { key: 'x01', name: 'X01', image: 'img/games/x01.webp', setup: 'x01-setup', game: 'x01-game', available: true },
  { key: 'atc', name: 'Around the Clock', image: 'img/games/atc.webp', setup: 'atc-setup', game: 'atc-game', available: true },
  { key: '121', name: '121', image: 'img/games/121.webp', setup: '121-setup', game: '121-game', available: false },
  { key: 'shanghai', name: 'Shanghai', image: 'img/games/shanghai.webp', setup: 'shanghai-setup', game: 'shanghai-game', available: false },
  { key: 'halveit', name: 'Halve-It', image: 'img/games/halveit.webp', setup: 'halveit-setup', game: 'halveit-game', available: false },
];

export function findGame(key: GameKey): GameMeta {
  const meta = GAMES.find((g) => g.key === key);
  if (!meta) throw new Error(`Unknown game: ${key}`);
  return meta;
}

export function gameName(type: GameKey): string {
  return findGame(type).name;
}

export function gameImageUrl(meta: GameMeta): string {
  return import.meta.env.BASE_URL + meta.image;
}

export interface PhotoCredit { game: GameKey; title: string; author: string | null; licence: string; url: string }

const file = (f: string) => `https://commons.wikimedia.org/wiki/File:${f}`;

export const PHOTO_CREDITS: PhotoCredit[] = [
  { game: 'x01', title: 'Harry Payne Darts Player 01', author: null, licence: 'CC0',
    url: file('Harry_Payne_Darts_Player_01.jpg') },
  { game: 'atc', title: 'Clock Tower - Palace of Westminster, London - September 2006-2', author: 'Diliff', licence: 'CC BY 3.0',
    url: file('Clock_Tower_-_Palace_of_Westminster,_London_-_September_2006-2.jpg') },
  { game: '121', title: 'Bike path and running path in Shanghai, China', author: 'Felix Běhavý', licence: 'CC BY 4.0',
    url: file('Bike_path_and_running_path_in_Shanghai,_China.jpg') },
  { game: 'shanghai', title: 'Pudong Skyline (39771020425)', author: 'David Stanley', licence: 'CC BY 2.0',
    url: file('Pudong_Skyline_(39771020425).jpg') },
  { game: 'halveit', title: 'Cara cara orange cut in half', author: null, licence: 'Public domain',
    url: file('Cara_cara_orange_cut_in_half.JPG') },
];
