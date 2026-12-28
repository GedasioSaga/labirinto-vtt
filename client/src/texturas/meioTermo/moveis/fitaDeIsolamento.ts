/**
 * FITA DE ISOLAMENTO vista de cima (lote M7 da Cidade viva, 28/12/2026): a fita zebrada que fecha o local do crime, de estaca
 * em estaca. A fita de verdade é uma lâmina em pé, que de cima seria um fio; aqui ela TORCE, como toda fita que fica no vento:
 * de quina nas estacas e deitada no meio do vão, onde mostra as listras.
 *
 * REGRA DO TAMANHO: uma estaca a cada 2 casas. Esticada, a fita ganha estacas e vãos, e as listras, a largura e as estacas
 * guardam o tamanho (quem os engrossa é o lado menor).
 *
 * Como lê de longe: um risco amarelo tracejado de preto entre botões escuros, com a sombra solta ao lado. Sem letra nenhuma na
 * fita. Sem material no painel. As outras versões moram em `versoes/fitaDeIsolamentoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { AMARELO_DA_PERICIA, BRANCO_FOSCO, corredor, ESCURO_NEUTRO, faixa, PRETO_FOSCO, VERMELHO_DO_LACRE, type Corredor } from './apoioDaPericia'
import { liso, tingir, traco } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { anel, elipse, type Forma } from './formas'
import { contato, ruido, type Cena, type Textura } from './motor'

/** O lado menor de partida, em casas. */
const GROSSURA = 0.3
const ESTACA_A_CADA = 2 * G
/** Da ponta da pegada ao meio da primeira estaca (px). */
const MARGEM = 6
const ALTURA_DA_FITA = 0.42
/** A meia largura da fita: de quina na estaca e deitada no meio do vão (px). */
const DE_QUINA = 1.1
const DEITADA = 3.3
/** A largura de cada listra (px) e o quanto a diagonal rende na conta dela. */
const LISTRA = 4.4
const DIAGONAL = Math.SQRT1_2

interface Cores {
  readonly clara: Rgb
  readonly escura: Rgb
}
export const ZEBRADA: Cores = { clara: AMARELO_DA_PERICIA, escura: PRETO_FOSCO }
export const VERMELHA_E_BRANCA: Cores = { clara: BRANCO_FOSCO, escura: VERMELHO_DO_LACRE }

/** `esticada` cede pouco; `frouxa` quase encosta no chão e dá duas voltas; `arrebentada` tem um vão partido. */
type Estado = 'esticada' | 'frouxa' | 'arrebentada'

/** As listras em diagonal, e a luz da fita que torce: a parte de quina é a mais escura. */
function texDasListras(q: Corredor, cores: Cores, meiaLargura: (a: number) => number): Textura {
  const passo = LISTRA * q.k
  return (_u, _v, x, y, p, s, escala) => {
    const [a, t] = q.daqui(x, y)
    const volta = (a + t) / (2 * passo)
    const daListra = (volta - Math.floor(volta) - 0.5) * 2 * passo * DIAGONAL
    tingir(s, cores.escura, traco(daListra, (passo / 2) * DIAGONAL, escala))
    const deitada = meiaLargura(a) / (DEITADA * q.k)
    s[3] += (deitada - 1) * 0.2 + (t / (DEITADA * q.k)) * -0.1 + ruido(a * 0.09 + p.su, 0.5) * 0.14
  }
}

function porTrecho(c: ContextoDoMovel, cena: Cena, q: Corredor, cores: Cores, trecho: { de: number; ate: number; meio: (a: number) => number; meiaLargura: (a: number) => number; altura: number; semente: number }): void {
  const forma = faixa(q, trecho.de, trecho.ate, (GROSSURA * G * q.k) / 2, trecho.meio, trecho.meiaLargura)
  cena.sombras.push({ forma, z: trecho.altura * c.g, solta: true, forca: 0.34 })
  cena.partes.push(c.peca(forma, liso(cores.clara), { tabua: 0, bisel: 0, contorno: 0.24, semente: trecho.semente, textura: texDasListras(q, cores, trecho.meiaLargura) }))
}

