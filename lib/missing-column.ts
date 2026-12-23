// lib/missing-column.ts
//
// Recognises the error a write gets when it names a column the database
// doesn't have yet: the column's migration hasn't been applied. PostgREST
// answers PGRST204 ("Could not find the 'x' column of 't' in the schema
// cache"); Postgres itself 42703 (column "x" ... does not exist).
//
// Saves that carry a new, optional column use it to keep working before
// the migration: when the new fields still hold their defaults they retry
// without them, and otherwise they say the database update is missing
// instead of showing a raw database error. Pure.

type DbError = { code?: string | null; message?: string | null } | null | undefined;

export function isMissingColumnError(error: DbError, columns: readonly string[]): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const message = error.message ?? "";
  if (code !== "PGRST204" && code !== "42703" && !/schema cache|does not exist/i.test(message)) return false;
  return columns.some((column) => message.includes(`'${column}'`) || message.includes(`"${column}"`));
}

export const DATABASE_UPDATE_NEEDED =
  "This needs a database update that hasn't been applied yet. Ask the developer to apply it.";
