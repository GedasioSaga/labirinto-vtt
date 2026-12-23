/**
 * AS ONDAS DAS ANIMAÇÕES DA LUZ (22/12/2026, item 12): quanto cada animação nova acende em cada instante, de 0 (o brilho
 * mínimo dela) a 1 (a força cheia). Pura, igual no mestre e na jogadora: mesma hora do mundo, mesma onda.
 *
 * SEGURANÇA DOS OLHOS: vale a regra de `lib/ritmoDaLuz.ts`. O acaso só troca de rumo a cada `voltaMs`, que nunca passa de
 * duas subidas por segundo; e o que escurece forte (coração, relâmpago, neon) passa do meio da descida numa batida comum.
 */
import type { TipoDeRitmoDaLuz } from '../../types/mapa/luzes'
import { BATIDA_COMUM_MS, faseDoId, fracao, suave } from './compasso'

/** As animações deste item. As quatro de antes têm a conta delas em `lib/ritmoDaLuz.ts`. */
export type AnimacaoNova = Exclude<TipoDeRitmoDaLuz, 'crepita' | 'pulsa' | 'sirene' | 'falha'>

/** O instante de uma luz. `semente`: o id dela, ou '' quando ela bate junto com as outras. */
interface Instante {
  tempoMs: number
  voltaMs: number
  semente: string
}

const sorte = (semente: string, n: number, nome: string): number => faseDoId(`${n}|${semente}|${nome}`)

/** O acaso que anda macio: um valor sorteado a cada passo inteiro de `x`, e a passagem entre eles. */
export function acasoMacio(x: number, semente: string): number {
  const n = Math.floor(x)
  const de = sorte(semente, n, 'passo')
  return de + (sorte(semente, n + 1, 'passo') - de) * suave(x - n)
}

/** O mesmo acaso com mais contraste: passa mais tempo perto das pontas. */
function acasoForte(x: number, semente: string): number {
  return suave((acasoMacio(x, semente) - 0.12) / 0.76)
}

/**
 * O vento que deita a chama: de vez em quando ela cai num passo e volta em `sobe`. Devolve o quanto caiu, de 0 a 1. Começa
 * e acaba junto com os passos do acaso: fora deles, o sopro somaria mais um claro no mesmo segundo.
 */
function sopro(x: number, semente: string, { aCada, chance, sobe }: { aCada: number; chance: number; sobe: number }): number {
  const janela = Math.floor(x / aCada)
  if (sorte(semente, janela, 'sopra') > chance) return 0
  const passou = x - janela * aCada - Math.floor(sorte(semente, janela, 'quando') * (aCada - sobe))
  if (passou <= 0 || passou >= 1 + sobe) return 0
  const forca = 0.6 + 0.4 * sorte(semente, janela, 'quanto')
  return forca * (passou < 1 ? suave(passou) : 1 - suave((passou - 1) / sobe))
}

/** Um clarão que sobe depressa e apaga devagar, e que passa do MEIO da descida exatamente em `noInstante`. */
function clarao(tempoMs: number, noInstante: number, altura: number, sobeMs: number, apagaMs: number): number {
  const passou = tempoMs - (noInstante - sobeMs - apagaMs * Math.log(altura / 0.5))
  if (passou <= 0) return 0
  return altura * (passou < sobeMs ? suave(passou / sobeMs) : Math.exp(-(passou - sobeMs) / apagaMs))
}

/** A batida comum em que o acontecimento desta janela cai, longe das pontas dela. */
function batidaDaJanela(janela: number, voltaMs: number, semente: string, folga: number): number {
  const cabem = Math.max(1, Math.round(voltaMs / BATIDA_COMUM_MS) - 1 - folga)
  return janela * voltaMs + (1 + Math.floor(sorte(semente, janela, 'batida') * cabem)) * BATIDA_COMUM_MS
}

/** Solta, a janela e a batida andam o passo da luz; batendo junto (semente vazia), ficam no relógio comum. */
const noPassoDela = ({ tempoMs, voltaMs, semente }: Instante): number => (semente === '' ? tempoMs : tempoMs + faseDoId(semente) * voltaMs)

function vela({ tempoMs, voltaMs, semente }: Instante): number {
  const x = tempoMs / voltaMs
  return (0.62 + 0.38 * acasoMacio(x, semente)) * (1 - sopro(x, semente, { aCada: 10, chance: 0.7, sobe: 2 }))
}

