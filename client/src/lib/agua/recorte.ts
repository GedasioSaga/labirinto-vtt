import type { Agua, Prop, RecorteDaAgua, RegionPoint } from '../../types/map'
import { type CorteDoRio, corteDoRio, corteGuardado } from './comporta'
import { larguraDoRio } from './dados'
import { aguaNoInstante, enchenteParaJogador, origemDaEnchente } from './enchente'
import { curvaGuardada, noFioDaAgua as arred } from './forma'
import { areiaParaJogador } from './entorno'
import type { AguaMudada, AguasVelhas } from '../nevoa/aguaLembrada'
import { idOpaco } from '../nevoa/idOpaco'
import { numeroDaCelula } from './celulasDoRecorte'
import { vivaDa } from './viva'
import { type PorProva, recorteDaArea, recorteDasVersoes, type VersaoDoMar } from './recorteDaArea'
import { type Conhecido, talvezConhecido } from '../conhecidoPorCaixa'

/**
 * ÁGUA NO RECORTE DO JOGADOR (pedido de 12/11/2026, `PROPOSTA.md` peça 5): a
 * água cortada ao que ele conhece, no molde do `floorInCells` do Chão. A forma
 * de verdade nunca sai: os `pontos` vão vazios e vão só
 *
 * - no lago e no mar, as células conhecidas com água e os trechos da margem
 *   que ele conhece. O campo do jogador (`campo.ts`) só conta essa margem:
 *   a beira que ele não viu não ganha raso, praia nem espuma, então nada
 *   entrega onde está a terra;
 * - no rio, os trechos do traço perto do que ele conhece, com uma folga para a
 *   ponta redonda do trecho cair fora do conhecido (a tela corta pela máscara
 *   do conhecido). A largura do rio vai junto: a outra margem, se estiver na
 *   névoa, sai pela largura (risco (b) da proposta, aceito: com rio de até 6
 *   casas e visão de 6, as duas margens quase sempre aparecem juntas).
 *
 * Água secreta (`secret`) nunca sai; quem chama tira também a da camada que o
 * jogador não vê.
 */

/**
 * O ESCONDIDO GUARDADO (M05 da 0.5.62): a cada passo da ficha o recorte
 * perguntava `escondido` (teto fechado, cômodo não visto, zona oculta) de cada
 * ponto do rio e do lago, várias vezes o mesmo ponto (a folga do rio olha os
 * vizinhos de cada ponto conhecido), e a resposta só muda quando muda o lugar
 * escondido, não quando a ficha anda. Cada água guarda a resposta por ponto de
 * prova (o índice dele na curva) para a `chave` do lugar escondido que quem
 * chama monta (`chaveDoEscondido`); sem chave, a resposta vale só nesta
 * chamada. A conta é a mesma: só deixa de ser refeita.
 */
const CHAVES_POR_AGUA = 8

interface EscondidoGuardado {
  chave: string
  porProva: Map<number, boolean>
  /** `moraEm` com o `mora` desta chave (quem chama põe na chave o que muda a sala secreta). */
  mora?: boolean
}

const escondidosDaCurva = new WeakMap<readonly number[], EscondidoGuardado[]>()

function guardadoDaCurva(xy: readonly number[], chave: string): EscondidoGuardado {
  let lista = escondidosDaCurva.get(xy)
  if (lista === undefined) {
    lista = []
    escondidosDaCurva.set(xy, lista)
  }
  const ja = lista.find((g) => g.chave === chave)
  if (ja !== undefined) return ja
  const novo: EscondidoGuardado = { chave, porProva: new Map() }
  lista.push(novo)
  // Uma chave por jogador e por estado do lugar escondido: as mais velhas saem.
  if (lista.length > CHAVES_POR_AGUA) lista.shift()
  return novo
}

function lembrar(porProva: Map<number, boolean>, escondido: (p: RegionPoint) => boolean): PorProva {
  return (indice, p) => {
    const ja = porProva.get(indice)
    if (ja !== undefined) return ja
    const agora = escondido(p)
    porProva.set(indice, agora)
    return agora
  }
}

const idsDasReferencias = new WeakMap<object, number>()
let proximoIdDeReferencia = 1

/**
 * A chave do lugar escondido para `aguasParaJogador`: o texto e o número entram
 * como estão; o objeto, pela identidade (o mapa é imutável: sala, parede ou
 * zona editada é objeto novo, e a chave muda).
 */
