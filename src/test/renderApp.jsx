import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import Sonda from './Sonda';

// Monta as rotas reais do App (PrivateRoute, Sidebar, páginas) num
// MemoryRouter. A camada de API deve ser mockada pelo teste.

/** Sessão de recepção: o AuthProvider só decodifica o JWT do localStorage. */
export function logarComoRecepcao() {
  const b64 = o => btoa(JSON.stringify(o));
  const payload = { sub: 'u1', nome: 'Recepção', cpf: '1', role: 'Recepcao', exp: Math.floor(Date.now() / 1000) + 3600 };
  localStorage.setItem('eq_token', `${b64({ alg: 'HS256' })}.${b64(payload)}.x`);
}

export function renderApp(url) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[url]}>
        <AuthProvider>
          <AppRoutes />
          <Sonda />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
