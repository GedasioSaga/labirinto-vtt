import type { CartaoDaFicha, Personagem } from '../personagem'
import { ALVO_DO_DANO, combateVazio, type BonusDaBatalha, type CombateDoPersonagem, type ParteDoBonus, type SoEmDoBonus, type SubidaNaRodada } from './combate'
import type { TurnosDaCena } from './turnos'
import { mesmaReferencia } from './requisitos/contexto'
import { fraseDoValeEm } from './requisitos/frases'
import { lerAcumulador } from './requisitos/ler'
import { PREFIXO_DA_PERGUNTA_DA_SUBIDA, RESPOSTA_SIM, type AcumuladorDaFicha, type GanhoDoAcumulador, type MarcoDoAcumulador, type PerguntaDaSubida, type Referencia, type SubidaDoAcumulador, type ValeEmDoAcumulador } from './requisitos/modelo'
import type { OpcaoDaPergunta, PerguntaNaHora, RespostasDoPedido } from './perguntaNaHora'
import { golpeVale, type FatosDoGolpe } from './valeEm'

/**
 * REQUISITOS, fases B3 e C: o NÍVEL de cada acumulador genérico na batalha (Polaridade, Fúria, Cargas).
 * A definição mora no cartão (`CartaoDaFicha.acumulador`, lida por `lerAcumulador`); o nível de
 * agora mora no combate (`CombateDoPersonagem.acumuladores`, id → nível) e volta no Desfazer pela
 * parte "combate" da linha, por delta (`combateSemALinha`).
 *
 * Aqui: ler as definições da ficha, ler e mudar o nível (de 0 ao máximo), as regras de subir e de
 * cair por evento (acerta, apanha, usa a técnica, derruba, esquiva, gasta a reação, gasta SP, começo
 * da vez), a queda por rodada sem uso (na virada), o gasto do requisito A4 e o ganho de cada nível
 * (o dano a mais e o atributo a mais, como parte do bônus da batalha). O fim da batalha zera sozinho:
 * o nível mora no combate, que a batalha nova começa vazio.
 *
 * Puro: sem store, sem rede, sem Pixi.
 */

/**
 * O que aconteceu com a ficha, para as regras de subir e de cair. Kit magnético (E2): os eventos de golpe levam os
 * fatos do golpe (`golpe`), que o "só em" da regra confere; sem eles (o dano sem golpe, como o Queimando) o filtro não passa.
 */
export type EventoDoAcumulador =
  | { quando: 'acerta'; golpe?: FatosDoGolpe }
  /** `soComFiltro`: o "apanha" do golpe que bateu (o rastro manda à parte do dano): só as regras com "só em" sobem, e nada cai. */
  | { quando: 'apanha'; golpe?: FatosDoGolpe; soComFiltro?: true }
  | { quando: 'usaTecnica'; tecnica: Referencia }
  /** Fase ED4: o golpe da técnica acertou alguém (o "+N se acertar"); uma vez por golpe. */
  | { quando: 'acertaComTecnica'; tecnica: Referencia; golpe?: FatosDoGolpe }
  | { quando: 'derruba'; golpe?: FatosDoGolpe }
  | { quando: 'esquiva'; golpe?: FatosDoGolpe }
  | { quando: 'gastaReacao' }
  | { quando: 'comecoDaVez' }
  /** `sp`: quanto SP saiu agora (a regra sobe `quanto` a cada `cada` SP inteiros). */
  | { quando: 'gastaSp'; sp: number }

/** As definições de acumulador nos cartões da ficha (abas e subcartões), uma por id (a primeira vale). Torta = de fora. */
export function acumuladoresDoPersonagem(personagem: Pick<Personagem, 'abas'>): AcumuladorDaFicha[] {
  return acumuladoresComODono(personagem).map((item) => item.acumulador)
}

/** Os acumuladores da ficha com o cartão que define cada um (o dono, para o "Vale em: só a técnica dona"). O primeiro de cada id. */
export function acumuladoresComODono(personagem: Pick<Personagem, 'abas'>): { acumulador: AcumuladorDaFicha; dono: Referencia }[] {
  const achados = new Map<string, { acumulador: AcumuladorDaFicha; dono: Referencia }>()
  const ler = (cartao: CartaoDaFicha): void => {
    if (cartao.acumulador !== undefined) {
      const lido = lerAcumulador(cartao.acumulador).acumulador
      if (lido !== null && !achados.has(lido.id)) achados.set(lido.id, { acumulador: lido, dono: { id: cartao.id, nome: cartao.nome } })
    }
    cartao.subcartoes.forEach(ler)
  }
  for (const cartoes of Object.values(personagem.abas)) cartoes.forEach(ler)
  return [...achados.values()]
}

/** O "Vale em" na forma do bônus (`ParteDoBonus.soEm`): todo golpe = nada. "Só a técnica dona" = o cartão do medidor. */
function soEmDoValeEm(valeEm: ValeEmDoAcumulador | undefined, dono: Referencia | undefined): SoEmDoBonus | undefined {
  if (valeEm === undefined || (valeEm.em === 'todo' && valeEm.etiqueta === undefined)) return undefined
  if (valeEm.em !== 'dona') return valeEm
  // Sem o dono conhecido (quem chama sem `donos`), não soma em golpe nenhum: nunca em todos por engano.
  const { em: _dona, ...etiqueta } = valeEm
  return { ...etiqueta, em: 'tecnicas', tecnicas: dono === undefined ? [] : [dono] }
}

