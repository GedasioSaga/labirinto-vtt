import { cartaoPorId } from '../habilidadeOculta'
import { idDoCartaoDoItem } from '../batalha/itemNaBatalha'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import {
  AJUSTE_NEUTRO,
  ajustarLutadores,
  escudoDe,
  faixaDoDano,
  hpMaximo,
  LUTAS_DA_CONFERENCIA,
  LUTAS_POR_TENTATIVA,
  medianaSuave,
  NOME_DO_BOTAO,
  quantil,
  tecnicasQueEscalam,
  wilson,
  type AjusteDaFicha,
  type AvisoDoAchar,
  type AvisoDoBalanceador,
  type BalancoDaSerie,
  type BotaoDoAjuste,
  type MetaDoAchar,
  type PropostaDoAchar,
  type TecnicaNoBalanco,
  type TentativaDoAchar,
  type TurnoNoHistograma,
  type VagaNoBalanco,
} from './balanceadorComum'
import { sementeDaLuta } from './cemLutas'
import type { ParteDasLutas } from './divisaoDasLutas'
import { lutaAutomatica, lutaContada, USO_DO_CONTRA, type ContadorDaVaga } from './lutaAutomatica'
import { coberturaDoBalanco, inventarioDaLuta, nomeDoCompanion, type InventarioDaLuta } from './inventarioDaLuta'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'
import type { LadoDoTreino, LutadoresDoTreino } from './mesaEmMemoria'
import type { CondicaoPropria } from '../../types/map'

/**
 * O MOTOR DO BALANCEADOR (docs/design/balanceamento/NOTAS.md), no worker:
 * "Testar" roda N lutas do robô de verdade (`lutaContada`) e soma o que cada
 * vaga fez; "Achar os números" procura o ajuste do inimigo em lotes de
 * sementes fixas (o que muda de uma tentativa para outra é o número, não o
 * dado) e confere com lutas de sementes novas. Puro e síncrono, como
 * `cemLutas.ts`.
 */

/** Tentativas por botão: a primeira volta e as voltas seguintes, quando há duas metas. */
const TENTATIVAS_NA_PRIMEIRA = 7
const TENTATIVAS_DEPOIS = 4
const CICLOS_DAS_DUAS_METAS = 3
/** Os botões multiplicam entre estes limites (o Escudo soma até 20 vezes a vida do alvo). */
const DOMINIO_DO_HP: [number, number] = [0.1, 25]
const DOMINIO_DOS_ATRIBUTOS: [number, number] = [0.2, 6]
/** Botão "Técnicas": o dano base das técnicas de ×0,1 a ×8 (a força do NPC só vai de ×0,5 a ×2). */
const DOMINIO_DAS_TECNICAS: [number, number] = [0.1, 8]
/** O custo de SP que o botão "Técnicas" propõe quando o SP acaba antes: de ×0,2 a ×0,95. */
const CUSTO_MINIMO = 0.2
const CUSTO_MAXIMO = 0.95
/** O SP "acaba antes" quando a mediana da rodada sem SP fica pelo menos 1 turno antes do fim da luta. */
const FOLGA_DO_SP = 1
const ESCUDO_MINIMO_DO_TETO = 200
const ESCUDO_EM_VIDAS = 20
/** Quanto perto da meta basta: 0,3 turno ou 2,5 pontos de vitória. */
const TOLERANCIA_DOS_TURNOS = 0.3
const TOLERANCIA_DA_VITORIA = 0.025
/** Técnicas na lista "mais usadas". */
const TECNICAS_NA_LISTA = 8
/** Mistura a semente da conferência para não repetir as lutas da busca. */
const MISTURA_DA_CONFERENCIA = 0x5bd1e995

const NOME_DO_USO: Readonly<Record<string, string>> = {
  atacar: 'Atacar',
  item: 'Item',
  concentrar: 'Concentrar',
  transformar: 'Transformar',
  destransformar: 'Destransformar',
  [USO_DO_CONTRA]: 'Contra-ataque',
}

/** B4: o que o robô considera e o catálogo do mestre, iguais no "Testar", no "Achar os números" e na luta típica. */
export interface RoboDoPedido {
  /** Ausente = `OPCOES_DO_BALANCEADOR` (tudo ligado, o padrão da tela). */
  opcoes?: OpcoesDoRobo
  /** As condições criadas pelo mestre; valem com as peças só com `condicoesDoMestre` ligada. */
  catalogo?: readonly CondicaoPropria[]
}

export interface PedidoDoBalanco extends RoboDoPedido {
  sistema: SistemaDeRpg | null
  lutadores: LutadoresDoTreino
  semente: number
  n: number
}

export interface PedidoDoAchar extends RoboDoPedido {
  sistema: SistemaDeRpg | null
  lutadores: LutadoresDoTreino
  semente: number
  /** As fichas de origem que o ajuste muda (todas as cópias delas). */
  alvos: readonly string[]
  meta: MetaDoAchar
  botoes: Readonly<Record<BotaoDoAjuste, boolean>>
}

