import { useEffect } from 'react';
import { useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { FichaProfissional } from '../components/profissionais/FichaProfissional';

// /profissionais/novo e /profissionais/:id, filhas de /profissionais (mesmo
// padrão de /pacientes). Criar leva à aba Escala do profissional recém-criado.
export default function FichaProfissionalRota({ novo = false }) {
  const { id }   = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { data, setData } = useOutletContext();

  // aba/mensagem são lidos ao montar; limpa o state para um refresh não repetir o aviso.
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  return (
    <FichaProfissional
      key={novo ? 'novo' : id}
      profissionalId={novo ? null : id}
      isNovo={novo}
      abaInicial={location.state?.aba}
      mensagemInicial={location.state?.mensagem}
      onVoltar={() => navigate('/profissionais')}
      onCriado={criado => navigate(`/profissionais/${criado.id}`, {
        replace: true,
        state:   { aba: 'escala', mensagem: 'Profissional cadastrado. Agora cadastre a escala semanal.' },
      })}
      selectedDate={data}
      onDateChange={setData}
    />
  );
}