/**
 * REQUISITOS C: o acumulador que o "Carregar" sobe (a regra "sobe ao gastar a reação"; a Polaridade do
 * Vagn no motor genérico), com o cartão que o define (o pedido `contador` o aponta por ele). O
 * primeiro da ficha; nenhum = `null`.
 */
export function acumuladorQueCarrega(personagem: Pick<Personagem, 'abas'>): { cartao: CartaoDaFicha; acumulador: AcumuladorDaFicha } | null {
  const achar = (cartao: CartaoDaFicha): { cartao: CartaoDaFicha; acumulador: AcumuladorDaFicha } | null => {
    const lido = cartao.acumulador === undefined ? null : lerAcumulador(cartao.acumulador).acumulador
    if (lido !== null && lido.sobe.some((regra) => regra.quando === 'gastaReacao')) return { cartao, acumulador: lido }
    for (const sub of cartao.subcartoes) {
      const doSub = achar(sub)
      if (doSub !== null) return doSub
    }
    return null
  }
  for (const cartoes of Object.values(personagem.abas)) {
    for (const cartao of cartoes) {
      const achado = achar(cartao)
      if (achado !== null) return achado
    }
  }
  return null
}

/** A definição que a referência aponta: pelo id; senão pelo nome (o bloco veio do catálogo). */
export function acumuladorDaReferencia(definicoes: readonly AcumuladorDaFicha[], ref: Referencia): AcumuladorDaFicha | null {
  const id = ref.id
  return (id === undefined ? undefined : definicoes.find((def) => def.id === id)) ?? definicoes.find((def) => mesmaReferencia({ nome: def.nome }, { nome: ref.nome })) ?? null
}

/** O nível de agora (fora do mapa = 0). */
export function nivelDoAcumulador(combate: CombateDoPersonagem | undefined, acumuladorId: string): number {
  const niveis = combate?.acumuladores
  return niveis !== undefined && Object.hasOwn(niveis, acumuladorId) ? (niveis[acumuladorId] ?? 0) : 0
}

/** O combate com o nível somado de `delta`, entre 0 e o máximo; 0 sai do mapa. Nada muda = o MESMO combate. */
export function comNivelSomado(combate: CombateDoPersonagem, acumulador: Pick<AcumuladorDaFicha, 'id' | 'maximo'>, delta: number): CombateDoPersonagem {
  const antes = nivelDoAcumulador(combate, acumulador.id)
  const depois = Math.min(acumulador.maximo, Math.max(0, antes + Math.trunc(delta)))
  if (depois === antes) return combate
  const { [acumulador.id]: _fora, ...outros } = combate.acumuladores ?? {}
  const niveis = depois === 0 ? outros : { ...outros, [acumulador.id]: depois }
  const { acumuladores: _niveis, ...resto } = combate
  return Object.keys(niveis).length === 0 ? resto : { ...resto, acumuladores: niveis }
}

/** O acumulador foi usado (subiu por gatilho ou foi gasto) na rodada `rodada`: a queda "por rodada sem uso" não o pega nesta virada. */
function comUso(combate: CombateDoPersonagem, acumuladorId: string, rodada: number | undefined): CombateDoPersonagem {
  if (rodada === undefined || combate.acumuladoresUsados?.[acumuladorId] === rodada) return combate
  return { ...combate, acumuladoresUsados: { ...(combate.acumuladoresUsados ?? {}), [acumuladorId]: rodada } }
}

/** Quanto UMA regra de subir quer subir com o evento (0 = não é com ela), antes do filtro e do teto. */
function quantoARegraSobe(regra: SubidaDoAcumulador, evento: EventoDoAcumulador): number {
  if (regra.quando === 'usaTecnica') {
    // Fase ED4: o "+N ao usar" sobe no uso; o "+N se acertar", quando o golpe da técnica acerta.
    const espera = regra.seAcertar === true ? 'acertaComTecnica' : 'usaTecnica'
    return (evento.quando === 'usaTecnica' || evento.quando === 'acertaComTecnica') && evento.quando === espera && mesmaReferencia(regra.tecnica, evento.tecnica) ? regra.quanto : 0
  }
  if (regra.quando !== evento.quando) return 0
  // "Sobe 1 a cada 10 SP gastos": só os inteiros (25 SP = 2 vezes); o resto não guarda.
  if (regra.quando === 'gastaSp') return evento.quando === 'gastaSp' && regra.cada > 0 ? Math.floor(evento.sp / regra.cada) * regra.quanto : 0
  return regra.quanto
}

/** Kit magnético (E2): a chave do teto por rodada de uma regra de subir ("<id>#<índice da regra>"). */
export function chaveDaSubida(acumuladorId: string, indiceDaRegra: number): string {
  return `${acumuladorId}#${indiceDaRegra}`
}

/** G1 (PLANO.md §10): a chave do teto da rodada somando todas as regras ("<id>#*"), na mesma conta das regras. */
export function chaveDoTetoDaRodada(acumuladorId: string): string {
  return `${acumuladorId}#*`
}