function tocha({ tempoMs, voltaMs, semente }: Instante): number {
  const x = tempoMs / voltaMs
  return (0.22 + 0.78 * acasoForte(x, semente)) * (1 - sopro(x, semente, { aCada: 14, chance: 0.8, sobe: 3 }))
}

/** Enche em menos tempo do que esvazia, como quem dorme. */
const INSPIRA = 0.42
function respira(instante: Instante): number {
  const p = fracao(noPassoDela(instante) / instante.voltaMs)
  return p < INSPIRA ? suave(p / INSPIRA) : 1 - suave((p - INSPIRA) / (1 - INSPIRA))
}

/** Tum-tum e pausa. As duas batidas ficam a uma batida comum uma da outra, e a segunda é mais fraca. */
const SEGUNDA_BATIDA = 0.68
function coracao(instante: Instante): number {
  const { voltaMs } = instante
  const tempoMs = noPassoDela(instante)
  const volta = Math.floor(tempoMs / voltaMs) * voltaMs
  let claro = 0
  for (const inicio of [volta - voltaMs, volta, volta + voltaMs]) {
    claro = Math.max(claro, clarao(tempoMs, inicio, 1, 90, 170), clarao(tempoMs, inicio + BATIDA_COMUM_MS, SEGUNDA_BATIDA, 80, 200))
  }
  return claro
}

/** Escuro, um clarão, às vezes outro logo depois, e a cauda que morre. */
function relampago(instante: Instante): number {
  const { voltaMs, semente } = instante
  const tempoMs = noPassoDela(instante)
  const janela = Math.floor(tempoMs / voltaMs)
  const quando = batidaDaJanela(janela, voltaMs, semente, 3)
  const deNovo = sorte(semente, janela, 'de novo') < 0.65
  const primeiro = clarao(tempoMs, quando, 1, 50, deNovo ? 120 : 330)
  return deNovo ? Math.max(primeiro, clarao(tempoMs, quando + BATIDA_COMUM_MS, 0.8, 60, 380)) : primeiro
}

/** O tubo velho: um zumbido quase parado e, de vez em quando, um soluço: apaga, volta fraco, apaga de novo e acende. */
const NEON_FRACO = 0.7
function neon(instante: Instante): number {
  const { voltaMs, semente } = instante
  const tempoMs = noPassoDela(instante)
  const zumbe = 1 - 0.06 * acasoMacio(tempoMs / 170, semente)
  const janela = Math.floor(tempoMs / voltaMs)
  if (sorte(semente, janela, 'falha') > 0.85) return zumbe
  const passou = tempoMs - batidaDaJanela(janela, voltaMs, semente, 3)
  const segunda = passou - BATIDA_COMUM_MS
  if (passou < 0) return zumbe
  if (segunda < 0) return zumbe * NEON_FRACO * suave((passou - 110) / 60)
  return zumbe * suave((segunda - 170) / 130)
}

const ONDA: Readonly<Record<Exclude<AnimacaoNova, 'musica'>, (instante: Instante) => number>> = {
  vela,
  tocha,
  brasa: ({ tempoMs, voltaMs, semente }) => acasoForte(tempoMs / voltaMs, semente),
  respira,
  coracao,
  relampago,
  neon,
  // A cor é que dá a volta (`animacoes.ts`); a força só sobe e desce de leve.
  arcoiris: (instante) => 0.5 - 0.5 * Math.cos(4 * Math.PI * fracao(noPassoDela(instante) / instante.voltaMs)),
  // As que têm desenho mexem nele, e não na força toda da luz.
  giratoria: () => 1,
  ondas: () => 1,
  redemoinho: () => 1,
  fantasma: ({ tempoMs, voltaMs, semente }) => 0.35 + 0.65 * acasoMacio((tempoMs * 14) / voltaMs, semente),
}

/**
 * A onda da animação no instante, de 0 a 1. `nivel`: o quanto a música está batendo agora (`lib/sons/nivelDaMusica.ts`);
 * `null` = não há o que medir, e a luz que segue a música respira.
 */
export function ondaDaAnimacao(tipo: AnimacaoNova, tempoMs: number, voltaMs: number, semente: string, nivel: number | null = null): number {
  if (tipo !== 'musica') return ONDA[tipo]({ tempoMs, voltaMs, semente })
  return nivel ?? respira({ tempoMs, voltaMs, semente })
}
