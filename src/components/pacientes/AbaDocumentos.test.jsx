import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AbaDocumentos } from './AbaDocumentos';
import { documentosApi } from '../../api/documentos';

vi.mock('../../api/documentos', () => ({
  documentosApi: { listar: vi.fn(), enviar: vi.fn(), url: vi.fn(), excluir: vi.fn() },
}));

const MB = 1024 * 1024;
const DOCS = [
  { id: 'd1', tipo: 'Carteirinha do convênio', nomeOriginal: 'carteirinha.webp', contentType: 'image/webp',
    tamanhoBytes: 300 * 1024, enviadoPorId: 'u1', enviadoPorNome: 'Recepção Ana', enviadoEm: '2026-11-23T13:05:00Z' },
  { id: 'd2', tipo: 'Pedido médico', nomeOriginal: 'pedido.pdf', contentType: 'application/pdf',
    tamanhoBytes: 2 * MB, enviadoPorId: null, enviadoPorNome: null, enviadoEm: '2026-11-20T18:00:00Z' },
];

function renderAba(props = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}><AbaDocumentos pacienteId="p1" {...props} /></QueryClientProvider>);
}

const inputArquivo = () => screen.getByLabelText('Arquivo do documento');
const escolher     = file => fireEvent.change(inputArquivo(), { target: { files: [file] } });
const confirmacao  = () => screen.findByRole('group', { name: 'Confirmar envio' });

beforeEach(() => {
  vi.clearAllMocks();
  documentosApi.listar.mockResolvedValue({ data: DOCS });
  documentosApi.enviar.mockResolvedValue({ data: { id: 'novo' } });
  documentosApi.excluir.mockResolvedValue({});
});

afterEach(() => vi.unstubAllGlobals());

describe('aba Documentos — lista', () => {
  it('mostra tipo, nome, tamanho, quem enviou e data no horário da clínica', async () => {
    renderAba();
    const linha = (await screen.findByText('carteirinha.webp')).closest('tr');

    expect(within(linha).getByText('Carteirinha do convênio')).toBeInTheDocument();
    expect(within(linha).getByText('300 KB')).toBeInTheDocument();
    expect(within(linha).getByText('Recepção Ana')).toBeInTheDocument();
    expect(within(linha).getByText('23/11/2026, 10:05')).toBeInTheDocument(); // 13:05Z = 10:05 em SP
    expect(within(screen.getByText('pedido.pdf').closest('tr')).getByText('—')).toBeInTheDocument();
  });

  it('bucket não configurado (503): mensagem da API e envio desabilitado', async () => {
    documentosApi.listar.mockRejectedValue({ response: { status: 503, data: { mensagem: 'Armazenamento de documentos não configurado.' } } });
    renderAba();

    expect(await screen.findByText('Armazenamento de documentos não configurado.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Escolher arquivo' })).toBeDisabled();
  });
});