/** A fita entre duas estacas. */
function porVao(c: ContextoDoMovel, cena: Cena, q: Corredor, cores: Cores, estado: Estado, de: number, ate: number, i: number): void {
  const parte = (a: number): number => (a - de) / (ate - de)
  const lado = i % 2 === 0 ? 1 : -1
  if (estado === 'arrebentada') {
    // Os dois pedaços que sobraram: cada um sai da sua estaca e cai, virando para um lado.
    for (const [ponta, sinal] of [[de, 1], [ate, -1]] as const) {
      const comprimento = (ate - de) * (sinal === 1 ? 0.4 : 0.3)
      const fim = ponta + sinal * comprimento
      const longe = (a: number): number => Math.abs(a - ponta) / comprimento
      const meiaLargura = (a: number): number => q.k * (DE_QUINA + (DEITADA - DE_QUINA) * Math.min(1, longe(a) * 1.7) - (longe(a) > 0.93 ? 1.2 : 0))
      const meio = (a: number): number => lado * sinal * q.k * (5.6 * longe(a) ** 2 - 2.4 * longe(a))
      porTrecho(c, cena, q, cores, { de: Math.min(ponta, fim), ate: Math.max(ponta, fim), meio, meiaLargura, altura: 0.1, semente: 30 + i * 2 + (sinal === 1 ? 0 : 1) })
    }
    return
  }
  const frouxa = estado === 'frouxa'
  const barriga = (frouxa ? 5 : 1.7) * q.k * lado
  const meiaLargura = (a: number): number => {
    const deitar = Math.sin(Math.PI * Math.min(1, Math.max(0, parte(a)))) ** 0.55
    // A frouxa dá duas voltas em si mesma antes de chegar à outra estaca.
    const voltas = frouxa ? 0.28 + 0.72 * Math.abs(Math.cos(Math.PI * 3 * parte(a))) ** 0.6 : 1
    return q.k * (DE_QUINA + (DEITADA - DE_QUINA) * deitar * voltas)
  }
  porTrecho(c, cena, q, cores, { de, ate, meio: (a) => barriga * 4 * parte(a) * (1 - parte(a)), meiaLargura, altura: frouxa ? 0.12 : ALTURA_DA_FITA, semente: 20 + i })
}

/** A estaca: a base de borracha, a volta da fita e a tampa do cano. */
function porEstaca(c: ContextoDoMovel, cena: Cena, q: Corredor, cores: Cores, a: number, i: number): void {
  const [x, y] = q.ponto(a, 0)
  const disco = (r: number): Forma => elipse(x, y, r * q.k, r * q.k)
  cena.sombras.push(contato(disco(5.8), 0.34), { forma: disco(2.2), z: ALTURA_DA_FITA * c.g * 1.1 })
  cena.partes.push(
    c.peca(disco(5.8), liso(PRETO_FOSCO), { tabua: 0, bisel: 1.5 * q.k, contorno: 0.2, semente: 60 + i }),
    c.peca(anel(x, y, 3.5 * q.k, 3.5 * q.k, 1.9 * q.k, 1.9 * q.k), liso(cores.clara), { tabua: 0, bisel: 0.7 * q.k, contorno: 0.26, semente: 70 + i, projeta: { dist: 1.2 * q.k, forca: 0.4, suave: 1 } }),
    c.peca(disco(2.1), { classe: 'metal', rgb: [0x9a, 0x9e, 0xa0] }, { tabua: 0, bisel: 0.9 * q.k, contorno: 0.24, metal: 0.4, semente: 80 + i }),
  )
}

export function montarFita(estado: Estado, cores: Cores): MontarMovel {
  return (c, cena) => {
    cena.corDoPiso = ESCURO_NEUTRO
    const q = corredor(c, GROSSURA)
    const estacas = Math.max(2, Math.round((2 * q.meia) / ESTACA_A_CADA) + 1)
    const ponta = q.meia - MARGEM * q.k
    const lugares = Array.from({ length: estacas }, (_, i) => -ponta + (2 * ponta * i) / (estacas - 1))
    // Só um vão se parte: com três estacas, o outro continua fechando a passagem.
    const partido = Math.floor((estacas - 1) / 2)
    for (let i = 0; i + 1 < estacas; i += 1) porVao(c, cena, q, cores, estado === 'arrebentada' && i !== partido ? 'esticada' : estado, lugares[i], lugares[i + 1], i)
    lugares.forEach((a, i) => porEstaca(c, cena, q, cores, a, i))
  }
}

export const montarFitaDeIsolamento = montarFita('esticada', ZEBRADA)
