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
  TOLERANCIA_DO_PEDIDO,
} from './balanceadorComum'
import { sementeDaLuta } from './cemLutas'
import type { ParteDasLutas } from './divisaoDasLutas'
import { lutaAutomatica, lutaContada, TETOS_DO_TREINO, USO_DO_CONTRA, type ContadorDaVaga } from './lutaAutomatica'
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

/**
 * A procura do "Achar os números" (04/12, "Achar os números em situações extremas" no PLANO.md do balanceador completo):
 * dois eixos, a VIDA do inimigo (HP, depois Escudo) e a AMEAÇA (Técnicas, depois Dano, depois Atributos), cada um um
 * número em log que desce e sobe; o segundo botão do eixo só mexe quando o primeiro bate no limite. A vitória segue a
 * FORÇA (vida + ameaça: mais forte = os aliados vencem menos); a duração segue a PROPORÇÃO (vida − ameaça: com a mesma
 * força, mais vida e menos dano = luta mais longa). As duas retas quase não se atrapalham, e a procura alterna entre elas.
 */
const BOTOES_DA_VIDA: readonly BotaoDoAjuste[] = ['hp', 'escudo']
// O "Técnicas" vem antes do Dano: ligado, o mestre pediu a sugestão nos números das técnicas (decisão do Claude, 30/11).
const BOTOES_DA_AMEACA: readonly BotaoDoAjuste[] = ['tecnicas', 'dano', 'atributos']
/** Voltas pelas duas retas na procura grossa (40 lutas) e tentativas por reta; no ajuste fino, tentativas por reta. */
const VOLTAS_DA_PROCURA = 3
const TENTATIVAS_POR_RETA = 7
const TENTATIVAS_NO_FINO = 3
/** No resgate (o fino fora da régua do pedido): tentativas por reta, para cercar a meta e ainda dividir o cerco. */
const TENTATIVAS_NO_RESGATE = 5
/** Lutas de cada tentativa do ajuste fino: a vitória de 40 lutas erra ~8 pontos; a de 160, ~4. */
const LUTAS_DO_AJUSTE_FINO = 160
/** Teto de lutas da procura, sem a conferência: ~45 s com 4 workers na máquina do dono (18,5 s davam 1.240 lutas). */
const LUTAS_DA_PROCURA_NO_MAXIMO = 2800
/** O primeiro passo na reta, em log: ×1,65 na procura grossa e ×1,16 no ajuste fino. */
const PASSO_INICIAL = 0.5
const PASSO_DO_FINO = 0.15
/** A reta cercada mais estreita que isto (em log, ~1%) para de dividir; e a fatia mínima de cada lado ao dividir. */
const LARGURA_MINIMA = 0.01
const MARGEM_DA_DIVISAO = 0.15
/** A medida está "parada" com metade das lutas empatadas no teto de rodadas. */
const LUTA_PARADA = 0.5
/** Perto o bastante para parar: na procura grossa, no ajuste fino, e longe o bastante para a proposta dizer por quê. */
const PERTO_NA_PROCURA = { turnos: 0.5, vitoria: 0.05 }
const PERTO_NO_FINO = { turnos: 0.4, vitoria: 0.03 }
/** Longe = fora da régua do pedido, a mesma da tela e da bateria. */
const LONGE_DA_META = TOLERANCIA_DO_PEDIDO
/**
 * A régua para escolher o mais perto entre duas tentativas: 1 turno e meio vale o mesmo que 10 pontos de vitória.
 * Com a régua de parar (0,5 turno = 5 pontos), 14 turnos e 55% perdia para 7 turnos e 8% numa meta de 10 e 50%.
 */
const ESCALA_DA_DISTANCIA = TOLERANCIA_DO_PEDIDO
/** O Escudo nunca tira toda a vida do alvo (a faixa do Escudo em log precisa de vida > 0). */
const VIDA_MINIMA_DO_ESCUDO = 1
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
/** Técnicas na lista "mais usadas". */
const TECNICAS_NA_LISTA = 8
/** Mistura a semente da conferência para não repetir as lutas da busca. */
const MISTURA_DA_CONFERENCIA = 0x5bd1e995

const NOME_DO_USO: Readonly<Record<string, string>> = {
  atacar: 'Atacar',
  item: 'Item',
  concentrar: 'Concentrar',
  canhao: 'Canhão',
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
  /** B26: as passivas que dispararam sozinhas (id = vezes): entram na lista de técnicas, nunca na "mais usada" da ficha. */
  disparos?: Map<string, number>
}

/** O que uma vaga (ou um companion, que não tem linha) usou nas N lutas. */
type UsosNaSoma = Pick<SomaDaVaga, 'usos' | 'noContra' | 'disparos'>