describe('aba Documentos — envio', () => {
  it('imagem: confirmação mostra tamanho antes e depois da compressão e envia o comprimido', async () => {
    const comprimido = new Blob([new Uint8Array(10)], { type: 'image/webp' });
    const preparar = vi.fn(async () => ({
      arquivo: comprimido, nome: 'foto.webp', tamanhoOriginal: 4 * MB, tamanhoFinal: 300 * 1024, comprimido: true,
    }));
    const user = userEvent.setup();
    renderAba({ preparar });
    await screen.findByText('carteirinha.webp');

    escolher(new File([new Uint8Array(16)], 'foto.jpg', { type: 'image/jpeg' }));
    const caixa = await confirmacao();
    expect(caixa).toHaveTextContent('foto.webp — 4 MB → 300 KB após a compressão');

    // Sem tipo, não envia.
    expect(within(caixa).getByRole('button', { name: 'Enviar' })).toBeDisabled();
    await user.selectOptions(screen.getByRole('combobox'), 'RG/CPF');
    await user.click(within(caixa).getByRole('button', { name: 'Enviar' }));

    await waitFor(() => expect(documentosApi.enviar).toHaveBeenCalledWith('p1', { arquivo: comprimido, nome: 'foto.webp', tipo: 'RG/CPF' }));
    expect(await screen.findByRole('status')).toHaveTextContent('foto.webp enviado.');
    expect(screen.queryByRole('group', { name: 'Confirmar envio' })).not.toBeInTheDocument();
  });

  it('PDF vai como está (preparação real, sem canvas)', async () => {
    const user = userEvent.setup();
    renderAba();
    await screen.findByText('carteirinha.webp');
    const pdf = new File([new Uint8Array(2 * MB)], 'pedido.pdf', { type: 'application/pdf' });

    escolher(pdf);
    expect(await confirmacao()).toHaveTextContent('pedido.pdf — 2 MB (enviado como está)');

    await user.selectOptions(screen.getByRole('combobox'), 'Pedido médico');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    await waitFor(() => expect(documentosApi.enviar).toHaveBeenCalledWith('p1', { arquivo: pdf, nome: 'pedido.pdf', tipo: 'Pedido médico' }));
  });

  it('HEIC é recusado com orientação para enviar JPEG', async () => {
    renderAba();
    await screen.findByText('carteirinha.webp');

    escolher(new File([new Uint8Array(16)], 'IMG_0001.HEIC', { type: 'image/heic' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/HEIC.*JPEG/);
    expect(screen.queryByRole('group', { name: 'Confirmar envio' })).not.toBeInTheDocument();
  });

  it('erro da API no envio aparece por campo', async () => {
    documentosApi.enviar.mockRejectedValue({ response: { status: 400, data: {
      mensagem: 'Tipo de arquivo não aceito. Envie JPEG, PNG, WebP ou PDF.',
      erros: { arquivo: 'Tipo de arquivo não aceito. Envie JPEG, PNG, WebP ou PDF.' } } } });
    const user = userEvent.setup();
    renderAba();
    await screen.findByText('carteirinha.webp');

    escolher(new File([new Uint8Array(16)], 'falso.pdf', { type: 'application/pdf' }));
    await confirmacao();
    await user.selectOptions(screen.getByRole('combobox'), 'Outros');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tipo de arquivo não aceito');
  });
});

describe('aba Documentos — visualizar e excluir', () => {
  it('visualizar abre a aba no clique e aponta para a URL pré-assinada', async () => {
    const janela = { opener: {}, location: { href: '' }, close: vi.fn() };
    const abrir  = vi.fn(() => janela);
    vi.stubGlobal('open', abrir);
    documentosApi.url.mockResolvedValue({ data: { url: 'https://bucket/x?X-Amz-Signature=abc', expiraEm: '2026-11-23T13:10:00Z' } });
    const user = userEvent.setup();
    renderAba();

    await user.click(await screen.findByRole('button', { name: 'Visualizar carteirinha.webp' }));

    expect(abrir).toHaveBeenCalledWith('', '_blank');
    expect(janela.opener).toBeNull();
    await waitFor(() => expect(janela.location.href).toBe('https://bucket/x?X-Amz-Signature=abc'));
    expect(documentosApi.url).toHaveBeenCalledWith('p1', 'd1');
  });

  it('excluir pede confirmação; cancelar não exclui', async () => {
    const user = userEvent.setup();
    renderAba();

    await user.click(await screen.findByRole('button', { name: 'Excluir pedido.pdf' }));
    const dialogo = screen.getByRole('dialog', { name: 'Excluir documento' });
    expect(dialogo).toHaveTextContent('continua guardado');

    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    expect(documentosApi.excluir).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Excluir pedido.pdf' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(documentosApi.excluir).toHaveBeenCalledWith('p1', 'd2'));
    expect(await screen.findByRole('status')).toHaveTextContent('pedido.pdf excluído.');
    expect(documentosApi.listar).toHaveBeenCalledTimes(2); // lista recarregada
  });
});