interface SomaDaVaga {
  danoCausado: number
  danoSofrido: number
  cura: number
  spGasto: number
  caiu: number
  caiuSoma: number
  primeiro: number
  semSp: number
  semSpSoma: number
  usos: Map<string, number>
  /** B7d (c): andou pelo teto do robô (sem rank de Agilidade) em alguma luta. */
  semLimite?: true
  /** B8: algum companion desta vaga entrou numa luta (o dano dele está somado aqui). */
  comCompanions?: true
  /** B9b (sobra 3 da B6): as técnicas que saíram no contra-ataque (id = vezes), para o "usada só no contra-ataque". */
  noContra?: Map<string, number>
}

/** B8: o que a linha do dono diz quando o dano dos companions dele está somado nela. */
export const SUFIXO_DOS_COMPANIONS = ' (com companions)'

function nomeDoUso(lutadores: LutadoresDoTreino, personagemId: string, uso: string): string {
  const fixo = NOME_DO_USO[uso]
  if (fixo !== undefined) return fixo
  const copia = lutadores.personagens.find((personagem) => personagem.id === personagemId)
  // B5: o item da mochila conta pelo cartão que ele vira (`idDoCartaoDoItem`): o nome é o da vaga.
  const vaga = copia?.mochila?.find((candidata) => idDoCartaoDoItem(candidata.id) === uso)
  if (vaga !== undefined) return vaga.nome.trim() || 'Item'
  return (copia === undefined ? null : cartaoPorId(copia, uso)?.nome) ?? 'Técnica'
}

/** Uma luta do "Testar" como sai do worker: o que a soma do balanço lê dela (`balancoDasLutas`). */
export interface LutaDoBalanco {
  semente: number
  rodada: number
  vencedor: LadoDoTreino | null
  noTeto: boolean
  /** Quantos ficaram de pé em cada lado no fim. */
  dePe: Record<LadoDoTreino, number>
  contadores: ContadorDaVaga[]
  primeiraACair: string | null
}

/** As lutas `parte.inicio` a `parte.fim - 1` do "Testar" (B2: uma parte por worker); `aoLutar` recebe quantas já foram. */
export function lutasDoBalanco(pedido: Omit<PedidoDoBalanco, 'n'>, parte: ParteDasLutas, aoLutar?: (feitas: number) => void): LutaDoBalanco[] {
  const { lutadores, sistema, catalogo } = pedido
  const opcoes = pedido.opcoes ?? OPCOES_DO_BALANCEADOR
  const lutas: LutaDoBalanco[] = []
  // B10 (b): o "de pé" conta só as fichas escolhidas (as vagas do pedido); o companion e o invocado de pé ficam fora.
  const escolhidas = new Set(lutadores.vagas.map((vaga) => vaga.id))
  for (let indice = parte.inicio; indice < parte.fim; indice += 1) {
    const semente = sementeDaLuta(pedido.semente, indice)
    const { resumo, contadores, primeiraACair } = lutaContada({ sistema, lutadores, semente, opcoes, catalogo })
    const { fim, rodada } = resumo
    const dePe = { a: 0, b: 0 }
    for (const lutador of resumo.lutadores) if (escolhidas.has(lutador.vaga) && lutador.vida !== null && lutador.vida.atual > 0) dePe[lutador.lado] += 1
    lutas.push({ semente, rodada, vencedor: fim.tipo === 'vitoria' ? fim.vencedor : null, noTeto: fim.tipo === 'tempo', dePe, contadores, primeiraACair })
    aoLutar?.(lutas.length)
  }
  return lutas
}

/** As N lutas da semente com os contadores somados: o "Testar" num worker só. */
export function rodarBalanco(pedido: PedidoDoBalanco, aviso?: AvisoDoBalanceador): BalancoDaSerie {
  // O inventário sai antes das lutas: as fichas da luta são as do pedido, e as lutas trabalham em cópias.
  const inventario = inventarioDaLuta(pedido.lutadores, pedido.sistema, esperta(pedido))
  const lutas = lutasDoBalanco(pedido, { inicio: 0, fim: pedido.n }, (feitas) => aviso?.(feitas, pedido.n, 'Lutando'))
  return balancoDasLutas(pedido, lutas, inventario)
}

/**
 * O balanço das lutas na ordem do índice: com 1 worker (`rodarBalanco`) ou com as partes de K workers juntadas (B2,
 * `juntarLutas`), a mesma soma na mesma ordem, então o mesmo balanço byte a byte. A luta típica é refeita aqui.
 */
/** B9b (i): o inventário lê a estratégia do robô (a Esperta usa técnicas que a Simples pula). */
function esperta(pedido: PedidoDoBalanco): boolean {
  return (pedido.opcoes ?? OPCOES_DO_BALANCEADOR).estrategia === 'esperta'
}