/** Soma os usos, o contra-ataque e os disparos de uma luta na conta da vaga. */
function somarOsUsos(soma: UsosNaSoma, contador: ContadorDaVaga): void {
  const juntar = (mapa: Map<string, number>, novos: Readonly<Record<string, number>>): Map<string, number> => {
    for (const [id, vezes] of Object.entries(novos)) mapa.set(id, (mapa.get(id) ?? 0) + vezes)
    return mapa
  }
  juntar(soma.usos, contador.usos)
  if (contador.noContra !== undefined) soma.noContra = juntar(soma.noContra ?? new Map<string, number>(), contador.noContra)
  if (contador.disparos !== undefined) soma.disparos = juntar(soma.disparos ?? new Map<string, number>(), contador.disparos)
}

/** B26: o que saiu na luta para a lista de técnicas: o que o robô usou e a passiva que disparou sozinha, uma linha por cartão. */
function usosComOsDisparos({ usos, disparos }: UsosNaSoma): ReadonlyMap<string, number> {
  if (disparos === undefined) return usos
  const juntos = new Map(usos)
  for (const [id, vezes] of disparos) juntos.set(id, (juntos.get(id) ?? 0) + vezes)
  return juntos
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
    for (const lutador of resumo.lutadores) if (escolhidas.has(lutador.vaga) && lutador.vida !== null && (lutador.vida.atual > 0 || lutador.dePe === true)) dePe[lutador.lado] += 1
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
  const usosDosCompanions = new Map<string, UsosNaSoma>()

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
        const doCompanion: UsosNaSoma = usosDosCompanions.get(contador.vaga) ?? { usos: new Map<string, number>() }
        somarOsUsos(doCompanion, contador)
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
      somarOsUsos(soma, contador)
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
    const soma: SomaDaVaga = somas.get(vaga.id) ?? { danoCausado: 0, danoSofrido: 0, cura: 0, spGasto: 0, caiu: 0, caiuSoma: 0, primeiro: 0, semSp: 0, semSpSoma: 0, usos: new Map<string, number>() }
    const copia = porId.get(vaga.personagemId)
    const nome = `${copia?.nome ?? vaga.id}${soma.comCompanions === true ? SUFIXO_DOS_COMPANIONS : ''}`
    let maisUsada: VagaNoBalanco['maisUsada'] = null
    for (const [uso, vezes] of usosComOsDisparos(soma)) {
      const item = { nome: nomeDoUso(lutadores, vaga.personagemId, uso), vezes: vezes / n }
      tecnicas.push({ ...item, lado: vaga.lado, quem: nome })
      // A "mais usada" é escolha do robô: a passiva que só disparou não entra.
      if (soma.usos.has(uso) && (maisUsada === null || item.vezes > maisUsada.vezes)) maisUsada = item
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
    const doCompanion = usosDosCompanions.get(companion.id)
    for (const [uso, vezes] of doCompanion === undefined ? [] : usosComOsDisparos(doCompanion)) tecnicas.push({ nome: nomeDoUso(lutadores, companion.personagemId, uso), vezes: vezes / n, lado: companion.lado, quem })
  }
  tecnicas.sort((x, y) => y.vezes - x.vezes)
  const usosDaVaga = (vaga: string): UsosNaSoma | undefined => somas.get(vaga) ?? usosDosCompanions.get(vaga)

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
    cobertura: coberturaDoBalanco(inventario, opcoes, n, (vaga) => usosDaVaga(vaga)?.usos, (vaga) => usosDaVaga(vaga)?.noContra, (vaga) => usosDaVaga(vaga)?.disparos),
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
  /** Parte das lutas que acabou empatada no teto de rodadas (ninguém derrubou ninguém a tempo). */
  parada: number
  n: number
  lutas: readonly LutaDaMedida[]
}

/** Um botão num eixo da procura: a faixa dele em log (o Escudo, em log da vida que ele soma ou tira). */
interface BotaoNoEixo {
  botao: BotaoDoAjuste
  baixo: number
  alto: number
}

/** Um eixo da procura: os botões ligados na ordem em que entram, e a faixa somada em log. */
interface Eixo {
  botoes: readonly BotaoNoEixo[]
  baixo: number
  alto: number
}

/** Um ponto da procura: a vida (`d`) e a ameaça (`a`) do inimigo, em log; (0, 0) = a ficha de hoje. */
interface Ponto {
  d: number
  a: number
}

/** Um ponto medido: o ajuste arredondado (o que vai para a ficha é o que foi medido) e as lutas dele. */
interface Avaliado extends Ponto {
  ajuste: AjusteDaFicha
  medida: Medida
}

/** As metas que a procura persegue (a de turnos já presa ao teto de rodadas da luta). */
interface Metas {
  turnos: number | null
  vitoria: number | null
}

