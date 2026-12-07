import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import Sonda from './Sonda';

// Monta as rotas reais do App (PrivateRoute, Sidebar, páginas) num
// MemoryRouter. A camada de API deve ser mockada pelo teste.

/** Sessão com o perfil dado: o AuthProvider só decodifica o JWT do localStorage. */
export function logarComo(perfil, nome = perfil) {
  const b64 = o => btoa(JSON.stringify(o));
  const payload = { sub: 'u1', nome, cpf: '1', role: perfil, exp: Math.floor(Date.now() / 1000) + 3600 };
  localStorage.setItem('eq_token', `${b64({ alg: 'HS256' })}.${b64(payload)}.x`);
}

export const logarComoRecepcao = () => logarComo('Recepcao', 'Recepção');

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