export function chaveDoEscondido(partes: readonly (object | string | number)[]): string {
  return partes
    .map((parte) => {
      if (typeof parte !== 'object') return String(parte)
      let id = idsDasReferencias.get(parte)
      if (id === undefined) {
        id = proximoIdDeReferencia
        proximoIdDeReferencia += 1
        idsDasReferencias.set(parte, id)
      }
      return `#${id}`
    })
    .join('|')
}

/** O meio e as duas margens de cada ponto do rio, nesta ordem: os índices de prova 3i, 3i + 1 e 3i + 2. */
const LADOS_DO_RIO = [0, 1, -1] as const

function recorteDoRio(xy: readonly number[], meia: number, grid: number, livre: PorProva, escondido: PorProva, corte: CorteDoRio | null, anel: boolean): RecorteDaAgua | null {
  const n = xy.length / 2
  if (n < 2) return null
  const s: number[] = [0]
  for (let i = 1; i < n; i += 1) s.push(s[i - 1] + Math.hypot(xy[i * 2] - xy[i * 2 - 2], xy[i * 2 + 1] - xy[i * 2 - 1]))
  const conhecido: boolean[] = []
  for (let i = 0; i < n; i += 1) {
    const a = Math.max(0, i - 1)
    const b = Math.min(n - 1, i + 1)
    const dx = xy[b * 2] - xy[a * 2]
    const dy = xy[b * 2 + 1] - xy[a * 2 + 1]
    const l = Math.hypot(dx, dy) || 1
    const nx = -dy / l
    const ny = dx / l
    const x = xy[i * 2]
    const y = xy[i * 2 + 1]
    // Conhecido pelo meio ou por uma das margens, mas o meio nunca em lugar escondido dele.
    conhecido.push(!escondido(i * 3, { x, y }) && LADOS_DO_RIO.some((k, lado) => livre(i * 3 + lado, { x: x + nx * meia * k, y: y + ny * meia * k })))
  }
  // A folga: a ponta redonda do trecho e a margem de fora (1,3 casa) caem além do conhecido.
  // Nunca para dentro da sala escondida ou da zona oculta: o ponto de lá diria que o rio entra nela.
  const folga = meia + grid * 1.4
  const marcado = conhecido.slice()
  const deFora = (j: number): boolean => !escondido(j * 3, { x: xy[j * 2], y: xy[j * 2 + 1] })
  for (let i = 0; i < n; i += 1) {
    if (!conhecido[i]) continue
    for (let j = i - 1; j >= 0 && s[i] - s[j] <= folga && deFora(j); j -= 1) marcado[j] = true
    for (let j = i + 1; j < n && s[j] - s[i] <= folga && deFora(j); j += 1) marcado[j] = true
  }
  // A FASE da correnteza (`s0` do trecho) mede o rio só pelo que não está escondido: o pedaço escondido entra
  // pela reta entre as pontas de fora dele. Medido pela curva, trocar só o miolo escondido mudava a correnteza
  // visível rio abaixo (F-N05 da 0.5.62). Sem nada escondido, a fase é a própria `s`.
  const fase: number[] = [0]
  let ultimoDeFora = deFora(0) ? 0 : -1
  for (let i = 1; i < n; i += 1) {
    if (!deFora(i)) {
      fase.push(fase[i - 1])
      continue
    }
    const k = ultimoDeFora
    ultimoDeFora = i
    if (k < 0) {
      fase.push(0)
      continue
    }
    // Depois de um ponto de fora, a curva; saindo do escondido, a reta desde o último ponto de fora.
    fase.push(fase[k] + (k === i - 1 ? s[i] - s[k] : Math.hypot(xy[i * 2] - xy[k * 2], xy[i * 2 + 1] - xy[k * 2 + 1])))
  }
  const trechos: { s0: number; pontos: number[] }[] = []
  let atual: { s0: number; pontos: number[] } | null = null
  for (let i = 0; i < n; i += 1) {
    if (marcado[i]) {
      atual ??= { s0: arred(fase[i]), pontos: [] }
      atual.pontos.push(arred(xy[i * 2]), arred(xy[i * 2 + 1]))
    } else if (atual !== null) {
      if (atual.pontos.length >= 4) trechos.push(atual)
      atual = null
    }
  }
  if (atual !== null && atual.pontos.length >= 4) trechos.push(atual)
  if (trechos.length === 0) return null
  const seco = corte === null ? undefined : secoNoRecorte(corte, marcado, fase, anel)
  return seco === undefined ? { celula: grid, trechos } : { celula: grid, trechos, seco }
}

