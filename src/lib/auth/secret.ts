export function getSessionSecret(): string {
  const secret =
    process.env.SESSION_SECRET ||
    process.env.INTERNAL_API_SECRET ||
    undefined;

  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "SESSION_SECRET must be set to a secure random string (min 32 chars) in production",
      );
    }
    return "dev-only-session-secret-not-for-production-use";
  }

  return secret;
}
