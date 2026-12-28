/**
 * A NARRAÇÃO NA TELA (26/12/2026): a fala do Narrador sobe no alto da tela de cada jogador, fica o tempo de ler e some.
 * Aqui mora o que vale dos dois lados: os ajustes que o mestre escolhe e o fio leva, o corte do texto comprido em partes e
 * o tempo de cada uma. A fila e o lugar na tela são só da página (`player/narracao/`).
 */
import { isRecord } from '../lib/fio/validar'
import { limitarNaFaixa, type Faixa } from './faixa'

/** Os três em %: a letra e o tempo sobre o tamanho e a leitura comuns; o som, do volume (0 = sem som). */
export interface AjustesDaNarracao {
  letra: number
  tempo: number
  som: number
}

/** O que a fala do mestre leva quando é do Narrador. `naTela` = "Mostrar na tela", com os ajustes; ausente = só no chat. */
export interface ComNarracao {
  narrador?: true
  naTela?: AjustesDaNarracao
  /** "Mostrar esta imagem": a imagem da linha sobe grande na tela de quem está na mesa agora (`lerAbrir`). */
  abrirImagem?: true
}

/** Só estes campos, para quem monta a fala campo a campo. */
export function soNarracao({ narrador, naTela, abrirImagem }: ComNarracao): ComNarracao {
  return { ...(narrador === undefined ? {} : { narrador }), ...(naTela === undefined ? {} : { naTela }), ...(abrirImagem === undefined ? {} : { abrirImagem }) }
}

export const FAIXAS_DA_NARRACAO: Readonly<Record<keyof AjustesDaNarracao, Faixa>> = {
  letra: { minimo: 70, maximo: 160, padrao: 100 },
  tempo: { minimo: 50, maximo: 250, padrao: 100 },
  som: { minimo: 0, maximo: 100, padrao: 50 },
}

export const AJUSTES_DE_FABRICA: AjustesDaNarracao = {
  letra: FAIXAS_DA_NARRACAO.letra.padrao,
  tempo: FAIXAS_DA_NARRACAO.tempo.padrao,
  som: FAIXAS_DA_NARRACAO.som.padrao,
}

/** Do fio e do computador do mestre: o campo torto vale o de fábrica, sozinho. */
export function lerAjustesDaNarracao(value: unknown): AjustesDaNarracao {
  const lido = isRecord(value) ? value : {}
  const um = (campo: keyof AjustesDaNarracao): number => {
    const valor = lido[campo]
    return limitarNaFaixa(typeof valor === 'number' ? valor : Number.NaN, FAIXAS_DA_NARRACAO[campo])
  }
  return { letra: um('letra'), tempo: um('tempo'), som: um('som') }
}

/** A letra em 100% acompanha a largura da tela: 26 px no notebook de 1280, 38 px do monitor de 1920 para cima. */
const LETRA_POR_LARGURA = 0.0205
const LETRA_MIN_PX = 24
const LETRA_MAX_PX = 38

export function letraDaNarracaoPx(larguraDaTela: number, letra: number): number {
  return (Math.min(LETRA_MAX_PX, Math.max(LETRA_MIN_PX, larguraDaTela * LETRA_POR_LARGURA)) * letra) / 100
}

/** Letras por parte, com a letra em 100%: três linhas na largura da frase. */
export const PARTE_MAX = 150
const LINHAS_MAX = 3

/** Antes de cortar no fim de uma frase, ou numa vírgula, a parte já tem de estar com esta fração: senão ela sai com duas palavras. */
const CHEIA_PARA_A_FRASE = 0.35
const CHEIA_PARA_A_VIRGULA = 0.5
/** O corte sem pontuação reparte o que falta em partes iguais, com esta folga: a última não fica com uma palavra só. */
const FOLGA_DA_PARTE_IGUAL = 1.12

const FIM_DE_FRASE = /[.!?…]["”’')\]]*$/u
const PAUSA = /[,;:—–-]$/u

const separador = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }) : null

/** Letra por letra como a pessoa lê: o emoji de várias peças é uma só. */
function letrasDe(texto: string): string[] {
  return separador === null ? Array.from(texto) : Array.from(separador.segment(texto), ({ segment }) => segment)
}

const ehBranco = (letra: string): boolean => letra.trim() === ''

/** Onde cortar `letras` para a primeira parte ter no máximo `max`: fim de frase ou de linha, vírgula, espaço, e só então no meio da palavra. */
function ondeCortar(letras: readonly string[], max: number): number {
  const partesQueFaltam = Math.ceil(letras.length / max)
  const igual = Math.min(max, Math.ceil((letras.length / partesQueFaltam) * FOLGA_DA_PARTE_IGUAL))
  let frase = 0
  let pausa = 0
  let espaco = 0
  for (let i = 1; i <= Math.min(max, letras.length - 1); i += 1) {
    if (!ehBranco(letras[i])) continue
    const antes = letras.slice(Math.max(0, i - 3), i).join('')
    if (letras[i] === '\n' || FIM_DE_FRASE.test(antes)) frase = i
    if (i > igual) continue
    if (PAUSA.test(antes)) pausa = i
    espaco = i
  }
  if (frase >= max * CHEIA_PARA_A_FRASE) return frase
  if (pausa >= igual * CHEIA_PARA_A_VIRGULA) return pausa
  return espaco > 0 ? espaco : max
}

/** Uma estrofe (sem linha em branco dentro) em partes que cabem na tela. */
function cortarEstrofe(estrofe: string, max: number): string[] {
  const partes: string[] = []
  let resto = letrasDe(estrofe)
  while (resto.length > 0) {
    // No máximo três linhas escritas por vez; o que o mestre quebrou continua quebrado.
    const quebras = resto.flatMap((letra, i) => (letra === '\n' ? [i] : []))
    const ateALinha = quebras.length >= LINHAS_MAX ? quebras[LINHAS_MAX - 1] : resto.length
    const corte = ateALinha <= max ? ateALinha : ondeCortar(resto, max)
    const parte = resto.slice(0, corte).join('').trim()
    if (parte !== '') partes.push(parte)
    resto = resto.slice(corte)
    while (resto.length > 0 && ehBranco(resto[0])) resto = resto.slice(1)
  }
  return partes
}

/**
 * O texto do mestre como sobe: a frase curta, inteira; a comprida, uma parte de cada vez, como legenda. A linha em branco
 * separa partes. `letra` = o ajuste do tamanho: maior, cabe menos.
 */
export function partesDaNarracao(texto: string, letra = AJUSTES_DE_FABRICA.letra): string[] {
  const max = letra <= 100 ? PARTE_MAX : Math.round((PARTE_MAX * 100) / letra)
  return texto.split(/\n\s*\n/).flatMap((estrofe) => cortarEstrofe(estrofe.trim(), max))
}

/** Achar a frase na tela, antes de começar a ler. */
const ACHAR_MS = 1300
/** Perto de 15 letras por segundo, o ritmo das legendas. */
const POR_LETRA_MS = 66
const PARTE_MIN_MS = 3500

/** Quanto a parte fica parada na tela, sem contar a entrada e a saída. `tempo` = o ajuste do mestre. */
export function tempoDaParteMs(parte: string, tempo: number): number {
  return Math.round((Math.max(PARTE_MIN_MS, ACHAR_MS + letrasDe(parte).length * POR_LETRA_MS) * tempo) / 100)
}