/** L4 (ACU): a resposta "Não" da pergunta da subida (o "Sim" é o `RESPOSTA_SIM` dos requisitos). */
export const RESPOSTA_NAO_DA_SUBIDA = 'nao'

/** L4 (ACU): a chave da resposta à pergunta de uma regra de subir no pedido ("acu.<id>#<índice da regra>"; até 38 letras). */
export function chaveDaPerguntaDaSubida(acumuladorId: string, indiceDaRegra: number): string {
  return `${PREFIXO_DA_PERGUNTA_DA_SUBIDA}${chaveDaSubida(acumuladorId, indiceDaRegra)}`
}

/** L4 (ACU): quem usa o golpe respondeu Sim (sem resposta = o padrão). Sem golpe (o dano sem golpe) = não. */
function respondeuSim(pergunta: PerguntaDaSubida, golpe: FatosDoGolpe | undefined, chave: string): boolean {
  if (golpe === undefined) return false
  const resposta = golpe.respostas?.[chave]
  return resposta === undefined ? pergunta.padrao : resposta === RESPOSTA_SIM
}

/** As opções da pergunta da subida na mira: Sim e Não, com o padrão já marcado. */
const SIM_E_NAO: readonly OpcaoDaPergunta[] = [
  { valor: RESPOSTA_SIM, rotulo: 'Sim' },
  { valor: RESPOSTA_NAO_DA_SUBIDA, rotulo: 'Não' },
]

/**
 * L4 (ACU): as perguntas das subidas do acumulador para a mira de quem usa (`tecnica` = a técnica do golpe; `null` = o
 * Atacar): as regras de acertar e derrubar em todo golpe, e a do "usar a técnica se acertar" só na técnica dela. Quem
 * responde é quem usa; sem resposta, o host usa o padrão.
 */
export function perguntasDasSubidas(personagem: Pick<Personagem, 'abas'>, tecnica: Referencia | null): PerguntaNaHora[] {
  const perguntas: PerguntaNaHora[] = []
  for (const acumulador of acumuladoresDoPersonagem(personagem)) {
    for (const [indice, regra] of acumulador.sobe.entries()) {
      if (regra.quando === 'naoLida' || regra.pergunta === undefined) continue
      if (regra.quando === 'usaTecnica' && (tecnica === null || !mesmaReferencia(regra.tecnica, tecnica))) continue
      const nome = acumulador.nome.trim() || 'Acumulador'
      perguntas.push({ chave: chaveDaPerguntaDaSubida(acumulador.id, indice), texto: `${regra.pergunta.texto} (${nome})`, para: 'quemUsa', tipo: 'opcoes', opcoes: SIM_E_NAO, padrao: regra.pergunta.padrao ? RESPOSTA_SIM : RESPOSTA_NAO_DA_SUBIDA })
    }
  }
  return perguntas
}

/**
 * L4 (ACU): por que as respostas às perguntas das subidas não valem, ou `null`: cada chave "acu." é de uma regra com
 * pergunta de um acumulador da ficha, e a resposta é "sim" ou "nao". As outras chaves são conferidas em outro lugar.
 */
export function motivoDasRespostasDasSubidas(personagem: Pick<Personagem, 'abas'> | null, respostas: RespostasDoPedido | undefined): string | null {
  const dadas = Object.entries(respostas ?? {}).filter(([chave]) => chave.startsWith(PREFIXO_DA_PERGUNTA_DA_SUBIDA))
  if (dadas.length === 0) return null
  const validas = new Set(personagem === null ? [] : acumuladoresDoPersonagem(personagem).flatMap((acumulador) => acumulador.sobe.flatMap((regra, indice) => (regra.quando !== 'naoLida' && regra.pergunta !== undefined ? [chaveDaPerguntaDaSubida(acumulador.id, indice)] : []))))
  for (const [chave, resposta] of dadas) {
    if (!validas.has(chave)) return 'Resposta a uma pergunta do acumulador que a ficha não tem'
    if (resposta !== RESPOSTA_SIM && resposta !== RESPOSTA_NAO_DA_SUBIDA) return 'A pergunta do acumulador só aceita Sim ou Não'
  }
  return null
}

/** L4 (ACU): só as respostas das perguntas das subidas (as que vão nos fatos do golpe); nenhuma = `undefined`. */
export function respostasDasSubidas(respostas: RespostasDoPedido | undefined): Readonly<Record<string, string>> | undefined {
  const dadas = Object.entries(respostas ?? {}).flatMap(([chave, resposta]): [string, string][] => (chave.startsWith(PREFIXO_DA_PERGUNTA_DA_SUBIDA) && typeof resposta === 'string' ? [[chave, resposta]] : []))
  return dadas.length === 0 ? undefined : Object.fromEntries(dadas)
}

/** Kit magnético (E2): quanto a regra com teto já deu na `rodada` (outra rodada = 0). */
export function jaSubiuNaRodada(combate: Pick<CombateDoPersonagem, 'subidasNaRodada'> | undefined, chave: string, rodada: number): number {
  const conta = combate?.subidasNaRodada?.[chave]
  return conta !== undefined && conta.rodada === rodada ? conta.n : 0
}

