import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../../src/api/client', () => {
  class AuthError extends Error {}
  class ApiError extends Error {
    constructor(public status: number) {
      super(`status ${status}`);
    }
  }
  return {
    AuthError,
    ApiError,
    api: {
      players: vi.fn(),
      addPlayer: vi.fn(),
      updatePlayer: vi.fn(),
      putGame: vi.fn().mockResolvedValue(undefined),
    },
  };
});

import { api, ApiError, AuthError } from '../../src/api/client';
import AtcSetup from '../../src/ui/screens/AtcSetup';
import X01Setup from '../../src/ui/screens/X01Setup';
import { loadCurrent } from '../../src/storage/localGame';
import { loadRecent, recordGameStart } from '../../src/storage/recentPlayers';
import type { Player } from '../../src/domain/types';

const all: Player[] = [
  { id: 'a', name: 'Anna', isMe: true },
  { id: 'b', name: 'Ben', isMe: false },
  { id: 'c', name: 'Carla', isMe: false },
  { id: 'd', name: 'Dirk', isMe: false },
];

const btn = (name: string) => screen.getByRole('button', { name });
/** player row button: its name also holds the throw order and the Me badge */
const row = (name: string) => screen.getByRole('button', { name: new RegExp(`^\\d*${name}(Me)?$`) });
const pressed = (name: string) => row(name).getAttribute('aria-pressed') === 'true';
const find = () => screen.getByLabelText('Find or add player');
const type = (v: string) => fireEvent.change(find(), { target: { value: v } });
/** player names in the list, top to bottom */
const rows = () =>
  Array.from(document.querySelectorAll('.player-row__name')).map((e) => e.textContent);
const loaded = () => waitFor(() => expect(api.players).toHaveBeenCalled());

beforeEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
  vi.mocked(api.players).mockResolvedValue(all);
  vi.mocked(api.addPlayer).mockResolvedValue(undefined);
  vi.mocked(api.updatePlayer).mockResolvedValue(undefined);
});

describe('PlayerPicker list', () => {
  it('first use: shows all players and preselects me', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    await screen.findByText('Dirk');
    expect(rows()).toEqual(['Anna', 'Ben', 'Carla', 'Dirk']);
    expect(pressed('Anna')).toBe(true);
    expect(pressed('Ben')).toBe(false);
  });

  it('with history: lists recent players only and preselects the last lineup in order', async () => {
    recordGameStart('atc', ['c', 'b']);
    recordGameStart('atc', ['b', 'd']);
    recordGameStart('x01', ['a']); // other game type is ignored
    render(<AtcSetup navigate={vi.fn()} />);
    await screen.findByText('Dirk');
    expect(rows()).toEqual(['Ben', 'Dirk', 'Carla']);
    fireEvent.click(btn('Start'));
    expect(loadCurrent()?.game.playerIds).toEqual(['b', 'd']);
  });

  it('tap toggles; order follows taps; starting records the lineup for that game type', async () => {
    recordGameStart('x01', ['c', 'b']);
    render(<X01Setup navigate={vi.fn()} />);
    await screen.findByText('Carla');
    expect(pressed('Carla') && pressed('Ben')).toBe(true);
    fireEvent.click(row('Carla')); // deselect
    fireEvent.click(row('Carla')); // reselect -> now after Ben
    expect(pressed('Carla')).toBe(true);
    fireEvent.click(btn('Start game'));
    expect(loadCurrent()?.game.playerIds).toEqual(['b', 'c']);
    expect(loadRecent('x01')).toEqual({ recent: ['b', 'c'], last: ['b', 'c'] });
    expect(loadRecent('atc').last).toEqual([]);
  });

  it('allows at most 6 players', async () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, isMe: false }));
    vi.mocked(api.players).mockResolvedValue(many);
    render(<AtcSetup navigate={vi.fn()} />);
    await screen.findByText('P6');
    many.forEach((p) => fireEvent.click(row(p.name)));
    expect(pressed('P5')).toBe(true);
    expect(pressed('P6')).toBe(false);
  });
});