export function balancoDasLutas(pedido: PedidoDoBalanco, lutas: readonly LutaDoBalanco[], inventario: InventarioDaLuta = inventarioDaLuta(pedido.lutadores, pedido.sistema, esperta(pedido))): BalancoDaSerie {
  const { lutadores, sistema, catalogo } = pedido
  const n = lutas.length
  const opcoes = pedido.opcoes ?? OPCOES_DO_BALANCEADOR
  const somas = new Map<string, SomaDaVaga>()
  const vitorias = { a: 0, b: 0, empate: 0 }
  let noTeto = 0
  const rodadas: number[] = []
  const porTurno = new Map<number, TurnoNoHistograma>()
  const dePe = { a: 0, b: 0 }
  for (const vaga of lutadores.vagas) somas.set(vaga.id, { danoCausado: 0, danoSofrido: 0, cura: 0, spGasto: 0, caiu: 0, caiuSoma: 0, primeiro: 0, semSp: 0, semSpSoma: 0, usos: new Map() })
  const usosDosCompanions = new Map<string, Pick<SomaDaVaga, 'usos' | 'noContra'>>()

  for (const { rodada, vencedor, contadores, primeiraACair, ...luta } of lutas) {
    if (vencedor !== null) vitorias[vencedor] += 1
    else vitorias.empate += 1
    if (luta.noTeto) noTeto += 1
    rodadas.push(rodada)
    const turno = porTurno.get(rodada) ?? { turno: rodada, a: 0, b: 0, empate: 0 }
    turno[vencedor ?? 'empate'] += 1
    porTurno.set(rodada, turno)
    dePe.a += luta.dePe.a
    dePe.b += luta.dePe.b
    for (const contador of contadores) {
      // B8: o companion não tem linha: o dano e a cura dele somam na linha do dono ("Rei Lázaro (com companions)").
      const doDono = contador.companionDe === undefined ? undefined : somas.get(contador.companionDe)
      if (doDono !== undefined) {
        doDono.danoCausado += contador.danoCausado
        doDono.cura += contador.cura
        doDono.comCompanions = true
        // B10 (a): os usos do companion ficam na linha dele ("Lobo Cinza (de Rei Lázaro)") em "Técnicas mais usadas" e no
        // "O que ficou de fora", não no dono.
        const doCompanion = usosDosCompanions.get(contador.vaga) ?? { usos: new Map<string, number>() }
        for (const [uso, vezes] of Object.entries(contador.usos)) doCompanion.usos.set(uso, (doCompanion.usos.get(uso) ?? 0) + vezes)
        for (const [cartaoId, vezes] of Object.entries(contador.noContra ?? {})) {
          doCompanion.noContra ??= new Map()
          doCompanion.noContra.set(cartaoId, (doCompanion.noContra.get(cartaoId) ?? 0) + vezes)
        }
        usosDosCompanions.set(contador.vaga, doCompanion)
        continue
      }
      const soma = somas.get(contador.vaga)
      if (soma === undefined) continue // vaga que nasceu na luta (invocado): fora do balanço por ficha
      soma.danoCausado += contador.danoCausado
      soma.danoSofrido += contador.danoSofrido
      soma.cura += contador.cura
      soma.spGasto += contador.spGasto
      if (contador.caiuNaRodada !== null) {
        soma.caiu += 1
        soma.caiuSoma += contador.caiuNaRodada
      }
      if (contador.semSpNaRodada !== null) {
        soma.semSp += 1
        soma.semSpSoma += contador.semSpNaRodada
      }
      for (const [uso, vezes] of Object.entries(contador.usos)) soma.usos.set(uso, (soma.usos.get(uso) ?? 0) + vezes)
      for (const [cartaoId, vezes] of Object.entries(contador.noContra ?? {})) {
        soma.noContra ??= new Map()
        soma.noContra.set(cartaoId, (soma.noContra.get(cartaoId) ?? 0) + vezes)
      }
      if (contador.andouSemLimite === true) soma.semLimite = true
    }
    if (primeiraACair !== null) {
      const soma = somas.get(primeiraACair)
      if (soma !== undefined) soma.primeiro += 1
    }
  }

  const ordenadas = [...rodadas].sort((x, y) => x - y)
  const mediana = medianaSuave(ordenadas)
  const porId = new Map(lutadores.personagens.map((personagem) => [personagem.id, personagem]))
  const tecnicas: TecnicaNoBalanco[] = []
  const vagas: VagaNoBalanco[] = lutadores.vagas.map((vaga) => {
    const soma = somas.get(vaga.id) ?? { danoCausado: 0, danoSofrido: 0, cura: 0, spGasto: 0, caiu: 0, caiuSoma: 0, primeiro: 0, semSp: 0, semSpSoma: 0, usos: new Map<string, number>() }
    const copia = porId.get(vaga.personagemId)
    const nome = `${copia?.nome ?? vaga.id}${soma.comCompanions === true ? SUFIXO_DOS_COMPANIONS : ''}`
    let maisUsada: VagaNoBalanco['maisUsada'] = null
    for (const [uso, vezes] of soma.usos) {
      const item = { nome: nomeDoUso(lutadores, vaga.personagemId, uso), vezes: vezes / n }
      tecnicas.push({ ...item, lado: vaga.lado, quem: nome })
      if (maisUsada === null || item.vezes > maisUsada.vezes) maisUsada = item
    }
    const sp = sistema?.recursos.find((recurso) => recurso.tom === 'energia' && recurso.atualEMaximo === true)
    return {
      vaga: vaga.id,
      lado: vaga.lado,
      origem: vaga.origem,
      nome,
      hpMaximo: copia === undefined ? 0 : (hpMaximo(copia, sistema) ?? 0),
      spMaximo: copia === undefined || sp === undefined ? 0 : (copia.maximos[sp.id] ?? copia.recursos[sp.id] ?? 0),
      danoCausado: soma.danoCausado / n,
      danoSofrido: soma.danoSofrido / n,
      cura: soma.cura / n,
      spGasto: soma.spGasto / n,
      caiu: soma.caiu / n,
      caiuNaRodada: soma.caiu === 0 ? 0 : soma.caiuSoma / soma.caiu,
      primeiro: soma.primeiro / n,
      semSp: soma.semSp / n,
      semSpNaRodada: soma.semSp === 0 ? 0 : soma.semSpSoma / soma.semSp,
      maisUsada,
      ...(soma.semLimite === true ? { andouSemLimite: true as const } : {}), // `as const`: o literal `true` do campo opcional, não um cast
    }
  })
  for (const companion of lutadores.companions ?? []) {
    const quem = nomeDoCompanion(lutadores, companion)
    for (const [uso, vezes] of usosDosCompanions.get(companion.id)?.usos ?? []) tecnicas.push({ nome: nomeDoUso(lutadores, companion.personagemId, uso), vezes: vezes / n, lado: companion.lado, quem })
  }
  tecnicas.sort((x, y) => y.vezes - x.vezes)

  const turnoMaximo = ordenadas.length === 0 ? 0 : ordenadas[ordenadas.length - 1]
  const histograma: TurnoNoHistograma[] = []
  for (let turno = 1; turno <= turnoMaximo; turno += 1) histograma.push(porTurno.get(turno) ?? { turno, a: 0, b: 0, empate: 0 })

  // A luta típica: a do turno da mediana com o vencedor mais comum, refeita com o registro.
  const comum: LadoDoTreino = vitorias.a >= vitorias.b ? 'a' : 'b'
  const alvo = Math.round(mediana)
  const escolhida =
    lutas.find((luta) => luta.rodada === alvo && luta.vencedor === comum) ??
    lutas.reduce<LutaDoBalanco | null>((melhor, luta) => (melhor === null || Math.abs(luta.rodada - mediana) < Math.abs(melhor.rodada - mediana) ? luta : melhor), null)
  const tipica =
    escolhida === null
      ? null
      : { semente: escolhida.semente, rodada: escolhida.rodada, vencedor: escolhida.vencedor, registro: lutaAutomatica({ sistema, lutadores, semente: escolhida.semente, opcoes, catalogo }).registro }

  return {
    n,
    semente: pedido.semente,
    vitorias,
    noTeto,
    mediana,
    media: rodadas.reduce((soma, rodada) => soma + rodada, 0) / Math.max(1, n),
    q25: quantil(ordenadas, 0.25),
    q75: quantil(ordenadas, 0.75),
    p10: quantil(ordenadas, 0.1),
    p90: quantil(ordenadas, 0.9),
    histograma,
    dePe: { a: dePe.a / Math.max(1, n), b: dePe.b / Math.max(1, n) },
    vagas,
    tecnicas: tecnicas.slice(0, TECNICAS_NA_LISTA),
    tipica,
    cobertura: coberturaDoBalanco(inventario, opcoes, n, (vaga) => (somas.get(vaga) ?? usosDosCompanions.get(vaga))?.usos, (vaga) => (somas.get(vaga) ?? usosDosCompanions.get(vaga))?.noContra),
  }
}