/**
 * O RIO SECO PELA COMPORTA no recorte (14/12/2026, `lib/agua/comporta.ts`), na medida da fase (`s0`). O corte à vista
 * dele (as duas pontas do vão no que ele recebe) vai no lugar exato; senão, vai o começo do primeiro pedaço que
 * ele conhece rio abaixo (no anel, dando a volta): o rio seco é o mundo, mas onde fica a comporta que ele não
 * vê, não. Nenhum pedaço conhecido seco: nada vai.
 */
function secoNoRecorte(corte: CorteDoRio, marcado: readonly boolean[], fase: readonly number[], anel: boolean): RecorteDaAgua['seco'] {
  const n = marcado.length
  const i0 = Math.min(n - 1, Math.max(0, Math.floor(corte.indice)))
  const i1 = Math.min(n - 1, i0 + 1)
  if (marcado[i0] && marcado[i1]) return { desde: arred(fase[i0] + (fase[i1] - fase[i0]) * (corte.indice - i0)), segundos: corte.segundos }
  for (let k = 1; k <= n; k += 1) {
    if (i0 + k >= n && !anel) break
    const j = (i0 + k) % n
    if (marcado[j]) return { desde: arred(fase[j]), segundos: corte.segundos }
  }
  return undefined
}

/**
 * A maioria dos pontos da curva cai em `lugar`: a água MORA lá. A que entra por um lado e sai por outro só PASSA, por mais que tenha lá
 * dentro. A ponta de menos de uma casa para fora não conta: o lago que enche a sala e encosta nas paredes mora nela. A água que barra usa a
 * mesma conta (`aguaEscondidaDosJogadores`).
 */
export function moraEm(agua: Agua, grid: number, lugar: (p: RegionPoint) => boolean): boolean {
  const xy = curvaGuardada(agua, grid)
  const total = Math.floor(xy.length / 2)
  if (total === 0) return false
  const noLugar = (i: number): boolean => lugar({ x: xy[i * 2], y: xy[i * 2 + 1] })
  /** O comprimento de cada trecho de fora. */
  const fora: number[] = []
  let [antes, dentro] = [true, 0]
  for (let i = 0; i < total; i += 1) {
    const agora = noLugar(i)
    if (agora) dentro += 1
    else if (antes) fora.push(0)
    else fora[fora.length - 1] += Math.hypot(xy[i * 2] - xy[i * 2 - 2], xy[i * 2 + 1] - xy[i * 2 - 1])
    antes = agora
  }
  // Na curva fechada, o último trecho de fora e o primeiro são um só.
  if ((agua.tipo !== 'rio' || agua.anel === true) && !antes && fora.length > 1 && !noLugar(0)) fora[0] += fora.pop() ?? 0
  return dentro * 2 > total && fora.filter((px) => px >= grid).length < 2
}

/**
 * A água como o jogador a recebe, ou `null` (secreta, ou nada dela no que ele
 * conhece). `conhece`: o ponto é dele (visto, explorado); `escondido`: sala
 * escondida dele ou zona oculta. `mora`: o lugar que não esconde o que só PASSA
 * por ele, mas esconde a água que mora nele (a maioria da curva lá): a sala
 * secreta fechada, que para o jogador é chão aberto (F-N04 da 0.5.62).
 * `chave`: o estado do lugar escondido e da sala secreta (`chaveDoEscondido`);
 * com ela, `escondido` de cada ponto e `mora` ficam lembrados de um passo a
 * outro. Quem a passa garante que, com a mesma chave, os dois respondem igual.
 */
