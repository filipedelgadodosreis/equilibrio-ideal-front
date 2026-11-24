import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Sem globals do Vitest, o Testing Library não desmonta sozinho entre testes.
afterEach(() => cleanup());
