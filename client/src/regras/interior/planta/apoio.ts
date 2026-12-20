import type { ModeloDeInterior, PapelDaPeca, PecaDoModelo, VarianteDoInterior } from '../modelos'
import { c, CANTO, MEIO, PAREDE, peca, RICO_E_MEDIO } from '../modelos/variantes/pecas'
import { VARIANTE_DE_BASE } from '../variantes'
import { ANEXOS_DE_TRABALHO } from './acesso'
import type { UsoDoComodo } from './programa'

/*
 * O APOIO DO CÔMODO DA PLANTA (P5.1, a 1ª folha do P5 achada rala pelo conselho, 18/12/2026): só dado e cópia de
 * variante, nada muda nos modelos.
 * - `comApoio`: o cômodo que ficou abaixo da régua ganha peças de apoio do catálogo ENCOSTADAS (baú, aparador, banco,
 *   barril, caixas, sacos, estante), nunca fileira no meio; a quantidade vem da falta, medida pelo `mobiliaDoComodo.ts`.
 * - `mesaNoMeio`: o jantar e o escritório têm a mesa principal no meio e o resto encostado (a 1ª folha tinha o jantar
 *   de 8x8 com 4 manchas soltas e o escritório de 9x8 com as mesas em fileira, cara de sala de aula).
 * A variante muda só na cópia do modelo que o `arranjar` recebe; o id fica o mesmo (a tela e o robô dão o nome por ele).
 */

/** O grupo de apoio de cada uso: o que encosta na parede de um cômodo assim. */
type GrupoDoApoio = 'sala' | 'quarto' | 'cozinha' | 'anexo' | 'estudo' | 'guarda'

function grupoDoUso(uso: UsoDoComodo): GrupoDoApoio {
  if (uso === 'salaDeEstar' || uso === 'jantar' || uso === 'capela' || uso === 'loja') return 'sala'
  if (uso === 'quarto') return 'quarto'
  if (uso === 'cozinha') return 'cozinha'
  if (uso === 'escritorio' || uso === 'biblioteca') return 'estudo'
  if (ANEXOS_DE_TRABALHO.has(uso)) return 'anexo'
  return 'guarda'
}

/** Mais uma a cada casa: com o teto `max`, a quantidade é o próprio `max` (o `quantasDaPeca` do arranjo). */
const POR_CASA = 1

/** As peças de apoio de cada grupo, na ordem em que entram (o candidato pelo padrão e pela época). */
const APOIO: Readonly<Record<GrupoDoApoio, readonly ((max: number) => PecaDoModelo)[]>> = {
  sala: [
    (max) => peca('apoioAparador', 'armario', PAREDE, [0, max, POR_CASA], [c('aparador', undefined, RICO_E_MEDIO), c('bancoCorrido', undefined, ['pobre'])]),
    (max) => peca('apoioBau', 'guarda', CANTO, [0, max, POR_CASA], [c('bau', undefined, RICO_E_MEDIO), c('cestoDeVime', undefined, ['pobre'])]),
    (max) => peca('apoioEstante', 'estante', PAREDE, [0, max, POR_CASA], [c('estanteDeLivros', undefined, RICO_E_MEDIO), c('barril', 'medieval', ['pobre']), c('caixa', 'moderno', ['pobre'])]),
  ],
  quarto: [
    (max) => peca('apoioBau', 'guarda', CANTO, [0, max, POR_CASA], [c('bau', undefined, RICO_E_MEDIO), c('caixa', undefined, ['pobre'])]),
    (max) => peca('apoioArmario', 'armario', PAREDE, [0, max, POR_CASA], [c('guardaRoupa', undefined, RICO_E_MEDIO), c('cestoDeVime', undefined, ['pobre'])]),
    (max) => peca('apoioAparador', 'armario', PAREDE, [0, max, POR_CASA], [c('aparador', undefined, RICO_E_MEDIO), c('bau', undefined, ['pobre'])]),
  ],
  cozinha: [
    (max) => peca('apoioBarril', 'guarda', CANTO, [0, max, POR_CASA], [c('barril')]),
    (max) => peca('apoioSacos', 'guarda', PAREDE, [0, max, POR_CASA], [c('sacosDeGrao')]),
    (max) => peca('apoioArmario', 'armario', PAREDE, [0, max, POR_CASA], [c('armario', undefined, RICO_E_MEDIO), c('cestoDeVime', undefined, ['pobre'])]),
  ],
  anexo: [
    (max) => peca('apoioBarril', 'guarda', CANTO, [0, max, POR_CASA], [c('barril')]),
    (max) => peca('apoioCaixas', 'guarda', PAREDE, [0, max, POR_CASA], [c('pilhaDeCaixas'), c('caixa')]),
    (max) => peca('apoioSacos', 'guarda', PAREDE, [0, max, POR_CASA], [c('sacosDeGrao')]),
  ],
  estudo: [
    (max) => peca('apoioEstante', 'estante', PAREDE, [0, max, POR_CASA], [c('estanteDeLivros')]),
    (max) => peca('apoioBau', 'guarda', CANTO, [0, max, POR_CASA], [c('bau')]),
    (max) => peca('apoioArmario', 'armario', PAREDE, [0, max, POR_CASA], [c('armario')]),
  ],
  guarda: [
    (max) => peca('apoioBarril', 'guarda', CANTO, [0, max, POR_CASA], [c('barril')]),
    (max) => peca('apoioCaixas', 'guarda', PAREDE, [0, max, POR_CASA], [c('pilhaDeCaixas'), c('caixa')]),
  ],
}

