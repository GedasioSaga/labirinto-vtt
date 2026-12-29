import type { RegionPoint, TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { limitarNaFaixa, type Faixa } from '../faixa'
import { TETO_DE_PECAS } from './limites'
import type { AjustesDoAcabamento } from './meusArranjos'
import {
  beiraDoBloco,
  blocoDaPegada,
  cabe,
  desfazer,
  desvioAteORef,
  ehDeChao,
  retanguloNoQuadro,
  semSobrepor,
  sobrepoemRetangulos,
  giroPara,
  ladoGirado,
  novoEstado,
  pecaNoMundo,
  puxaoAteAFace,
  tamanhoEmCasas,
  tentar,
  type AjusteNaParede,
  type Colocada,
  type EstadoDoArranjo,
  type GiroReto,
  type PecaPosta,
  type Posicao,
} from './colocacao'
import { arrumacaoDasReferencias } from './arrumacoes'
import type { OpcoesDaSalaDeEstar } from './ganchosDaSala'
import type { OpcoesDaTaverna } from './lote2DaTaverna'
import type { OpcoesDoQuarto } from './ganchosDoQuarto'
import type { OpcoesDaCozinha } from './ganchosDaCozinha'
import type { OpcoesDoBanheiro } from './ganchosDoBanheiro'
import type { OpcoesDaAdega } from './ganchosDaAdega'
import type { OpcoesDaOficina } from './ganchosDaOficina'
import type { OpcoesDaLoja } from './ganchosDaLoja'
import { cadeirasEmVolta } from './conjunto'
import { abreALinha, naLinha, noCanto, porSob, type OpcoesDoEncostado } from './encostado'
import { faixaLivre, type OpcoesDaFaixa } from './faixaLivre'
import { conferirNoMundo, empurrarAFila, semCadeiraPerdida } from './naFace'
import { FATOR_DA_QUANTIDADE } from './quantidade'
import { ajusteNaParedeTorta, cantosGirados } from './paredeTorta'
import { BIT_DO_LADO, LADOS, OPOSTO, vizinha, type GradeDaSala, type Lado } from './gradeDaSala'
import type { ArrumacaoDaAdega, ArrumacaoDaCozinha, ArrumacaoDaOficina, ArrumacaoDaLoja, ArrumacaoDaSala, ArrumacaoDoBanheiro, ArrumacaoDoQuarto, ArrumacaoDoSalao, CandidatoDaPeca, ModeloDeInterior, OndeFica, PapelDaPeca, PecaDoModelo, VarianteDoInterior } from './modelos'
import { ehRepetivel, fatorDaSalaGrande, temRepetivel, type OpcoesDaSalaGrande } from './salaGrande'
import { VARIANTE_DE_BASE, varianteDaVez } from './variantes'
import { dividirEmZonas, ladoDaPorta, passagensDaZona, portaPrincipal, recorteDaGrade, recortesDasZonas, zonaCompacta, type OpcoesDaDivisa } from './zonas'

/*
 * O ARRANJO (interiores prontos, I1): `arranjar(grade, modelo, opções)` põe as peças do modelo na sala com uma
 * semente. Ordem: a principal, as outras obrigatórias das maiores para as menores, depois o resto na ordem do modelo
 * (a peça "junto" espera a outra). As posições de cada "onde" são sorteadas pela semente, com a preferência do
 * modelo (longe da porta, no meio) pesando mais que a sorte. A peça entra se cabe, não pisa a faixa livre nem outra
 * peça e se toda porta ainda alcança as outras e toda chegada (`colocacao.ts`). A mesma semente dá o mesmo arranjo.
 */

export type QuantidadeDoInterior = 'pouca' | 'media' | 'cheia'

/** Teto de peças por cômodo (as cadeiras contam): mora em `limites.ts`. */
export { TETO_DE_PECAS }
/** Época quando a cena não tem: o RPG do dono é medieval. */
export const EPOCA_PADRAO: Epoca = 'medieval'
/** Padrão quando a sala não tem zona. */
export const PADRAO_PADRAO: PadraoDaZona = 'medio'

/** Quanto o padrão da zona multiplica as peças a mais (as acima do mínimo); a quantidade, `FATOR_DA_QUANTIDADE`. */
const FATOR_DO_PADRAO: Readonly<Record<PadraoDaZona, number>> = { rico: 1.25, medio: 1, pobre: 0.7 }
/** Posições conferidas (cabe e liga) por peça antes de desistir dela. */
const TENTATIVAS_POR_PECA = 40
/** Quanto a sorte mexe na nota de cada posição, em casas. */
const RUIDO = 3
/** Quanto o altar perde por casa fora do meio da parede: mais que a sorte, para o corredor do templo cair no meio. */
const PESO_DO_MEIO_DA_PAREDE = 4
/** Quanto vale cada casa de folga até a parede no "meio" (até 2). */
const PESO_DA_FOLGA = 3
/** Quanto o tapete de uma zona perde por casa longe do meio dela: mais que a sorte. */
const PESO_DO_CENTRO_DA_ZONA = 2
/** O bônus da parede oposta (à porta ou a outra peça): mais que a sorte e que a porta longe numa sala comum. */
const PESO_DA_OPOSTA = 4 * RUIDO
/** Quanto a peça "oposta" ou "defronte" perde por casa fora do eixo da outra. */
const PESO_DO_EIXO = 2
/** A peça "defronte" pode ficar até tantas casas além da folga pedida, perdendo a cada uma. */
const ALEM_DA_FOLGA = 2
/** O "junto" com `senaoAoLado`: o lado de reserva perde isto, então só entra quando o lado pedido não coube. */
const PESO_DO_LADO_DE_RESERVA = 1000
/** O canto de duas paredes de verdade (nenhuma é a divisa de uma zona) vale mais que a sorte (P4). */
const PESO_DO_CANTO_DE_VERDADE = 2 * RUIDO
/** Os dois lados da peça que ladeiam cada lado (sem giro): o de reserva do "junto" com `senaoAoLado`. */
const LADOS_AO_LADO: Readonly<Record<Lado, readonly Lado[]>> = { norte: ['leste', 'oeste'], sul: ['leste', 'oeste'], leste: ['norte', 'sul'], oeste: ['norte', 'sul'] }

/**
 * Os papéis que só encostam em parede de verdade, nunca na divisa entre zonas (volta 2 do conselho, 18/12/2026: na Casa
 * do mercador, a estante e o suporte de armas ficavam em pé no meio do chão, de costas para a divisa, e a tapeçaria e a
 * lareira flutuavam). Na zona sem lugar na parede, a peça tenta o candidato seguinte e, sem nenhum, fica de fora.
 */
export const PAREDE_DE_VERDADE: readonly PapelDaPeca[] = ['estante', 'armario', 'enfeite', 'fogo']
/** Os móveis altos que o modelo põe no meio da sala: numa zona, vão para a parede de verdade (a estante, o expositor). */
export const ALTOS_NA_PAREDE: readonly PapelDaPeca[] = ['estante', 'armario']
/**
 * A fundura mínima, em casas, do móvel de costas na divisa: 0 a 2, padrão 1. O raso (o banco corrido, a banqueta, o
 * barril, o gancho de carne, o baú) de costas para a divisa parecia solto no meio do piso; o fundo (o sofá, os sacos, a
 * pilha de caixas, a bancada) faz a divisória da zona (volta 3 do conselho, 18/12/2026, na Casa de família).
 */
export const FUNDURA_NA_DIVISA: Faixa = { minimo: 0, maximo: 2, padrao: 1 }

/** As opções da zona (a Casa inteira e a sala grande repetida): a divisa, a área de cada zona e as paredes de verdade. */
export interface OpcoesDaCasa extends OpcoesDaDivisa {
  readonly areaDaZona?: number
  /** Os papéis que só encostam em parede de verdade (`PAREDE_DE_VERDADE`); vazio = qualquer encosto serve. */
  readonly paredeDeVerdade?: readonly PapelDaPeca[]
  /** Os papéis que, pedidos no meio, vão para a parede de verdade numa zona (`ALTOS_NA_PAREDE`); vazio = ficam no meio. */
  readonly altosNaParede?: readonly PapelDaPeca[]
  /** A fundura mínima do móvel de costas na divisa, em casas (`FUNDURA_NA_DIVISA`); 0 = qualquer um encosta. */
  readonly funduraNaDivisa?: number
}

export interface OpcoesDoArranjo {
  /** O acabamento (22/12/2026), que entra depois de mobiliar: `arranjar` o ignora, só `aplicar.ts` o lê. */
  readonly acabamento?: AjustesDoAcabamento
  readonly epoca?: Epoca
  readonly padrao?: PadraoDaZona
  readonly semente?: number
  readonly quantidade?: QuantidadeDoInterior
  /** Tapete, quadro, vaso. Ausente = ligado. */
  readonly enfeites?: boolean
  /** Teto de peças por cômodo (`TETO_DE_PECAS`). */
  readonly teto?: number
  readonly faixa?: OpcoesDaFaixa
  /** A variante forçada (o id, `variantes.ts`). Ausente = a da semente, entre as que servem à cena e à sala. */
  readonly variante?: string
  /** A versão que o nome da sala diz (`sugestao.ts`): sem variante forçada, vale em toda semente, se servir à cena. */
  readonly varianteDoNome?: string
  /** O modelo único na sala muito maior que a ideal: repete o que se repete ou junta tudo numa zona (`salaGrande.ts`). */
  readonly salaGrande?: OpcoesDaSalaGrande
  /** As zonas (a Casa inteira, `casaInteira.ts`, e a sala grande repetida): a divisa, a área e as paredes de verdade. */
  readonly casa?: OpcoesDaCasa
  /** O encostado (P4): o tapete `sob` e a bancada `emLinha`, cada um liga e desliga (`encostado.ts`). */
  readonly encostado?: OpcoesDoEncostado
  /** A arrumação da taverna (`lote2DaTaverna.ts`, polimento A): a chance das canecas nas mesas grandes. */
  readonly taverna?: OpcoesDaTaverna
  /** A arrumação da sala de estar (`arrumacaoSala.ts`): liga e desliga, o alvo de peças, o meio livre e a passagem. */
  readonly salaDeEstar?: OpcoesDaSalaDeEstar
  /** A arrumação do quarto (`arrumacaoQuarto.ts`): liga e desliga, o alvo, as passagens, o berço, as 2 camas e o tapete. */
  readonly quarto?: OpcoesDoQuarto
  /** A arrumação da cozinha (`arrumacaoCozinha.ts`): liga e desliga, o alvo, a boca, a frente, a água, a mesa, a ilha e a lenha. */
  readonly cozinha?: OpcoesDaCozinha
  /** A arrumação do banheiro (`arrumacaoBanheiro.ts`): liga e desliga, o alvo, a frente e o lado do vaso e da pia, o banho, o box e o tapete. */
  readonly banheiro?: OpcoesDoBanheiro
  /** A arrumação da loja (`arrumacaoLoja.ts`): liga e desliga, o alvo, a passagem do cliente, a faixa do dono, o corredor, a prateleira de trás, o cofre e a janela. */
  readonly loja?: OpcoesDaLoja
  /** A arrumação da adega (`arrumacaoAdega.ts`): liga e desliga, o alvo, a boca, o corredor, o pé da escada, a volta da mesa, a escada, a mesa e a tina. */
  readonly adega?: OpcoesDaAdega
  /** A arrumação da oficina (`arrumacaoOficina.ts`): liga e desliga, o alvo, a boca da forja, o giro da bigorna, a frente da banca, os lados da banca do meio e do carro, a água, a banca do meio e os banquinhos. */
  readonly oficina?: OpcoesDaOficina
}

/** Uma peça do modelo que ficou de fora: sem candidato para a época e o padrão, ou sem lugar na sala. */
export interface FaltaDoArranjo {
  readonly peca: string
  readonly motivo: 'sem-candidato' | 'nao-coube'
  /** O tipo que faltou (o sorteado, ou o primeiro candidato): o nome da peça de uma variante, que não está em `modelo.pecas`. */
  readonly tipo?: TipoMobilia
}

export interface Arranjo {
  readonly pecas: readonly PecaPosta[]
  readonly faltou: readonly FaltaDoArranjo[]
  /** A variante usada (`variantes.ts`; `base` = as peças do modelo). As peças de `faltou` são as dela. */
  readonly variante?: string
  /** Só da Casa inteira: as zonas, na ordem do plano (a da porta primeiro). */
  readonly zonas?: readonly ZonaDoArranjo[]
  /** Só do salão arrumado (`arrumacaoTaverna.ts`) e da sala de estar arrumada (`arrumacaoSala.ts`): a arrumação usada. */
  readonly arrumacao?: ArrumacaoDoSalao | ArrumacaoDaSala | ArrumacaoDoQuarto | ArrumacaoDaCozinha | ArrumacaoDoBanheiro | ArrumacaoDaLoja | ArrumacaoDaAdega | ArrumacaoDaOficina
}

/** Uma zona da Casa inteira: o modelo e a variante que a arrumaram, os 4 cantos no mundo e quantas peças pôs. */
export interface ZonaDoArranjo {
  readonly modelo: string
  readonly variante: string
  readonly cantos: readonly RegionPoint[]
  readonly pecas: number
}

/** O sorteio da semente (mulberry32): a mesma semente, a mesma sequência. */
export function sorteioDaSemente(semente: number): () => number {
  let a = Math.floor(semente) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Os candidatos da época e do padrão, na ordem de tentar: o sorteado entre os da época e os `ambas`, juntos (a revisão
 * de 18/12: o `ambas` também entra no sorteio, e as prateleiras da loja saem variadas), depois os outros (a peça que
 * não coube tenta a seguinte antes de faltar). `emOrdem` (a peça com `ordem`, como o banco do templo e o balcão da
 * taverna): sem sorteio, na ordem do modelo. Vazio = falta tudo.
 */
export function candidatosEmOrdem(candidatos: readonly CandidatoDaPeca[], epoca: Epoca, padrao: PadraoDaZona, sorte: () => number, emOrdem = false): TipoMobilia[] {
  const servem = candidatos
    .filter((c) => c.padroes === undefined || c.padroes.includes(padrao))
    .filter((c) => c.epoca === undefined || c.epoca === 'ambas' || c.epoca === epoca)
    .map((c) => c.tipo)
  const unicos = servem.filter((t, i) => servem.indexOf(t) === i)
  if (unicos.length === 0 || emOrdem) return unicos
  const k = Math.floor(sorte() * unicos.length)
  return [unicos[k], ...unicos.filter((_, i) => i !== k)]
}

/** O candidato da época e do padrão, sorteado entre os da época e os `ambas`; falta tudo, nenhum. */
export function candidatoDaPeca(candidatos: readonly CandidatoDaPeca[], epoca: Epoca, padrao: PadraoDaZona, sorte: () => number): TipoMobilia | null {
  return candidatosEmOrdem(candidatos, epoca, padrao, sorte)[0] ?? null
}

interface Contexto {
  readonly e: EstadoDoArranjo
  readonly sorte: () => number
  /** Casas até a parede mais perto (0 = encostada), para o "meio". */
  readonly folga: Int16Array
  /** As casas coladas das portas que não são secretas, para o "longe" e o "perto". */
  readonly portas: readonly number[]
  /** O lado do quadro da primeira porta que não é secreta, para a "parede oposta" à porta. */
  readonly ladoDaPorta: Lado | undefined
  readonly teto: number
  /** Numa zona (a grade tem `divisa`): os papéis que só encostam em parede de verdade e os altos que saem do meio. */
  readonly paredeDeVerdade: ReadonlySet<PapelDaPeca>
  readonly altosNaParede: ReadonlySet<PapelDaPeca>
  /** Numa zona: a fundura mínima, em casas, do móvel de costas na divisa (`FUNDURA_NA_DIVISA`). */
  readonly funduraNaDivisa: number
  readonly encostado: OpcoesDoEncostado
}

interface Candidata {
  readonly pos: Posicao
  readonly nota: number
  /** O lado do quadro em que a peça encosta as costas, se encosta. */
  readonly costas?: Lado
}

function folgaAteAParede(g: GradeDaSala): Int16Array {
  const folga = new Int16Array(g.dentro.length).fill(-1)
  const fila: number[] = []
  for (let i = 0; i < g.dentro.length; i += 1) {
    if (g.dentro[i] === 1 && g.barra[i] !== 0) {
      folga[i] = 0
      fila.push(i)
    }
  }
  for (let k = 0; k < fila.length; k += 1) {
    const i = fila[k]
    for (const lado of LADOS) {
      const j = vizinha(g, i, lado)
      if (j < 0 || g.dentro[j] === 0 || folga[j] >= 0) continue
      folga[j] = folga[i] + 1
      fila.push(j)
    }
  }
  return folga
}

/** A distância (em casas) do meio do bloco à porta mais perto; sem porta, 0. */
function distanciaAPorta(cx: Contexto, pos: Posicao): number {
  const g = cx.e.grade
  const mc = pos.c + pos.cw / 2
  const ml = pos.l + pos.ch / 2
  let menor = Number.POSITIVE_INFINITY
  for (const a of cx.portas) menor = Math.min(menor, Math.hypot((a % g.colunas) + 0.5 - mc, Math.floor(a / g.colunas) + 0.5 - ml))
  return Number.isFinite(menor) ? menor : 0
}

/** De quem a peça depende para ser posta: a outra do "junto", do "defronte", do "sob" e da parede oposta. */
function deQuemDepende(peca: PecaDoModelo): string | null {
  const onde = peca.onde
  if (onde.em === 'junto' || onde.em === 'defronte' || onde.em === 'sob') return onde.de
  if (onde.em !== 'meio' && onde.em !== 'fileira' && onde.oposta !== undefined && onde.oposta !== 'porta') return onde.oposta
  return null
}

/** O quanto o meio do bloco foge do eixo do bloco `r`, no sentido da parede `parede` (ou do lado em que está). */
function foraDoEixo(pos: Posicao, r: Posicao, parede: Lado): number {
  return parede === 'norte' || parede === 'sul' ? Math.abs(pos.c + pos.cw / 2 - (r.c + r.cw / 2)) : Math.abs(pos.l + pos.ch / 2 - (r.l + r.ch / 2))
}

/** A parede oposta pedida: a da porta ou a das costas de outra peça (e ela, para o eixo). Nada pedido, nenhuma. */
function paredeOposta(cx: Contexto, peca: PecaDoModelo): { lado: Lado; ref?: Colocada } | null {
  const onde = peca.onde
  if ((onde.em !== 'parede' && onde.em !== 'canto') || onde.oposta === undefined) return null
  if (onde.oposta === 'porta') return cx.ladoDaPorta === undefined ? null : { lado: OPOSTO[cx.ladoDaPorta] }
  const ref = cx.e.colocadas.find((c) => c.peca === onde.oposta)
  const costas = ref?.costas ?? ref?.pos.abraca
  return ref === undefined || costas === undefined ? null : { lado: OPOSTO[costas], ref }
}

function notaDaPorta(cx: Contexto, pos: Posicao, porta: 'longe' | 'perto' | undefined): number {
  if (porta === undefined) return 0
  const d = distanciaAPorta(cx, pos)
  return porta === 'longe' ? d : -d
}

/** Todas as casas da beira `lado` do bloco têm parede lisa (encosto) desse lado; `deVerdade`: parede, não a divisa. */
function encostaNoLado(g: GradeDaSala, pos: Posicao, lado: Lado, deVerdade = false): boolean {
  const bit = BIT_DO_LADO[lado]
  return beiraDoBloco(g, pos, lado).every((i) => g.dentro[i] === 1 && (g.encosto[i] & bit) !== 0 && (!deVerdade || ((g.divisa?.[i] ?? 0) & bit) === 0))
}

/** As casas atrás da beira `lado` são de chão livre e, depois delas, há parede: o corredor de quem serve no balcão. */
function temCorredorAtras(g: GradeDaSala, pos: Posicao, lado: Lado): boolean {
  return beiraDoBloco(g, pos, lado).every((i) => {
    if ((g.barra[i] & BIT_DO_LADO[lado]) !== 0) return false
    const j = vizinha(g, i, lado)
    return j >= 0 && g.dentro[j] === 1 && (g.encosto[j] & BIT_DO_LADO[lado]) !== 0
  })
}

function todasAsPosicoes(g: GradeDaSala, cw: number, ch: number, giro: GiroReto, abraca?: Lado): Posicao[] {
  const out: Posicao[] = []
  for (let l = 0; l + ch <= g.linhas; l += 1) for (let c = 0; c + cw <= g.colunas; c += 1) out.push({ c, l, cw, ch, giro, abraca })
  return out
}

/** Quantas casas o meio do bloco fica do meio da parede em que encosta (o altar fica no eixo do templo). */
function foraDoMeio(g: GradeDaSala, pos: Posicao, parede: Lado): number {
  return parede === 'norte' || parede === 'sul' ? Math.abs(pos.c + pos.cw / 2 - g.colunas / 2) : Math.abs(pos.l + pos.ch / 2 - g.linhas / 2)
}

/** Na parede (ou no canto): as costas da peça numa parede lisa; o balcão pode deixar o corredor de quem serve atrás. */
function naParede(cx: Contexto, tipo: TipoMobilia, peca: PecaDoModelo, corredor: boolean): Candidata[] {
  if (peca.onde.em !== 'parede' && peca.onde.em !== 'canto') return []
  const g = cx.e.grade
  const costas = peca.onde.costas ?? 'norte'
  const oposta = paredeOposta(cx, peca)
  const verdade = cx.paredeDeVerdade.has(peca.papel)
  // A cama que não fica em fila, numa zona, vai ao meio da parede dela: as camas das zonas vizinhas não ficam em fila
  // na mesma parede da casa (volta 3 do conselho, 18/12/2026: cinco camas na parede de cima da Casa de família).
  const noMeioDaParede = peca.papel === 'altar' || (g.divisa !== undefined && camaSozinha(peca, tipo))
  // A fundura da peça (da frente às costas), para a divisa.
  const t = tamanhoEmCasas(tipo)
  const fundura = costas === 'norte' || costas === 'sul' ? t.altura : t.largura
  const out: Candidata[] = []
  for (const parede of LADOS) {
    const giro = giroPara(costas, parede)
    const { cw, ch } = blocoDaPegada(tipo, giro)
    for (const pos of todasAsPosicoes(g, cw, ch, giro, parede)) {
      if (corredor ? !temCorredorAtras(g, pos, parede) : !encostaNoLado(g, pos, parede, verdade)) continue
      const costasNaDivisa = g.divisa !== undefined && !corredor && !encostaNoLado(g, pos, parede, true)
      if (costasNaDivisa && fundura < cx.funduraNaDivisa) continue
      let posta = pos
      let deVerdade = 0
      if (peca.onde.em === 'canto') {
        // O canto: as costas e um lado em encosto, e um dos dois é parede de verdade (o barril no fim da parede, rente à
        // divisa, é um canto; o cruzamento de duas divisas, no meio do piso, não).
        const ladoA = LADOS[(LADOS.indexOf(parede) + 1) % 4]
        const ladoB = LADOS[(LADOS.indexOf(parede) + 3) % 4]
        if (!encostaNoLado(g, pos, ladoA) && !encostaNoLado(g, pos, ladoB)) continue
        if (costasNaDivisa && !encostaNoLado(g, pos, ladoA, true) && !encostaNoLado(g, pos, ladoB, true)) continue
        // P4 (18/12/2026): a peça anda até a parede do lado (a de verdade primeiro), e o canto de duas paredes de verdade
        // vale mais que o da divisa (a banheira da sala grande ficava rente à divisa, no meio do chão).
        const lado = [ladoA, ladoB].find((l) => encostaNoLado(g, pos, l, true)) ?? (encostaNoLado(g, pos, ladoA) ? ladoA : ladoB)
        posta = noCanto(tipo, pos, lado)
        deVerdade = !costasNaDivisa && encostaNoLado(g, pos, lado, true) ? PESO_DO_CANTO_DE_VERDADE : 0
      }
      const meio = noMeioDaParede ? -PESO_DO_MEIO_DA_PAREDE * foraDoMeio(g, pos, parede) : 0
      const defronte = oposta === null || oposta.lado !== parede ? 0 : PESO_DA_OPOSTA - (oposta.ref === undefined ? 0 : PESO_DO_EIXO * foraDoEixo(pos, oposta.ref.pos, parede))
      out.push({ pos: posta, costas: parede, nota: notaDaPorta(cx, pos, peca.onde.porta) + meio + defronte + deVerdade + cx.sorte() * RUIDO })
    }
  }
  return out
}

function noMeio(cx: Contexto, tipo: TipoMobilia, peca: PecaDoModelo): Candidata[] {
  const g = cx.e.grade
  const porta = peca.onde.em === 'junto' || peca.onde.em === 'defronte' || peca.onde.em === 'sob' ? undefined : peca.onde.porta
  const out: Candidata[] = []
  const t = tamanhoEmCasas(tipo)
  const giros: GiroReto[] = Math.abs(t.largura - t.altura) < 1e-6 ? [0] : [0, 90]
  // Numa zona da Casa inteira, o tapete vai ao meio dela: sem parede em volta, o tapete solto num canto deixava o meio
  // do cômodo vazio, e os vãos das zonas vizinhas se juntavam (volta 3 do conselho, 18/12/2026).
  const peloCentro = g.divisa !== undefined && ehDeChao(tipo) ? PESO_DO_CENTRO_DA_ZONA : 0
  for (const giro of giros) {
    const { cw, ch } = blocoDaPegada(tipo, giro)
    for (const pos of todasAsPosicoes(g, cw, ch, giro)) {
      let folga = 2
      for (let l = pos.l; l < pos.l + ch; l += 1) for (let c = pos.c; c < pos.c + cw; c += 1) folga = Math.min(folga, Math.max(0, cx.folga[l * g.colunas + c]))
      const doCentro = Math.abs(pos.c + cw / 2 - g.colunas / 2) + Math.abs(pos.l + ch / 2 - g.linhas / 2)
      out.push({ pos, nota: folga * PESO_DA_FOLGA + notaDaPorta(cx, pos, porta) - peloCentro * doCentro + cx.sorte() * RUIDO })
    }
  }
  return out
}

/** O bloco `b` fica colado (ou a uma casa) do bloco `r`. */
function vizinhoDoBloco(b: Posicao, r: Posicao): boolean {
  return b.c <= r.c + r.cw && b.c + b.cw >= r.c && b.l <= r.l + r.ch && b.l + b.ch >= r.l
}

/** De que lado de `r` (no quadro) fica o bloco `b`: o eixo em que os meios mais se afastam. */
function ladoDoBloco(b: Posicao, r: Posicao): Lado {
  const dx = b.c + b.cw / 2 - (r.c + r.cw / 2)
  const dy = b.l + b.ch / 2 - (r.l + r.ch / 2)
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'leste' : 'oeste'
  return dy >= 0 ? 'sul' : 'norte'
}

/**
 * Junto de outra peça já posta: colado num lado dela, com o mesmo giro. As três beiras, da revisão de 18/12:
 * - pela frente (o lado oposto à parede) ou em volta da peça solta, ela abraça a outra e anda até a beira do MÓVEL, não
 *   só do bloco dele (`desvioAteORef`); atrás (o barril atrás do balcão), ela abraça a parede de trás, menos o assento
 *   (o lojista), que abraça a outra; com `senaoAoLado`, sem lugar no lado pedido, um dos dois que o ladeiam;
 * - ao longo da parede (o criado-mudo da cama, o fole da fornalha), ela fica rente à outra e, se a outra encosta numa
 *   parede, encosta na mesma parede: nunca solta no meio do chão;
 * - `cadaLado`: um de cada lado da outra (os dois criados-mudos), o lado ainda vazio primeiro.
 */
function juntoDe(cx: Contexto, tipo: TipoMobilia, peca: PecaDoModelo): Candidata[] {
  if (peca.onde.em !== 'junto') return []
  const onde = peca.onde
  const refs = cx.e.colocadas.filter((c) => c.peca === onde.de)
  if (refs.length === 0) return []
  const irmas = cx.e.colocadas.filter((c) => c.peca === peca.id)
  const ref = onde.cadaLado === true
    ? refs.reduce((a, b) => (irmas.filter((x) => vizinhoDoBloco(x.pos, b.pos)).length < irmas.filter((x) => vizinhoDoBloco(x.pos, a.pos)).length ? b : a))
    : refs[Math.floor(cx.sorte() * refs.length)]
  const g = cx.e.grade
  const r = ref.pos
  const pedidos = onde.cadaLado === true ? [ladoGirado('leste', r.giro), ladoGirado('oeste', r.giro)] : onde.lado === undefined ? LADOS : [ladoGirado(onde.lado, r.giro)]
  // O lado de reserva (o lojista sem corredor atrás do balcão senta ao lado dele, na mesma parede): só depois do pedido.
  const reserva = onde.lado !== undefined && onde.senaoAoLado === true && onde.cadaLado !== true ? LADOS_AO_LADO[onde.lado].map((l) => ladoGirado(l, r.giro)) : []
  const lados = [...pedidos, ...reserva]
  const ocupados = new Set(irmas.filter((x) => vizinhoDoBloco(x.pos, r)).map((x) => ladoDoBloco(x.pos, r)))
  const naParede = r.abraca !== undefined && encostaNoLado(g, r, r.abraca)
  const giro = r.giro
  const { cw, ch } = blocoDaPegada(tipo, giro)
  const out: Candidata[] = []
  for (const lado of lados) {
    const paralelo = r.abraca !== undefined && (lado === r.abraca || lado === OPOSTO[r.abraca])
    // O assento atrás (o lojista no corredor do balcão) abraça a outra, como pela frente: senta colado no balcão, não na
    // parede de trás (na Casa inteira, a de trás pode ser a divisa, e a banqueta ficava solta no meio da casa).
    const atras = r.abraca !== undefined && lado === r.abraca && peca.papel !== 'assento'
    const abraca = atras ? lado : paralelo || r.abraca === undefined ? OPOSTO[lado] : r.abraca
    const posicoes: Posicao[] = []
    if (lado === 'norte' || lado === 'sul') {
      const l = lado === 'norte' ? r.l - ch : r.l + r.ch
      for (let c = r.c - cw + 1; c < r.c + r.cw; c += 1) posicoes.push({ c, l, cw, ch, giro, abraca })
    } else {
      const c = lado === 'oeste' ? r.c - cw : r.c + r.cw
      for (let l = r.l - ch + 1; l < r.l + r.ch; l += 1) posicoes.push({ c, l, cw, ch, giro, abraca })
    }
    const vazio = (onde.cadaLado === true && !ocupados.has(lado) ? 4 * RUIDO : 0) - (pedidos.includes(lado) ? 0 : PESO_DO_LADO_DE_RESERVA)
    for (const pos of posicoes) {
      const ao = paralelo || r.abraca === undefined ? undefined : r.abraca
      const alinhada = (abraca === 'norte' && pos.l === r.l) || (abraca === 'sul' && pos.l + ch === r.l + r.ch) || (abraca === 'oeste' && pos.c === r.c) || (abraca === 'leste' && pos.c + cw === r.c + r.cw)
      if (ao !== undefined && (!alinhada || (naParede && !encostaNoLado(g, pos, ao)))) continue
      out.push({ pos: atras ? pos : semSobrepor(cx.e, tipo, desvioAteORef(tipo, pos, ref, lado)), costas: ao, nota: (alinhada ? RUIDO : 0) + vazio + cx.sorte() * RUIDO })
    }
  }
  return out
}

/**
 * Frente a frente com outra peça (o sofá diante da lareira, o cliente diante da mesa do detetive): na frente dela, a
 * `folga` casas (até `ALEM_DA_FOLGA` além, perdendo), no eixo dela e com a frente virada para ela. A outra solta no
 * meio vale de todos os lados.
 */
function defronteDe(cx: Contexto, tipo: TipoMobilia, peca: PecaDoModelo): Candidata[] {
  if (peca.onde.em !== 'defronte') return []
  const onde = peca.onde
  const refs = cx.e.colocadas.filter((c) => c.peca === onde.de)
  if (refs.length === 0) return []
  const folga = Math.max(0, Math.min(3, Math.round(onde.folga ?? 1)))
  const uso = usoDoObjeto(tipo)
  const frente = uso !== undefined && uso.papel === 'assento' && !uso.frente.includes('sul') ? (uso.frente[0] ?? 'sul') : 'sul'
  const out: Candidata[] = []
  for (const ref of refs) {
    const r = ref.pos
    const dono = ref.costas ?? r.abraca
    for (const lado of dono === undefined ? LADOS : [OPOSTO[dono]]) {
      const giro = giroPara(frente, OPOSTO[lado])
      const { cw, ch } = blocoDaPegada(tipo, giro)
      for (let alem = 0; alem <= ALEM_DA_FOLGA; alem += 1) {
        const d = folga + alem
        const posicoes: Posicao[] = []
        if (lado === 'norte' || lado === 'sul') {
          const l = lado === 'norte' ? r.l - d - ch : r.l + r.ch + d
          for (let c = r.c - cw + 1; c < r.c + r.cw; c += 1) posicoes.push({ c, l, cw, ch, giro })
        } else {
          const c = lado === 'oeste' ? r.c - d - cw : r.c + r.cw + d
          for (let l = r.l - ch + 1; l < r.l + r.ch; l += 1) posicoes.push({ c, l, cw, ch, giro })
        }
        for (const pos of posicoes) out.push({ pos, nota: -alem * 2 * RUIDO - PESO_DO_EIXO * foraDoEixo(pos, r, lado === 'norte' || lado === 'sul' ? 'norte' : 'leste') + cx.sorte() * RUIDO })
      }
    }
  }
  return out
}

/** O lado do fundo do templo: as costas da peça principal; sem ela, o norte. */
function fundoDaSala(cx: Contexto, principal: string): { lado: Lado; ref: Colocada | undefined } {
  const ref = cx.e.colocadas.find((c) => c.peca === principal)
  return { lado: ref?.pos.abraca ?? 'norte', ref }
}

/** Distância (em casas) do bloco à parede do `fundo`. */
function distanciaAoFundo(g: GradeDaSala, pos: Posicao, fundo: Lado): number {
  if (fundo === 'norte') return pos.l
  if (fundo === 'sul') return g.linhas - (pos.l + pos.ch)
  if (fundo === 'oeste') return pos.c
  return g.colunas - (pos.c + pos.cw)
}

/** O corredor do meio do templo: a faixa de casas do eixo da peça principal até a outra parede. */
function marcarCorredor(cx: Contexto, fundo: Lado, ref: Colocada | undefined): void {
  const g = cx.e.grade
  const vertical = fundo === 'norte' || fundo === 'sul'
  const inicio = ref === undefined ? 0 : vertical ? ref.pos.c : ref.pos.l
  const largura = ref === undefined ? (vertical ? g.colunas : g.linhas) : vertical ? ref.pos.cw : ref.pos.ch
  const meio = inicio + largura / 2
  const faixa = Number.isInteger(meio) ? [meio - 1, meio] : [Math.floor(meio)]
  for (let i = 0; i < g.dentro.length; i += 1) {
    const eixo = vertical ? i % g.colunas : Math.floor(i / g.colunas)
    if (faixa.includes(eixo)) cx.e.reservada[i] = 1
  }
}

/** Em fileira: viradas para o fundo, enchendo das mais perto às mais longe, com uma fileira vazia na frente da principal. */
function emFileira(cx: Contexto, tipo: TipoMobilia, principal: string): Candidata[] {
  const g = cx.e.grade
  const { lado: fundo, ref } = fundoDaSala(cx, principal)
  const uso = usoDoObjeto(tipo)
  const frente = uso !== undefined && uso.papel === 'assento' && !uso.frente.includes('sul') ? (uso.frente[0] ?? 'sul') : 'sul'
  const giro = giroPara(frente, fundo)
  const { cw, ch } = blocoDaPegada(tipo, giro)
  const vertical = fundo === 'norte' || fundo === 'sul'
  const fundoDaRef = ref === undefined ? 0 : distanciaAoFundo(g, ref.pos, fundo) + (vertical ? ref.pos.ch : ref.pos.cw) + 1
  const eixo = vertical ? g.colunas / 2 : g.linhas / 2
  const out: Candidata[] = []
  for (const pos of todasAsPosicoes(g, cw, ch, giro)) {
    const d = distanciaAoFundo(g, pos, fundo)
    if (d < fundoDaRef) continue
    const lateral = Math.abs((vertical ? pos.c + cw / 2 : pos.l + ch / 2) - eixo)
    out.push({ pos, nota: -d * 100 - lateral })
  }
  return out
}

/** Os lados de onde a peça tem de ser alcançável. */
function chegadaDa(peca: PecaDoModelo, tipo: TipoMobilia, c: Candidata, comCorredor: boolean): Lado[] {
  if (peca.papel === 'enfeite' || ehDeChao(tipo)) return []
  if (peca.frenteLivre === true && c.costas !== undefined) return [OPOSTO[c.costas]]
  const uso = usoDoObjeto(tipo)
  if (peca.papel === 'balcao' && uso !== undefined && uso.papel === 'balcao') {
    const frente = uso.frente.map((l) => ladoGirado(l, c.pos.giro))
    // O balcão no meio (a ilha da cozinha) se serve por trás: as banquetas podem tomar a frente inteira.
    if (peca.onde.em === 'meio') return [...frente, ...frente.map((l) => OPOSTO[l])]
    return comCorredor && c.costas !== undefined ? [...frente, c.costas] : frente
  }
  return c.costas === undefined ? LADOS.slice() : LADOS.filter((l) => l !== c.costas)
}

/** A mesa com cadeiras não reserva passagem (quem a serve são elas); a cabine, a da ponta por onde se entra nos bancos. */
function chegadaDaMesa(tipo: TipoMobilia, c: Candidata): Lado[] {
  const uso = usoDoObjeto(tipo)
  return uso === undefined || uso.papel === 'assento' || uso.entrada === undefined ? [] : [ladoGirado(uso.entrada, c.pos.giro)]
}

interface Item {
  readonly peca: PecaDoModelo
  /** O tipo sorteado (o primeiro de `tipos`): é o que conta para a ordem das maiores às menores. */
  readonly tipo: TipoMobilia
  /** Os tipos na ordem de tentar: o que não cabe passa ao seguinte antes de faltar. */
  readonly tipos: readonly TipoMobilia[]
  readonly quantas: number
  /** Na sala grande, as cópias a mais da peça que se repete (`salaGrande.ts`), postas em rodízio depois de todas. */
  readonly extra: number
}

/** O berço não conta como cama de dormir: fica no canto, junto da cama dos pais ou da criança. */
const NAO_E_CAMA_DE_DORMIR: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['berco'])

/**
 * A cama que não fica em fila (`PecaDoModelo.emFila` ausente): uma por parede. Só o Dormitório, o Alojamento e as celas
 * e enfermarias põem camas lado a lado (volta 3 do conselho, 18/12/2026).
 */
function camaSozinha(peca: PecaDoModelo, tipo: TipoMobilia): boolean {
  return peca.papel === 'cama' && peca.emFila !== true && !NAO_E_CAMA_DE_DORMIR.has(tipo)
}

/** As paredes (o lado das costas) que já têm uma cama que não fica em fila. */
function paredesComCama(cx: Contexto, modelo: ModeloDeInterior): Set<Lado> {
  const lados = new Set<Lado>()
  for (const c of cx.e.colocadas) {
    if (c.costas === undefined) continue
    const p = modelo.pecas.find((x) => x.id === c.peca)
    if (p !== undefined && camaSozinha(p, c.tipo)) lados.add(c.costas)
  }
  return lados
}

function candidatasDa(cx: Contexto, item: Item, modelo: ModeloDeInterior, corredor: boolean): Candidata[] {
  const { peca, tipo } = item
  switch (peca.onde.em) {
    case 'parede':
    case 'canto': {
      const naParedeDela = naParede(cx, tipo, peca, corredor)
      const todas = deixaOCanto(cx, peca, modelo, cx.encostado.bancadaEmLinha === false ? naParedeDela : abreALinha(cx.e, peca, modelo.pecas, naParedeDela))
      if (!camaSozinha(peca, tipo)) return todas
      // A segunda cama vai a outra parede (ou fica de fora): camas lado a lado têm cara de dormitório.
      const comCama = paredesComCama(cx, modelo)
      return comCama.size === 0 ? todas : todas.filter((c) => c.costas === undefined || !comCama.has(c.costas))
    }
    case 'meio':
      // Numa zona, o móvel alto do meio (a estante, o expositor) não fica em pé solto no chão: vai à parede de verdade.
      return cx.altosNaParede.has(peca.papel) ? naParede(cx, tipo, { ...peca, onde: { em: 'parede' } }, corredor) : noMeio(cx, tipo, peca)
    case 'fileira':
      return emFileira(cx, tipo, modelo.principal)
    case 'junto': {
      if (peca.onde.emLinha !== true) return juntoDe(cx, tipo, peca)
      // A bancada em linha (P4): as posições de parede, só as coladas à linha; com a regra desligada, qualquer parede.
      const naParedeDela = naParede(cx, tipo, { ...peca, onde: NA_PAREDE }, corredor)
      return cx.encostado.bancadaEmLinha === false ? naParedeDela : naLinha(cx.e, tipo, peca, modelo.pecas, naParedeDela)
    }
    case 'defronte':
      return defronteDe(cx, tipo, peca)
    case 'sob':
      // Só com o tapete `sob` desligado (ligado, `porUmaDoTipo` o põe por `porSob`): vai ao meio, como antes.
      return noMeio(cx, tipo, peca)
  }
}

/**
 * A peça de parede não toma o canto de duas paredes de verdade que uma peça de canto do mesmo papel ainda vai pedir
 * (P4, 18/12/2026: a privada, a principal, ficava no único canto de verdade da zona do banheiro, e a banheira ia ao
 * canto da divisa, no meio do chão). Só perde nota: sem outro lugar, fica com o canto.
 */
function deixaOCanto(cx: Contexto, peca: PecaDoModelo, modelo: ModeloDeInterior, candidatas: readonly Candidata[]): Candidata[] {
  if (peca.onde.em !== 'parede') return [...candidatas]
  const pendente = modelo.pecas.some((p) => p.onde.em === 'canto' && p.papel === peca.papel && p.id !== peca.id && !cx.e.colocadas.some((c) => c.peca === p.id))
  if (!pendente) return [...candidatas]
  const g = cx.e.grade
  return candidatas.map((c) => {
    if (c.costas === undefined || !encostaNoLado(g, c.pos, c.costas, true)) return c
    const ladoA = LADOS[(LADOS.indexOf(c.costas) + 1) % 4]
    const ladoB = LADOS[(LADOS.indexOf(c.costas) + 3) % 4]
    return encostaNoLado(g, c.pos, ladoA, true) || encostaNoLado(g, c.pos, ladoB, true) ? { ...c, nota: c.nota - PESO_DO_CANTO_DE_VERDADE } : c
  })
}

/** O "onde" da peça em linha que não achou lugar na linha, e o da regra desligada: qualquer parede. */
const NA_PAREDE: OndeFica = { em: 'parede' }

/** As cadeiras da mesa, pela quantidade escolhida. */
function quantasCadeiras(peca: PecaDoModelo, opcoes: OpcoesDoArranjo): { min: number; max: number } {
  const c = peca.cadeiras
  if (c === undefined) return { min: 0, max: 0 }
  const fator = FATOR_DA_QUANTIDADE[opcoes.quantidade ?? 'media']
  return { min: c.min, max: Math.max(c.min, Math.min(c.max, Math.round(c.max * Math.min(1, fator)))) }
}

/**
 * Uma cópia da peça: cada tipo na ordem, até um caber. Devolve se entrou. A cópia que `precisa` entrar (a principal,
 * a obrigatória, as do mínimo) e não achou parede de verdade tenta, por último, a divisa: a prateleira da despensa
 * vira a divisória do canto em vez de faltar (a prova na Vila Tasmaturi, 18/12/2026).
 */
function porUma(cx: Contexto, item: Item, modelo: ModeloDeInterior, opcoes: OpcoesDoArranjo, precisa = false): boolean {
  if (item.tipos.some((tipo) => porUmaDoTipo(cx, { ...item, tipo }, modelo, opcoes))) return true
  // A bancada em linha que precisa entrar e não achou lugar colado à linha vai a qualquer parede, antes de faltar.
  // Primeiro numa parede de verdade; a divisa de uma zona, por último.
  if (precisa && item.peca.onde.em === 'junto' && item.peca.onde.emLinha === true) {
    const solta: Item = { ...item, peca: { ...item.peca, onde: NA_PAREDE } }
    const deVerdade: Contexto = { ...cx, paredeDeVerdade: new Set([...cx.paredeDeVerdade, item.peca.papel]) }
    for (const daVez of [deVerdade, cx]) if (solta.tipos.some((tipo) => porUmaDoTipo(daVez, { ...solta, tipo }, modelo, opcoes))) return true
  }
  if (!precisa || (!cx.paredeDeVerdade.has(item.peca.papel) && !cx.altosNaParede.has(item.peca.papel) && cx.funduraNaDivisa === 0)) return false
  const naDivisa: Contexto = { ...cx, paredeDeVerdade: new Set(), altosNaParede: new Set(), funduraNaDivisa: 0 }
  return item.tipos.some((tipo) => porUmaDoTipo(naDivisa, { ...item, tipo }, modelo, opcoes))
}

/** Uma cópia da peça no tipo `item.tipo`: as posições na ordem da nota, até o teto de tentativas. Devolve se entrou. */
function porUmaDoTipo(cx: Contexto, item: Item, modelo: ModeloDeInterior, opcoes: OpcoesDoArranjo): boolean {
  // O tapete `sob` (P4) tem conferência própria: divide casa com o jogo da peça de referência (`encostado.ts`).
  if (item.peca.onde.em === 'sob' && cx.encostado.tapeteSob !== false) return porSob(cx.e, item.peca, item.tipo, modelo.pecas, cx.sorte, cx.encostado)
  const chao = ehDeChao(item.tipo)
  const corredores = item.peca.papel === 'balcao' && item.peca.onde.em === 'parede' ? [true, false] : [false]
  const cadeira = item.peca.cadeiras === undefined ? null : candidatoDaPeca(item.peca.cadeiras.candidatos, opcoes.epoca ?? EPOCA_PADRAO, opcoes.padrao ?? PADRAO_PADRAO, cx.sorte)
  const nCadeiras = quantasCadeiras(item.peca, opcoes)
  for (const corredor of corredores) {
    const candidatas = candidatasDa(cx, item, modelo, corredor).sort((a, b) => b.nota - a.nota)
    let tentativas = 0
    for (const c of candidatas) {
      if (tentativas >= TENTATIVAS_POR_PECA) break
      if (!cabe(cx.e, c.pos, chao)) continue
      tentativas += 1
      const mesa = item.peca.papel === 'mesaComCadeiras'
      // As costas só valem na parede de verdade (o balcão com o corredor atrás não encosta): a parede torta lê delas.
      const costas = c.costas !== undefined && !corredor && encostaNoLado(cx.e.grade, c.pos, c.costas) ? c.costas : undefined
      const col: Colocada = { peca: item.peca.id, tipo: item.tipo, pos: c.pos, chao, chegada: mesa ? chegadaDaMesa(item.tipo, c) : chegadaDa(item.peca, item.tipo, c, corredor), beiraInteira: item.peca.frenteLivre, costas }
      if (!tentar(cx.e, col)) continue
      if (!mesa || cadeira === null) return true
      const vagas = Math.min(nCadeiras.max, cx.teto - cx.e.colocadas.length)
      const postas = cadeirasEmVolta(cx.e, col, cadeira, vagas, cx.sorte)
      if (postas.length >= nCadeiras.min || ehMesaComAssentos(item.tipo)) return true
      for (const p of postas.reverse()) desfazer(cx.e, p)
      desfazer(cx.e, col)
    }
  }
  return false
}

/**
 * A banqueta "junto" da frente do balcão que já traz as banquetas desenhadas (o balcão de taverna, `lugares`) sairia em
 * dobro (regra 6 de `objetos-e-paredes.md`; a T3 medieval punha as duas): fica de fora, sem entrar em `faltou`.
 */
function banquetaEmDobro(peca: PecaDoModelo, colocadas: readonly Colocada[]): boolean {
  if (peca.papel !== 'assento' || peca.onde.em !== 'junto' || peca.onde.lado === 'norte') return false
  const de = peca.onde.de
  const ref = colocadas.find((c) => c.peca === de)
  const uso = ref === undefined ? undefined : usoDoObjeto(ref.tipo)
  return uso !== undefined && uso.papel === 'balcao' && (uso.lugares ?? 0) > 0
}

function ehMesaComAssentos(tipo: TipoMobilia): boolean {
  const uso = usoDoObjeto(tipo)
  return uso !== undefined && uso.papel !== 'assento' && uso.lugares !== undefined
}

/** As peças na ordem de pôr: a principal, as obrigatórias das maiores às menores, o resto; o "junto" depois da outra. */
function ordemDasPecas(modelo: ModeloDeInterior, itens: readonly Item[]): Item[] {
  const area = (it: Item): number => {
    const t = tamanhoEmCasas(it.tipo)
    return t.largura * t.altura
  }
  // O tapete `sob` vai por último: depois da peça dele e de tudo o que fica junto ou defronte dela (P4). O que guarda o lugar, não.
  const sob = (it: Item): boolean => it.peca.onde.em === 'sob' && it.peca.onde.guardaOLugar !== true
  const principal = itens.filter((it) => it.peca.id === modelo.principal)
  const obrigatorias = itens.filter((it) => it.peca.obrigatoria && it.peca.id !== modelo.principal && !sob(it)).sort((a, b) => area(b) - area(a))
  const resto = itens.filter((it) => !it.peca.obrigatoria && it.peca.id !== modelo.principal && !sob(it))
  const fila = [...principal, ...obrigatorias, ...resto, ...itens.filter((it) => sob(it) && it.peca.id !== modelo.principal)]
  const out: Item[] = []
  const postos = new Set<string>()
  for (let volta = 0; volta < fila.length && out.length < fila.length; volta += 1) {
    for (const it of fila) {
      if (postos.has(it.peca.id)) continue
      const espera = deQuemDepende(it.peca)
      if (espera !== null && !postos.has(espera) && fila.some((x) => x.peca.id === espera)) continue
      out.push(it)
      postos.add(it.peca.id)
    }
  }
  return out
}

/** Quantas cópias da peça entram: o mínimo, mais uma a cada `porCasas` casas, escalado pela quantidade e pelo padrão. */
function quantasDaPeca(peca: PecaDoModelo, area: number, opcoes: OpcoesDoArranjo): number {
  const { min, max, porCasas } = peca.quantas
  const extra = porCasas === undefined || porCasas <= 0 ? 0 : Math.floor(area / porCasas)
  const fator = FATOR_DA_QUANTIDADE[opcoes.quantidade ?? 'media'] * FATOR_DO_PADRAO[opcoes.padrao ?? PADRAO_PADRAO]
  return Math.max(0, Math.min(max, min + Math.round(extra * fator)))
}

/**
 * Na sala grande, quantas cópias da peça que se repete: as da sala ideal (na quantidade Normal e no padrão Médio)
 * vezes quantas salas ideais cabem, vezes a quantidade e o padrão escolhidos. O teto de peças corta o resto.
 */
function alvoNaSalaGrande(peca: PecaDoModelo, areaIdeal: number, vezes: number, opcoes: OpcoesDoArranjo): number {
  const naIdeal = quantasDaPeca(peca, areaIdeal, {})
  const fator = FATOR_DA_QUANTIDADE[opcoes.quantidade ?? 'media'] * FATOR_DO_PADRAO[opcoes.padrao ?? PADRAO_PADRAO]
  return Math.round(naIdeal * vezes * fator)
}

/**
 * O modelo sem nada que se repita na sala grande: o arranjo numa zona do tamanho ideal (`zonaCompacta`), no fundo se a
 * principal fica longe da porta, senão na parede da porta. A faixa livre da sala inteira vale dentro da zona.
 */
function arranjoCompacto(grade: GradeDaSala, modeloDaEscolha: ModeloDeInterior, modelo: ModeloDeInterior, ideal: readonly [number, number], reservada: Uint8Array, opcoes: OpcoesDoArranjo, variante: string): Arranjo | null {
  const principal = modelo.pecas.find((p) => p.id === modelo.principal)
  // Na zona da Casa inteira que se entra por uma passagem (sem porta da sala), a "parede da porta" é a divisa, sem parede
  // de verdade: o canto de uso vai para o fundo (o porão da casa pobre ficava sem a prateleira).
  const pelaPassagem = portaPrincipal(grade)?.id.startsWith('zona:') === true
  const noFundo = pelaPassagem || (principal !== undefined && (principal.onde.em === 'parede' || principal.onde.em === 'canto') && principal.onde.porta === 'longe')
  const d = zonaCompacta(grade, ideal, noFundo)
  if (d === null) return null
  // A beira aberta da zona aceita costas como a divisa da Casa inteira (até 60%, nunca o móvel alto nem o enfeite):
  // com só as paredes de verdade, o quarto compacto perdia o guarda-roupa e a mesa de canto.
  const zona = recorteDaGrade(grade, d.zonas[0].r, passagensDaZona(d, 0), { ...opcoes.casa, reservada, costasNaDivisa: opcoes.casa?.costasNaDivisa ?? true })
  return arranjar(zona, modeloDaEscolha, { ...opcoes, variante, salaGrande: { ...opcoes.salaGrande, ligada: false } })
}

/**
 * As peças que se repetem, prontas para uma zona sem a principal: a que dependia de uma peça que não veio (a mesa junto
 * do sofá) vai para o meio, e a que pedia a parede oposta a outra fica só na parede.
 */
function pecasQueSeRepetem(pecas: readonly PecaDoModelo[]): PecaDoModelo[] {
  const ficam = pecas.filter((p) => ehRepetivel(p, pecas))
  const ids = new Set(ficam.map((p) => p.id))
  return ficam.map((p): PecaDoModelo => {
    const onde = p.onde
    if ((onde.em === 'junto' || onde.em === 'defronte') && !ids.has(onde.de)) return { ...p, onde: { em: 'meio' } }
    if ((onde.em === 'parede' || onde.em === 'canto') && onde.oposta !== undefined && onde.oposta !== 'porta' && !ids.has(onde.oposta)) return { ...p, onde: { em: onde.em } }
    return p
  })
}

/** As peças em grupos (a mesa e as cadeiras dela vêm juntas): o teto corta um grupo inteiro, nunca a cadeira solta. */
function emGrupos(pecas: readonly PecaPosta[]): PecaPosta[][] {
  const grupos: PecaPosta[][] = []
  for (const p of pecas) {
    const ultimo = grupos[grupos.length - 1]
    if (ultimo !== undefined && p.peca === `${ultimo[0].peca}:cadeira`) ultimo.push(p)
    else grupos.push([p])
  }
  return grupos
}

/**
 * O modelo que se repete, na sala grande: a sala vira zonas do tamanho ideal (`dividirEmZonas`); a da porta leva o
 * modelo inteiro e cada outra, só o que se repete (as mesas com cadeiras, as camas, as estantes), arrumado como numa
 * sala, com as costas na divisa. As zonas enchem da porta para longe até o teto de peças (que vale para a sala). A
 * fileira (os bancos do templo) não entra aqui: ela se repete no lugar, virada para a principal.
 */
function arranjoRepetido(grade: GradeDaSala, modeloDaEscolha: ModeloDeInterior, modelo: ModeloDeInterior, area: number, reservada: Uint8Array, opcoes: OpcoesDoArranjo, variante: VarianteDoInterior): Arranjo | null {
  const areaIdeal = Math.max(1, variante.ideal[0] * variante.ideal[1])
  const soRepetem = pecasQueSeRepetem(modelo.pecas)
  if (soRepetem.length === 0) return null
  const pedidas = Array.from({ length: Math.max(2, Math.floor(area / areaIdeal)) }, (_, k) => ({ onde: k === 0 ? ('entrada' as const) : ('fundo' as const), peso: 1 }))
  const d = dividirEmZonas(grade, pedidas, areaIdeal)
  if (d === null || d.zonas.length < 2) return null
  const repete: ModeloDeInterior = { ...modeloDaEscolha, principal: soRepetem[0].id, pecas: soRepetem, variantes: undefined }
  const teto = limitarNaFaixa(opcoes.teto ?? TETO_DE_PECAS.padrao, TETO_DE_PECAS)
  const semSalaGrande: OpcoesDoArranjo = { ...opcoes, salaGrande: { ...opcoes.salaGrande, ligada: false } }
  const pecas: PecaPosta[] = []
  let faltou: readonly FaltaDoArranjo[] = []
  const recortes = recortesDasZonas(grade, d, { ...opcoes.casa, reservada, costasNaDivisa: opcoes.casa?.costasNaDivisa ?? true })
  d.zonas.forEach((_, k) => {
    if (pecas.length >= teto) return
    const zona = recortes[k]
    const a =
      k === 0
        ? arranjar(zona, modeloDaEscolha, { ...semSalaGrande, variante: variante.id })
        : arranjar(zona, repete, { ...semSalaGrande, semente: (opcoes.semente ?? 1) * 31 + k, variante: VARIANTE_DE_BASE })
    if (k === 0) faltou = a.faltou
    for (const grupo of emGrupos(a.pecas)) if (pecas.length + grupo.length <= teto) pecas.push(...grupo)
  })
  return { pecas, faltou, variante: variante.id }
}

/** O que a faixa livre desta grade reserva somado ao que a sala inteira já reservou (a grade de uma zona). */
function comAReservaDeFora(grade: GradeDaSala, reservada: Uint8Array): Uint8Array {
  if (grade.reservada === undefined) return reservada
  const out = reservada.slice()
  for (let i = 0; i < out.length; i += 1) out[i] |= grade.reservada[i]
  return out
}

/**
 * Os móveis como vão ao mapa. A peça de costas na parede torta gira e anda até ela (`paredeTorta.ts`), uma por vez,
 * sem cair por cima de nenhuma outra (das já ajustadas, a pegada final; das outras, a do bloco).
 */
function pecasNaParede(grade: GradeDaSala, colocadas: readonly Colocada[]): { pecas: PecaPosta[]; recusadas: PecaPosta[] } {
  const finais = colocadas.map((c) => {
    const r = retanguloNoQuadro(c.tipo, c.pos)
    return cantosGirados({ x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }, (r.x2 - r.x1) / 2, (r.y2 - r.y1) / 2, 0)
  })
  const tortas = colocadas.map(() => false)
  const ajustes: AjusteNaParede[] = colocadas.map((c, k) => {
    // O tapete que já está embaixo da peça (o `sob`, P4) não a impede de andar até a parede torta.
    const daPeca = retanguloNoQuadro(c.tipo, c.pos)
    const embaixo = (j: number): boolean => colocadas[j].chao && sobrepoemRetangulos(daPeca, retanguloNoQuadro(colocadas[j].tipo, colocadas[j].pos))
    const ajuste = ajusteNaParedeTorta(grade, c, finais.filter((_, j) => j !== k && !embaixo(j)))
    if (ajuste !== null) {
      const r = retanguloNoQuadro(c.tipo, c.pos)
      finais[k] = cantosGirados({ x: (r.x1 + r.x2) / 2 + ajuste.dx, y: (r.y1 + r.y2) / 2 + ajuste.dy }, (r.x2 - r.x1) / 2, (r.y2 - r.y1) / 2, ajuste.graus)
      tortas[k] = true
      return ajuste
    }
    // Na parede reta, a peça vai até a face (19/12/2026): sem a meia largura dela e sem a tira da grade.
    return { ...puxaoAteAFace(grade, c), graus: 0 }
  })
  // Quem andou até a face leva junto a peça colada na frente dela; depois, a conferência no mundo (`naFace.ts`).
  const pecas = empurrarAFila(colocadas, ajustes, tortas).map((a, k) => pecaNoMundo(grade, colocadas[k], a))
  return conferirNoMundo(
    grade,
    pecas,
    colocadas.map((c) => c.chao),
  )
}

/** Arranja o modelo na sala. Nada aqui muda a grade; o resultado é a lista de móveis e o que faltou. */
export function arranjar(grade: GradeDaSala, modeloDaEscolha: ModeloDeInterior, opcoes: OpcoesDoArranjo = {}): Arranjo {
  const semente = opcoes.semente ?? 1
  const sorte = sorteioDaSemente(semente)
  const epoca = opcoes.epoca ?? EPOCA_PADRAO
  const padrao = opcoes.padrao ?? PADRAO_PADRAO
  // A variante da semente (ou a forçada): daqui em diante o "modelo" é ela, com a principal e as peças dela.
  const variante = varianteDaVez(grade, modeloDaEscolha, epoca, padrao, semente, opcoes.variante, opcoes.varianteDoNome)
  const modelo: ModeloDeInterior = variante.id === VARIANTE_DE_BASE ? modeloDaEscolha : { ...modeloDaEscolha, principal: variante.principal, pecas: variante.pecas }
  const reservada = comAReservaDeFora(grade, faixaLivre(grade, opcoes.faixa).reservada)
  // As arrumações das referências (a taverna, a sala, o quarto, a cozinha, o banheiro e a loja, 20/12/2026), antes do
  // sorteio peça a peça: `arrumacoes.ts`.
  const teto = limitarNaFaixa(opcoes.teto ?? TETO_DE_PECAS.padrao, TETO_DE_PECAS)
  const arrumada = arrumacaoDasReferencias(grade, variante, opcoes, { epoca, padrao, teto }, reservada, sorte)
  if (arrumada !== null) return arrumada
  let area = 0
  for (let i = 0; i < grade.dentro.length; i += 1) if (grade.dentro[i] === 1 && grade.ocupada[i] === 0) area += 1
  // A sala muito maior que a ideal: repete o que se repete, ou junta tudo numa zona do tamanho ideal.
  const vezes = fatorDaSalaGrande(area, variante.ideal, opcoes.salaGrande)
  const emFileira = modelo.pecas.some((p) => p.onde.em === 'fileira')
  const repete = opcoes.salaGrande?.repetir !== false && temRepetivel(modelo.pecas)
  if (vezes !== null && !repete) {
    const compacto = arranjoCompacto(grade, modeloDaEscolha, modelo, variante.ideal, reservada, opcoes, variante.id)
    if (compacto !== null) return compacto
  }
  if (vezes !== null && !emFileira && repete) {
    const repetido = arranjoRepetido(grade, modeloDaEscolha, modelo, area, reservada, opcoes, variante)
    if (repetido !== null) return repetido
  }
  const e = novoEstado(grade, reservada)
  const portas = grade.portas.filter((p) => !p.secreta)
  const cx: Contexto = {
    e,
    sorte,
    folga: folgaAteAParede(grade),
    portas: portas.map((p) => p.ancora),
    ladoDaPorta: portas.length === 0 ? undefined : ladoDaPorta(grade, portas[0].ancora),
    teto,
    paredeDeVerdade: new Set(grade.divisa === undefined ? [] : (opcoes.casa?.paredeDeVerdade ?? PAREDE_DE_VERDADE)),
    altosNaParede: new Set(grade.divisa === undefined ? [] : (opcoes.casa?.altosNaParede ?? ALTOS_NA_PAREDE)),
    funduraNaDivisa: grade.divisa === undefined ? 0 : limitarNaFaixa(opcoes.casa?.funduraNaDivisa ?? FUNDURA_NA_DIVISA.padrao, FUNDURA_NA_DIVISA),
    encostado: opcoes.encostado ?? {},
  }
  // O meio vazio (a nave da capela sem bancos, o lugar do cavalo no ferrador): nenhum móvel a esta folga da parede.
  if (variante.meioLivre !== undefined) for (let i = 0; i < grade.dentro.length; i += 1) if (cx.folga[i] >= variante.meioLivre) e.reservada[i] = 1
  const areaIdeal = variante.ideal[0] * variante.ideal[1]
  const faltou: FaltaDoArranjo[] = []
  const itens: Item[] = []
  for (const peca of modelo.pecas) {
    if (peca.padroes !== undefined && !peca.padroes.includes(padrao)) continue
    if (peca.papel === 'enfeite' && opcoes.enfeites === false) continue
    const quantas = quantasDaPeca(peca, area, opcoes)
    if (quantas === 0) continue
    const tipos = candidatosEmOrdem(peca.candidatos, epoca, padrao, sorte, peca.ordem === true)
    if (tipos.length === 0) {
      if (peca.obrigatoria || peca.quantas.min > 0) faltou.push({ peca: peca.id, motivo: 'sem-candidato', tipo: peca.candidatos[0]?.tipo })
      continue
    }
    const extra = vezes === null || !emFileira || !ehRepetivel(peca, modelo.pecas) ? 0 : Math.max(0, alvoNaSalaGrande(peca, areaIdeal, vezes, opcoes) - quantas)
    itens.push({ peca, tipo: tipos[0], tipos, quantas, extra })
  }
  let corredorMarcado = false
  for (const item of ordemDasPecas(modelo, itens)) {
    if (banquetaEmDobro(item.peca, e.colocadas)) continue
    if (item.peca.onde.em === 'fileira' && !corredorMarcado) {
      const { lado, ref } = fundoDaSala(cx, modelo.principal)
      marcarCorredor(cx, lado, ref)
      corredorMarcado = true
    }
    let postas = 0
    const minimo = Math.max(item.peca.quantas.min, item.peca.obrigatoria || item.peca.id === modelo.principal ? 1 : 0)
    for (let k = 0; k < item.quantas && e.colocadas.length < cx.teto; k += 1) if (porUma(cx, item, modelo, opcoes, postas < minimo)) postas += 1
    if (postas < Math.max(item.peca.quantas.min, item.peca.obrigatoria ? 1 : 0) && e.colocadas.length < cx.teto) faltou.push({ peca: item.peca.id, motivo: 'nao-coube', tipo: item.tipo })
  }
  // A sala grande: as cópias a mais em rodízio (uma mesa, uma cama, uma mesa...), até o teto ou até nenhuma caber.
  const feitas = new Map<Item, number>()
  let maisUma = itens.filter((it) => it.extra > 0)
  while (maisUma.length > 0 && e.colocadas.length < cx.teto) {
    maisUma = maisUma.filter((it) => {
      if (e.colocadas.length >= cx.teto || !porUma(cx, it, modelo, opcoes)) return false
      feitas.set(it, (feitas.get(it) ?? 0) + 1)
      return (feitas.get(it) ?? 0) < it.extra
    })
  }
  const noMundo = pecasNaParede(grade, e.colocadas)
  // A obrigatória que a conferência no mundo tirou (sem lugar fora da parede, do arco e das outras) vai a `faltou`.
  for (const p of noMundo.recusadas) {
    const doModelo = modelo.pecas.find((x) => x.id === p.peca)
    const conta = p.peca === modelo.principal || doModelo?.obrigatoria === true || (doModelo?.quantas.min ?? 0) > 0
    if (conta && !faltou.some((f) => f.peca === p.peca)) faltou.push({ peca: p.peca, motivo: 'nao-coube', tipo: p.tipo })
  }
  return { pecas: modeloDaEscolha.cadeiraSaiComAMesa === true ? semCadeiraPerdida(noMundo) : noMundo.pecas, faltou, variante: variante.id }
}