// ───────────────────────────────────────────────────────────────────────────
// "Achar os números"
// ───────────────────────────────────────────────────────────────────────────

interface Medida {
  mediana: number
  q25: number
  q75: number
  vitoria: number
  n: number
  lutas: readonly LutaDaMedida[]
}

interface Contexto {
  pedido: PedidoDoAchar
  alvos: ReadonlySet<string>
  tentativas: TentativaDoAchar[]
  escudoMaximo: number
  vidaDoAlvo: number
  faixaDoDano: [number, number]
  /** Botão "Técnicas": [1, 1] quando os alvos não têm técnica montada com dano que escala. */
  faixaDasTecnicas: [number, number]
  feitas: number
  total: number
  aviso: AvisoDoBalanceador | undefined
  fase: string
}

/**
 * B2: a busca não luta; pede cada medida (`n` lutas da `semente` com o `ajuste` nos alvos) a quem a conduz, que luta
 * num worker só (`acharNumeros`) ou divide as lutas em K workers (`balanceadorNoWorker.ts`). `feitas`, `total` e
 * `fase` são o progresso de antes da medida, para quem luta avisar luta a luta como antes.
 */
export interface PedidoDeMedida {
  ajuste: AjusteDaFicha
  n: number
  semente: number
  feitas: number
  total: number
  fase: string
  /** Botão "Técnicas": a luta sai contada (`lutaContada`), com o que os alvos fizeram (`AlvoNaLuta`). */
  contar: boolean
}

/** Botão "Técnicas": o que os alvos fizeram numa luta contada. */
export interface AlvoNaLuta {
  /** A primeira rodada em que uma cópia dos alvos ficou sem SP; `null` = nenhuma ficou. */
  semSpNaRodada: number | null
  /** Usos de cada ação dos alvos (o id do cartão da técnica, ou o tipo), as cópias somadas. */
  usos: Record<string, number>
  /** B9b (sobra 1 do P4): o dano que cada ação dos alvos tirou do outro lado (`ContadorDaVaga.danoPorUso`), as cópias somadas. */
  danoPorUso?: Record<string, number>
}

/** O que uma luta da medida devolve. */
export interface LutaDaMedida {
  rodada: number
  /** Os aliados (lado `a`) venceram. */
  aVenceu: boolean
  /** Só na medida contada (`PedidoDeMedida.contar`). */
  alvo?: AlvoNaLuta
}

