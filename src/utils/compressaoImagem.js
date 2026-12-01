// Prepara o arquivo de um documento ANTES do upload, para economizar bucket:
// imagem (JPEG/PNG/WebP) vai para no máximo 1600px no maior lado em WebP 0,8;
// PDF vai como está; HEIC é recusado (sem biblioteca leve para converter).
//
// Decodificar/codificar são injetáveis: no navegador usam createImageBitmap +
// canvas; nos testes (jsdom não tem canvas) entram funções falsas.

export const LADO_MAXIMO  = 1600;
export const QUALIDADE    = 0.8;
export const LIMITE_BYTES = 10 * 1024 * 1024;

export const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';

export const MENSAGEM_HEIC =
  'Fotos HEIC (padrão do iPhone) não são aceitas. Envie a foto em JPEG — no iPhone: Ajustes › Câmera › Formatos › Mais Compatível.';
export const MENSAGEM_TIPO   = 'Tipo de arquivo não aceito. Envie JPEG, PNG, WebP ou PDF.';
export const MENSAGEM_LIMITE = 'Arquivo acima de 10 MB mesmo após a compressão.';

const IMAGENS = ['image/jpeg', 'image/png', 'image/webp'];

const extensao = nome => (String(nome).match(/\.([^.]+)$/)?.[1] ?? '').toLowerCase();
const semExtensao = nome => String(nome).replace(/\.[^.]+$/, '') || 'documento';

export const ehHeic = f => /^image\/hei[cf]/i.test(f.type ?? '') || ['heic', 'heif'].includes(extensao(f.name));
export const ehPdf  = f => f.type === 'application/pdf' || (!f.type && extensao(f.name) === 'pdf');

/** Dimensões finais mantendo a proporção; nunca amplia. */
export function dimensoesAlvo(largura, altura, max = LADO_MAXIMO) {
  const maior = Math.max(largura, altura);
  if (maior <= max) return { largura, altura };
  const f = max / maior;
  return { largura: Math.round(largura * f), altura: Math.round(altura * f) };
}

/** "380 KB", "4,2 MB". */
export function formatarTamanho(bytes) {
  if (bytes == null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

async function decodificarNoNavegador(arquivo) {
  const bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  return { largura: bitmap.width, altura: bitmap.height, fonte: bitmap };
}

function codificarNoNavegador(fonte, largura, altura, tipo, qualidade) {
  const canvas = document.createElement('canvas');
  canvas.width  = largura;
  canvas.height = altura;
  canvas.getContext('2d').drawImage(fonte, 0, 0, largura, altura);
  return new Promise((ok, erro) =>
    canvas.toBlob(b => (b ? ok(b) : erro(new Error('Não foi possível processar a imagem.'))), tipo, qualidade));
}

/**
 * @returns {Promise<{ arquivo: Blob, nome: string, tamanhoOriginal: number,
 *                     tamanhoFinal: number, comprimido: boolean }>}
 * Lança Error com mensagem para a recepção (HEIC, tipo, limite).
 */
export async function prepararArquivo(arquivo, {
  decodificar = decodificarNoNavegador,
  codificar   = codificarNoNavegador,
} = {}) {
  const original = { arquivo, nome: arquivo.name, tamanhoOriginal: arquivo.size, tamanhoFinal: arquivo.size, comprimido: false };

  if (ehHeic(arquivo)) throw new Error(MENSAGEM_HEIC);

  if (ehPdf(arquivo)) {
    if (arquivo.size > LIMITE_BYTES) throw new Error(MENSAGEM_LIMITE);
    return original;
  }
  if (!IMAGENS.includes(arquivo.type)) throw new Error(MENSAGEM_TIPO);

  const img = await decodificar(arquivo);
  const { largura, altura } = dimensoesAlvo(img.largura, img.altura);

  // Safari não gera WebP no canvas e devolve PNG: aí cai para JPEG.
  let blob = await codificar(img.fonte, largura, altura, 'image/webp', QUALIDADE);
  if (blob.type !== 'image/webp') blob = await codificar(img.fonte, largura, altura, 'image/jpeg', QUALIDADE);
  img.fonte?.close?.();

  const reduziuDimensao = largura !== img.largura || altura !== img.altura;
  // Imagem já pequena que ficaria maior: manda a original.
  const resultado = !reduziuDimensao && blob.size >= arquivo.size
    ? original
    : {
        arquivo:         blob,
        nome:            `${semExtensao(arquivo.name)}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`,
        tamanhoOriginal: arquivo.size,
        tamanhoFinal:    blob.size,
        comprimido:      true,
      };

  if (resultado.tamanhoFinal > LIMITE_BYTES) throw new Error(MENSAGEM_LIMITE);
  return resultado;
}