interface Contexto {
  pedido: PedidoDoAchar
  tentativas: TentativaDoAchar[]
  vida: Eixo
  ameaca: Eixo
  /** A vida somada dos alvos (HP + Escudo): o Escudo vira log por ela. */
  vidaDoAlvo: number
  /** O custo de SP que o botão "Técnicas" já baixou (o SP acaba antes); o resto parte de ×1. */
  base: AjusteDaFicha
  metas: Metas
  /** As medidas já feitas, pela quantidade de lutas e o ajuste: a mesma semente dá as mesmas lutas. */
  medidas: Map<string, Avaliado>
  /** O ponto mais perto das metas em cada quantidade de lutas (40 na procura, 160 no ajuste fino). */
  melhores: Map<number, Avaliado>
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
  const paradas = lutas.filter((luta) => luta.rodada > TETOS_DO_TREINO.rodadas).length
  rodadas.sort((x, y) => x - y)
  return { mediana: medianaSuave(rodadas), q25: quantil(rodadas, 0.25), q75: quantil(rodadas, 0.75), vitoria: vitorias / Math.max(1, n), parada: paradas / Math.max(1, n), n, lutas }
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

/** "HP ×0,62, Escudo −200, Técnicas ×0,41": os botões que a tentativa mexeu (vazio = a ficha de hoje). */
function botoesMexidos(ajuste: AjusteDaFicha): string {
  const partes: string[] = []
  for (const botao of [...BOTOES_DA_VIDA, ...BOTOES_DA_AMEACA]) {
    if (botao === 'escudo') {
      if (ajuste.escudo !== 0) partes.push(`Escudo ${ajuste.escudo > 0 ? '+' : '−'}${Math.abs(Math.round(ajuste.escudo))}`)
    } else if (ajuste[botao] !== 1) partes.push(`${NOME_DO_BOTAO[botao]} ×${virgula(ajuste[botao])}`)
  }
  return partes.join(', ')
}

function textoDaTentativa(numero: number, ajuste: AjusteDaFicha, medida: Medida): string {
  const mexidos = botoesMexidos(ajuste)
  return `Tentativa ${numero}: ${mexidos === '' ? 'a ficha de hoje' : mexidos} dá ${virgula(medida.mediana, 1)} turnos e ${Math.round(medida.vitoria * 100)}% de vitória dos aliados`
}

/** O ajuste arredondado como vai para a ficha: HP com 3 casas, Escudo de 10 em 10, o resto de 0,01 em 0,01. */
function arredondar(ajuste: AjusteDaFicha): AjusteDaFicha {
  return {
    hp: Math.round(ajuste.hp * 1000) / 1000,
    escudo: Math.round(ajuste.escudo / 10) * 10,
    dano: Math.round(ajuste.dano * 100) / 100,
    atributos: Math.round(ajuste.atributos * 100) / 100,
    tecnicas: Math.round(ajuste.tecnicas * 100) / 100,
    custo: Math.round(ajuste.custo * 20) / 20,
  }
}

// ── Os eixos e o ponto ──

/** A faixa do botão em log (de quanto ele multiplica a vida ou a ameaça), sempre com o 0 (a ficha de hoje) dentro. */
function faixaEmLog(botao: BotaoDoAjuste, faixas: { escudo: [number, number]; dano: [number, number]; tecnicas: [number, number]; vida: number }): [number, number] {
  if (botao === 'escudo') {
    if (faixas.vida <= 0) return [0, 0]
    const [tira, soma] = faixas.escudo
    return [Math.log(Math.max(VIDA_MINIMA_DO_ESCUDO, faixas.vida - tira) / faixas.vida), Math.log((faixas.vida + soma) / faixas.vida)]
  }
  const [minimo, maximo] = botao === 'hp' ? DOMINIO_DO_HP : botao === 'dano' ? faixas.dano : botao === 'tecnicas' ? faixas.tecnicas : DOMINIO_DOS_ATRIBUTOS
  return [Math.min(0, Math.log(minimo)), Math.max(0, Math.log(maximo))]
}

function eixoDe(botoes: readonly BotaoDoAjuste[], ligados: Readonly<Record<BotaoDoAjuste, boolean>>, faixa: (botao: BotaoDoAjuste) => [number, number]): Eixo {
  const noEixo: BotaoNoEixo[] = []
  for (const botao of botoes) {
    if (!ligados[botao]) continue
    const [baixo, alto] = faixa(botao)
    if (alto - baixo > 1e-9) noEixo.push({ botao, baixo, alto })
  }
  return { botoes: noEixo, baixo: noEixo.reduce((soma, b) => soma + b.baixo, 0), alto: noEixo.reduce((soma, b) => soma + b.alto, 0) }
}

function prender(valor: number, baixo: number, alto: number): number {
  return Math.min(alto, Math.max(baixo, valor))
}

/** O ajuste do ponto, arredondado: cada eixo enche os botões na ordem (o segundo só depois do limite do primeiro). */
function ajusteDoPonto(ctx: Contexto, ponto: Ponto): AjusteDaFicha {
  const ajuste: AjusteDaFicha = { ...ctx.base }
  for (const [eixo, valor] of [[ctx.vida, ponto.d], [ctx.ameaca, ponto.a]] satisfies [Eixo, number][]) {
    let resto = valor
    for (const { botao, baixo, alto } of eixo.botoes) {
      const parte = prender(resto, baixo, alto)
      resto -= parte
      ajuste[botao] = botao === 'escudo' ? ctx.vidaDoAlvo * (Math.exp(parte) - 1) : Math.exp(parte)
    }
  }
  return arredondar(ajuste)
}

/** O ponto de força `s` (vida + ameaça) e proporção `r` (vida − ameaça); fora da faixa, guarda a força e move o outro eixo. */
function projetar(ctx: Contexto, s: number, r: number): Ponto {
  const { vida, ameaca } = ctx
  let d = (s + r) / 2
  let a = (s - r) / 2
  if (d < vida.baixo || d > vida.alto) {
    d = prender(d, vida.baixo, vida.alto)
    a = s - d
  }
  if (a < ameaca.baixo || a > ameaca.alto) {
    a = prender(a, ameaca.baixo, ameaca.alto)
    d = prender(s - a, vida.baixo, vida.alto)
  }
  return { d, a }
}

/** Quão longe da meta, em "pertos" (até 1 em cada meta perseguida = perto). */
function distancia(ctx: Contexto, medida: Medida, perto: { turnos: number; vitoria: number }): number {
  const { turnos, vitoria } = ctx.metas
  return Math.max(turnos === null ? 0 : Math.abs(medida.mediana - turnos) / perto.turnos, vitoria === null ? 0 : Math.abs(medida.vitoria - vitoria) / perto.vitoria)
}

/** Mais perto das metas; no empate, o que muda menos a ficha. */
function maisPerto(ctx: Contexto, um: Avaliado, outro: Avaliado): boolean {
  const [x, y] = [distancia(ctx, um.medida, ESCALA_DA_DISTANCIA), distancia(ctx, outro.medida, ESCALA_DA_DISTANCIA)]
  return x < y || (x === y && Math.abs(um.d) + Math.abs(um.a) < Math.abs(outro.d) + Math.abs(outro.a))
}

function* avaliar(ctx: Contexto, ponto: Ponto, n: number, meta: 'turnos' | 'vitoria'): PassoDaBusca<Avaliado> {
  const ajuste = ajusteDoPonto(ctx, ponto)
  const chave = `${n}|${JSON.stringify(ajuste)}`
  const guardado = ctx.medidas.get(chave)
  if (guardado !== undefined) return guardado
  const medida = yield* medir(ctx, ajuste, n, ctx.pedido.semente)
  const avaliado: Avaliado = { ...ponto, ajuste, medida }
  ctx.medidas.set(chave, avaliado)
  ctx.tentativas.push({ meta, ajuste, mediana: medida.mediana, vitoria: medida.vitoria, n })
  ctx.fase = textoDaTentativa(ctx.tentativas.length, ajuste, medida)
  ctx.aviso?.(ctx.feitas, ctx.total, ctx.fase)
  const melhor = ctx.melhores.get(n)
  if (melhor === undefined || maisPerto(ctx, avaliado, melhor)) ctx.melhores.set(n, avaliado)
  return avaliado
}

/** Cabe mais uma medida de `n` lutas no teto da procura, deixando `reserva` lutas (as do ajuste fino, na procura grossa)? */
function temFolga(ctx: Contexto, n: number, reserva = 0): boolean {
  return ctx.feitas + n + reserva <= LUTAS_DA_PROCURA_NO_MAXIMO
}

// ── As retas ──

/** Uma reta da procura: o ponto em cada `x`, a faixa de `x`, e se a métrica da meta cresce (+1) ou cai (−1) com `x`. */
interface Reta {
  meta: 'turnos' | 'vitoria'
  alvo: number
  ponto: (x: number) => Ponto
  x0: number
  baixo: number
  alto: number
  sentido: 1 | -1
}

/** Por onde a procura anda: a força (vitória), a proporção (duração) ou um eixo só, quando só ele tem botão ligado. */
type QualReta = 'forca' | 'proporcao' | 'vida' | 'ameaca'

function retaPor(ctx: Contexto, qual: QualReta, meta: 'turnos' | 'vitoria', alvo: number, de: Ponto): Reta {
  const { vida, ameaca } = ctx
  // Mais vida e mais ameaça no inimigo = os aliados vencem menos; a duração cresce com a vida e cai com a ameaça.
  if (qual === 'forca') {
    const r = de.d - de.a
    return { meta, alvo, ponto: (s) => projetar(ctx, s, r), x0: de.d + de.a, baixo: vida.baixo + ameaca.baixo, alto: vida.alto + ameaca.alto, sentido: meta === 'turnos' ? 1 : -1 }
  }
  if (qual === 'proporcao') {
    const s = de.d + de.a
    return { meta, alvo, ponto: (r) => projetar(ctx, s, r), x0: de.d - de.a, baixo: vida.baixo - ameaca.alto, alto: vida.alto - ameaca.baixo, sentido: meta === 'turnos' ? 1 : -1 }
  }
  if (qual === 'vida') return { meta, alvo, ponto: (d) => ({ d, a: de.a }), x0: de.d, baixo: vida.baixo, alto: vida.alto, sentido: meta === 'turnos' ? 1 : -1 }
  return { meta, alvo, ponto: (a) => ({ d: de.d, a }), x0: de.a, baixo: ameaca.baixo, alto: ameaca.alto, sentido: -1 }
}

interface Achado {
  melhor: Avaliado
  /** A reta acabou na borda (todos os botões dela no limite) antes da meta. */
  limite: boolean
  /** O ponto medido na borda, quando a reta chegou nela. */
  borda?: Avaliado
}

/**
 * Leva a métrica de UMA reta à meta: alarga o passo até cercar a meta (a secante escolhe o passo quando a métrica anda;
 * parada, o passo dobra até a borda), depois divide o cerco pela falsa posição com margem. Devolve o ponto mais perto.
 */
function* procurarNaReta(ctx: Contexto, reta: Reta, passos: { tolerancia: number; maximo: number; n: number; inicial: number; reserva: number }): PassoDaBusca<Achado> {
  const { tolerancia, maximo, n, reserva } = passos
  const erro = (avaliado: Avaliado): number => (reta.meta === 'turnos' ? avaliado.medida.mediana : avaliado.medida.vitoria) - reta.alvo
  let x = prender(reta.x0, reta.baixo, reta.alto)
  let atual = yield* avaliar(ctx, reta.ponto(x), n, reta.meta)
  let melhor = atual
  const anotar = (avaliado: Avaliado): void => {
    if (Math.abs(erro(avaliado)) < Math.abs(erro(melhor))) melhor = avaliado
  }
  if (Math.abs(erro(atual)) <= tolerancia) return { melhor, limite: false }
  // A luta parada (empate no teto de rodadas) depois de enfraquecer o inimigo não é "forte demais": os aliados vencem 0%
  // porque ninguém derruba ninguém. Partindo de uma luta que acaba, a vitória baixa com luta parada conta como passar
  // do ponto, e o cerco fica entre as duas (o 1×6 contra Presas de HP ×0,1, 04/12).
  const corrigir = reta.meta === 'vitoria' && erro(atual) < 0 && atual.medida.parada < LUTA_PARADA
  const sinal = (avaliado: Avaliado): number => {
    const e = erro(avaliado)
    return corrigir && e < 0 && avaliado.medida.parada >= LUTA_PARADA ? -e : e
  }
  const rumo = erro(atual) < 0 ? reta.sentido : -reta.sentido
  let passo = passos.inicial
  let gastas = 1
  let cerca: { um: { x: number; e: number }; outro: { x: number; e: number } } | null = null
  while (cerca === null) {
    if (gastas >= maximo || !temFolga(ctx, n, reserva)) return { melhor, limite: false }
    const xNovo = prender(x + rumo * passo, reta.baixo, reta.alto)
    const [antes, depois] = [reta.ponto(x), reta.ponto(xNovo)]
    if (Math.abs(depois.d - antes.d) + Math.abs(depois.a - antes.a) < 1e-6) return { melhor, limite: true, borda: atual }
    const novo = yield* avaliar(ctx, depois, n, reta.meta)
    gastas += 1
    anotar(novo)
    const [eAtual, eNovo] = [sinal(atual), sinal(novo)]
    if (Math.abs(erro(novo)) <= tolerancia) return { melhor, limite: false }
    if (Math.sign(eNovo) !== Math.sign(eAtual)) {
      cerca = { um: { x, e: eAtual }, outro: { x: xNovo, e: eNovo } }
      break
    }
    // A secante diz quanto falta; se a métrica não andou (ou andou ao contrário), o passo dobra.
    const falta = (-eNovo * (xNovo - x)) / (eNovo - eAtual)
    passo = Number.isFinite(falta) && falta * rumo > 0 ? prender(Math.abs(falta) * 1.25, passo * 0.5, passo * 4) : passo * 2
    x = xNovo
    atual = novo
  }
  let { um, outro } = cerca
  while (gastas < maximo && temFolga(ctx, n, reserva) && Math.abs(outro.x - um.x) > LARGURA_MINIMA) {
    const t = prender(um.e / (um.e - outro.e), MARGEM_DA_DIVISAO, 1 - MARGEM_DA_DIVISAO)
    const xMeio = um.x + t * (outro.x - um.x)
    const novo = yield* avaliar(ctx, reta.ponto(xMeio), n, reta.meta)
    gastas += 1
    anotar(novo)
    if (Math.abs(erro(novo)) <= tolerancia) break
    const e = sinal(novo)
    if (Math.sign(e) === Math.sign(um.e)) um = { x: xMeio, e }
    else outro = { x: xMeio, e }
  }
  return { melhor, limite: false }
}

/** Uma reta que a procura persegue: por onde anda, que meta e o alvo dela. */
interface RetaDaProcura {
  qual: QualReta
  meta: 'turnos' | 'vitoria'
  alvo: number
}

/** Que reta persegue cada meta, pelos eixos que têm botão ligado. */
function retasDaProcura(ctx: Contexto): RetaDaProcura[] {
  const { turnos, vitoria } = ctx.metas
  const temVida = ctx.vida.botoes.length > 0
  const temAmeaca = ctx.ameaca.botoes.length > 0
  const retas: RetaDaProcura[] = []
  if (temVida && temAmeaca) {
    if (vitoria !== null) retas.push({ qual: 'forca', meta: 'vitoria', alvo: vitoria })
    if (turnos !== null) retas.push({ qual: 'proporcao', meta: 'turnos', alvo: turnos })
  } else if (temVida || temAmeaca) {
    const qual: QualReta = temVida ? 'vida' : 'ameaca'
    // Um eixo só não acerta as duas metas: a vida persegue a duração, a ameaça a vitória (o aviso diz qual ficou de fora).
    if (turnos !== null && (temVida || vitoria === null)) retas.push({ qual, meta: 'turnos', alvo: turnos })
    else if (vitoria !== null) retas.push({ qual, meta: 'vitoria', alvo: vitoria })
  }
  return retas
}

/** Os botões presos no limite, no rumo que a meta pedia: a vitória precisa da força toda presa; a duração, de um eixo. */
function presosNoLimite(ctx: Contexto, ponto: Ponto, qual: QualReta, meta: 'turnos' | 'vitoria', falta: number): BotaoDoAjuste[] {
  const naBorda = (eixo: Eixo, valor: number, subir: boolean): boolean => eixo.botoes.length > 0 && (subir ? valor >= eixo.alto - 1e-6 : valor <= eixo.baixo + 1e-6)
  // `falta` > 0: a métrica precisa subir. A vitória sobe com o inimigo mais fraco; a duração, com mais vida e menos ameaça.
  const vidaSobe = meta === 'vitoria' ? falta < 0 : falta > 0
  const vida = qual !== 'ameaca' && naBorda(ctx.vida, ponto.d, vidaSobe)
  const ameaca = qual !== 'vida' && naBorda(ctx.ameaca, ponto.a, falta < 0)
  const presos = qual === 'forca' ? (vida && ameaca ? [ctx.vida, ctx.ameaca] : []) : [...(vida ? [ctx.vida] : []), ...(ameaca ? [ctx.ameaca] : [])]
  return presos.flatMap((eixo) => eixo.botoes.map((b) => b.botao))
}

/**
 * O resgate (bloco 19): o ajuste fino ficou fora da régua do pedido e ainda cabem lutas no teto da procura. Mais voltas
 * pelas retas em 160 lutas, do ponto mais perto, com tentativas para cercar a meta e dividir o cerco; para dentro da
 * régua, sem lutas no teto ou quando uma volta não aproximou. O 3×3 com a semente da tela (2026) parava em 14,6 turnos e
 * 67%: o fino cercou a vitória entre 78% e 21% e não tinha tentativa para dividir, com 1.120 lutas sobrando no teto.
 * Dentro da régua nada roda: a procura de quem já chegava fica a mesma, medida a medida.
 */
function* resgatarForaDaRegua(ctx: Contexto, retas: readonly RetaDaProcura[], de: Avaliado): PassoDaBusca<Avaliado> {
  let melhor = de
  while (distancia(ctx, melhor.medida, LONGE_DA_META) > 1 && temFolga(ctx, LUTAS_DO_AJUSTE_FINO)) {
    let ponto: Ponto = melhor
    for (const { qual, meta, alvo } of retas) {
      const achado = yield* procurarNaReta(ctx, retaPor(ctx, qual, meta, alvo, ponto), { tolerancia: PERTO_NO_FINO[meta], maximo: TENTATIVAS_NO_RESGATE, n: LUTAS_DO_AJUSTE_FINO, inicial: PASSO_DO_FINO, reserva: 0 })
      ponto = achado.melhor
    }
    const novo = ctx.melhores.get(LUTAS_DO_AJUSTE_FINO) ?? melhor
    if (novo === melhor) break
    melhor = novo
  }
  return melhor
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
 * cada medida a quem a conduz (`PedidoDeMedida`) e segue com as lutas que voltam. 04/12: a procura grossa (40 lutas)
 * alterna a reta da força (vitória) e a da proporção (duração), o ajuste fino (160 lutas) afina do ponto mais perto, e o
 * que ficou longe diz por quê (o botão no limite, o teto de rodadas ou a métrica que parou de andar).
 */
export function* buscarNumeros(pedido: PedidoDoAchar, aviso?: AvisoDoBalanceador): BuscaDoAchar {
  const alvos = new Set(pedido.alvos)
  const fichasDoAlvo = pedido.lutadores.personagens.filter((personagem) => pedido.lutadores.vagas.some((vaga) => vaga.personagemId === personagem.id && alvos.has(vaga.origem)))
  // A vida de UMA ficha dos alvos (a média): o Escudo do ajuste soma em cada cópia.
  const vidaDoAlvo = fichasDoAlvo.reduce((soma, personagem) => soma + (hpMaximo(personagem, pedido.sistema) ?? 0) + escudoDe(personagem, pedido.sistema), 0) / Math.max(1, fichasDoAlvo.length)
  const escudoDeHoje = fichasDoAlvo.length === 0 ? 0 : Math.min(...fichasDoAlvo.map((personagem) => escudoDe(personagem, pedido.sistema)))
  const primeira = fichasDoAlvo[0]
  // Botão "Técnicas": as lutas saem contadas (o SP dos alvos e os usos de cada técnica).
  const contar = pedido.botoes.tecnicas
  const escalam = fichasDoAlvo.map(tecnicasQueEscalam).reduce((soma, uma) => ({ dano: soma.dano + uma.dano, custo: soma.custo + uma.custo }), { dano: 0, custo: 0 })
  const faixas = {
    escudo: [escudoDeHoje, Math.max(ESCUDO_MINIMO_DO_TETO, vidaDoAlvo * ESCUDO_EM_VIDAS)] satisfies [number, number],
    dano: primeira === undefined ? ([1, 1] satisfies [number, number]) : faixaDoDano(primeira),
    tecnicas: escalam.dano > 0 ? DOMINIO_DAS_TECNICAS : ([1, 1] satisfies [number, number]),
    vida: vidaDoAlvo,
  }
  const faixa = (botao: BotaoDoAjuste): [number, number] => faixaEmLog(botao, faixas)
  const teto = TETOS_DO_TREINO.rodadas
  const { turnos, vitoria } = pedido.meta
  const ctx: Contexto = {
    pedido,
    tentativas: [],
    vida: eixoDe(BOTOES_DA_VIDA, pedido.botoes, faixa),
    ameaca: eixoDe(BOTOES_DA_AMEACA, pedido.botoes, faixa),
    vidaDoAlvo,
    base: { ...AJUSTE_NEUTRO },
    metas: { turnos: turnos === null ? null : Math.min(turnos, teto), vitoria },
    medidas: new Map(),
    melhores: new Map(),
    feitas: 0,
    total: LUTAS_POR_TENTATIVA * 20 + LUTAS_DO_AJUSTE_FINO * 3 + LUTAS_DA_CONFERENCIA,
    aviso,
    fase: 'Medindo a luta de agora',
  }
  const hojeMedida = yield* medir(ctx, AJUSTE_NEUTRO, LUTAS_POR_TENTATIVA, pedido.semente, contar)
  const avisos: AvisoDoAchar[] = []
  if (turnos !== null && turnos > teto) avisos.push({ tipo: 'tetoDaLuta', rodadas: teto })
  if (pedido.botoes.tecnicas && escalam.dano === 0) avisos.push({ tipo: 'semTecnicas' })
  const spAcaba = pedido.botoes.tecnicas && escalam.custo > 0 ? custoQueDura(hojeMedida) : null
  if (spAcaba !== null) {
    ctx.base = { ...ctx.base, custo: spAcaba.custo }
    avisos.push({ tipo: 'spAcaba', rodada: Math.round(spAcaba.rodada * 10) / 10, mediana: Math.round(hojeMedida.mediana * 10) / 10, custo: spAcaba.custo })
  }
  const retas = retasDaProcura(ctx)
  const metasDaProcura = new Set(retas.map((reta) => reta.meta))
  if (retas.length > 0 && vitoria !== null && !metasDaProcura.has('vitoria') && turnos !== null) avisos.push({ tipo: 'semAmeaca' })
  if (retas.length > 0 && turnos !== null && !metasDaProcura.has('turnos') && vitoria !== null) avisos.push({ tipo: 'semVida' })
  // A distância de cada ponto só conta as metas que a procura persegue.
  ctx.metas = { turnos: metasDaProcura.has('turnos') ? ctx.metas.turnos : null, vitoria: metasDaProcura.has('vitoria') ? ctx.metas.vitoria : null }

  // A luta de hoje é a primeira tentativa (sem o custo novo, ela é o ponto (0, 0) da procura).
  const hoje: Avaliado = { d: 0, a: 0, ajuste: { ...AJUSTE_NEUTRO }, medida: hojeMedida }
  ctx.tentativas.push({ meta: retas[0]?.meta ?? 'turnos', ajuste: hoje.ajuste, mediana: hojeMedida.mediana, vitoria: hojeMedida.vitoria, n: LUTAS_POR_TENTATIVA })
  if (spAcaba === null) {
    ctx.medidas.set(`${LUTAS_POR_TENTATIVA}|${JSON.stringify(arredondar(hoje.ajuste))}`, hoje)
    ctx.melhores.set(LUTAS_POR_TENTATIVA, hoje)
  }

  if (retas.length === 0 && (turnos !== null || vitoria !== null) && !avisos.some((um) => um.tipo === 'semTecnicas')) avisos.push({ tipo: 'semBotao' })

  // A procura grossa: as retas em voltas, cada uma partindo do ponto mais perto da anterior; o ajuste fino fica reservado.
  const reserva = LUTAS_DO_AJUSTE_FINO * TENTATIVAS_NO_FINO
  let atual: Ponto = { d: 0, a: 0 }
  const bordas = new Map<QualReta, Avaliado>()
  for (let volta = 0; volta < VOLTAS_DA_PROCURA && retas.length > 0; volta += 1) {
    let todasNaBorda = true
    for (const { qual, meta, alvo } of retas) {
      const achado = yield* procurarNaReta(ctx, retaPor(ctx, qual, meta, alvo, atual), { tolerancia: PERTO_NA_PROCURA[meta], maximo: TENTATIVAS_POR_RETA, n: LUTAS_POR_TENTATIVA, inicial: PASSO_INICIAL, reserva })
      atual = achado.melhor
      if (achado.borda !== undefined) bordas.set(qual, achado.borda)
      if (!achado.limite) todasNaBorda = false
    }
    const grosso = ctx.melhores.get(LUTAS_POR_TENTATIVA)
    if (todasNaBorda || !temFolga(ctx, LUTAS_POR_TENTATIVA, reserva) || (grosso !== undefined && distancia(ctx, grosso.medida, PERTO_NA_PROCURA) <= 1)) break
  }

  // O ajuste fino: o ponto mais perto em 160 lutas; longe ainda, mais uma volta curta pelas retas.
  const grosso = ctx.melhores.get(LUTAS_POR_TENTATIVA) ?? hoje
  let final: Avaliado = grosso
  if (retas.length > 0) {
    ctx.fase = 'Afinando com mais lutas'
    const fino = yield* avaliar(ctx, grosso, LUTAS_DO_AJUSTE_FINO, retas[0].meta)
    if (distancia(ctx, fino.medida, PERTO_NO_FINO) > 1) {
      let ponto: Ponto = fino
      for (const { qual, meta, alvo } of retas) {
        const achado = yield* procurarNaReta(ctx, retaPor(ctx, qual, meta, alvo, ponto), { tolerancia: PERTO_NO_FINO[meta], maximo: TENTATIVAS_NO_FINO, n: LUTAS_DO_AJUSTE_FINO, inicial: PASSO_DO_FINO, reserva: 0 })
        ponto = achado.melhor
      }
    }
    final = ctx.melhores.get(LUTAS_DO_AJUSTE_FINO) ?? fino
    ctx.fase = 'Procurando mais perto da meta'
    final = yield* resgatarForaDaRegua(ctx, retas, final)
  }

  // A métrica parada até a borda (o golpe de 800 derruba igual com o Dano a ×0,5): a borda empata com o ponto de hoje e
  // vira a proposta, para a tela mostrar até onde o botão foi e dizer que no limite ainda não chega (antes: os números de
  // hoje e nenhum porquê).
  for (const { qual, meta, alvo } of retas) {
    const borda = bordas.get(qual)
    const chegou = meta === 'turnos' ? final.medida.mediana : final.medida.vitoria
    if (borda === undefined || Math.abs(chegou - alvo) <= LONGE_DA_META[meta]) continue
    if (presosNoLimite(ctx, final, qual, meta, alvo - chegou).length > 0) continue
    const naBorda = meta === 'turnos' ? borda.medida.mediana : borda.medida.vitoria
    // "Empata" dentro do ruído de 40 lutas (0% na borda contra 0,6% em 160 lutas no ponto de hoje).
    const parada = Math.abs(naBorda - chegou) <= PERTO_NA_PROCURA[meta]
    if (parada && presosNoLimite(ctx, borda, qual, meta, alvo - naBorda).length > 0 && distancia(ctx, borda.medida, PERTO_NA_PROCURA) <= distancia(ctx, final.medida, PERTO_NA_PROCURA) + 1) final = borda
  }

  // Longe da meta: por quê. O botão preso no limite; sem botão no limite, a métrica que parou de andar.
  for (const { qual, meta, alvo } of retas) {
    const chegou = meta === 'turnos' ? final.medida.mediana : final.medida.vitoria
    if (Math.abs(chegou - alvo) <= LONGE_DA_META[meta]) continue
    const presos = presosNoLimite(ctx, final, qual, meta, alvo - chegou)
    for (const botao of presos) avisos.push(meta === 'turnos' ? { tipo: 'limiteTurnos', botao } : { tipo: 'limiteVitoria', botao })
    if (presos.length === 0 && !(meta === 'turnos' && turnos !== null && turnos > teto)) avisos.push({ tipo: 'longe', meta, chegou: Math.round(chegou * 100) / 100 })
  }

  ctx.fase = `Conferindo com ${LUTAS_DA_CONFERENCIA} lutas novas`
  const sementeNova = sementeDaLuta(pedido.semente ^ MISTURA_DA_CONFERENCIA, 0)
  const conferida = yield* medir(ctx, final.ajuste, LUTAS_DA_CONFERENCIA, sementeNova, contar)
  const [vitoriaMin, vitoriaMax] = wilson(conferida.vitoria, conferida.n)
  const { mediana, q25, q75, vitoria: vitoriaConferida, n } = conferida
  return {
    ajuste: final.ajuste,
    tentativas: ctx.tentativas,
    hoje: { mediana: hojeMedida.mediana, vitoria: hojeMedida.vitoria },
    conferencia: { n, mediana, q25, q75, vitoria: vitoriaConferida, vitoriaMin, vitoriaMax },
    avisos,
    usosDasTecnicas: usosPorLuta(conferida),
    ...(contar ? { danoDasTecnicas: usosPorLuta(conferida, 'danoPorUso') } : {}),
  }
}
