#!/usr/bin/env tsx
import { closeSession, createSession, SessionNotFoundError } from './commands/session.js';

const USAGE = `planning-poker-admin — run locally with your own AWS credentials (never deployed)

Usage:
  planning-poker-admin session create
  planning-poker-admin session close <sessionId>
  planning-poker-admin field-type <add|remove|rename> ...   (not yet implemented)
  planning-poker-admin card <add|remove|edit-value|edit-description|reorder> ...   (not yet implemented)

Set PLANNING_POKER_SITE_URL to your CloudFront domain (see RUNBOOK.md) so 'session create'
can print a full shareable link.`;

async function main(argv: string[]): Promise<number> {
  const [group, subcommand, ...rest] = argv;

  if (group === 'session' && subcommand === 'create') {
    const sessionId = await createSession();
    const siteUrl = process.env.PLANNING_POKER_SITE_URL;
    console.log(`Created session ${sessionId}`);
    console.log(
      siteUrl
        ? `Share this link: ${siteUrl}/session/${sessionId}`
        : `Session path: /session/${sessionId}`,
    );
    return 0;
  }

  if (group === 'session' && subcommand === 'close') {
    const sessionId = rest[0];
    if (!sessionId) {
      console.error('usage: planning-poker-admin session close <sessionId>');
      return 1;
    }
    try {
      await closeSession(sessionId);
    } catch (err) {
      if (err instanceof SessionNotFoundError) {
        console.error(err.message);
        return 1;
      }
      throw err;
    }
    console.log(`Closed session ${sessionId}`);
    return 0;
  }

  if (group === 'field-type' || group === 'card') {
    console.log(
      `${group} ${subcommand ?? ''}: not yet implemented — coming with Facilitator ticket queue support`,
    );
    return 0;
  }

  console.log(USAGE);
  return group === undefined ? 0 : 1;
}

const exitCode = await main(process.argv.slice(2));
process.exitCode = exitCode;
