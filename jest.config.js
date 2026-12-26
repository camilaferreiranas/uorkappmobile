// Fuso fixo para que os testes de data não dependam da máquina.
process.env.TZ = 'America/Sao_Paulo';

module.exports = {
  preset: 'jest-expo',
  // Os testes ficam fora de app/: o expo-router trataria os arquivos como rotas.
  testMatch: ['<rootDir>/tests/**/*.test.{ts,tsx}'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  clearMocks: true,
  collectCoverageFrom: [
    '{app,components,contexts,hooks,services,utils}/**/*.{ts,tsx}',
    '!**/*.d.ts',
  ],
};
