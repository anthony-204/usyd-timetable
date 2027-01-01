import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

// Ship the actual dependency notices alongside each production bundle.
export function licences(): Plugin {
  return {
    name: 'notices',
    generateBundle() {
      for (const name of ['LICENSE', 'AGPL-3.0.txt', 'NOTICE.md'])
        this.emitFile({ type: 'asset', fileName: name, source: readFileSync('../' + name) });
      const packages = new Set<string>(['@fontsource-variable/inter']);
      for (const id of this.getModuleIds()) {
        const parts = id.replaceAll('\\', '/').split('/node_modules/');
        if (parts.length < 2) continue;
        const path = parts.at(-1)!.split('/');
        packages.add(path.slice(0, path[0].startsWith('@') ? 2 : 1).join('/'));
      }
      const notes = [...packages].sort().map((name) => {
        const folder = join('node_modules', name);
        if (!existsSync(folder)) throw Error('Missing notice for ' + name);
        const file = readdirSync(folder).find((f) => /^licen[cs]e(\..*)?$/i.test(f));
        if (!file) throw Error('Missing licence for ' + name);
        return name + '\n\n' + readFileSync(join(folder, file), 'utf8');
      });
      this.emitFile({ type: 'asset', fileName: 'third-party.txt', source: notes.join('\n\n') });
    },
  };
}
