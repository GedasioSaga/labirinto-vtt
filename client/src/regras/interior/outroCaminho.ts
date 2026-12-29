import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import type { TipoMobilia } from '../../types/map'
import { type Arranjo, candidatosEmOrdem, EPOCA_PADRAO, PADRAO_PADRAO, sorteioDaSemente } from './arranjo'
import type { GradeDaSala } from './gradeDaSala'
import type { ModeloDeInterior, PecaDoModelo } from './modelos'
import { salaApertada } from './salaApertada'
import { type OpcoesDaSaida, saidaDaVez } from './saidaDaVez'
import { varianteDaVez } from './variantes'

/*
 * O OUTRO CAMINHO (24/12/2026, conferência do item 17): 25 de 1.500 salas saíam sem móvel nenhum no 1º clique, e a tela
 * dizia "nenhum móvel coube" até num quarto de 19x13; e 11 de 141 templos, com os bancos de um lado só do corredor. Na
 * maioria não faltava lugar: com 2 portas ou mais, o caminho mais curto entre elas corre rente à parede e reserva todo
 * encosto. Aqui a sala que sairia assim tenta, nesta ordem, o caminho pelo meio, as vezes seguintes (outra semente e, sem
 * versão escolhida, outra versão), sem caminho reservado e, se está vazia, uma peça de cada vez na parede (`salaApertada.ts`). A sala que já saía
 * bem não passa por nada disso: sai igual.
 */

/** Quantas vezes seguintes entram na procura. */
const VEZES_SEGUINTES = 6
/** Com estes móveis a sala já não é um resto: a procura para. Sem chegar lá, fica o caminho que pôs mais. */
const BASTAM = 5
/** Mais perto do eixo do altar que esta parte da largura dele, o banco está no próprio eixo. */
const NO_EIXO = 0.25

const moveisDe = (a: Arranjo): number => a.pecas.filter((p) => !ehMovelDoChao(p.tipo)).length

/** Os bancos do templo que fazem as fileiras. */
const BANCOS_DE_IGREJA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['bancosDeCapela', 'bancoCorrido', 'bancoDeTronco'])

/** Quantos bancos olham para o altar de cada lado dele; `null` = não há altar com 2 bancos virados para ele. */
function ladosDosBancos(a: Arranjo): readonly [number, number] | null {
  const altar = a.pecas.find((p) => p.tipo.startsWith('altar'))
  if (altar === undefined) return null
  const giro = (altar.giro * Math.PI) / 180
  const lados = [0, 0]
  for (const p of a.pecas) {
    if (!BANCOS_DE_IGREJA.has(p.tipo) || Math.round(p.giro - altar.giro + 720) % 360 !== 180) continue
    const doEixo = ((p.x - altar.x) * Math.cos(giro) + (p.y - altar.y) * Math.sin(giro)) / p.largura
    if (Math.abs(doEixo) > NO_EIXO) lados[doEixo < 0 ? 0 : 1] += 1
  }
  return lados[0] + lados[1] < 2 ? null : [lados[0], lados[1]]
}

/** O arranjo da vez; se ele sai vazio, ou o templo com os bancos de um lado só, o do primeiro outro caminho que não. */
export function saidaCheia(grade: GradeDaSala, modelo: ModeloDeInterior, opcoes: OpcoesDaSaida, vez: number): Arranjo {
  const daVez = saidaDaVez(grade, modelo, opcoes, vez)
  const vazia = moveisDe(daVez) === 0
  const bancos = ladosDosBancos(daVez)
  if (!vazia && (bancos === null || Math.min(...bancos) > 0)) return daVez
  const serve = (a: Arranjo): boolean => moveisDe(a) >= BASTAM && (vazia || Math.min(...(ladosDosBancos(a) ?? [0])) > 0)
  const peloMeio: OpcoesDaSaida = { ...opcoes, faixa: { ...opcoes.faixa, peloMeio: true } }
  const seguintes = Array.from({ length: VEZES_SEGUINTES }, (_, k) => vez + 1 + k)
  const tentativas: readonly (readonly [OpcoesDaSaida, number])[] = [
    [peloMeio, vez],
    ...seguintes.flatMap((n) => [[opcoes, n], [peloMeio, n]] as const),
    // Sem caminho reservado, por último: a frente de cada porta segue livre e alcançável, só a largura do caminho cede.
    [{ ...opcoes, faixa: { ...opcoes.faixa, soAsPortas: true } }, vez],
  ]
  let melhor = daVez
  for (const [o, n] of tentativas) {
    const outro = saidaDaVez(grade, modelo, o, n)
    if (serve(outro)) return outro
    if (vazia && moveisDe(outro) > moveisDe(melhor)) melhor = outro
  }
  return moveisDe(melhor) > 0 ? melhor : (umaPorVez(grade, modelo, opcoes, vez) ?? daVez)
}

/** As peças da versão, a principal e as obrigatórias primeiro, uma de cada, onde ainda couber de costas na parede. `null` = nenhuma. */
function umaPorVez(grade: GradeDaSala, modelo: ModeloDeInterior, opcoes: OpcoesDaSaida, vez: number): Arranjo | null {
  const epoca = opcoes.epoca ?? EPOCA_PADRAO
  const padrao = opcoes.padrao ?? PADRAO_PADRAO
  const sorte = sorteioDaSemente(vez)
  const sala = salaApertada(grade, epoca, sorte)
  if (sala === null) return null
  const variante = varianteDaVez(grade, modelo, epoca, padrao, vez, opcoes.variante, opcoes.varianteDoNome)
  const vem = (p: PecaDoModelo): number => (p.id === variante.principal ? 0 : p.obrigatoria ? 1 : 2)
  const faltou: Arranjo['faltou'][number][] = []
  for (const peca of [...variante.pecas].sort((a, b) => vem(a) - vem(b))) {
    if ((peca.padroes !== undefined && !peca.padroes.includes(padrao)) || (peca.papel === 'enfeite' && opcoes.enfeites === false)) continue
    const tipos = candidatosEmOrdem(peca.candidatos, epoca, padrao, sorte, peca.ordem === true).filter((t) => !ehMovelDoChao(t) && !ehMovelDeCimaDaMesa(t))
    if (tipos.length > 0 && !tipos.some((t) => sala.por(peca.id, t)) && vem(peca) < 2) faltou.push({ peca: peca.id, motivo: 'nao-coube', tipo: tipos[0] })
  }
  return sala.pecas.length === 0 ? null : { pecas: sala.pecas, faltou, variante: variante.id }
}