/** O que o evento fez num acumulador: o delta, o que as regras com teto pediram e as barradas pelo teto (para o registro). */
interface DeltaDoEvento {
  delta: number
  comTeto: { chave: string; regra: SubidaDoAcumulador; quer: number }[]
  /** As regras com "só em" e sem teto que passaram no filtro (a nota do registro). */
  comFiltro: { regra: SubidaDoAcumulador; quer: number }[]
  barradas: { regra: SubidaDoAcumulador; ja: number }[]
  /** L4 (ACU): as regras com pergunta que o golpe ativaria, mas a resposta foi Não (a nota do registro). */
  semSim: SubidaDoAcumulador[]
  /** G1: o teto da rodada somando tudo barrou a subida inteira; o número é o que já subiu nesta rodada. */
  barradaNoTeto?: number
}

/**
 * Quanto o evento sobe (as regras de subir) menos quanto desce (as de cair) num acumulador. "tudo" = o nível inteiro.
 * Kit magnético (E2): a regra com "só em" só sobe no golpe que passa no filtro (`golpeVale`, o mesmo de todos); a com
 * teto, até o que falta para o teto na `rodada` (sem rodada = sem conta). Sem os campos novos = a conta de antes.
 */
function deltaDoEvento(acumulador: AcumuladorDaFicha, nivel: number, evento: EventoDoAcumulador, combate: CombateDoPersonagem, rodada: number | undefined, dono: Referencia | undefined): DeltaDoEvento {
  const volta: DeltaDoEvento = { delta: 0, comTeto: [], comFiltro: [], barradas: [], semSim: [] }
  const golpe = 'golpe' in evento ? evento.golpe : undefined
  const soComFiltro = evento.quando === 'apanha' && evento.soComFiltro === true
  for (const [indice, regra] of acumulador.sobe.entries()) {
    if (regra.quando === 'naoLida' || (soComFiltro && regra.se === undefined)) continue
    let quer = quantoARegraSobe(regra, evento)
    if (quer <= 0) continue
    if (regra.se !== undefined && (golpe === undefined || !golpeVale(regra.se, golpe, dono))) continue
    // L4 (ACU): a regra com pergunta só sobe quando quem usa o golpe respondeu Sim (sem resposta, o padrão).
    if (regra.pergunta !== undefined && !respondeuSim(regra.pergunta, golpe, chaveDaPerguntaDaSubida(acumulador.id, indice))) {
      volta.semSim.push(regra)
      continue
    }
    if (regra.porRodada !== undefined && rodada !== undefined) {
      const chave = chaveDaSubida(acumulador.id, indice)
      const ja = jaSubiuNaRodada(combate, chave, rodada)
      const cabe = Math.max(0, regra.porRodada - ja)
      if (cabe === 0) {
        volta.barradas.push({ regra, ja })
        continue
      }
      quer = Math.min(quer, cabe)
      volta.comTeto.push({ chave, regra, quer })
    } else if (regra.se !== undefined || regra.pergunta !== undefined) volta.comFiltro.push({ regra, quer })
    volta.delta += quer
  }
  // G1 (PLANO.md §10): o teto da rodada somando todas as regras: o que já subiu nesta rodada mais o de agora não passa dele.
  if (acumulador.sobePorRodada !== undefined && rodada !== undefined && volta.delta > 0) {
    const ja = jaSubiuNaRodada(combate, chaveDoTetoDaRodada(acumulador.id), rodada)
    const cabe = Math.max(0, acumulador.sobePorRodada - ja)
    if (cabe === 0) volta.barradaNoTeto = ja
    volta.delta = Math.min(volta.delta, cabe)
  }
  for (const regra of acumulador.desce) {
    if (evento.quando !== 'apanha' || soComFiltro || regra.quando !== 'apanha') continue
    volta.delta -= regra.quanto === 'tudo' ? nivel + Math.max(0, volta.delta) : regra.quanto
  }
  return volta
}

/** Kit magnético (E2): as regras com teto contam só o que de fato subiu (o nível no máximo não sobe, nem conta), na ordem das regras. */
function comSubidasContadas(combate: CombateDoPersonagem, comTeto: DeltaDoEvento['comTeto'], subiu: number, rodada: number): { combate: CombateDoPersonagem; contadas: { regra: SubidaDoAcumulador; n: number }[] } {
  let resta = Math.max(0, subiu)
  const contas: Record<string, SubidaNaRodada> = { ...(combate.subidasNaRodada ?? {}) }
  const contadas: { regra: SubidaDoAcumulador; n: number }[] = []
  for (const { chave, regra, quer } of comTeto) {
    const n = Math.min(quer, resta)
    if (n <= 0) continue
    resta -= n
    contas[chave] = { rodada, n: jaSubiuNaRodada(combate, chave, rodada) + n }
    contadas.push({ regra, n })
  }
  return contadas.length === 0 ? { combate, contadas } : { combate: { ...combate, subidasNaRodada: contas }, contadas }
}

/** G1: soma `n` na conta da rodada de uma chave (a do teto somando tudo). */
function comSubidaNaRodadaContada(combate: CombateDoPersonagem, chave: string, n: number, rodada: number): CombateDoPersonagem {
  return { ...combate, subidasNaRodada: { ...(combate.subidasNaRodada ?? {}), [chave]: { rodada, n: jaSubiuNaRodada(combate, chave, rodada) + n } } }
}

