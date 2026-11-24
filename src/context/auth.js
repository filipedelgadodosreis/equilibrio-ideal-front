import { createContext, useContext } from 'react';

// Contexto e hook ficam fora do AuthContext.jsx: um arquivo de componente que
// também exporta hook quebra o Fast Refresh (react-refresh/only-export-components).
export const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return ctx;
}