export function aguaParaJogador(
  agua: Agua,
  grid: number,
  conhece: Conhecido,
  escondido: (p: RegionPoint) => boolean,
  mora: (p: RegionPoint) => boolean = () => false,
  chave?: string,
  props?: readonly Prop[],
  agora: number = Date.now(),
  /** Onde vale cada versão desta água, quando ela só conhece um pedaço de cada (`lib/nevoa/aguaLembrada.ts`). A primeira é `agua`. */
  versoes?: readonly VersaoVista[],
): Agua | null {
  if (agua.secret === true || grid <= 0) return null
  // A SALA QUE INUNDA (6a, `enchente.ts`): vai o nível e quanto falta, nunca a sala; a origem, só se ele conhece a
  // casa dela. A água seca e parada não sai: contaria que a sala vai encher.
  const origem = agua.enchente === undefined ? null : origemDaEnchente(agua)
  const enchente = agua.enchente === undefined || origem === null ? null : enchenteParaJogador(agua.enchente, origem, conhece(origem) && !escondido(origem), agora)
  if (agua.enchente !== undefined && enchente === null) return null
  const noInstante = aguaNoInstante(agua, agora)
  const xy = curvaGuardada(agua, grid)
  const guardado = chave === undefined ? null : guardadoDaCurva(xy, chave)
  const escondidoEm = lembrar(guardado === null ? new Map() : guardado.porProva, escondido)
  const vale = versoes?.[0]?.vale
  const livre = (indice: number, p: RegionPoint): boolean => (vale === undefined || vale(p)) && !escondidoEm(indice, p) && conhece(p)
  const moraNele = guardado === null ? moraEm(agua, grid, mora) : (guardado.mora ??= moraEm(agua, grid, mora))
  if (moraNele) return null
  const talvez = (caixa: Parameters<typeof talvezConhecido>[1]): boolean => talvezConhecido(conhece, caixa)
  const livreEm = (mar: Agua): PorProva => {
    const escondidoNele = lembrar(chave === undefined ? new Map() : guardadoDaCurva(curvaGuardada(mar, grid), chave).porProva, escondido)
    return (indice, p) => !escondidoNele(indice, p) && conhece(p)
  }
  const daArea = (): RecorteDaAgua | null =>
    versoes === undefined || versoes.length < 2 ? recorteDaArea(agua, grid, livre, talvez) : recorteDasVersoes(versoes.map((v): VersaoDoMar => ({ ...v, livre: livreEm(v.agua) })), grid, talvez)
  // O corte das comportas sai do mapa inteiro (a comporta secreta também seca o rio); a comporta, não.
  const recorte = agua.tipo === 'rio' ? recorteDoRio(xy, (larguraDoRio(agua) * grid) / 2, grid, livre, escondidoEm, versoes === undefined ? corteDoRio(agua, props, grid) : corteGuardado(agua), agua.anel === true) : daArea()
  if (recorte === null) return null
  // Sem nome (é do mestre) e sem a forma: só o que o desenho precisa.
  const saida: Agua = { id: agua.id, tipo: agua.tipo, pontos: [], cor: agua.cor, recorte: enchente === null ? recorte : { ...recorte, enchente } }
  if (agua.tipo === 'rio') saida.largura = larguraDoRio(agua)
  if (noInstante.barra === true) saida.barra = true
  // LAVA: o jogador vê a lava como lava (e a recusa do passo diz "A lava barra a passagem").
  if (agua.liquido === 'lava') saida.liquido = 'lava'
  if (agua.velocidade !== undefined) saida.velocidade = agua.velocidade
  if (agua.ondas !== undefined) saida.ondas = agua.ondas
  if (agua.espuma !== undefined) saida.espuma = agua.espuma
  // A MARGEM MOLHADA e o BRILHO DA LAVA: os números; onde eles caem a página dela conta pelo pedaço que recebeu.
  if (agua.margemMolhada !== undefined) saida.margemMolhada = agua.margemMolhada
  if (agua.liquido === 'lava' && agua.brilhoDaLava !== undefined) saida.brilhoDaLava = agua.brilhoDaLava
  // A ÁGUA VIVA: só a cara, os mesmos quatro números do mestre.
  Object.assign(saida, vivaDa(agua))
  // NÍVEL, MARGEM, PARADA E ANEL (08/12/2026): não são segredo, o jogador vê a água coberta ou baixa. A alavanca
  // ligada a ela (`Pin.aguaLigada`) mora no pino e nunca vem por aqui.
  if (noInstante.nivel === 'alta') saida.nivel = 'alta'
  if (agua.tipo === 'rio' && agua.beira === 'pedra') saida.beira = 'pedra'
  // O RIO DA CAVERNA QUE CAI: ele cai em toda caverna com degrau, e a queda só existe onde a caverna que ela conhece mostra o degrau (`quedasDaCena.ts`).
  if (agua.tipo === 'rio' && agua.cai === true) saida.cai = true
  if (agua.tipo === 'lago' && agua.parada === true) saida.parada = true
  if (agua.tipo === 'rio' && agua.anel === true) saida.anel = true
  // A areia tirada pelo pincel não é segredo: vai o pedaço dos traços que alcança a beira que ele conhece. A lava não tem areia.
  // A areia pintada em qualquer lugar (`Agua.bancos`) vai no recorte, só o pedaço que ele conhece (`recorteDaArea.ts`).
  const areia = agua.tipo === 'rio' || agua.liquido === 'lava' ? undefined : areiaParaJogador(agua.areia, recorte.margens ?? [], grid)
  if (areia !== undefined) saida.areia = areia
  if (agua.doFundo === true) saida.doFundo = true
  if (agua.piso !== undefined) saida.piso = agua.piso
  return saida
}