/** O evento nos acumuladores, com as notas do registro das regras com filtro ou teto ("Carga Magnética +1 (só nos golpes corpo a corpo)"). */
export interface EventoNosAcumuladores {
  combate: CombateDoPersonagem
  notas: string[]
}

/** Kit magnético (E2): a nota de uma regra com filtro ou teto que subiu ("+1 (só nos golpes corpo a corpo)"). */
function notaDaSubida(nome: string, regra: SubidaDoAcumulador, n: number): string {
  const partes = [...(regra.se === undefined ? [] : [fraseDoValeEm(regra.se)]), ...(regra.pergunta === undefined ? [] : [`«${regra.pergunta.texto}» Sim`])]
  return `${nome} +${n}${partes.length === 0 ? '' : ` (${partes.join('; ')})`}`
}

/**
 * O combate com as regras de todos os acumuladores da ficha aplicadas ao evento. `rodada` marca o uso de quem mudou
 * (a queda por rodada sem uso lê) e conta o teto por rodada; ausente = não marca nem conta. `donos` = o cartão dono
 * de cada acumulador (o "só em: a técnica dona"). Nada muda = o MESMO combate. As notas: só das regras com filtro ou
 * teto (as de sempre seguem sem nota, como antes).
 */
export function eventoNosAcumuladores(combate: CombateDoPersonagem, definicoes: readonly AcumuladorDaFicha[], evento: EventoDoAcumulador, rodada?: number, donos?: ReadonlyMap<string, Referencia>): EventoNosAcumuladores {
  let volta = combate
  const notas: string[] = []
  for (const acumulador of definicoes) {
    const antes = nivelDoAcumulador(volta, acumulador.id)
    const nome = acumulador.nome.trim() || 'Acumulador'
    const { delta, comTeto, comFiltro, barradas, semSim, barradaNoTeto } = deltaDoEvento(acumulador, antes, evento, volta, rodada, donos?.get(acumulador.id))
    for (const { ja } of barradas) notas.push(`${nome} não sobe: já subiu ${ja} nesta rodada`)
    for (const regra of semSim) if (regra.pergunta !== undefined) notas.push(`${nome} não sobe: «${regra.pergunta.texto}» Não`)
    if (barradaNoTeto !== undefined) notas.push(`${nome} não sobe: já subiu ${barradaNoTeto} nesta rodada (somando todas as regras)`)
    if (delta === 0) continue
    const mudado = comNivelSomado(volta, acumulador, delta)
    if (mudado === volta) continue
    volta = comUso(mudado, acumulador.id, rodada)
    const subiu = nivelDoAcumulador(volta, acumulador.id) - antes
    // G1: as notas repartem o que de fato subiu, na ordem das regras (duas regras com filtro no mesmo golpe e teto 1 = uma nota +1).
    let restaNaNota = Math.max(0, subiu)
    for (const { regra, quer } of comFiltro) {
      const n = Math.min(quer, restaNaNota)
      if (n <= 0) continue
      restaNaNota -= n
      notas.push(notaDaSubida(nome, regra, n))
    }
    // G1: a conta do teto da rodada somando tudo (o que subiu de fato; o nível no máximo não conta).
    if (rodada !== undefined && acumulador.sobePorRodada !== undefined && subiu > 0) volta = comSubidaNaRodadaContada(volta, chaveDoTetoDaRodada(acumulador.id), subiu, rodada)
    if (rodada === undefined || comTeto.length === 0) continue
    const contado = comSubidasContadas(volta, comTeto, nivelDoAcumulador(volta, acumulador.id) - antes, rodada)
    volta = contado.combate
    for (const { regra, n } of contado.contadas) notas.push(notaDaSubida(nome, regra, n))
  }
  return { combate: volta, notas }
}

/** O evento nos acumuladores, só o combate (quem não escreve no registro). Nada muda = o MESMO combate. */
export function comOEventoNosAcumuladores(combate: CombateDoPersonagem, definicoes: readonly AcumuladorDaFicha[], evento: EventoDoAcumulador, rodada?: number, donos?: ReadonlyMap<string, Referencia>): CombateDoPersonagem {
  return eventoNosAcumuladores(combate, definicoes, evento, rodada, donos).combate
}

/**
 * O gasto do requisito A4 ("Polaridade 2 ou mais, gasta 2"): o nível desce `n` (nunca abaixo de 0) e
 * conta como uso na `rodada`. Sem a definição na ficha = o mesmo combate (nada a gastar).
 */
export function comGastoNoAcumulador(combate: CombateDoPersonagem, definicoes: readonly AcumuladorDaFicha[], ref: Referencia, n: number, rodada?: number): CombateDoPersonagem {
  const acumulador = acumuladorDaReferencia(definicoes, ref)
  if (acumulador === null || !(n > 0)) return combate
  const mudado = comNivelSomado(combate, acumulador, -n)
  return mudado === combate ? combate : comUso(mudado, acumulador.id, rodada)
}

