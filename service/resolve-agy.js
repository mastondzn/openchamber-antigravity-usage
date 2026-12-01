import { accessSync, constants, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const isExecutableFile = (file, platform) => {
  try {
    if (!statSync(file).isFile()) return false;
    accessSync(file, platform === 'win32' ? constants.F_OK : constants.X_OK);
    return true;
  } catch {
    return false;
  }
};

/** AGY_BIN, then PATH, then the usual install locations for the platform. */
export const resolveAgy = (env = process.env, platform = process.platform) => {
  const override = env.AGY_BIN?.trim();
  if (override) return override;

  const names = platform === 'win32' ? ['agy.exe', 'agy.cmd', 'agy'] : ['agy'];
  const pathDirs = (env.PATH ?? '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    for (const name of names) {
      const candidate = path.join(dir, name);
      if (isExecutableFile(candidate, platform)) return candidate;
    }
  }

  const home = env.HOME || env.USERPROFILE || os.homedir();
  const fallbacks = platform === 'win32'
    ? [
        ...(env.LOCALAPPDATA
          ? [path.join(env.LOCALAPPDATA, 'Programs', 'Antigravity', 'bin', 'agy.exe')]
          : []),
        ...(home ? [path.join(home, '.local', 'bin', 'agy.exe')] : []),
      ]
    : [
        ...(home
          ? [path.join(home, '.local', 'bin', 'agy'), path.join(home, 'bin', 'agy')]
          : []),
        '/opt/homebrew/bin/agy',
        '/usr/local/bin/agy',
        '/opt/Antigravity/bin/agy',
        '/usr/bin/agy',
      ];

  for (const candidate of fallbacks) {
    if (isExecutableFile(candidate, platform)) return candidate;
  }

  return 'agy';
};

export const needsShell = (binary, platform = process.platform) => (
  platform === 'win32' && /\.(cmd|bat)$/i.test(binary)
);
