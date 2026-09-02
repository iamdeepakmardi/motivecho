/** Returns true when running in production mode. */
export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** Returns true when in-memory fallbacks are allowed (dev/test only). */
export function allowMemoryFallback(): boolean {
  return !isProduction();
}

/** Throws if database is unavailable in production. */
export function requireDb<T>(db: T | null): T {
  if (!db) {
    if (isProduction()) {
      throw new Error("DATABASE_UNAVAILABLE");
    }
    throw new Error("Database connection unavailable");
  }
  return db;
}
