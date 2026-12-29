import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { open, type Database } from 'sqlite';
import sqlite3 from 'sqlite3';

import { FsCasArtifactStore } from '../../../registry/domain/signet/db/graph/freeform/registry/artifact-store.js';
import type { D1ClientLike } from '../../../registry/domain/signet/db/graph/freeform/registry/d1-client.js';
import { D1GraphStore } from '../../../registry/domain/signet/db/graph/freeform/registry/d1-graph-store.js';
import { GraphWriteGate } from '../../../registry/application/services/graph-write-gate.js';
import { InMemoryGraphStore } from '../../../registry/domain/signet/db/graph/freeform/registry/graph-store.js';
import { JsonFileGraphStore } from '../../../registry/domain/signet/db/graph/freeform/registry/json-file-graph-store.js';
import { runTufBackendPack } from '../support/tuf-backend-pack.js';

type SqliteDb = Database<sqlite3.Database, sqlite3.Statement>;

const tempDirs: string[] = [];
const openDatabases: SqliteDb[] = [];

async function makeTempDir(label: string) {
  const dir = await mkdtemp(path.join(os.tmpdir(), `signet-${label}-`));
  tempDirs.push(dir);
  return dir;
}

async function openSqliteD1Client(filename: string): Promise<{
  client: D1ClientLike;
  close: () => Promise<void>;
}> {
  const db = (await open({
    filename,
    driver: sqlite3.Database,
  })) as SqliteDb;
  openDatabases.push(db);
  return {
    client: {
      query: async (sql, params) =>
        (await db.all(sql, ...((params ?? []) as unknown[]))) as Array<
          Record<string, unknown>
        >,
      execute: async (sql, params) => {
        await db.run(sql, ...((params ?? []) as unknown[]));
      },
    },
    close: async () => {
      await db.close();
    },
  };
}

afterEach(async () => {
  for (const db of openDatabases.splice(0)) {
    await db.close().catch(() => undefined);
  }
  for (const dir of tempDirs.splice(0)) {
    await rm(dir, { recursive: true, force: true });
  }
});

describe('TUF metadata/client-state backend validation pack', () => {
  it('passes against the in-memory graph baseline', async () => {
    const tmp = await makeTempDir('tuf-pack-memory');
    const graph = new InMemoryGraphStore();
    const summary = await runTufBackendPack({
      label: 'memory',
      graph,
      cas: new FsCasArtifactStore(path.join(tmp, 'objects')),
    });
    expect(summary.repository_id).toBe('pack-tuf-memory');
    expect(summary.client_state_revision).toBe(4);
    expect((await graph.getNode(summary.root_urn))?.properties['role']).toBe('root');
  });

  it('passes against the persistent JSON-file graph across a reopen', async () => {
    const tmp = await makeTempDir('tuf-pack-json');
    const stateFile = path.join(tmp, 'tuf-state.json');
    const cas = new FsCasArtifactStore(path.join(tmp, 'objects'));
    let graph = new JsonFileGraphStore({ state_file: stateFile });
    const summary = await runTufBackendPack({
      label: 'json-file',
      graph,
      cas,
      reopen: async () => {
        graph = new JsonFileGraphStore({ state_file: stateFile });
        return graph;
      },
    });
    expect(summary.repository_id).toBe('pack-tuf-json-file');
    expect((await graph.getNode(summary.root_urn))?.properties['role']).toBe('root');
    expect((await graph.getNode(summary.repository_urn))?.entity_type).toBe('TUF_REPOSITORY');
  });

  it('passes against the D1 graph lane via a file-backed SQLite engine across a reopen', async () => {
    const tmp = await makeTempDir('tuf-pack-d1');
    const dbFile = path.join(tmp, 'graph.sqlite');
    const cas = new FsCasArtifactStore(path.join(tmp, 'objects'));
    let connection = await openSqliteD1Client(dbFile);
    let graph = new D1GraphStore(connection.client);
    try {
      const summary = await runTufBackendPack({
        label: 'd1-sqlite',
        graph,
        cas,
        reopen: async () => {
          await connection.close();
          connection = await openSqliteD1Client(dbFile);
          graph = new D1GraphStore(connection.client);
          return graph;
        },
      });
      expect(summary.repository_id).toBe('pack-tuf-d1-sqlite');
      expect((await graph.getNode(summary.root_urn))?.properties['role']).toBe('root');
    } finally {
      await connection.close().catch(() => undefined);
    }
  });

  it('passes through the serialized write-gate composition path', async () => {
    const tmp = await makeTempDir('tuf-pack-gate');
    const summary = await runTufBackendPack({
      label: 'gated',
      graph: new InMemoryGraphStore(),
      cas: new FsCasArtifactStore(path.join(tmp, 'objects')),
      write_gate: new GraphWriteGate(),
    });
    expect(summary.repository_id).toBe('pack-tuf-gated');
  });
});
