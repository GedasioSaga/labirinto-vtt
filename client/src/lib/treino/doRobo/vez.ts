/** A vez do robô: a leitura da carta (quem age, os lados, as armas) e a lista do que tentar, em ordem, tirado de robo.ts na Fase 3 da arrumação. */
import { acoesDaCarta, sugestaoParaNpc, type SugestaoDoNpc } from '../../batalha/golpe'
import { acaoDoConcentrar, motivoDoConcentrar, tecnicasNoMenu, type AcoesDaVez } from '../../batalha/acoes'
import { chaveDaVez, type PedidoDeAcao } from '../../batalha/combate'
import { ladoNaLutaDaVaga } from '../fimDaLuta'
import { type ArmaDaFicha } from '../../batalha/leituraDaFicha'
import { bonusDaBatalha } from '../../batalha/selos'
import { controleDaForma } from '../../batalha/transformacao'
import { alvoDoDescontrolado as alvoDoDescontroladoNaBatalha } from '../../batalha/descontrole'
import { seguraDePe, tokensCaidos, type CartaDaOrdem } from '../../batalha/turnos'
import { type Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { recursoDeVida, vidaDoPersonagem } from '../../vidaDaFicha'
import { comOBonusDasPassivas } from '../../batalha/passivaEnquanto'
import { nomesDosSelos } from '../../batalha/requisitos/montar'
import { equipesDasVagas, type VagaDaLuta } from '../mesaEmMemoria'
import { type OpcoesDoRobo } from '../opcoesDoRobo'
import { comOCustoDePartida, itensDoRobo, respostaDoImbuir, type TecnicaDoRobo } from '../roboDosItens'
import { alvoDoAbate, quantoFaltaParaCair } from '../roboEsperto'
import { type VistaDoRobo, type MapaDaVista, type AndarDoRobo, type Lutador, type MenuComArma, type VezDoRobo, type GolpeCandidato, type AbateDaVez } from './tipos'
import { comVidaAPerder, dePe, lutadoresDePe, doMaisFerido, invocadoQueCaiLogo, podeSerAlvo } from './lutadores'
import { armasUtilizaveis, utilizavel, papelDaTecnica } from './leituraDaTecnica'
import { golpesNoAlvo, candidatosNoAlvo, emOrdem } from './golpes'
import { curas, revives, formas, golpeMaisForteDaFicha, ajudas, dissipares, comandos, maiorEmRecarga } from './apoio'
import { VANTAGEM_PARA_ESPERAR, liberacaoDaVez, pedidosQueLiberam, comOPreparoNaFrente } from './liberacao'
import { saltoDaVez, terrenos, armadilhaDaVez, temSalto, pedidoComOsSaltos, alvoPelosSaltos, andarDoApoio, andarDaVez } from './mapa'

/** Golpes que uma carta dá numa vez, no máximo. Com a Simples gasta, só a técnica de Ação Livre ainda passaria. */
export const GOLPES_POR_VEZ_MAX = 3

const CONCENTRAR: PedidoDeAcao = { tipo: 'concentrar' }

/** A carta lida para o robô: a vez dela (ou o contra-ataque, com `acoes` null), o alvo que o app sugere e a sugestão. */
interface CartaLida<A extends AcoesDaVez | null> {
  vez: VezDoRobo & { acoes: A }
  alvo: Lutador
  sugestao: SugestaoDoNpc
}

/**
 * Lê a carta de uma ficha de pé para o robô; `null` = ela não joga (sem sistema, sem ficha, caída, do bando, sem inimigo de
 * pé). `acoesDe` = as ações da vez (`acoesDaCarta`) ou `null` no contra-ataque (B6), que é fora da vez.
 */
export function lerACarta<A extends AcoesDaVez | null>(vista: VistaDoRobo, carta: CartaDaOrdem, acoesDe: (personagem: Personagem) => A, opcoes: OpcoesDoRobo): CartaLida<A> | null {
  const { sistema, turnos } = vista
  if (sistema === null || carta.personagemId === null || carta.bando !== undefined) return null
  const minhaVaga = vista.vagas.find((vaga) => vaga.tokenId === carta.tokenId)
  const personagem = vista.personagens.find((candidato) => candidato.id === carta.personagemId)
  if (minhaVaga === undefined || personagem === undefined || !dePe(personagem, sistema, turnos.quedas)) return null
  const naLuta = doMaisFerido(lutadoresDePe(vista))
  // L6 (LAD): o encantado e o erguido lutam pelo lado de quem os pôs; os outros, idem, pelo lado deles agora.
  const ladoDe = (vaga: VagaDaLuta): VagaDaLuta['lado'] => ladoNaLutaDaVaga(vista.vagas, turnos, vaga)
  const meuLado = ladoDe(minhaVaga)
  // Transformações (M4, D7): com a forma no controle do mestre ou do robô, o único alvo é o mais perto (`alvoDoDescontrolado`;
  // com "pode atacar aliados", o aliado também) e ele não apoia ninguém. Na luta de teste o "mestre" joga como o "robô".
  const descontrole = controleDaForma(personagem, sistema)
  const doDescontrolado = descontrole === null ? null : alvoDoDescontrolado(minhaVaga.tokenId, naLuta, ladoDe, meuLado, descontrole.atacaAliados, opcoes.mapa ? (vista.mapa ?? null) : null)
  const inimigos = descontrole === null ? comVidaAPerder(naLuta.filter((lutador) => ladoDe(lutador.vaga) !== meuLado)) : naLuta.filter((lutador) => lutador.vaga.tokenId === doDescontrolado)
  // O alvo e o golpe que o app sugere para o NPC (a escolha do painel do mestre), sobre as equipes da luta.
  const sugestao = sugestaoParaNpc(
    personagem,
    { turnos, registro: [], regras: vista.regras },
    { personagens: vista.personagens, sistema, equipes: equipesDasVagas(vista.vagas), caidos: tokensCaidos(turnos, vista.personagens, sistema) },
  )
  // B5 (`trocarAlvo`): o inimigo que "não pode ser alvo" dá lugar ao próximo (todos proibidos: o de antes, e a regra recusa).
  const validos = opcoes.trocarAlvo ? inimigos.filter((lutador) => podeSerAlvo(turnos, lutador, carta.tokenId)) : inimigos
  const alvo = validos.find((lutador) => lutador.vaga.tokenId === sugestao.alvoTokenId) ?? validos[0] ?? inimigos[0]
  if (alvo === undefined) return null
  const combate = turnos.combate?.[personagem.id]
  const acoes = acoesDe(personagem)
  // L4 (SOS 1): o Muda atributo das passivas com "Enquanto" que valem agora entra na conta, como na tela do mestre.
  // Bloco 18 (linhas 9 e 9b (e)): com a ordem, como o motor (`bonusDeQuemAge`): o "Enquanto a técnica X ligada" liga.
  const bonus = comOBonusDasPassivas(bonusDaBatalha(turnos.selos, carta.tokenId), personagem, sistema, combate, nomesDosSelos(turnos.selos, carta.tokenId), turnos) ?? {}
  const armas = armasUtilizaveis(personagem, combate)
  const armasDoMenu: readonly (ArmaDaFicha | null)[] = armas.length > 0 ? armas : [null]
  const doMenu = (arma: ArmaDaFicha | null): TecnicaDoRobo[] => {
    const tecnicas = tecnicasNoMenu(personagem, sistema, combate, acoes, arma, bonus)
    // B5 (`custoPerguntado`): o custo perguntado vai pelo valor de partida da tela.
    return opcoes.custoPerguntado ? tecnicas.map((tecnica) => comOCustoDePartida(tecnica, personagem, sistema, combate, acoes)) : tecnicas
  }
  const menus = armasDoMenu.map((arma) => ({ arma, tecnicas: doMenu(arma) }))
  const vez: VezDoRobo & { acoes: A } = {
    turnos,
    sistema,
    carta,
    personagem,
    combate,
    acoes,
    bonus,
    menus,
    eu: naLuta.find((lutador) => lutador.vaga.tokenId === carta.tokenId),
    aliados: naLuta.filter((lutador) => ladoDe(lutador.vaga) === meuLado && (descontrole === null || lutador.vaga.tokenId === carta.tokenId)),
    inimigos,
    golpesNaVez: vista.golpesNaVez,
    catalogo: vista.catalogo ?? [],
    opcoes,
    itens: opcoes.consumiveis ? itensDoRobo(personagem, sistema, combate, acoes, bonus) : [],
    caidos: opcoes.reviver ? caidosDoLado(vista, (lado) => lado === meuLado) : [],
    // L6 (LAD): os inimigos caídos, para o Erguer (o reviver que põe o "Luta por quem pôs"), pela mesma opção.
    caidosInimigos: opcoes.reviver ? caidosDoLado(vista, (lado) => lado !== meuLado) : [],
    imbuir: opcoes.imbuir ? respostaDoImbuir(personagem, sistema, turnos, custoDoGolpeMaisForte(menus, personagem, sistema)) : undefined,
    // B7: o mapa só com a opção ligada e a mesa com mapa.
    mapa: opcoes.mapa ? (vista.mapa ?? null) : null,
  }
  return { vez, alvo, sugestao }
}

/** M4 (D7): o alvo do descontrolado entre os de pé (ele fora), pela regra pura da batalha; sem mapa, o primeiro do outro lado. */
function alvoDoDescontrolado(eu: string, naLuta: readonly Lutador[], ladoDe: (vaga: VagaDaLuta) => VagaDaLuta['lado'], meuLado: VagaDaLuta['lado'], atacaAliados: boolean, mapa: MapaDaVista | null): string | null {
  const candidatos = naLuta.filter((lutador) => lutador.vaga.tokenId !== eu).map((lutador) => ({ tokenId: lutador.vaga.tokenId, aliado: ladoDe(lutador.vaga) === meuLado, pegada: mapa === null ? null : mapa.pegada(lutador.vaga.tokenId) }))
  return alvoDoDescontroladoNaBatalha(mapa === null ? null : mapa.pegada(eu), candidatos, atacaAliados)
}

/** B5 (`reviver`): os caídos (vida 0 ou menos) do lado que `doLado` aceita, com carta na ordem, na ordem das vagas. L6 (LAD): o lado de agora. */
function caidosDoLado(vista: VistaDoRobo, doLado: (lado: VagaDaLuta['lado']) => boolean): Lutador[] {
  const recurso = recursoDeVida(vista.sistema)
  if (recurso === null) return []
  const naOrdem = new Set(vista.turnos.cartas.map((carta) => carta.tokenId))
  const lista: Lutador[] = []
  for (const vaga of vista.vagas) {
    if (!doLado(ladoNaLutaDaVaga(vista.vagas, vista.turnos, vaga)) || !naOrdem.has(vaga.tokenId)) continue
    const copia = vista.personagens.find((personagem) => personagem.id === vaga.personagemId)
    const vida = copia === undefined ? null : vidaDoPersonagem(copia, recurso)
    if (copia !== undefined && vida !== null && vida.atual <= 0 && !seguraDePe(vista.turnos.quedas, vaga.personagemId)) lista.push({ vaga, copia, vida, proporcao: 0 })
  }
  return lista
}

/** B5 (`imbuir`): o SP da técnica de golpe de mais dano que ele pode usar (0 = nenhuma de SP): o que o Imbuir deixa sobrar. */
function custoDoGolpeMaisForte(menus: readonly MenuComArma[], personagem: Personagem, sistema: SistemaDeRpg): number {
  let maior = Number.NEGATIVE_INFINITY
  let custo = 0
  for (const { tecnicas } of menus) {
    for (const tecnica of tecnicas) {
      if (!utilizavel(tecnica, personagem, sistema) || papelDaTecnica(tecnica) !== 'golpe' || tecnica.dano.tipo !== 'valor' || tecnica.dano.valor <= maior) continue
      maior = tecnica.dano.valor
      custo = tecnica.custo.tipo === 'valor' && tecnica.custo.recurso === 'sp' ? tecnica.custo.valor : 0
    }
  }
  return custo
}

/** A vez lida: o que tentar, na ordem, e (B7, com o mapa) o andar antes disso. */
interface VezLida {
  golpes: PedidoDeAcao[]
  andar: AndarDoRobo | null
}

const VEZ_SEM_NADA: VezLida = { golpes: [], andar: null }

/**
 * B9 (a), a Esperta: entre os inimigos que a regra aceita como alvo, o que cai com o melhor golpe esperado de agora
 * (`alvoDoAbate`, em roboEsperto.ts); `undefined` = nenhum cai. Com o mapa, só o que sai da casa de agora.
 */
/**
 * B9b (j), B10g-2: no abate, o golpe de "vários (até N)" vale pelo que chega no principal (`noPrincipal`), não pela soma
 * dos alvos: os que saem vão do que mais tira do principal ao que menos (estável; os barrados seguem no fim). Sem golpe de
 * vários alvos, a MESMA lista (a ordem de sempre).
 */
function pelaQuedaNoPrincipal(golpes: GolpeCandidato[]): GolpeCandidato[] {
  if (!golpes.some((golpe) => golpe.noPrincipal !== undefined)) return golpes
  const valor = (golpe: GolpeCandidato): number => golpe.noPrincipal ?? golpe.dano
  const saem = golpes.filter((golpe) => golpe.barrado !== true).sort((a, b) => valor(b) - valor(a))
  return [...saem, ...golpes.filter((golpe) => golpe.barrado === true)]
}

export function abateDaVez(vez: VezDoRobo, sugestao: SugestaoDoNpc): AbateDaVez | undefined {
  const validos = vez.opcoes.trocarAlvo ? vez.inimigos.filter((lutador) => podeSerAlvo(vez.turnos, lutador, vez.carta.tokenId)) : vez.inimigos
  const vistos = validos.map((quem): AbateDaVez => {
    const crus = candidatosNoAlvo(vez, quem)
    return { quem, crus, golpes: pelaQuedaNoPrincipal(golpesNoAlvo(vez, quem, sugestao, crus)) }
  })
  // B10b ("Ficou da L9" (e)): o golpe barrado por requisito não derruba ninguém agora.
  // B9b (j), B10g-2: o golpe de vários alvos derruba pelo que chega no principal, não pela soma dos alvos.
  const melhorQueSai = (visto: AbateDaVez): number => {
    const golpe = visto.golpes.find((candidato) => candidato.barrado !== true)
    return golpe === undefined ? 0 : (golpe.noPrincipal ?? golpe.dano)
  }
  return alvoDoAbate(vistos.map((visto) => ({ quem: visto, falta: quantoFaltaParaCair(visto.quem.copia, vez.sistema, vez.opcoes.escudoAcimaDoMaximo), melhorGolpe: melhorQueSai(visto), ameaca: golpeMaisForteDaFicha(visto.quem.copia) })))
}

/** `golpesDoRobo` com o andar da vez (B7): os golpes são os que saem da casa de agora; o andar, para onde ir antes. */
export function vezDoRobo(vista: VistaDoRobo, carta: CartaDaOrdem, opcoes: OpcoesDoRobo): VezLida {
  if (vista.golpesNaVez >= GOLPES_POR_VEZ_MAX) return VEZ_SEM_NADA
  const { turnos } = vista
  const lida = lerACarta(vista, carta, (personagem) => acoesDaCarta({ turnos, carta, personagem, sistema: vista.sistema, regras: vista.regras }), opcoes)
  if (lida === null) return VEZ_SEM_NADA
  const { alvo, sugestao } = lida
  // B9 (a), a Esperta: o inimigo que cai com um golpe de agora vem antes do sugerido e do invocado que cai logo; com ele,
  // a vez não troca o golpe por preparo (`preparoDaVez`).
  const abate = opcoes.estrategia === 'esperta' ? abateDaVez(lida.vez, sugestao) : undefined
  const vez = abate === undefined ? lida.vez : { ...lida.vez, abate: true }
  const { combate, acoes, inimigos } = vez
  const crusDoSugerido = candidatosNoAlvo(vez, alvo)
  const noSugerido = golpesNoAlvo(vez, alvo, sugestao, crusDoSugerido)
  // L2: com a invocação ligada, o invocado inimigo que cai logo vem antes do sugerido (`invocadoQueCaiLogo`).
  const invocados = new Set((turnos.invocados ?? []).map((invocado) => invocado.tokenId))
  const invocado = abate === undefined && opcoes.invocacao ? invocadoQueCaiLogo(inimigos, invocados, noSugerido[0]?.dano ?? 0) : undefined
  const crusDoInvocado = invocado === undefined ? [] : candidatosNoAlvo(vez, invocado)
  const noInvocado = invocado === undefined ? [] : golpesNoAlvo(vez, invocado, sugestao, crusDoInvocado)
  // B10 (L8a (c)), a Esperta com o mapa: o golpe que salta soma ao valor do alvo o dano dos saltos que o motor daria dali.
  const esperta = opcoes.estrategia === 'esperta'
  const pelosSaltos = esperta && abate === undefined && noInvocado.length === 0 && temSalto(vez) ? alvoPelosSaltos(vez, sugestao, { quem: alvo, crus: crusDoSugerido, golpes: noSugerido }) : undefined
  const escolhidos = abate !== undefined ? abate.golpes : noInvocado.length > 0 ? noInvocado : (pelosSaltos?.golpes ?? noSugerido)
  // L9 (ROB), a Esperta: o golpe barrado por um requisito em si que vale 2x o melhor de agora: o que o libera vem antes (a
  // condição em si, o Concentrar), ou o golpe que sobe o acumulador vai na frente. Sem preparo no último golpe da vez.
  const liberacao = opcoes.estrategia === 'esperta' && vista.golpesNaVez < GOLPES_POR_VEZ_MAX - 1 ? liberacaoDaVez(vez, escolhidos) : null
  const golpes = comOPreparoNaFrente(vez, escolhidos, liberacao)
  // B7: o andar mira o mesmo alvo dos golpes (o abate, o invocado que cai logo, senão o sugerido); sem mapa, nada a medir.
  const naVez = abate !== undefined ? { quem: abate.quem, crus: abate.crus } : invocado !== undefined && noInvocado.length > 0 ? { quem: invocado, crus: crusDoInvocado } : (pelosSaltos ?? { quem: alvo, crus: crusDoSugerido })
  // O último golpe da vez fica para a cura e o golpe: o preparo de ação livre não toma o lugar do ataque.
  const ultimo = vista.golpesNaVez >= GOLPES_POR_VEZ_MAX - 1
  const reviveres = revives(vez)
  const curasDaVez = opcoes.cura ? curas(vez) : []
  const ajudasDaVez = !ultimo && opcoes.apoio ? ajudas(vez, golpes.length > 0) : []
  // B9b (EMQ): o dissipar puro, só a Esperta, pela opção do apoio.
  const dissiparesDaVez = !ultimo && opcoes.apoio && opcoes.estrategia === 'esperta' ? dissipares(vez) : []
  const liberam = liberacao !== null && opcoes.apoio ? pedidosQueLiberam(vez, liberacao) : []
  // B10 (L7c (k)), a Esperta com o mapa: a troca de lugar, o Resgate e a Muralha (`terrenos`), antes do outro preparo.
  const terrenosDaVez = !ultimo && esperta ? terrenos(vez) : []
  const preparo = ultimo ? [] : [...terrenosDaVez, ...liberam, ...(opcoes.formas ? formas(vez) : []), ...(opcoes.contraAtaque ? comandos(vez) : []), ...dissiparesDaVez, ...ajudasDaVez]
  // B7c (b): o apoio (reviver, curar, ajudar) no aliado vem antes do andar até o inimigo: fica onde alcança, ou anda até lá.
  const apoio = vez.mapa === null ? null : andarDoApoio(vez, [...reviveres, ...curasDaVez, ...ajudasDaVez])
  // L7 (MOV): nada alcança daqui: o salto até a casa de onde o melhor golpe alcança vem antes do golpe, e no lugar do andar.
  const saltos = golpes.length > 0 || ultimo || apoio !== null ? [] : saltoDaVez(vez, naVez.quem, emOrdem([...naVez.crus], sugestao))
  // B10 (L8b (a)), a Esperta: nada alcança daqui: a armadilha no caminho do inimigo mais perto, no lugar do andar.
  const armadilha = esperta && golpes.length === 0 && !ultimo && apoio === null && saltos.length === 0 ? armadilhaDaVez(vez) : []
  const andar = vez.mapa === null || apoio === 'fica' || saltos.length > 0 || armadilha.length > 0 ? null : (apoio ?? andarDaVez(vez, naVez.quem, emOrdem([...naVez.crus], sugestao)))
  const podeConcentrar = opcoes.concentrar && motivoDoConcentrar(combate, acoes, chaveDaVez(turnos.rodada, carta.id)) === null
  const deGraca = podeConcentrar && acaoDoConcentrar(acoes, combate?.carga ?? 0) === 'livre'
  const emRecarga = podeConcentrar && !deGraca ? maiorEmRecarga(vez) : 0
  // L9 (ROB): a carga que o golpe barrado pede (o requisito "Concentração N") também carrega antes do golpe.
  const antesDoGolpe = deGraca || (podeConcentrar && liberacao?.tipo === 'carga') || (emRecarga > 0 && emRecarga >= VANTAGEM_PARA_ESPERAR * (golpes[0]?.dano ?? 0))
  return {
    golpes: [
      ...reviveres,
      ...curasDaVez,
      ...preparo,
      ...saltos,
      ...armadilha,
      ...(antesDoGolpe ? [CONCENTRAR] : []),
      // B10b (L8c (d)), a Esperta com o mapa: o golpe de "quem usa escolhe" leva os saltos que rendem mais que os do motor.
      ...golpes.map((golpe) => (esperta ? pedidoComOsSaltos(vez, golpe) : golpe.pedido)),
      ...(podeConcentrar && !antesDoGolpe ? [CONCENTRAR] : []),
    ],
    andar,
  }
}
