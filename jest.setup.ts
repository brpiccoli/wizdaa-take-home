import '@testing-library/jest-dom';

jest.mock('./mocks/hcm-simulator/behaviors.ts', () => ({
  ...jest.requireActual('./mocks/hcm-simulator/behaviors.ts'),
  simulateNetworkDelay: jest.fn().mockResolvedValue(undefined),
}));
