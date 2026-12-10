import { defineConfig, mergeConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Shared base config
const baseConfig = defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '../src'),
      '@components': path.resolve(__dirname, '../src/components'),
      '@hooks': path.resolve(__dirname, '../src/hooks'),
      '@stores': path.resolve(__dirname, '../src/stores'),
      '@utils': path.resolve(__dirname, '../src/utils'),
      '@types': path.resolve(__dirname, '../src/types'),
      '@api': path.resolve(__dirname, '../src/api'),
      '@assets': path.resolve(__dirname, '../src/assets'),
    },
  },
  test: {
    globals: true,
    environment: 'happy-dom',
    setupFiles: ['./test/utils/setup.ts'],
    include: ['**/*.{test,spec}.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/.storybook/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      reportsDirectory: './coverage',
      exclude: [
        'node_modules/',
        'test/',
        '**/*.d.ts',
        '**/*.config.*',
        '**/main.tsx',
        '**/*.stories.tsx',
        '**/*.styles.ts',
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
    // Slow test threshold for video streaming tests
    testTimeout: 30000,
    hookTimeout: 10000,
  },
});

// Unit Tests Project
const unitConfig = defineConfig({
  test: {
    name: 'unit',
    include: ['test/unit/**/*.{test,spec}.{ts,tsx}'],
    environment: 'happy-dom',
  },
});

// Component Tests Project
const componentConfig = defineConfig({
  test: {
    name: 'component',
    include: ['test/component/**/*.{test,spec}.{ts,tsx}'],
    environment: 'jsdom',
    browser: {
      enabled: true,
      provider: 'playwright',
      instances: [{ browser: 'chromium' }],
    },
  },
});

// Integration Tests Project
const integrationConfig = defineConfig({
  test: {
    name: 'integration',
    include: ['test/integration/**/*.{test,spec}.{ts,tsx}'],
    environment: 'happy-dom',
    setupFiles: ['./test/utils/integration-setup.ts'],
  },
});

export default mergeConfig(baseConfig, {
  test: {
    projects: [unitConfig, componentConfig, integrationConfig],
  },
});