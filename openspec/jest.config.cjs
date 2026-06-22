/**
 * Config jest isolada do harness OpenSpec.
 *
 * NÃO é referenciada por nenhum script do app. Os testes só rodam se alguém
 * invocar explicitamente este arquivo, ex.:
 *
 *   pnpm --filter backend exec jest --config ../../openspec/jest.config.cjs
 *
 * Mantida aqui apenas como scaffolding (harness). Por decisão de escopo da
 * atividade, os testes foram GERADOS e NÃO EXECUTADOS.
 *
 * Espelha o transform/moduleNameMapper do jest do backend (apps/backend/package.json):
 * o mapper de `.js` é necessário porque o código-fonte do backend usa
 * especificadores ESM com extensão `.js`.
 */
module.exports = {
  rootDir: __dirname,
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.openspec.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  testEnvironment: 'node',
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      { tsconfig: '<rootDir>/tsconfig.json' },
    ],
  },
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
};