/**
 * A virada da rodada: cada acumulador com a regra "cai N por rodada sem uso" que não mudou por uso
 * na rodada que acabou (`rodadaQueAcabou`) desce N. Nada a mudar = o MESMO combate.
 */
export function comARodadaSemUso(combate: CombateDoPersonagem, definicoes: readonly AcumuladorDaFicha[], rodadaQueAcabou: number): CombateDoPersonagem {
  let volta = combate
  for (const acumulador of definicoes) {
    const nivel = nivelDoAcumulador(volta, acumulador.id)
    if (nivel === 0 || combate.acumuladoresUsados?.[acumulador.id] === rodadaQueAcabou) continue
    const cai = acumulador.desce.reduce((soma, regra) => (regra.quando === 'rodadaSemUso' ? soma + regra.quanto : soma), 0)
    if (cai > 0) volta = comNivelSomado(volta, acumulador, -cai)
  }
  return volta
}

/**
 * O começo de uma vez (a store chama na linha "Vez", que guarda o combate de antes e de depois): na
 * virada (`rodadaQueAcabou` não `null`), a queda por rodada sem uso de todos; depois, o "sobe no começo
 * da vez" de quem entra (`entra`, o personagem da carta). Nada muda = o MESMO mapa.
 */
export function combatesNoComecoDaVez(turnos: Pick<TurnosDaCena, 'combate' | 'rodada'>, personagens: readonly Pick<Personagem, 'id' | 'abas'>[], entra: string | null, rodadaQueAcabou: number | null): TurnosDaCena['combate'] {
  let combates = turnos.combate
  const definicoes = new Map<string, AcumuladorDaFicha[]>()
  const deQuem = (personagemId: string): AcumuladorDaFicha[] => {
    const achadas = definicoes.get(personagemId)
    if (achadas !== undefined) return achadas
    const personagem = personagens.find((candidato) => candidato.id === personagemId)
    const lidas = personagem === undefined ? [] : acumuladoresDoPersonagem(personagem)
    definicoes.set(personagemId, lidas)
    return lidas
  }
  const trocar = (personagemId: string, depois: CombateDoPersonagem, antes: CombateDoPersonagem | undefined): void => {
    if (depois !== antes) combates = { ...(combates ?? {}), [personagemId]: depois }
  }
  if (rodadaQueAcabou !== null) {
    for (const [personagemId, combate] of Object.entries(combates ?? {})) {
      if (combate.acumuladores === undefined) continue
      trocar(personagemId, comARodadaSemUso(combate, deQuem(personagemId), rodadaQueAcabou), combate)
    }
  }
  if (entra !== null) {
    const daFicha = deQuem(entra)
    const base = combates?.[entra] ?? combateVazio()
    if (daFicha.length > 0) trocar(entra, comOEventoNosAcumuladores(base, daFicha, { quando: 'comecoDaVez' }, turnos.rodada), base)
  }
  return combates
}

/**
 * Fase ED4: o combate de quem entra na batalha com o nível de começo de cada acumulador ("começa a
 * batalha em N"); o acumulador que já tem nível fica como está. Sem nenhum = o MESMO combate.
 */
export function combateNoComecoDaBatalha(combate: CombateDoPersonagem, definicoes: readonly Pick<AcumuladorDaFicha, 'id' | 'maximo' | 'inicial'>[]): CombateDoPersonagem {
  let volta = combate
  for (const acumulador of definicoes) {
    const inicial = acumulador.inicial ?? 0
    if (inicial > 0 && nivelDoAcumulador(volta, acumulador.id) === 0) volta = comNivelSomado(volta, acumulador, inicial)
  }
  return volta
}

/** Fase ED4: o Iniciar põe o nível de começo dos acumuladores de cada ficha da ordem. Sem nenhum = o MESMO mapa. */
export function combatesNoComecoDaBatalha(turnos: Pick<TurnosDaCena, 'cartas' | 'combate'>, personagens: readonly Pick<Personagem, 'id' | 'abas'>[]): TurnosDaCena['combate'] {
  let combates = turnos.combate
  const vistos = new Set<string>()
  for (const carta of turnos.cartas) {
    const personagemId = carta.personagemId
    if (personagemId === null || vistos.has(personagemId)) continue
    vistos.add(personagemId)
    const personagem = personagens.find((candidato) => candidato.id === personagemId)
    if (personagem === undefined) continue
    const base = combates?.[personagemId] ?? combateVazio()
    const depois = combateNoComecoDaBatalha(base, acumuladoresDoPersonagem(personagem))
    if (depois !== base) combates = { ...(combates ?? {}), [personagemId]: depois }
  }
  return combates
}

/** O valor do ganho no nível (0 = nada). `cada` x o nível; ou o total da lista (`niveis[0]` = nível 1; acima do tamanho, o último). */
export function valorDoGanho(ganho: GanhoDoAcumulador | { ganho: 'naoLido' }, nivel: number): number {
  if (nivel <= 0 || ganho.ganho === 'nada' || ganho.ganho === 'naoLido') return 0
  if (ganho.cada !== undefined) return ganho.cada * nivel
  const lista = ganho.niveis
  return lista[Math.min(nivel, lista.length) - 1] ?? 0
}

