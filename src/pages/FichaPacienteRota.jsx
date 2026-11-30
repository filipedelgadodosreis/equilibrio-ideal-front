import { useEffect } from 'react';
import { useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { FichaPaciente } from '../components/pacientes/FichaPaciente';

// Rotas /pacientes/novo e /pacientes/:id, filhas de /pacientes (Pacientes.jsx
// guarda filtros/busca/ordem da lista e a data da sidebar, e os repassa aqui).
export default function FichaPacienteRota({ novo = false }) {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const location   = useLocation();
  const { data, setData } = useOutletContext();

  // A ficha lê editar/mensagem só ao montar; limpa o state em seguida para um
  // refresh não reabrir em edição nem repetir o aviso.
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  return (
    <FichaPaciente
      // Outro paciente na mesma rota (ex.: voltar do navegador) remonta a
      // ficha, em vez de herdar modo de edição e formulário do anterior.
      key={novo ? 'novo' : id}
      pacienteId={novo ? null : id}
      isNovo={novo}
      iniciarEditando={!!location.state?.editar}
      mensagemInicial={location.state?.mensagem}
      onVoltar={() => navigate('/pacientes')}
      // replace: o Voltar do navegador vai para a lista, não para o formulário
      // de cadastro já enviado. A mensagem atravessa a remontagem da ficha.
      onSalvo={criado => navigate(`/pacientes/${criado.id}`, {
        replace: true,
        state:   { mensagem: 'Paciente cadastrado com sucesso!' },
      })}
      selectedDate={data}
      onDateChange={setData}
    />
  );
}
