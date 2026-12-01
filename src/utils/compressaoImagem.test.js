import { describe, it, expect, vi } from 'vitest';
import {
  prepararArquivo, dimensoesAlvo, formatarTamanho, ehHeic,
  MENSAGEM_HEIC, MENSAGEM_TIPO, MENSAGEM_LIMITE, LIMITE_BYTES,
} from './compressaoImagem';

const MB = 1024 * 1024;
const arquivo = (nome, tipo, tamanho) => new File([new Uint8Array(tamanho)], nome, { type: tipo });

// jsdom não tem canvas: decodificar/codificar falsos, que registram as chamadas.
function codecFalso({ largura = 4000, altura = 3000, gera = [{ tipo: 'image/webp', tamanho: 300 * 1024 }] } = {}) {
  const decodificar = vi.fn(async () => ({ largura, altura, fonte: { close: vi.fn() } }));
  const saidas = [...gera];
  const codificar = vi.fn(async () => {
    const s = saidas.shift();
    return new Blob([new Uint8Array(s.tamanho)], { type: s.tipo });
  });
  return { decodificar, codificar };
}

describe('dimensoesAlvo', () => {
  it.each([
    [4000, 3000, 1600, 1200],
    [3000, 4000, 1200, 1600],
    [1600, 900,  1600, 900],
    [800,  600,  800,  600],   // nunca amplia
  ])('%ix%i → %ix%i', (l, a, el, ea) => expect(dimensoesAlvo(l, a)).toEqual({ largura: el, altura: ea }));
});

describe('prepararArquivo', () => {
  it('imagem grande: reduz para 1600px em WebP 0,8 e fica menor', async () => {
    const codec = codecFalso();
    const foto  = arquivo('carteirinha.jpg', 'image/jpeg', 4 * MB);

    const r = await prepararArquivo(foto, codec);

    expect(codec.codificar).toHaveBeenCalledWith(expect.anything(), 1600, 1200, 'image/webp', 0.8);
    expect(r).toMatchObject({ nome: 'carteirinha.webp', comprimido: true, tamanhoOriginal: 4 * MB, tamanhoFinal: 300 * 1024 });
    expect(r.arquivo.type).toBe('image/webp');
    expect(r.tamanhoFinal).toBeLessThan(r.tamanhoOriginal);
  });

  it('navegador sem WebP no canvas (Safari devolve PNG): usa JPEG', async () => {
    const codec = codecFalso({ gera: [{ tipo: 'image/png', tamanho: 2 * MB }, { tipo: 'image/jpeg', tamanho: 400 * 1024 }] });

    const r = await prepararArquivo(arquivo('rg.png', 'image/png', 5 * MB), codec);

    expect(codec.codificar).toHaveBeenLastCalledWith(expect.anything(), 1600, 1200, 'image/jpeg', 0.8);
    expect(r).toMatchObject({ nome: 'rg.jpg', comprimido: true, tamanhoFinal: 400 * 1024 });
  });

  it('imagem pequena que ficaria maior: mantém a original', async () => {
    const codec = codecFalso({ largura: 600, altura: 400, gera: [{ tipo: 'image/webp', tamanho: 90 * 1024 }] });
    const foto  = arquivo('mini.jpg', 'image/jpeg', 60 * 1024);

    const r = await prepararArquivo(foto, codec);
    expect(r).toMatchObject({ arquivo: foto, nome: 'mini.jpg', comprimido: false, tamanhoFinal: 60 * 1024 });
  });

  it('PDF vai como está, sem decodificar nem codificar', async () => {
    const codec = codecFalso();
    const pdf   = arquivo('pedido.pdf', 'application/pdf', 2 * MB);

    const r = await prepararArquivo(pdf, codec);

    expect(r.arquivo).toBe(pdf);
    expect(r).toMatchObject({ nome: 'pedido.pdf', comprimido: false, tamanhoOriginal: 2 * MB, tamanhoFinal: 2 * MB });
    expect(codec.decodificar).not.toHaveBeenCalled();
    expect(codec.codificar).not.toHaveBeenCalled();
  });

  it.each([
    ['IMG_0001.HEIC', 'image/heic'],
    ['IMG_0002.heic', ''],            // Safari às vezes não informa o tipo
    ['foto.heif',     'image/heif'],
  ])('HEIC recusado: %s', async (nome, tipo) => {
    expect(ehHeic({ name: nome, type: tipo })).toBe(true);
    await expect(prepararArquivo(arquivo(nome, tipo, MB), codecFalso())).rejects.toThrow(MENSAGEM_HEIC);
  });

  it('outros tipos recusados', async () => {
    await expect(prepararArquivo(arquivo('anim.gif', 'image/gif', MB), codecFalso())).rejects.toThrow(MENSAGEM_TIPO);
    await expect(prepararArquivo(arquivo('planilha.xlsx', 'application/vnd.ms-excel', MB), codecFalso())).rejects.toThrow(MENSAGEM_TIPO);
  });

  it('acima de 10 MB após a compressão (ou PDF grande): recusado', async () => {
    await expect(prepararArquivo(arquivo('scan.pdf', 'application/pdf', LIMITE_BYTES + 1), codecFalso())).rejects.toThrow(MENSAGEM_LIMITE);
    const enorme = codecFalso({ gera: [{ tipo: 'image/webp', tamanho: LIMITE_BYTES + 1 }] });
    await expect(prepararArquivo(arquivo('x.png', 'image/png', 30 * MB), enorme)).rejects.toThrow(MENSAGEM_LIMITE);
  });
});

describe('formatarTamanho', () => {
  it.each([[512, '512 B'], [300 * 1024, '300 KB'], [4.25 * MB, '4,3 MB'], [10 * MB, '10 MB']])('%i → %s', (b, t) =>
    expect(formatarTamanho(b)).toBe(t));
});