/**
 * O que os níveis de agora dão, no formato do bônus da batalha (`bonusDaBatalha`, por alvo: `dano`
 * ou o id do atributo), com o nome e o nível ("Polaridade 2"). O golpe lê o bônus ANTES de a linha
 * gastar o acumulador: o golpe que gasta sai com a carga (decisão do dono de 23/11).
 */
export function bonusDosAcumuladores(definicoes: readonly AcumuladorDaFicha[], combate: CombateDoPersonagem | undefined, donos?: ReadonlyMap<string, Referencia>): BonusDaBatalha {
  const porAlvo = new Map<string, ParteDoBonus[]>()
  for (const acumulador of definicoes) {
    const nivel = nivelDoAcumulador(combate, acumulador.id)
    if (nivel <= 0) continue
    // Uma parte por alvo e por acumulador ("+25 (Polaridade 2)"), somando o ganho de todo nível e o do marco.
    const doAcumulador = new Map<string, number>()
    const somar = (alvo: string | undefined, n: number): void => {
      if (alvo !== undefined && n !== 0) doAcumulador.set(alvo, (doAcumulador.get(alvo) ?? 0) + n)
    }
    const { ganho } = acumulador
    // Kit magnético (E2): com "pelo que gastou", o DANO sai daqui e vai só no golpe que gasta (`bonusDoGasto`); os atributos ficam.
    const danoPeloNivel = acumulador.bonusPor !== 'gasto'
    // O "Igual em todo nível: +N" (a regra antiga "cada nível +10") ou o valor por nível.
    const valor = valorDoGanho(ganho, nivel)
    if (ganho.ganho === 'dano') {
      if (danoPeloNivel) somar(ALVO_DO_DANO, valor)
    } else if (ganho.ganho === 'atributo') somar(ganho.atributo.id, valor)
    // Pedido de 28/11/2026: o que os marcos dão no nível de agora (o maior até ele, ou todos com "soma os níveis de baixo").
    const doMarco = ganhoDosMarcos(acumulador, nivel)
    if (danoPeloNivel) somar(ALVO_DO_DANO, doMarco.dano)
    for (const [alvo, n] of doMarco.atributos) somar(alvo, n)
    // O "Vale em" (28/11/2026) só no dano: os atributos são da ficha, não do golpe.
    const soEm = soEmDoValeEm(acumulador.valeEm, donos?.get(acumulador.id))
    for (const [alvo, delta] of doAcumulador) {
      const parte: ParteDoBonus = { nome: `${acumulador.nome} ${nivel}`, delta, ...(alvo === ALVO_DO_DANO && soEm !== undefined ? { soEm } : {}) }
      porAlvo.set(alvo, [...(porAlvo.get(alvo) ?? []), parte])
    }
  }
  return Object.fromEntries(porAlvo)
}

/**
 * Pedido de 28/11/2026 ("por que não posso escolher cada carga?"): o que os marcos dão no `nivel`. Vale o
 * maior marco até o nível de agora; com `somaOsDeBaixo`, todos até ele somam. O atributo sem id fica de fora
 * (o bônus da batalha é por id).
 */
export function ganhoDosMarcos(acumulador: Pick<AcumuladorDaFicha, 'marcos' | 'somaOsDeBaixo'>, nivel: number): { dano: number; atributos: ReadonlyMap<string, number> } {
  const ate = (acumulador.marcos ?? []).filter((marco) => marco.nivel <= nivel)
  const maior = ate.reduce<MarcoDoAcumulador | undefined>((melhor, marco) => (melhor === undefined || marco.nivel > melhor.nivel ? marco : melhor), undefined)
  const valem = acumulador.somaOsDeBaixo === true ? ate : maior === undefined ? [] : [maior]
  const atributos = new Map<string, number>()
  let dano = 0
  for (const marco of valem) {
    dano += marco.dano ?? 0
    for (const { atributo, n } of marco.atributos ?? []) if (atributo.id !== undefined) atributos.set(atributo.id, (atributos.get(atributo.id) ?? 0) + n)
  }
  return { dano, atributos }
}

/** O bônus da batalha com o dos acumuladores somado (sem acumulador com ganho = o MESMO bônus). */
export function comOBonusDosAcumuladores(bonus: BonusDaBatalha | undefined, personagem: Pick<Personagem, 'abas'> | null | undefined, combate: CombateDoPersonagem | undefined): BonusDaBatalha | undefined {
  if (personagem === null || personagem === undefined || combate?.acumuladores === undefined) return bonus
  const comDono = acumuladoresComODono(personagem)
  const dos = bonusDosAcumuladores(
    comDono.map((item) => item.acumulador),
    combate,
    new Map(comDono.map((item) => [item.acumulador.id, item.dono])),
  )
  const alvos = Object.keys(dos)
  if (alvos.length === 0) return bonus
  const somado: Record<string, readonly ParteDoBonus[]> = { ...(bonus ?? {}) }
  for (const alvo of alvos) somado[alvo] = [...(somado[alvo] ?? []), ...(dos[alvo] ?? [])]
  return somado
}

// ─── Kit magnético (docs/design/kit-magnetico/PLANO.md E2, lacuna 2): o dano pelo que o golpe gastou ───

/** O que uma ação gasta de um acumulador (o gasto do requisito A4, já com a escolha na hora). */
export interface GastoDoAcumulador {
  acumulador: Referencia
  n: number
}

