// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  server: { host: '127.0.0.1' },
  integrations: [{
    name: 'local-design-system',
    hooks: {
      'astro:config:setup'({ command, injectRoute }) {
        if (command === 'dev') {
          injectRoute({
            pattern: '/design-system',
            entrypoint: new URL('./src/dev/DesignSystem.astro', import.meta.url),
          });
        }
      },
    },
  }],
});
