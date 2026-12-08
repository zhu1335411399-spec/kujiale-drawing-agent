import { readFileSync } from 'node:fs';

const manifest = new URL('../.codex-plugin/plugin.json', import.meta.url);

export const version = JSON.parse(readFileSync(manifest, 'utf8')).version;