/** O dano que gastar `n` dá no acumulador "pelo que gastou": o ganho de dano do nível `n` e o dano dos marcos até ele. */
export function danoDoGasto(acumulador: Pick<AcumuladorDaFicha, 'ganho' | 'marcos' | 'somaOsDeBaixo'>, n: number): number {
  if (!(n > 0)) return 0
  const { ganho } = acumulador
  return (ganho.ganho === 'dano' ? valorDoGanho(ganho, n) : 0) + ganhoDosMarcos(acumulador, n).dano
}

/**
 * O dano dos acumuladores "pelo que gastou" no golpe que gasta, uma parte por acumulador ("+20 (Carga Magnética:
 * gastou 2)"), com o "Vale em" dele. O acumulador pelo nível (o de sempre) não entra: o dele já está no bônus.
 */
export function bonusDoGasto(definicoes: readonly AcumuladorDaFicha[], gastos: readonly GastoDoAcumulador[], donos?: ReadonlyMap<string, Referencia>): readonly ParteDoBonus[] {
  const partes: ParteDoBonus[] = []
  for (const { acumulador: ref, n } of gastos) {
    const acumulador = acumuladorDaReferencia(definicoes, ref)
    if (acumulador === null || acumulador.bonusPor !== 'gasto') continue
    const dano = danoDoGasto(acumulador, n)
    if (dano === 0) continue
    const soEm = soEmDoValeEm(acumulador.valeEm, donos?.get(acumulador.id))
    partes.push({ nome: `${acumulador.nome.trim() || 'Acumulador'}: gastou ${n}`, delta: dano, ...(soEm === undefined ? {} : { soEm }) })
  }
  return partes
}

/** O bônus da batalha com o dano do que o golpe gasta somado (o host e a mira, a mesma conta). Nada a somar = o MESMO bônus. */
export function comOBonusDoGasto(bonus: BonusDaBatalha | undefined, personagem: Pick<Personagem, 'abas'> | null | undefined, gastos: readonly GastoDoAcumulador[]): BonusDaBatalha | undefined {
  if (personagem === null || personagem === undefined || gastos.length === 0) return bonus
  const comDono = acumuladoresComODono(personagem)
  const partes = bonusDoGasto(
    comDono.map((item) => item.acumulador),
    gastos,
    new Map(comDono.map((item) => [item.acumulador.id, item.dono])),
  )
  if (partes.length === 0) return bonus
  return { ...(bonus ?? {}), [ALVO_DO_DANO]: [...(bonus?.[ALVO_DO_DANO] ?? []), ...partes] }
}

/** O texto do gasto com o dano dele ("Carga Magnética 2 (+20)"); o acumulador pelo nível fica só com o nível. */
export function textoDoGastoNoAcumulador(definicoes: readonly AcumuladorDaFicha[], ref: Referencia, n: number): string {
  const acumulador = acumuladorDaReferencia(definicoes, ref)
  const nome = acumulador?.nome ?? ref.nome
  const dano = acumulador !== null && acumulador.bonusPor === 'gasto' ? danoDoGasto(acumulador, n) : 0
  return dano === 0 ? `${nome} ${n}` : `${nome} ${n} (${dano > 0 ? '+' : '−'}${Math.abs(dano)})`
}

// ─── Rework das habilidades (PLANO.md D9, E5): "zera quando a técnica desliga" ───

/** D9: o acumulador tem a descida "zera quando a técnica desliga" (`DescidaAoDesligar`). */
export function zeraAoDesligar(acumulador: Pick<AcumuladorDaFicha, 'desce'>): boolean {
  return acumulador.desce.some((regra) => regra.quando === 'desliga')
}

/** O cartão `cartaoId` da ficha (abas e subcartões); `null` = não está nela. */
function cartaoNaFicha(personagem: Pick<Personagem, 'abas'>, cartaoId: string): CartaoDaFicha | null {
  const achar = (cartoes: readonly CartaoDaFicha[]): CartaoDaFicha | null => {
    for (const cartao of cartoes) {
      if (cartao.id === cartaoId) return cartao
      const noSub = achar(cartao.subcartoes)
      if (noSub !== null) return noSub
    }
    return null
  }
  for (const cartoes of Object.values(personagem.abas)) {
    const achado = achar(cartoes)
    if (achado !== null) return achado
  }
  return null
}

/**
 * D9 (mecânica 7): a técnica dona `cartaoId` (a "Ligar e manter" que parou ou a forma que desligou)
 * desligou, e o acumulador dela com "zera quando a técnica desliga" volta a 0. Sem acumulador, sem a
 * descida ou já em 0 = o MESMO combate.
 */
export function comADonaDesligada(combate: CombateDoPersonagem, personagem: Pick<Personagem, 'abas'>, cartaoId: string): CombateDoPersonagem {
  const dona = cartaoNaFicha(personagem, cartaoId)
  if (dona === null || dona.acumulador === undefined) return combate
  const lido = lerAcumulador(dona.acumulador).acumulador
  if (lido === null || !zeraAoDesligar(lido)) return combate
  return comNivelSomado(combate, lido, -nivelDoAcumulador(combate, lido.id))
}
