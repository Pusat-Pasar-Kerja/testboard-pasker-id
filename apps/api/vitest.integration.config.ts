import { defineConfig } from 'vitest/config'
import { TEST_WORKERS } from './test/support/global-setup.js'

/**
 * Integration tests against the LOCAL database (npm run db:start first). Never the VPS.
 * global-setup rebuilds the dedicated `testboard_test` databases for every run, one per worker.
 */
export default defineConfig({
  resolve: { conditions: ['source'] },
  ssr: { resolve: { conditions: ['source'] } },
  test: {
    environment: 'node',
    include: ['test/**/*.integration.test.ts'],
    globalSetup: ['test/support/global-setup.ts'],
    maxWorkers: TEST_WORKERS,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
})
