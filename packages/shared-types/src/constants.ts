/** How often a connected client must send a `heartbeat` action to stay visible in the roster. */
export const HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000;

/** A User not heard from in this long is filtered out of broadcast/roster state, regardless of whether DynamoDB has physically expired their item yet. */
export const USER_STALE_AFTER_MS = 15 * 60 * 1000;

/** Storage-hygiene backstops only — see DATA-MODEL.md for why these are never load-bearing for correctness. */
export const CONNECTION_TTL_SECONDS = 2 * 60 * 60;
export const USER_TTL_SECONDS = 24 * 60 * 60;

/** DynamoDB table names — a single source of truth shared by infra/lib/data-stack.ts and the admin CLI. */
export const DATA_TABLE_NAME = 'PlanningPoker-Data';
export const ADMIN_CONFIG_TABLE_NAME = 'PlanningPoker-AdminConfig';
