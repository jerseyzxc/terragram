module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  moduleNameMapper: {
    '^task/(.*)$': '<rootDir>/task/$1'
  },
  collectCoverageFrom: ['task/**/*.ts'],
  coveragePathIgnorePatterns: ['/node_modules/', '/dist/']
};
