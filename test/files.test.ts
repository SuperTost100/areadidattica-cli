import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { destinations, downloadFiles, safeSegment, type FileItem } from '../src/files.ts';
import type { PolitoClient } from '../src/polito.ts';

describe('safeSegment', () => {
  it('keeps ordinary names as they are', () => {
    assert.equal(safeSegment('L01 Introduzione (v2).pdf', 'x'), 'L01 Introduzione (v2).pdf');
  });

  it('turns path separators and control characters into underscores', () => {
    assert.equal(safeSegment('a/b\\c\nd.pdf', 'x'), 'a_b_c_d.pdf');
  });

  it('never yields . or ..', () => {
    assert.equal(safeSegment('..', 'fallback'), 'fallback');
    assert.equal(safeSegment('.', 'fallback'), 'fallback');
    assert.equal(safeSegment('   ', 'fallback'), 'fallback');
    assert.equal(safeSegment('.hidden', 'x'), 'hidden');
  });

  it('caps long names', () => {
    assert.equal(safeSegment('a'.repeat(400), 'x').length, 150);
  });
});

describe('destinations', () => {
  const file = (id: string, folder: string, name: string) => ({
    id, folder, name, sizeKB: 1, mimeType: 'application/pdf', createdAt: '2026-10-01T10:00:00Z', checksum: id,
  });

  it('keeps names that are unique in their folder', () => {
    const where = destinations([file('1', 'Lezioni', 'Slides.pdf'), file('2', 'Esami', 'Slides.pdf')]);
    assert.equal(where.get('1'), path.join('Lezioni', 'Slides.pdf'));
    assert.equal(where.get('2'), path.join('Esami', 'Slides.pdf'));
  });

  it('adds the id to files that would land on the same path', () => {
    const where = destinations([
      file('1', 'Lezioni', 'Slides.pdf'),
      file('2', 'Lezioni', 'slides.pdf'),
      file('3', 'Lezioni', 'a/b.pdf'),
      file('4', 'Lezioni', 'a_b.pdf'),
    ]);
    assert.deepEqual([...where.values()], [
      path.join('Lezioni', 'Slides (1).pdf'),
      path.join('Lezioni', 'slides (2).pdf'),
      path.join('Lezioni', 'a_b (3).pdf'),
      path.join('Lezioni', 'a_b (4).pdf'),
    ]);
  });

  it('never gives a generated name to a file that already has it', () => {
    const where = destinations([
      file('1', '', 'Slides.pdf'),
      file('2', '', 'Slides.pdf'),
      file('3', '', 'Slides (1).pdf'),
    ]);
    const paths = [...where.values()].map((p) => p.toLowerCase());
    assert.equal(new Set(paths).size, 3, paths.join(', '));
    assert.equal(where.get('3'), 'Slides (1).pdf');
  });

  it('renames a file that would take the name of a folder', () => {
    const where = destinations([file('1', '', 'Notes.'), file('2', 'Notes', 'A.pdf'), file('3', 'Esami/notes', 'B.pdf'), file('4', 'Esami', 'Notes')]);
    assert.equal(where.get('1'), 'Notes (1)');
    assert.equal(where.get('2'), path.join('Notes', 'A.pdf'));
    assert.equal(where.get('4'), path.join('Esami', 'Notes (4)'));
  });
});

describe('downloadFiles', () => {
  it('records each finished file before the next one starts, so a stopped run keeps it', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'areadidattica-files-'));
    const manifestFile = path.join(dir, 'downloads.json');
    const file = (id: string): FileItem => ({
      id, name: `${id}.pdf`, folder: '', sizeKB: 1, mimeType: 'application/pdf', createdAt: '2026-10-01T10:00:00Z', checksum: `c${id}`,
    });
    let calls = 0;
    // The second download never finishes, like a run stopped with Ctrl-C.
    const client = {
      download: async (_apiPath: string, dest: string) => {
        if (++calls === 2) return new Promise<never>(() => {});
        await mkdir(path.dirname(dest), { recursive: true });
        await writeFile(dest, 'x');
        return { bytes: 1 };
      },
    } as unknown as PolitoClient;
    void downloadFiles(client, {
      courseId: '1', courseName: 'Fisica', files: [file('a'), file('b')], outDir: dir, maxBytes: 1e6, manifestFile,
    });
    while (calls < 2) await new Promise((r) => setTimeout(r, 5));
    const manifest = JSON.parse(await readFile(manifestFile, 'utf8').catch(() => '{}'));
    assert.deepEqual(Object.values(manifest), ['a:ca']);
    await rm(dir, { recursive: true, force: true });
  });

  it('fails the run when it cannot record a finished file', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'areadidattica-files-'));
    // A folder where downloads.json goes, so writing it fails.
    const manifestFile = path.join(dir, 'downloads.json');
    await mkdir(path.join(manifestFile, 'x'), { recursive: true });
    const client = {
      download: async (_apiPath: string, dest: string) => {
        await mkdir(path.dirname(dest), { recursive: true });
        await writeFile(dest, 'x');
        return { bytes: 1 };
      },
    } as unknown as PolitoClient;
    const file: FileItem = {
      id: 'a', name: 'a.pdf', folder: '', sizeKB: 1, mimeType: 'application/pdf', createdAt: '2026-10-01T10:00:00Z', checksum: 'ca',
    };
    await assert.rejects(downloadFiles(client, {
      courseId: '1', courseName: 'Fisica', files: [file], outDir: dir, maxBytes: 1e6, manifestFile,
    }));
    await rm(dir, { recursive: true, force: true });
  });
});