/** A busca do "Achar os números": dá pedidos de medida, recebe as lutas de cada um na ordem do índice, e termina na proposta. */
export type BuscaDoAchar = Generator<PedidoDeMedida, PropostaDoAchar, readonly LutaDaMedida[]>
type PassoDaBusca<T> = Generator<PedidoDeMedida, T, readonly LutaDaMedida[]>

/** O que as lutas de uma medida precisam do pedido do "Achar os números". */
export type PedidoDasLutasDaMedida = Pick<PedidoDoAchar, 'sistema' | 'lutadores' | 'alvos' | 'opcoes' | 'catalogo'>

/** As lutas `parte.inicio` a `parte.fim - 1` de uma medida (B2: uma parte por worker); `aoLutar` recebe quantas já foram. */
export function lutasDaMedida(pedido: PedidoDasLutasDaMedida, medida: Pick<PedidoDeMedida, 'ajuste' | 'semente' | 'contar'>, parte: ParteDasLutas, aoLutar?: (feitas: number) => void): LutaDaMedida[] {
  const { sistema, catalogo } = pedido
  const alvos = new Set(pedido.alvos)
  const lutadores = ajustarLutadores(pedido.lutadores, alvos, medida.ajuste, sistema)
  const vagasDoAlvo = new Set(lutadores.vagas.filter((vaga) => alvos.has(vaga.origem)).map((vaga) => vaga.id))
  const opcoes = pedido.opcoes ?? OPCOES_DO_BALANCEADOR
  const lutas: LutaDaMedida[] = []
  for (let indice = parte.inicio; indice < parte.fim; indice += 1) {
    const pedidoDaLuta = { sistema, lutadores, semente: sementeDaLuta(medida.semente, indice), opcoes, catalogo }
    const contada = medida.contar ? lutaContada(pedidoDaLuta) : null
    const resumo = contada === null ? lutaAutomatica(pedidoDaLuta) : contada.resumo
    const luta: LutaDaMedida = { rodada: resumo.rodada, aVenceu: resumo.fim.tipo === 'vitoria' && resumo.fim.vencedor === 'a' }
    lutas.push(contada === null ? luta : { ...luta, alvo: alvoNaLuta(contada.contadores.filter((contador) => vagasDoAlvo.has(contador.vaga))) })
    aoLutar?.(lutas.length)
  }
  return lutas
}

/** O que as vagas dos alvos fizeram: a primeira queda de SP e os usos somados. */
function alvoNaLuta(contadores: readonly ContadorDaVaga[]): AlvoNaLuta {
  const usos: Record<string, number> = {}
  const danoPorUso: Record<string, number> = {}
  let semSpNaRodada: number | null = null
  for (const contador of contadores) {
    for (const [uso, vezes] of Object.entries(contador.usos)) usos[uso] = (usos[uso] ?? 0) + vezes
    for (const [uso, dano] of Object.entries(contador.danoPorUso ?? {})) danoPorUso[uso] = (danoPorUso[uso] ?? 0) + dano
    if (contador.semSpNaRodada !== null && (semSpNaRodada === null || contador.semSpNaRodada < semSpNaRodada)) semSpNaRodada = contador.semSpNaRodada
  }
  return { semSpNaRodada, usos, danoPorUso }
}

function* medir(ctx: Contexto, ajuste: AjusteDaFicha, n: number, semente: number, contar = false): PassoDaBusca<Medida> {
  const lutas = yield { ajuste, n, semente, feitas: ctx.feitas, total: ctx.total, fase: ctx.fase, contar }
  if (lutas.length !== n) throw new RangeError(`a medida pediu ${n} lutas e voltou com ${lutas.length}`)
  const rodadas = lutas.map((luta) => luta.rodada)
  const vitorias = lutas.filter((luta) => luta.aVenceu).length
  ctx.feitas += n
  ctx.total = Math.max(ctx.total, ctx.feitas + 1)
  rodadas.sort((x, y) => x - y)
  return { mediana: medianaSuave(rodadas), q25: quantil(rodadas, 0.25), q75: quantil(rodadas, 0.75), vitoria: vitorias / Math.max(1, n), n, lutas }
}

/**
 * Botão "Técnicas", o custo quando o SP acaba antes: em pelo menos metade das lutas contadas o SP dos alvos acaba, e
 * a mediana dessa rodada fica `FOLGA_DO_SP` antes do fim da luta. O custo cai na mesma proporção (o SP passa a durar a
 * luta), de 0,05 em 0,05, entre `CUSTO_MINIMO` e `CUSTO_MAXIMO`. `null` = o SP dura (o custo fica).
 */
function custoQueDura(medida: Medida): { rodada: number; custo: number } | null {
  const rodadas: number[] = []
  for (const luta of medida.lutas) if (luta.alvo !== undefined && luta.alvo.semSpNaRodada !== null) rodadas.push(luta.alvo.semSpNaRodada)
  if (rodadas.length * 2 < medida.lutas.length || medida.mediana <= 0) return null
  rodadas.sort((x, y) => x - y)
  const rodada = medianaSuave(rodadas)
  if (rodada > medida.mediana - FOLGA_DO_SP) return null
  return { rodada, custo: Math.min(CUSTO_MAXIMO, Math.max(CUSTO_MINIMO, Math.round((rodada / medida.mediana) * 20) / 20)) }
}