describe('Find or add player', () => {
  it('filters all players case-insensitively; tapping a result selects it and keeps it listed', async () => {
    recordGameStart('atc', ['a']);
    render(<AtcSetup navigate={vi.fn()} />);
    await loaded();
    await waitFor(() => expect(rows()).toEqual(['Anna']));
    type('IR');
    expect(rows()).toEqual(['Dirk']);
    fireEvent.click(row('Dirk'));
    expect((find() as HTMLInputElement).value).toBe('');
    expect(rows()).toEqual(['Anna', 'Dirk']);
    expect(pressed('Dirk')).toBe(true);
    fireEvent.click(btn('Start'));
    expect(loadCurrent()?.game.playerIds).toEqual(['a', 'd']);
  });

  it('exact existing name (any case, trimmed): no Add button, shows taken hint', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    await loaded();
    type('  ben ');
    expect(screen.getByText('Name already taken – pick it from the list')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Add/ })).toBeNull();
  });

  it('adds a new player with a client id and selects it', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    await screen.findByText('Dirk');
    type(' Eve ');
    fireEvent.click(btn("Add 'Eve'"));
    await screen.findByRole('button', { name: /^2Eve$/, pressed: true });
    const sent = vi.mocked(api.addPlayer).mock.calls[0][0];
    expect(sent).toMatchObject({ name: 'Eve' });
    expect(sent.id).toMatch(/^[0-9a-f-]{36}$/);
    expect((find() as HTMLInputElement).value).toBe('');
    expect(JSON.parse(localStorage.getItem('darts.players')!).map((p: Player) => p.name)).toContain('Eve');
    fireEvent.click(btn('Start'));
    expect(loadCurrent()?.game.playerIds).toEqual(['a', sent.id]);
  });

  it('Enter in the field adds the player', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    await loaded();
    type('Eve');
    fireEvent.submit(find().closest('form')!);
    await waitFor(() => expect(api.addPlayer).toHaveBeenCalledTimes(1));
  });

  it('first player ever becomes me and is selected', async () => {
    vi.mocked(api.players).mockResolvedValue([]);
    render(<X01Setup navigate={vi.fn()} />);
    await screen.findByText(/No players yet/);
    expect((btn('Start game') as HTMLButtonElement).disabled).toBe(true);
    type('Konsti');
    fireEvent.click(btn("Add 'Konsti'"));
    await screen.findByRole('button', { name: /^1KonstiMe$/, pressed: true });
    expect(JSON.parse(localStorage.getItem('darts.players')!)).toEqual([
      expect.objectContaining({ name: 'Konsti', isMe: true }),
    ]);
    expect((btn('Start game') as HTMLButtonElement).disabled).toBe(false);
  });

  it('409 from the server shows the taken message', async () => {
    vi.mocked(api.addPlayer).mockRejectedValue(new ApiError(409, 'x'));
    render(<AtcSetup navigate={vi.fn()} />);
    await loaded();
    type('Zed');
    fireEvent.click(btn("Add 'Zed'"));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Name already taken – pick it from the list');
    expect(screen.queryByRole('button', { name: /^\d*Zed(Me)?$/ })).toBeNull();
  });

  it('a network error shows a generic message; AuthError goes to login', async () => {
    vi.mocked(api.addPlayer).mockRejectedValueOnce(new TypeError('net'));
    const navigate = vi.fn();
    render(<AtcSetup navigate={navigate} />);
    await loaded();
    type('Zed');
    fireEvent.click(btn("Add 'Zed'"));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Could not save. Check your connection.');
    vi.mocked(api.addPlayer).mockRejectedValueOnce(new AuthError());
    fireEvent.click(btn("Add 'Zed'"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ name: 'login' }));
  });

  it('double submit creates only one player', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    await loaded();
    type('Dup');
    const form = find().closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await screen.findByRole('button', { name: /^\d*Dup(Me)?$/ });
    expect(api.addPlayer).toHaveBeenCalledTimes(1);
  });
});

describe('Edit player', () => {
  it('renames a player', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    await screen.findByText('Ben');
    fireEvent.click(btn('Edit Ben'));
    fireEvent.change(screen.getByRole("textbox", { name: "Player name" }), { target: { value: ' Benny ' } });
    fireEvent.click(btn('Save'));
    await screen.findByRole('button', { name: /^Benny$/ });
    expect(api.updatePlayer).toHaveBeenCalledWith('b', { name: 'Benny' });
  });

  it('rejects a name another player has, locally and on 409', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    await screen.findByText('Ben');
    fireEvent.click(btn('Edit Ben'));
    fireEvent.change(screen.getByRole("textbox", { name: "Player name" }), { target: { value: 'anna' } });
    fireEvent.click(btn('Save'));
    expect(within(screen.getByRole('dialog')).getByRole('alert').textContent).toBe('Name already taken – pick it from the list');
    expect(api.updatePlayer).not.toHaveBeenCalled();

    // Save stays disabled until the first (local) rejection settles
    await waitFor(() => expect((btn('Save') as HTMLButtonElement).disabled).toBe(false));
    vi.mocked(api.updatePlayer).mockRejectedValueOnce(new ApiError(409, 'x'));
    fireEvent.change(screen.getByRole("textbox", { name: "Player name" }), { target: { value: 'Other' } });
    fireEvent.click(btn('Save'));
    await waitFor(() => expect(api.updatePlayer).toHaveBeenCalledTimes(1)); // the 409 was consumed
    await waitFor(() => expect(within(screen.getByRole('dialog')).getByRole('alert').textContent).toBe('Name already taken – pick it from the list'));
    expect(screen.getByRole("textbox", { name: "Player name" })).toBeTruthy(); // editor stays open
  });

  it('an empty name on Save shows an error in the sheet and does not call the API', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    await screen.findByText('Ben');
    fireEvent.click(btn('Edit Ben'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Player name' }), { target: { value: '   ' } });
    fireEvent.click(btn('Save'));
    expect((await within(screen.getByRole('dialog')).findByRole('alert')).textContent).toBe('Enter a name');
    expect(api.updatePlayer).not.toHaveBeenCalled();
  });

  it('"This is me" marks the player exclusively', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    await screen.findByText('Ben');
    fireEvent.click(btn('Edit Ben'));
    fireEvent.click(screen.getByRole('switch', { name: 'This is me' }));
    await waitFor(() => expect(screen.getByRole('switch', { name: 'This is me' }).getAttribute('aria-checked')).toBe('true'));
    expect(api.updatePlayer).toHaveBeenCalledWith('b', { isMe: true });
    const cached = JSON.parse(localStorage.getItem('darts.players')!) as Player[];
    expect(cached.filter((p) => p.isMe).map((p) => p.id)).toEqual(['b']);
    fireEvent.click(btn('Cancel'));
    fireEvent.click(btn('Edit Anna'));
    expect(screen.getByRole('switch', { name: 'This is me' }).getAttribute('aria-checked')).toBe('false');
  });

  it('edit buttons are labelled per player', async () => {
    render(<AtcSetup navigate={vi.fn()} />);
    await screen.findByText('Dirk');
    expect(screen.getAllByRole('button', { name: /^Edit / })).toHaveLength(4);
  });
});
