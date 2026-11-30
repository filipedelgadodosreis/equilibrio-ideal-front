import { useLocation, useNavigate } from 'react-router-dom';

// Mostra a rota atual (data-testid="rota") e simula o Voltar do navegador
// (botão "voltar-navegador").
export default function Sonda() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <div data-testid="rota">{location.pathname}</div>
      <button type="button" onClick={() => navigate(-1)}>voltar-navegador</button>
    </>
  );
}
