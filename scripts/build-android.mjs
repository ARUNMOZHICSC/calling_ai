import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const task = process.argv[2] || 'assembleDebug';
const windows = process.platform === 'win32';
const command = windows ? 'cmd.exe' : 'gradlew';
const args = windows ? ['/c', 'gradlew.bat', task] : [task];
const child = spawn(command, args, {
  cwd: path.join(root, 'android'),
  stdio: 'inherit'
});

child.on('error', (error) => {
  console.error(error.message);
  process.exit(1);
});

child.on('exit', (code) => {
  process.exit(code ?? 1);
});
