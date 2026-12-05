import { describe, it, expect } from 'vitest';
import { mergeBackupDocuments } from '../storage/db.js';

const doc = (id, updatedAt, title) => ({ id, updatedAt, title });

describe('mergeBackupDocuments — backup import (Fix #3)', () => {
  it('adds a document that does not exist here, prepended, order preserved', () => {
    const { merged, added, updated, skipped } = mergeBackupDocuments(
      [doc('a', 100, 'A'), doc('b', 90, 'B')],
      [doc('c', 50, 'C-new')]
    );
    expect(added).toHaveLength(1);
    expect(added[0].id).toBe('c');
    expect(updated).toHaveLength(0);
    expect(skipped).toHaveLength(0);
    expect(merged.map((d) => d.id)).toEqual(['c', 'a', 'b']);
  });

  it('replaces in place when the backup version is newer; skips when it is older', () => {
    const { merged, added, updated, skipped } = mergeBackupDocuments(
      [doc('a', 100, 'A-old'), doc('b', 90, 'B')],
      [doc('a', 200, 'A-new'), doc('b', 50, 'B-old')]
    );
    expect(updated).toHaveLength(1);
    expect(updated[0].title).toBe('A-new');
    expect(skipped).toHaveLength(1);
    expect(added).toHaveLength(0);
    expect(merged[0].title).toBe('A-new');
    expect(merged.map((d) => d.id)).toEqual(['a', 'b']);
  });

  it('skips when updatedAt is equal — re-importing the same backup changes nothing', () => {
    const { merged, updated, skipped } = mergeBackupDocuments(
      [doc('a', 100, 'A-current')],
      [doc('a', 100, 'A-backup-same-time')]
    );
    expect(updated).toHaveLength(0);
    expect(skipped).toHaveLength(1);
    expect(merged[0].title).toBe('A-current');
  });

  it('last duplicate in the backup wins', () => {
    const { updated, merged } = mergeBackupDocuments(
      [doc('a', 100, 'A')],
      [doc('a', 150, 'A-v1'), doc('a', 180, 'A-v2')]
    );
    expect(updated).toHaveLength(1);
    expect(merged[0].title).toBe('A-v2');
  });

  it('an empty backup changes nothing', () => {
    const { merged, added, updated, skipped } = mergeBackupDocuments([doc('a', 100, 'A')], []);
    expect(added).toHaveLength(0);
    expect(updated).toHaveLength(0);
    expect(skipped).toHaveLength(0);
    expect(merged).toHaveLength(1);
  });

  it('the audit scenario: a newer backup version of an existing document wins', () => {
    const { updated, merged } = mergeBackupDocuments(
      [doc('flow1', 1000, 'My flowchart (edited today)')],
      [doc('flow1', 5000, 'My flowchart (edited yesterday on another device)')]
    );
    expect(updated).toHaveLength(1);
    expect(merged[0].title).toContain('yesterday');
  });

  it('a document with no updatedAt counts as 0 and never overwrites a stamped one', () => {
    const { skipped, merged } = mergeBackupDocuments(
      [doc('a', 100, 'A')],
      [{ id: 'a', title: 'A-no-stamp' }]
    );
    expect(skipped).toHaveLength(1);
    expect(merged[0].title).toBe('A');
  });
});