/** Usos por luta de cada ação dos alvos nas lutas contadas (vazio sem contar). B9b: `qual` = o dano de cada ação, por luta. */
function usosPorLuta(medida: Medida, qual: 'usos' | 'danoPorUso' = 'usos'): Record<string, number> {
  const soma: Record<string, number> = {}
  for (const luta of medida.lutas) for (const [uso, vezes] of Object.entries(luta.alvo?.[qual] ?? {})) soma[uso] = (soma[uso] ?? 0) + vezes
  return Object.fromEntries(Object.entries(soma).map(([uso, vezes]) => [uso, vezes / Math.max(1, medida.lutas.length)]))
}

function virgula(valor: number, casas = 2): string {
  return valor.toFixed(casas).replace('.', ',')
}

function textoDaTentativa(numero: number, botao: BotaoDoAjuste, ajuste: AjusteDaFicha, meta: 'turnos' | 'vitoria', medida: Medida): string {
  const quanto = botao === 'escudo' ? `+${Math.round(ajuste.escudo)}` : `×${virgula(ajuste[botao])}`
  const deu = meta === 'turnos' ? `${virgula(medida.mediana, 1)} turnos` : `${Math.round(medida.vitoria * 100)}% de vitória dos aliados`
  return `Tentativa ${numero}: ${NOME_DO_BOTAO[botao]} ${quanto} dá ${deu}`
}

interface Ponto {
  u: number
  ajuste: AjusteDaFicha
  /** Sinal da distância à meta: negativo = falta subir o botão. */
  g: number
}

interface Achado {
  ajuste: AjusteDaFicha
  ok: boolean
  limite: boolean
}

function dominio(ctx: Contexto, botao: BotaoDoAjuste): [number, number] {
  if (botao === 'hp') return DOMINIO_DO_HP
  if (botao === 'escudo') return [0, ctx.escudoMaximo]
  if (botao === 'dano') return ctx.faixaDoDano
  if (botao === 'tecnicas') return ctx.faixaDasTecnicas
  return DOMINIO_DOS_ATRIBUTOS
}

/**
 * O valor de UM botão que leva a métrica à meta: chute proporcional (HP ×
 * meta ÷ turnos de agora), depois falsa posição dentro do intervalo cercado e,
 * fora dele, a secante com passo limitado. Porte do `procurar` do protótipo.
 */
function* procurar(ctx: Contexto, botao: BotaoDoAjuste, meta: 'turnos' | 'vitoria', alvo: number, base: AjusteDaFicha, tentativasMax: number): PassoDaBusca<Achado> {
  const log = botao !== 'escudo'
  const [minimo, maximo] = dominio(ctx, botao)
  if (maximo <= minimo) return { ajuste: base, ok: false, limite: true }
  const paraU = (valor: number): number => (log ? Math.log(valor) : valor)
  const deU = (u: number): number => (log ? Math.exp(u) : u)
  const uMin = paraU(minimo)
  const uMax = paraU(maximo)
  const prender = (u: number): number => Math.min(uMax, Math.max(uMin, u))
  // Mais HP, Escudo, Dano ou Atributos no inimigo = luta mais longa, e vitória dos aliados menor.
  const sinal = meta === 'turnos' ? 1 : -1
  const tolerancia = meta === 'turnos' ? TOLERANCIA_DOS_TURNOS : TOLERANCIA_DA_VITORIA
  const metrica = (medida: Medida): number => (meta === 'turnos' ? medida.mediana : medida.vitoria)

  const avaliar = function* (u: number): PassoDaBusca<Ponto & { medida: Medida }> {
    const ajuste = { ...base, [botao]: deU(u) }
    const medida = yield* medir(ctx, ajuste, LUTAS_POR_TENTATIVA, ctx.pedido.semente)
    ctx.tentativas.push({ botao, meta, ajuste, valor: metrica(medida) })
    ctx.fase = textoDaTentativa(ctx.tentativas.length, botao, ajuste, meta, medida)
    ctx.aviso?.(ctx.feitas, ctx.total, ctx.fase)
    return { u, ajuste, g: sinal * (metrica(medida) - alvo), medida }
  }

  // Num objeto, e não em `let`: o `anotar` muda os três, e o tsc não vê mudança feita dentro de função (estreitaria para `null`).
  const cerca: { baixo: Ponto | null; alto: Ponto | null; melhor: Ponto | null } = { baixo: null, alto: null, melhor: null }
  const anotar = (ponto: Ponto): void => {
    if (ponto.g < 0) {
      if (cerca.baixo === null || ponto.u > cerca.baixo.u) cerca.baixo = ponto
    } else if (cerca.alto === null || ponto.u < cerca.alto.u) cerca.alto = ponto
    if (cerca.melhor === null || Math.abs(ponto.g) < Math.abs(cerca.melhor.g)) cerca.melhor = ponto
  }

  let atual = yield* avaliar(prender(paraU(base[botao] === 0 && log ? 1 : base[botao])))
  anotar(atual)
  const resposta = (ok: boolean, limite: boolean): Achado => ({ ajuste: (cerca.melhor ?? atual).ajuste, ok, limite })
  if (Math.abs(atual.g) <= tolerancia) return resposta(true, false)
  let proximo: number
  if (meta === 'turnos' && botao === 'hp') proximo = paraU((base.hp * alvo) / Math.max(1, atual.medida.mediana))
  else if (meta === 'turnos' && botao === 'escudo') proximo = base.escudo + ctx.vidaDoAlvo * (alvo / Math.max(1, atual.medida.mediana) - 1)
  else proximo = atual.u + (atual.g < 0 ? 1 : -1) * (log ? Math.log(1.8) : ctx.vidaDoAlvo * 0.6)

  for (let k = 1; k < tentativasMax; k += 1) {
    const cercado: [Ponto, Ponto] | null = cerca.baixo !== null && cerca.alto !== null ? [cerca.baixo, cerca.alto] : null
    if (cercado !== null) {
      const [lo, hi] = cercado
      const t = lo.g / (lo.g - hi.g)
      const margem = 0.12 * (hi.u - lo.u)
      proximo = Math.min(hi.u - margem, Math.max(lo.u + margem, lo.u + t * (hi.u - lo.u)))
    }
    proximo = prender(proximo)
    if (Math.abs(proximo - atual.u) < (log ? 0.004 : 5)) {
      const naBorda = (atual.g < 0 && atual.u >= uMax - 1e-9) || (atual.g > 0 && atual.u <= uMin + 1e-9)
      if (naBorda) return resposta(false, true)
      break
    }
    const anterior = atual
    atual = yield* avaliar(proximo)
    anotar(atual)
    if (Math.abs(atual.g) <= tolerancia) return resposta(true, false)
    if (cercado === null) {
      const passo = atual.u - anterior.u
      const inclinacao = passo === 0 ? 0 : (atual.g - anterior.g) / passo
      let chute = inclinacao > 0 ? atual.u - atual.g / inclinacao : atual.u + 2 * passo
      if (atual.g < 0) chute = Math.max(chute, atual.u + Math.abs(passo) * 0.5)
      else chute = Math.min(chute, atual.u - Math.abs(passo) * 0.5)
      const teto = Math.abs(passo) * 3 + (log ? 0.1 : 50)
      proximo = Math.min(atual.u + teto, Math.max(atual.u - teto, chute))
    }
  }
  const final: Ponto = cerca.melhor ?? atual
  return { ajuste: final.ajuste, ok: Math.abs(final.g) <= tolerancia * 2.5, limite: false }
}

