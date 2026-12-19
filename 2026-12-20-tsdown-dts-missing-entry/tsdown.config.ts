import { setTimeout } from 'node:timers/promises'

import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/a.ts'],
  dts: true,
  plugins: [
    {
      name: 'slow-entry-resolve',
      async resolveId(source, importer) {
        if (!importer && source.endsWith('a.ts')) await setTimeout(500)
      },
    },
  ],
})
