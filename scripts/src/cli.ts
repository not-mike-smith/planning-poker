#!/usr/bin/env tsx
import { closeSession, createSession, SessionNotFoundError } from './commands/session.js';
import {
  addFieldType,
  FieldTypeNotFoundError,
  listFieldTypes,
  removeFieldType,
  renameFieldType,
} from './commands/fieldType.js';
import {
  addCard,
  CardNotFoundError,
  editCardDescription,
  editCardValue,
  listCards,
  removeCard,
  reorderCard,
} from './commands/card.js';

const USAGE = `planning-poker-admin — run locally with your own AWS credentials (never deployed)

Usage:
  planning-poker-admin session create
  planning-poker-admin session close <sessionId>

  planning-poker-admin field-type add <name>
  planning-poker-admin field-type rename <fieldTypeId> <newName>
  planning-poker-admin field-type remove <fieldTypeId>
  planning-poker-admin field-type list

  planning-poker-admin card add <fieldTypeId> <value> <description>
  planning-poker-admin card edit-value <fieldTypeId> <cardId> <newValue>
  planning-poker-admin card edit-description <fieldTypeId> <cardId> <newDescription>
  planning-poker-admin card remove <fieldTypeId> <cardId>
  planning-poker-admin card reorder <fieldTypeId> <cardId> <up|down>
  planning-poker-admin card list <fieldTypeId>

Quote multi-word names/descriptions, e.g.: field-type add "Story Points"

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

  if (group === 'field-type') {
    return handleFieldType(subcommand, rest);
  }

  if (group === 'card') {
    return handleCard(subcommand, rest);
  }

  console.log(USAGE);
  return group === undefined ? 0 : 1;
}

async function handleFieldType(subcommand: string | undefined, rest: string[]): Promise<number> {
  if (subcommand === 'add') {
    const name = rest[0];
    if (!name) {
      console.error('usage: planning-poker-admin field-type add <name>');
      return 1;
    }
    const estimatedFieldTypeId = await addFieldType(name);
    console.log(`Created field type ${estimatedFieldTypeId} (${name})`);
    return 0;
  }

  if (subcommand === 'rename') {
    const [estimatedFieldTypeId, newName] = rest;
    if (!estimatedFieldTypeId || !newName) {
      console.error('usage: planning-poker-admin field-type rename <fieldTypeId> <newName>');
      return 1;
    }
    try {
      await renameFieldType(estimatedFieldTypeId, newName);
    } catch (err) {
      if (err instanceof FieldTypeNotFoundError) {
        console.error(err.message);
        return 1;
      }
      throw err;
    }
    console.log(`Renamed field type ${estimatedFieldTypeId} to ${newName}`);
    return 0;
  }

  if (subcommand === 'remove') {
    const estimatedFieldTypeId = rest[0];
    if (!estimatedFieldTypeId) {
      console.error('usage: planning-poker-admin field-type remove <fieldTypeId>');
      return 1;
    }
    await removeFieldType(estimatedFieldTypeId);
    console.log(`Removed field type ${estimatedFieldTypeId} (and its Card Pool)`);
    return 0;
  }

  if (subcommand === 'list') {
    const fieldTypes = await listFieldTypes();
    if (fieldTypes.length === 0) {
      console.log('(no field types yet)');
    }
    for (const f of fieldTypes) {
      console.log(`${f.estimatedFieldTypeId}\t${f.name}`);
    }
    return 0;
  }

  console.log(USAGE);
  return 1;
}

async function handleCard(subcommand: string | undefined, rest: string[]): Promise<number> {
  if (subcommand === 'add') {
    const [estimatedFieldTypeId, rawValue, description] = rest;
    const value = Number(rawValue);
    if (!estimatedFieldTypeId || !rawValue || Number.isNaN(value) || !description) {
      console.error('usage: planning-poker-admin card add <fieldTypeId> <value> <description>');
      return 1;
    }
    const cardId = await addCard(estimatedFieldTypeId, value, description);
    console.log(`Created card ${cardId} (${value} — ${description})`);
    return 0;
  }

  if (subcommand === 'edit-value') {
    const [estimatedFieldTypeId, cardId, rawValue] = rest;
    const value = Number(rawValue);
    if (!estimatedFieldTypeId || !cardId || Number.isNaN(value)) {
      console.error(
        'usage: planning-poker-admin card edit-value <fieldTypeId> <cardId> <newValue>',
      );
      return 1;
    }
    return withCardNotFoundHandling(async () => {
      await editCardValue(estimatedFieldTypeId, cardId, value);
      console.log(`Updated card ${cardId} value to ${value}`);
    });
  }

  if (subcommand === 'edit-description') {
    const [estimatedFieldTypeId, cardId, description] = rest;
    if (!estimatedFieldTypeId || !cardId || !description) {
      console.error(
        'usage: planning-poker-admin card edit-description <fieldTypeId> <cardId> <newDescription>',
      );
      return 1;
    }
    return withCardNotFoundHandling(async () => {
      await editCardDescription(estimatedFieldTypeId, cardId, description);
      console.log(`Updated card ${cardId} description to "${description}"`);
    });
  }

  if (subcommand === 'remove') {
    const [estimatedFieldTypeId, cardId] = rest;
    if (!estimatedFieldTypeId || !cardId) {
      console.error('usage: planning-poker-admin card remove <fieldTypeId> <cardId>');
      return 1;
    }
    await removeCard(estimatedFieldTypeId, cardId);
    console.log(`Removed card ${cardId}`);
    return 0;
  }

  if (subcommand === 'reorder') {
    const [estimatedFieldTypeId, cardId, direction] = rest;
    if (!estimatedFieldTypeId || !cardId || (direction !== 'up' && direction !== 'down')) {
      console.error('usage: planning-poker-admin card reorder <fieldTypeId> <cardId> <up|down>');
      return 1;
    }
    return withCardNotFoundHandling(async () => {
      const moved = await reorderCard(estimatedFieldTypeId, cardId, direction);
      console.log(
        moved ? `Moved card ${cardId} ${direction}` : `Card ${cardId} is already at the boundary`,
      );
    });
  }

  if (subcommand === 'list') {
    const estimatedFieldTypeId = rest[0];
    if (!estimatedFieldTypeId) {
      console.error('usage: planning-poker-admin card list <fieldTypeId>');
      return 1;
    }
    const cards = await listCards(estimatedFieldTypeId);
    if (cards.length === 0) {
      console.log('(no cards yet)');
    }
    for (const c of cards) {
      console.log(`${c.cardId}\t${c.value}\t${c.description}`);
    }
    return 0;
  }

  console.log(USAGE);
  return 1;
}

async function withCardNotFoundHandling(fn: () => Promise<void>): Promise<number> {
  try {
    await fn();
    return 0;
  } catch (err) {
    if (err instanceof CardNotFoundError) {
      console.error(err.message);
      return 1;
    }
    throw err;
  }
}

const exitCode = await main(process.argv.slice(2));
process.exitCode = exitCode;
