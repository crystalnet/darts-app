// Player names are unique ignoring case and surrounding whitespace
// (migrations/0002_unique_player_names.sql). Callers pass already-trimmed names.

/** True if another player (optionally other than `exceptId`) already has this name. */
export async function nameTaken(db: D1Database, name: string, exceptId = ''): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 FROM players WHERE lower(trim(name)) = lower(?) AND id != ?')
    .bind(name, exceptId)
    .first()
  return row !== null
}

const errText = (e: unknown) => (e instanceof Error ? `${e.message} ${e.cause ?? ''}` : String(e))

/** The unique name index fired (a concurrent write slipped past nameTaken). */
export const isNameConflict = (e: unknown) => /idx_players_name_unique/.test(errText(e))

/** Any UNIQUE / PRIMARY KEY violation. */
export const isUniqueViolation = (e: unknown) => /UNIQUE|PRIMARY KEY/i.test(errText(e))
