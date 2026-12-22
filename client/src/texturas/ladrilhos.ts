/**
 * LADRILHO de uma textura: os pixels (RGBA) do quadrado que se repete no mapa,
 * tirados da função de cor (`DefinicaoDeTextura.cor`). Puro, sem canvas: o
 * teste mede o ladrilho de verdade, e a tela (`pixi/drawTexturas.ts`) só põe
 * estes bytes numa textura.
 *
 * Lado em potência de 2: a placa de vídeo repete e reduz (mipmap) o ladrilho
 * sozinha, sem emenda nem cintilação quando o mapa é afastado.
 */

/** Lado do ladrilho no mapa. 256 px dão a copa e o grão com folga no zoom de continente, e saem rápido. */
export const LADO_DO_LADRILHO = 256

/** Lado da miniatura do painel (o dobro do tamanho na tela, para a tela densa). */
export const LADO_DA_MINIATURA = 96

/** Quanto o gerador roda de uma vez antes de dar a vez ao navegador (metade de um quadro a 60 Hz). */
export const FATIA_DO_LADRILHO_MS = 8

export type CorDaTextura = (u: number, v: number) => number

/**
 * Pinta as linhas [linha0, linha1) do ladrilho em `dados`. `amostras` por
 * lado (1 ou 2): a miniatura tira a média de 2×2 por pixel para a borda da
 * copa não serrilhar no tamanho pequeno. Cor estranha (não número) vira preto.
 */
function pintarLinhas(cor: CorDaTextura, lado: number, amostras: number, dados: Uint8ClampedArray, linha0: number, linha1: number): void {
  const passo = 1 / (lado * amostras)
  const n = amostras * amostras
  for (let y = linha0; y < linha1; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      let r = 0
      let g = 0
      let b = 0
      for (let sy = 0; sy < amostras; sy += 1) {
        for (let sx = 0; sx < amostras; sx += 1) {
          const c = cor((x * amostras + sx + 0.5) * passo, (y * amostras + sy + 0.5) * passo)
          const k = Number.isFinite(c) ? c : 0
          r += (k >> 16) & 255
          g += (k >> 8) & 255
          b += k & 255
        }
      }
      const i = (y * lado + x) * 4
      dados[i] = r / n
      dados[i + 1] = g / n
      dados[i + 2] = b / n
      dados[i + 3] = 255
    }
  }
}

/** O ladrilho inteiro de uma vez (teste e miniatura). */
/** A cor que mostra só o canto de `parte` (0 a 1) do ladrilho: a miniatura do painel, para a folha e a poça terem tamanho de ler. */
export function parteDoLadrilho(cor: CorDaTextura, parte: number): CorDaTextura {
  return parte === 1 ? cor : (u, v) => cor(u * parte, v * parte)
}

export function pixelsDoLadrilho(cor: CorDaTextura, lado: number, amostras = 1): Uint8ClampedArray {
  const dados = new Uint8ClampedArray(lado * lado * 4)
  pintarLinhas(cor, lado, amostras, dados, 0, lado)
  return dados
}

function ceder(): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, 0))
}

/**
 * Quem pinta o MESMO ladrilho fora da thread da página (o worker,
 * `ladrilhosNoWorker.ts`; caça 12/11, O3). `null` = não deu: as fatias assumem.
 */
export type PintarForaDaThread = () => Promise<Uint8ClampedArray | null>

/**
 * O ladrilho em fatias de `fatiaMs`, dando a vez ao navegador entre elas: a
 * floresta custa dezenas de ms, e nenhuma tarefa trava a tela. `null` =
 * cancelado no meio (cena trocada, palco desmontado) ou a cor de fora lançou.
 * Com `fora`, o ladrilho é pedido antes a quem pinta fora da thread; a resposta
 * entra no mesmo cache (`prontos`), mesmo que quem pediu tenha desistido.
 */