/** Uma versão da água, e as casas em que é ela que a jogadora conhece. */
interface VersaoVista {
  readonly agua: Agua
  readonly vale: (p: RegionPoint) => boolean
}

/** Tudo o que se vê da água menos a forma: as versões com a mesma cara se juntam numa só. */
const caraDe = ({ pontos: _pontos, ilhas: _ilhas, bancos: _bancos, nome: _nome, reto: _reto, ...cara }: Agua): string => JSON.stringify(cara)

/**
 * A água que o mestre mudou sem ela ver: a de antes no que ela lembra, e a de agora só nas casas que ela viu depois. Enquanto ela não
 * viu nenhuma, é uma água só, com o id de sempre. A outra versão, ao lado, leva um id que não conta de quem é.
 */
function comoElaLembra(id: string, { antes, vistas }: AguaMudada, cortar: AguasVelhas['cortar'], grid: number, mora: ((p: RegionPoint) => boolean) | undefined, recorta: (agua: Agua, versoes?: readonly VersaoVista[]) => Agua | null): (Agua | null)[] {
  const naCasa = ({ x, y }: RegionPoint): Agua | null => {
    const vista = vistas.get(numeroDaCelula(Math.floor(x / grid), Math.floor(y / grid)))
    return vista === undefined ? antes : vista
  }
  const grupos = new Map<string, VersaoVista[]>()
  // A mais nova primeiro: é ela que fica com o id.
  for (const versao of new Set([...[...vistas.values()].reverse(), antes])) {
    const agua = versao === null ? null : cortar(versao)
    if (agua === null || (mora !== undefined && moraEm(agua, grid, mora))) continue
    const cara = agua.tipo === 'rio' ? `rio ${grupos.size}` : caraDe(agua)
    grupos.set(cara, [...(grupos.get(cara) ?? []), { agua, vale: vistas.size === 0 ? () => true : (p) => naCasa(p) === versao }])
  }
  const saida = [...grupos.values()].map((versoes) => recorta(versoes[0].agua, versoes)).filter((agua) => agua !== null)
  return saida.map((agua, i) => (i === 0 ? agua : { ...agua, id: idOpaco(`${id}|agua|${i}`) }))
}

/** As águas do recorte do jogador; `undefined` = nenhuma (o campo não vai). */
export function aguasParaJogador(
  aguas: readonly Agua[] | undefined,
  grid: number,
  conhece: Conhecido,
  escondido: (p: RegionPoint) => boolean,
  mora?: (p: RegionPoint) => boolean,
  chave?: string,
  /** Os objetos do mapa inteiro: as comportas fechadas secam o rio (`lib/agua/comporta.ts`). */
  props?: readonly Prop[],
  /** O relógio de parede (ms): o nível da SALA QUE INUNDA de agora. */
  agora: number = Date.now(),
  velhas?: AguasVelhas,
): Agua[] | undefined {
  if (velhas === undefined && (aguas === undefined || aguas.length === 0)) return undefined
  const comoEh = (a: Agua, versoes?: readonly VersaoVista[]): Agua | null => aguaParaJogador(a, grid, conhece, escondido, mora, chave, props, agora, versoes)
  const deAgora = new Map(aguas?.map((a) => [a.id, a]))
  const daOrdem = (id: string): (Agua | null)[] => {
    const [mudada, a] = [velhas?.mudadas.get(id), deAgora.get(id)]
    if (velhas !== undefined && mudada !== undefined) return comoElaLembra(id, mudada, velhas.cortar, grid, mora, comoEh)
    return a === undefined ? [] : [comoEh(a)]
  }
  const saida = (velhas === undefined ? (aguas ?? []).map((a) => comoEh(a)) : velhas.ordem.flatMap(daOrdem)).filter((a): a is Agua => a !== null)
  return saida.length > 0 ? saida : undefined
}