/** O ajuste arredondado como vai para a ficha: HP com 3 casas, Escudo de 10 em 10, o resto de 0,05 em 0,05. */
function arredondar(ajuste: AjusteDaFicha): AjusteDaFicha {
  return {
    hp: Math.round(ajuste.hp * 1000) / 1000,
    escudo: Math.round(ajuste.escudo / 10) * 10,
    dano: Math.round(ajuste.dano * 20) / 20,
    atributos: Math.round(ajuste.atributos * 20) / 20,
    tecnicas: Math.round(ajuste.tecnicas * 20) / 20,
    custo: Math.round(ajuste.custo * 20) / 20,
  }
}

/** "Achar os números" num worker só: a busca com as lutas de cada medida feitas aqui, na ordem do índice. */
export function acharNumeros(pedido: PedidoDoAchar, aviso?: AvisoDoBalanceador): PropostaDoAchar {
  const busca = buscarNumeros(pedido, aviso)
  let passo = busca.next()
  while (passo.done !== true) {
    const medida = passo.value
    const aoLutar = aviso === undefined ? undefined : (feitas: number) => aviso(medida.feitas + feitas, Math.max(medida.total, medida.feitas + feitas + 1), medida.fase)
    passo = busca.next(lutasDaMedida(pedido, medida, { inicio: 0, fim: medida.n }, aoLutar))
  }
  return passo.value
}

/**
 * "Achar os números": o ajuste do(s) alvo(s) que leva a luta à meta, com a conferência em lutas novas. B2: a busca pede
 * cada medida a quem a conduz (`PedidoDeMedida`) e segue com as lutas que voltam.
 */