/** O modelo com as peças da variante trocadas (a base mora em `modelo.pecas`; as outras, em `modelo.variantes`). */
export function comAsPecas(modelo: ModeloDeInterior, v: VarianteDoInterior, pecas: readonly PecaDoModelo[], principal = v.principal): ModeloDeInterior {
  if (v.id === VARIANTE_DE_BASE) return { ...modelo, principal, pecas }
  const nova: VarianteDoInterior = { ...v, principal, pecas }
  return { ...modelo, variantes: (modelo.variantes ?? []).map((x) => (x.id === v.id ? nova : x)) }
}

/**
 * A variante com `falta` peças de apoio a mais, repartidas entre as do grupo do uso (a primeira leva o resto). Encostadas:
 * parede e canto, nunca o meio. `falta` 0 = a mesma variante.
 */
export function pecasComApoio(v: VarianteDoInterior, uso: UsoDoComodo, falta: number): readonly PecaDoModelo[] {
  if (falta <= 0) return v.pecas
  const grupo = APOIO[grupoDoUso(uso)]
  const cada = Math.floor(falta / grupo.length)
  const resto = falta - cada * grupo.length
  const extras = grupo.map((f, k) => f(cada + (k < resto ? 1 : 0))).filter((p) => p.quantas.max > 0)
  return [...v.pecas, ...extras]
}

/** Os usos que têm a mesa principal no meio e o resto encostado. */
const MESA_NO_MEIO: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['jantar', 'escritorio', 'biblioteca'])

/** As formas de pôr que viram parede no jantar e no escritório (a fileira de mesas e a peça solta no meio). */
const VIRAM_PAREDE: ReadonlySet<string> = new Set(['meio', 'fileira'])

/**
 * Os papéis do grupo da sala de estar que o jantar não leva (20/12/2026): o jantar usa o modelo da sala, e o sofá, o
 * banco de encosto, as poltronas e a lareira dela entravam na sala de jantar. O que depende deles (a poltrona junto do
 * sofá, o tapete sob ele) sai junto; a mesa e as cadeiras dela ficam.
 */
const FORA_DO_JANTAR: ReadonlySet<PapelDaPeca> = new Set<PapelDaPeca>(['assento', 'fogo'])

/** As peças que ficam no jantar: sem o grupo da sala (`FORA_DO_JANTAR`) e sem o que fica junto, defronte, sob ou oposto a ele. */
function semOGrupoDaSala(pecas: readonly PecaDoModelo[], mesa: string): readonly PecaDoModelo[] {
  const ref = (p: PecaDoModelo): string | undefined => ('de' in p.onde ? p.onde.de : 'oposta' in p.onde ? p.onde.oposta : undefined)
  const fora = new Set(pecas.filter((p) => FORA_DO_JANTAR.has(p.papel) && ref(p) !== mesa).map((p) => p.id))
  // O que depende de uma peça que saiu também sai, até não mudar mais (a poltrona junto do sofá, o tapete sob ela).
  for (let mudou = true; mudou; ) {
    mudou = false
    for (const p of pecas) {
      const de = ref(p)
      // A mesa fica mesmo junto do sofá que saiu: ela vai ao meio (`mesaNoMeio`).
      if (p.id !== mesa && !fora.has(p.id) && de !== undefined && fora.has(de)) {
        fora.add(p.id)
        mudou = true
      }
    }
  }
  return pecas.filter((p) => !fora.has(p.id))
}

/**
 * O jantar e o escritório: a primeira mesa com cadeiras vira a principal, obrigatória e no meio; a fileira e o que ia
 * ao meio vão à parede; o meio livre da variante sai; no jantar, o grupo da sala de estar sai (`semOGrupoDaSala`).
 * `null` = a variante não tem mesa (não serve a este uso) ou o uso não pede mesa no meio (a variante fica como está: `v`).
 */
export function mesaNoMeio(v: VarianteDoInterior, uso: UsoDoComodo): { pecas: readonly PecaDoModelo[]; principal: string } | null {
  if (!MESA_NO_MEIO.has(uso)) return { pecas: v.pecas, principal: v.principal }
  const mesa = v.pecas.find((p) => p.papel === 'mesaComCadeiras')
  if (mesa === undefined) return null
  const pecas = (uso === 'jantar' ? semOGrupoDaSala(v.pecas, mesa.id) : v.pecas).map((p): PecaDoModelo => {
    if (p === mesa) return { ...p, onde: MEIO, obrigatoria: true, quantas: { min: 1, max: 1 }, repetivel: false }
    return VIRAM_PAREDE.has(p.onde.em) ? { ...p, onde: PAREDE } : p
  })
  return { pecas, principal: mesa.id }
}