export async function pixelsEmFatias(
  cor: CorDaTextura,
  lado: number,
  cancelado: () => boolean,
  fatiaMs = FATIA_DO_LADRILHO_MS,
  amostras = 1,
  fora?: PintarForaDaThread,
): Promise<Uint8ClampedArray | null> {
  const chave = `${lado}:${amostras}`
  const pronto = prontos.get(cor)?.get(chave)
  if (pronto !== undefined) return pronto
  let porChave = emCurso.get(cor)
  if (porChave === undefined) {
    porChave = new Map()
    emCurso.set(cor, porChave)
  }
  const doCor = porChave
  let geracao = doCor.get(chave)
  if (geracao === undefined) {
    const interessados = [cancelado]
    const todosDesistiram = (): boolean => interessados.every((c) => c())
    const geracaoDeVerdade = fora === undefined ? gerarEmFatias(cor, lado, todosDesistiram, fatiaMs, amostras) : gerarForaOuEmFatias(fora, cor, lado, todosDesistiram, fatiaMs, amostras)
    const fim = geracaoDeVerdade.then((resultado) => {
      doCor.delete(chave)
      if (resultado.pixels !== null) {
        const guardados = prontos.get(cor) ?? new Map<string, Uint8ClampedArray>()
        guardados.set(chave, resultado.pixels)
        prontos.set(cor, guardados)
      }
      return resultado
    })
    geracao = { interessados, fim }
    doCor.set(chave, geracao)
  } else {
    geracao.interessados.push(cancelado)
  }
  const resultado = await geracao.fim
  // Quem desistiu recebe `null`, como antes, mesmo que outro tenha levado a geração até o fim.
  if (cancelado()) return null
  if (resultado.pixels !== null) return resultado.pixels
  // A geração parou porque os outros desistiram e este chegou no fim dela:
  // começa de novo. A cor que lançou (`erro`) não tenta outra vez.
  if (resultado.motivo === 'cancelado' && !cancelado()) return pixelsEmFatias(cor, lado, cancelado, fatiaMs, amostras, fora)
  return null
}

/**
 * O MESMO ladrilho pedido de novo (outra camada, outra tela, o mapa aberto de
 * novo) sai daqui sem refazer o ruído (F5, 27/10/2026: abrir o mapa grande
 * gastava segundos de CPU nas texturas). Chave: a função de cor e o lado. Só
 * em memória: a embutida é fixa, e a do pacote troca de função quando o
 * pacote muda. Quem recebe não altera os bytes (a tela copia, a miniatura só lê).
 */
const prontos = new WeakMap<CorDaTextura, Map<string, Uint8ClampedArray>>()

interface FimDaGeracao {
  pixels: Uint8ClampedArray | null
  motivo: 'pronto' | 'cancelado' | 'erro'
}

/** Uma geração em curso, dividida por quem pediu o mesmo ladrilho: para só quando TODOS desistem. */
interface Geracao {
  interessados: Array<() => boolean>
  fim: Promise<FimDaGeracao>
}
const emCurso = new WeakMap<CorDaTextura, Map<string, Geracao>>()

/**
 * O ladrilho pedido fora da thread; sem resposta boa (sem worker, erro, tamanho
 * errado), em fatias aqui. A pintura fora não para no meio: ela termina e fica
 * guardada mesmo que todos tenham desistido (o próximo pedido sai na hora).
 */
async function gerarForaOuEmFatias(fora: PintarForaDaThread, cor: CorDaTextura, lado: number, cancelado: () => boolean, fatiaMs: number, amostras: number): Promise<FimDaGeracao> {
  let pixels: Uint8ClampedArray | null
  try {
    pixels = await fora()
  } catch {
    pixels = null
  }
  if (pixels !== null && pixels.length === lado * lado * 4) return { pixels, motivo: 'pronto' }
  return gerarEmFatias(cor, lado, cancelado, fatiaMs, amostras)
}

async function gerarEmFatias(cor: CorDaTextura, lado: number, cancelado: () => boolean, fatiaMs: number, amostras: number): Promise<FimDaGeracao> {
  // A primeira fatia também espera a vez: quem pede doze ladrilhos ao abrir o
  // mapa somava doze fatias dentro da tarefa da montagem (~100 ms, F5).
  await ceder()
  if (cancelado()) return { pixels: null, motivo: 'cancelado' }
  const dados = new Uint8ClampedArray(lado * lado * 4)
  let linha = 0
  while (linha < lado) {
    const inicio = performance.now()
    try {
      // Ao menos uma linha por fatia: com fatia curtíssima o ladrilho ainda anda.
      do {
        pintarLinhas(cor, lado, amostras, dados, linha, linha + 1)
        linha += 1
      } while (linha < lado && performance.now() - inicio < fatiaMs)
    } catch {
      // A cor de uma textura de fora quebrou: ela fica de fora, as outras seguem.
      return { pixels: null, motivo: 'erro' }
    }
    if (linha < lado) {
      await ceder()
      if (cancelado()) return { pixels: null, motivo: 'cancelado' }
    }
  }
  return { pixels: dados, motivo: 'pronto' }
}
