// Playwright: abre o app num navegador sem tela para gerar os prints do manual (e, depois, testes de tela).
// Usa só os dados fictícios que o app carrega na primeira visita. Rodar: npm run prints
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 5 * 60_000,
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['iPhone 13'],
    browserName: 'chromium',
    // O Chromium completo (não o "headless shell") respeita o idioma nos campos de data.
    channel: 'chromium',
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 2,
    baseURL: 'http://localhost:5173/',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    actionTimeout: 30_000,
    // Datas no formato brasileiro (dd/mm/aaaa) nos campos de data.
    launchOptions: { args: ['--lang=pt-BR'] },
  },
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: 'http://localhost:5173/',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
