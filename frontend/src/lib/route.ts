export function getSessionIdFromPath(pathname: string): string | null {
  const match = /^\/session\/([^/]+)\/?$/.exec(pathname);
  return match?.[1] ?? null;
}
