import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { needsShell, resolveAgy } from '../service/resolve-agy.js';

const tempDir = () => mkdtempSync(path.join(os.tmpdir(), 'agy-resolve-'));

test('AGY_BIN wins over everything', () => {
  assert.equal(resolveAgy({ AGY_BIN: '/custom/agy' }, 'linux'), '/custom/agy');
});

test('finds agy on PATH on POSIX', () => {
  const dir = tempDir();
  try {
    const bin = path.join(dir, 'agy');
    writeFileSync(bin, '#!/bin/sh\n');
    chmodSync(bin, 0o755);
    assert.equal(resolveAgy({ PATH: dir }, 'linux'), bin);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('falls back to ~/.local/bin/agy on POSIX', () => {
  const dir = tempDir();
  try {
    const binDir = path.join(dir, '.local', 'bin');
    mkdirSync(binDir, { recursive: true });
    const bin = path.join(binDir, 'agy');
    writeFileSync(bin, '#!/bin/sh\n');
    chmodSync(bin, 0o755);
    assert.equal(resolveAgy({ PATH: '', HOME: dir }, 'linux'), bin);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('finds agy.exe on PATH on Windows', () => {
  const dir = tempDir();
  try {
    const bin = path.join(dir, 'agy.exe');
    writeFileSync(bin, '');
    assert.equal(resolveAgy({ PATH: dir }, 'win32'), bin);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('falls back to %LOCALAPPDATA%\\Programs\\Antigravity\\bin\\agy.exe', () => {
  const dir = tempDir();
  try {
    const binDir = path.join(dir, 'Programs', 'Antigravity', 'bin');
    mkdirSync(binDir, { recursive: true });
    const bin = path.join(binDir, 'agy.exe');
    writeFileSync(bin, '');
    assert.equal(resolveAgy({ PATH: '', LOCALAPPDATA: dir, USERPROFILE: dir }, 'win32'), bin);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('returns the bare command when nothing is found', () => {
  const dir = tempDir();
  try {
    assert.equal(resolveAgy({ PATH: '', LOCALAPPDATA: dir, USERPROFILE: dir }, 'win32'), 'agy');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('cmd and bat shims need a shell on Windows only', () => {
  assert.equal(needsShell('C:\\Antigravity\\agy.cmd', 'win32'), true);
  assert.equal(needsShell('C:\\Antigravity\\agy.bat', 'win32'), true);
  assert.equal(needsShell('C:\\Antigravity\\agy.exe', 'win32'), false);
  assert.equal(needsShell('/home/me/agy.cmd', 'linux'), false);
});