export function* buscarNumeros(pedido: PedidoDoAchar, aviso?: AvisoDoBalanceador): BuscaDoAchar {
  const alvos = new Set(pedido.alvos)
  const fichasDoAlvo = pedido.lutadores.personagens.filter((personagem) => pedido.lutadores.vagas.some((vaga) => vaga.personagemId === personagem.id && alvos.has(vaga.origem)))
  const vidaDoAlvo = fichasDoAlvo.reduce((soma, personagem) => soma + (hpMaximo(personagem, pedido.sistema) ?? 0) + escudoDe(personagem, pedido.sistema), 0)
  const primeira = fichasDoAlvo[0]
  const { turnos, vitoria } = pedido.meta
  const pool: BotaoDoAjuste | null = pedido.botoes.hp ? 'hp' : pedido.botoes.escudo ? 'escudo' : null
  // O "Técnicas" vem antes do Dano: ligado, o mestre pediu a sugestão nos números das técnicas (decisão do Claude, 30/11).
  const ameaca: BotaoDoAjuste | null = pedido.botoes.tecnicas ? 'tecnicas' : pedido.botoes.dano ? 'dano' : pedido.botoes.atributos ? 'atributos' : null
  const previstas = turnos !== null && vitoria !== null && pool !== null && ameaca !== null ? 20 : TENTATIVAS_NA_PRIMEIRA + 1
  // Botão "Técnicas": as lutas saem contadas (o SP dos alvos e os usos de cada técnica).
  const contar = pedido.botoes.tecnicas
  const escalam = fichasDoAlvo.map(tecnicasQueEscalam).reduce((soma, uma) => ({ dano: soma.dano + uma.dano, custo: soma.custo + uma.custo }), { dano: 0, custo: 0 })
  const ctx: Contexto = {
    pedido,
    alvos,
    tentativas: [],
    escudoMaximo: Math.max(ESCUDO_MINIMO_DO_TETO, vidaDoAlvo * ESCUDO_EM_VIDAS),
    vidaDoAlvo,
    faixaDoDano: primeira === undefined ? [1, 1] : faixaDoDano(primeira),
    faixaDasTecnicas: escalam.dano > 0 ? DOMINIO_DAS_TECNICAS : [1, 1],
    feitas: 0,
    total: LUTAS_POR_TENTATIVA * previstas + LUTAS_DA_CONFERENCIA,
    aviso,
    fase: 'Medindo a luta de agora',
  }
  const hojeMedida = yield* medir(ctx, AJUSTE_NEUTRO, LUTAS_POR_TENTATIVA, pedido.semente, contar)
  let ajuste: AjusteDaFicha = { ...AJUSTE_NEUTRO }
  const avisos: AvisoDoAchar[] = []
  if (pedido.botoes.tecnicas && escalam.dano === 0) avisos.push({ tipo: 'semTecnicas' })
  const spAcaba = pedido.botoes.tecnicas && escalam.custo > 0 ? custoQueDura(hojeMedida) : null
  if (spAcaba !== null) {
    ajuste = { ...ajuste, custo: spAcaba.custo }
    avisos.push({ tipo: 'spAcaba', rodada: Math.round(spAcaba.rodada * 10) / 10, mediana: Math.round(hojeMedida.mediana * 10) / 10, custo: spAcaba.custo })
  }
  let duracao: Achado | null = null
  let vence: (Achado & { botao: BotaoDoAjuste }) | null = null
  if (turnos !== null && vitoria !== null && pool !== null && ameaca !== null) {
    for (let ciclo = 0; ciclo < CICLOS_DAS_DUAS_METAS; ciclo += 1) {
      const tentativas = ciclo === 0 ? TENTATIVAS_NA_PRIMEIRA : TENTATIVAS_DEPOIS
      duracao = yield* procurar(ctx, pool, 'turnos', turnos, ajuste, tentativas)
      ajuste = duracao.ajuste
      vence = { ...(yield* procurar(ctx, ameaca, 'vitoria', vitoria, ajuste, tentativas)), botao: ameaca }
      ajuste = vence.ajuste
      ctx.fase = 'Conferindo as duas metas juntas'
      const confere = yield* medir(ctx, ajuste, LUTAS_POR_TENTATIVA, pedido.semente)
      if (Math.abs(confere.mediana - turnos) <= 0.5 && Math.abs(confere.vitoria - vitoria) <= 0.04) break
    }
  } else if (turnos !== null && pool !== null) {
    duracao = yield* procurar(ctx, pool, 'turnos', turnos, ajuste, TENTATIVAS_NA_PRIMEIRA + 1)
    ajuste = duracao.ajuste
    if (vitoria !== null) avisos.push({ tipo: 'semAmeaca' })
  } else if (vitoria !== null) {
    const primeiro = pool ?? ameaca
    if (primeiro !== null) {
      vence = { ...(yield* procurar(ctx, primeiro, 'vitoria', vitoria, ajuste, TENTATIVAS_NA_PRIMEIRA + 1)), botao: primeiro }
      ajuste = vence.ajuste
      if (!vence.ok && pool !== null && ameaca !== null) {
        vence = { ...(yield* procurar(ctx, ameaca, 'vitoria', vitoria, ajuste, TENTATIVAS_NA_PRIMEIRA + 1)), botao: ameaca }
        ajuste = vence.ajuste
      }
    }
  }
  if (duracao !== null && duracao.limite && pool !== null) avisos.push({ tipo: 'limiteTurnos', botao: pool })
  if (vence !== null && vence.limite) avisos.push({ tipo: 'limiteVitoria', botao: vence.botao })

  const final = arredondar(ajuste)
  ctx.fase = `Conferindo com ${LUTAS_DA_CONFERENCIA} lutas novas`
  const sementeNova = sementeDaLuta(pedido.semente ^ MISTURA_DA_CONFERENCIA, 0)
  const conferida = yield* medir(ctx, final, LUTAS_DA_CONFERENCIA, sementeNova, contar)
  const [vitoriaMin, vitoriaMax] = wilson(conferida.vitoria, conferida.n)
  const { mediana, q25, q75, vitoria: vitoriaConferida, n } = conferida
  return {
    ajuste: final,
    tentativas: ctx.tentativas,
    hoje: { mediana: hojeMedida.mediana, vitoria: hojeMedida.vitoria },
    conferencia: { n, mediana, q25, q75, vitoria: vitoriaConferida, vitoriaMin, vitoriaMax },
    avisos,
    usosDasTecnicas: usosPorLuta(conferida),
    ...(contar ? { danoDasTecnicas: usosPorLuta(conferida, 'danoPorUso') } : {}),
  }
}
