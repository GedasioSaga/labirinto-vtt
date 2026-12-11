/** O robô no mapa: o salto, o terreno, a muralha, a armadilha, o andar até o alvo e o andar do apoio, tirado de robo.ts na Fase 3 da arrumação. */
import { type SugestaoDoNpc } from '../../batalha/golpe'
import { type AcoesDaVez, type TecnicaNoMenu } from '../../batalha/acoes'
import { type PedidoDeAcao } from '../../batalha/combate'
import { regrasDoSelo } from '../../batalha/condicoes'
import { armasDe } from '../../batalha/leituraDaFicha'
import { pecasDoCartao } from '../../batalha/mecanica/leitura'
import { ABA_DAS_TECNICAS } from '../../batalha/leituraDaFicha'
import { type Personagem } from '../../personagem'
import type { TipoDoGolpe } from '../../condicoes/modelo'
import { type TecnicaDoRobo } from '../roboDosItens'
import { alcanceDoGolpe, mudancasDoAlcanceDeQuemAge } from '../../batalha/alcance/doGolpe'
import type { FormaDoAlcance } from '../../batalha/alcance/forma'
import { casasDaFormaDeQuemUsa, conjuntoDasCasas } from '../../batalha/alcance/quemEntra'
import { distanciaEntreFichas, pegadaDaCasa, type Casa, type PegadaNaGrade } from '../../batalha/area'
import type { ParedeDoPasso } from '../../batalha/blocos'
import { motivoDoBloqueio } from '../../batalha/condicoes'
import { alcancaOAlvo, caminhoDoAndar, CASAS_SEM_LIMITE, destinoDoAndar, formaDeArea } from '../movimentoDoRobo'
import { quantoFaltaParaCair, tiposDoGolpeDoRobo } from '../roboEsperto'
import { casaDaArmadilha, chegadaDoPuxao, chegaLongeDosInimigos, jeitoDoTerreno, ladoDaMuralha, pontoDaMuralha, quemResgatar, quemTrocar, rendeDosSaltos, saltosQueRendem, valorDosSaltos, type FichaNoTerreno, type RendeDoSalto } from '../roboDoTerreno'
import { type MapaDaVista, type AndarDoRobo, type Lutador, type VezDoRobo, type GolpeCandidato, type AbateDaVez } from './tipos'
import { podeSerAlvo } from './lutadores'
import { utilizavel, papelDaTecnica, custaOGolpe, preparoDaVez, tecnicasDeApoio } from './leituraDaTecnica'
import { comOnde, tokensDoPedido, pedidoDaTecnica, pedidoForaDoGolpe } from './pedidos'
import { grupoDoCartao, fichasDaVez, alcancaDe, pesoNoAlvo, golpesNoAlvo, candidatosNoAlvo } from './golpes'

/**
 * L7 (MOV): o Mover até a casa escolhida da técnica (as casas dele e o alcance da área); `null` = a técnica não salta.
 * L7h (fila nº 14e (b)): `metal` = o "há metal ali?" (o Passo de Tração).
 */
export function saltoDaTecnica(cartao: TecnicaNoMenu['cartao']): { casas: number; alcance: number | undefined; metal: boolean } | null {
  const pecas = pecasDoCartao(cartao)
  const mover = pecas?.efeitos.find((efeito) => efeito.tipo === 'mover')
  return pecas === null || mover === undefined || mover.tipo !== 'mover' || mover.ate !== 'casa' ? null : { casas: mover.casas, alcance: pecas.alvo.alcance, metal: mover.metal === true }
}

/** L7 (MOV): a casa livre a até `teto` casas de `de` que `serve`, a mais perto do alvo; empate, a mais perto de quem usa. */
function casaDoSalto(mapa: MapaDaVista, tokenId: string, de: PegadaNaGrade, doAlvo: PegadaNaGrade, teto: number, serve: (aqui: PegadaNaGrade) => boolean): Casa | null {
  let escolhida: { casa: Casa; doAlvo: number; deMim: number } | null = null
  for (let col = Math.max(0, de.col - teto); col <= Math.min(mapa.alcance.colunas - 1, de.col + teto); col++) {
    for (let row = Math.max(0, de.row - teto); row <= Math.min(mapa.alcance.linhas - 1, de.row + teto); row++) {
      const casa = { col, row }
      const aqui = pegadaDaCasa(casa)
      if ((col === de.col && row === de.row) || mapa.ocupada(casa, tokenId) || !serve(aqui)) continue
      const medida = { casa, doAlvo: distanciaEntreFichas(aqui, doAlvo), deMim: distanciaEntreFichas(aqui, de) }
      if (escolhida === null || medida.doAlvo < escolhida.doAlvo || (medida.doAlvo === escolhida.doAlvo && medida.deMim < escolhida.deMim)) escolhida = medida
    }
  }
  return escolhida === null ? null : escolhida.casa
}

/**
 * L7 do laboratório (MOV, opção `mapa`): sem golpe que alcance da casa de agora, a técnica que leva quem usa até a casa
 * escolhida (o salto, o teleporte): a casa livre a até N casas (as do Mover e o alcance da área) mais perto do alvo, de
 * onde o melhor golpe alcança (`alcancaDe`); empate, a mais perto de quem usa. `[]` = sem mapa, sem a técnica, ou nenhuma
 * casa serve. L7h (fila nº 14e (b)): com o "há metal ali?" e um objeto Metálico no mapa, a casa livre colada no objeto (de
 * onde o melhor golpe alcança) vem depois dessa: o host recusa a de antes quando não há metal nela, e o robô tenta a seguinte.
 */
export function saltoDaVez(vez: VezDoRobo, alvo: Lutador, emOrdemDeQualquerCasa: readonly GolpeCandidato[]): PedidoDeAcao[] {
  const { mapa, personagem, sistema, carta } = vez
  const [melhor] = emOrdemDeQualquerCasa
  const de = mapa?.pegada(carta.tokenId) ?? null
  const doAlvo = mapa?.pegada(alvo.vaga.tokenId) ?? null
  if (mapa === null || melhor === undefined || de === null || doAlvo === null) return []
  const fichas = fichasDaVez(vez, mapa)
  const alcanca = (aqui: PegadaNaGrade): boolean => alcancaDe(mapa, melhor, aqui, fichas)
  for (const tecnica of tecnicasDeApoio(vez)) {
    const salto = saltoDaTecnica(tecnica.cartao)
    if (!utilizavel(tecnica, personagem, sistema) || salto === null) continue
    const teto = Math.min(salto.casas, salto.alcance ?? salto.casas)
    const casas: Casa[] = []
    const escolhida = casaDoSalto(mapa, carta.tokenId, de, doAlvo, teto, alcanca)
    if (escolhida !== null) casas.push(escolhida)
    const metal = salto.metal ? (mapa.casasDeMetal ?? []) : []
    const coladaNoMetal = (aqui: PegadaNaGrade): boolean => alcanca(aqui) && metal.some((objeto) => distanciaEntreFichas(aqui, pegadaDaCasa(objeto)) <= 1)
    const colada = metal.length === 0 ? null : casaDoSalto(mapa, carta.tokenId, de, doAlvo, teto, coladaNoMetal)
    if (colada !== null && (escolhida === null || colada.col !== escolhida.col || colada.row !== escolhida.row)) casas.push(colada)
    if (casas.length > 0) {
      const pedido = pedidoForaDoGolpe(vez, tecnica, [])
      return casas.map((casa) => comOnde(pedido, { ponto: casa }))
    }
  }
  return []
}

/** B10: os de pé de `lutadores` com a casa na grade e a parte da vida (o caído conta 0), na ordem dada. */
function noTerreno(mapa: MapaDaVista, lutadores: readonly Lutador[]): FichaNoTerreno[] {
  return lutadores.flatMap((lutador) => {
    const ficha = mapa.pegada(lutador.vaga.tokenId)
    return ficha === null ? [] : [{ tokenId: lutador.vaga.tokenId, ficha, proporcao: lutador.proporcao }]
  })
}

/**
 * B10 ("Ficou da L7c" (k) do laboratório), a Esperta com o mapa: as técnicas sem dano que só mexem no terreno
 * (`jeitoDoTerreno`, em roboDoTerreno.ts). A troca de lugar com o aliado ferido colado num inimigo (`quemTrocar`), o Resgate
 * do aliado caído ou abaixo da metade colado num inimigo (`quemResgatar`; os caídos só com a opção `reviver`) e a Muralha
 * entre quem usa e o inimigo de alcance curto mais perto (`muralhaDaVez`). A que custa o golpe sai só quando a vez pode
 * trocar o golpe por preparo (sem abate). Sem mapa, nada (o lugar não existe).
 */
export function terrenos(vez: VezDoRobo): PedidoDeAcao[] {
  const { mapa, personagem, sistema, carta } = vez
  const de = mapa?.pegada(carta.tokenId) ?? null
  if (mapa === null || de === null) return []
  const preparo = preparoDaVez(vez)
  const eu: FichaNoTerreno = { tokenId: carta.tokenId, ficha: de, proporcao: vez.eu?.proporcao ?? 1 }
  const inimigos = noTerreno(mapa, vez.inimigos).map((inimigo) => inimigo.ficha)
  const lista: PedidoDeAcao[] = []
  for (const tecnica of tecnicasDeApoio(vez)) {
    const jeito = jeitoDoTerreno(pecasDoCartao(tecnica.cartao))
    if (jeito === null || !utilizavel(tecnica, personagem, sistema) || (custaOGolpe(tecnica.acao) && !preparo)) continue
    const alcance = alcanceDoGolpe(tecnica.cartao, grupoDoCartao(tecnica.cartao.id), mudancasDoAlcanceDeQuemAge(vez.turnos.selos, carta.tokenId, vez.personagem, vez.sistema))
    if (jeito === 'muralha') {
      const pedido = alcance === null ? null : muralhaDaVez(vez, mapa, tecnica, de, alcance.forma)
      if (pedido !== null) lista.push(pedido)
      continue
    }
    const mover = pecasDoCartao(tecnica.cartao)?.efeitos.find((efeito) => efeito.tipo === 'mover')
    const casas = mover?.tipo === 'mover' ? mover.casas : 0
    // B10i ("Ficou da B10-robô" (e)): a casa de chegada do aliado não pode ficar colada em inimigo. Na troca ele vai para a
    // casa de quem usa (com o tamanho dele); no Resgate, pelo caminho do puxão do motor (`chegadaDoPuxao`).
    const chegaSalvo = (aliado: FichaNoTerreno): boolean => {
      const chegada = jeito === 'troca' ? { ...aliado.ficha, col: de.col, row: de.row } : chegadaDoPuxao(de, aliado.ficha, casas, (casa) => !mapa.ocupada(casa, aliado.tokenId), mapa.alcance)
      return chegaLongeDosInimigos(chegada, inimigos)
    }
    // A troca leva o alvo a até as casas do Mover; o Resgate, o alcance da técnica (sem alcance definido, qualquer casa).
    const alcanca = (aliado: FichaNoTerreno): boolean =>
      (jeito !== 'troca' || distanciaEntreFichas(de, aliado.ficha) <= casas) && (alcance === null || alcance.forma.tipo === 'si' || alcancaOAlvo(alcance.forma, de, aliado, mapa.alcance)) && chegaSalvo(aliado)
    const aliados = noTerreno(mapa, jeito === 'resgate' ? [...vez.caidos, ...vez.aliados] : vez.aliados)
    const alvoId = jeito === 'troca' ? quemTrocar(eu, aliados, inimigos, alcanca) : quemResgatar(eu, aliados, inimigos, alcanca)
    if (alvoId !== null) lista.push(pedidoForaDoGolpe(vez, tecnica, [{ tokenId: alvoId, dano: null }]))
  }
  return lista
}

/** B10: as casas do golpe mais longe da ficha (as técnicas de dano e as armas; sem arma, o Atacar desarmado); sem alcance definido, sem fim. */
function alcanceMaiorDaFicha(copia: Personagem): number {
  const casasDe = (forma: FormaDoAlcance | undefined): number => (forma === undefined ? Number.POSITIVE_INFINITY : forma.tipo === 'si' ? 0 : forma.tipo === 'frente' ? forma.lado : forma.ate)
  const armas = armasDe(copia)
  let maior = armas.length === 0 ? casasDe(alcanceDoGolpe(null, 'armas', [])?.forma) : 0
  for (const arma of armas) maior = Math.max(maior, casasDe(alcanceDoGolpe(arma, 'armas', [])?.forma))
  for (const cartao of copia.abas[ABA_DAS_TECNICAS] ?? []) {
    if (pecasDoCartao(cartao)?.dano === undefined) continue
    maior = Math.max(maior, casasDe(alcanceDoGolpe(cartao, 'habilidades', [])?.forma))
  }
  return maior
}

/** B10: o alcance que conta como curto para a Muralha (o corpo a corpo: a casa colada). */
const ALCANCE_CURTO = 1

/**
 * B10 (L7c (k) 3): a Muralha entre quem usa e o inimigo de alcance curto mais perto (`ladoDaMuralha`), quando quem usa não
 * tem Muralha de pé. `null` = nenhum inimigo de alcance curto, ou nenhuma direção que corte o caminho.
 */
function muralhaDaVez(vez: VezDoRobo, mapa: MapaDaVista, tecnica: TecnicaDoRobo, de: PegadaNaGrade, forma: FormaDoAlcance): PedidoDeAcao | null {
  const { carta } = vez
  if ((vez.turnos.zonas ?? []).some((zona) => zona.donoTokenId === carta.tokenId && zona.muralha !== undefined)) return null
  const curtos = noTerreno(mapa, vez.inimigos.filter((inimigo) => alcanceMaiorDaFicha(inimigo.copia) <= ALCANCE_CURTO))
  const [maisPerto] = [...curtos].sort((a, b) => distanciaEntreFichas(de, a.ficha) - distanciaEntreFichas(de, b.ficha))
  if (maisPerto === undefined) return null
  const livre = (casa: Casa): boolean => !mapa.ocupada(casa, carta.tokenId)
  // B10i ("Ficou da B10-robô" (c)): a Muralha "num ponto" (sem direção) vai no centro que mais corta o caminho.
  if (forma.tipo === 'ponto') {
    const ponto = pontoDaMuralha(forma, de, maisPerto.ficha, livre, mapa.alcance)
    return ponto === null ? null : comOnde(pedidoForaDoGolpe(vez, tecnica, []), { ponto })
  }
  const lado = ladoDaMuralha(forma, de, maisPerto.ficha, livre, mapa.alcance)
  return lado === null ? null : comOnde(pedidoForaDoGolpe(vez, tecnica, []), { direcao: lado })
}

/** B10: a casa livre colada em `eu` mais perto de `de` (onde quem vem de `de` para ao chegar); `null` = nenhuma livre. */
function casaColadaMaisPerto(eu: PegadaNaGrade, de: PegadaNaGrade, livre: (casa: Casa) => boolean, mapa: MapaDaVista): Casa | null {
  let melhor: { casa: Casa; distancia: number } | null = null
  for (let col = eu.col - 1; col <= eu.col + eu.tamanho; col += 1) {
    for (let row = eu.row - 1; row <= eu.row + eu.tamanho; row += 1) {
      const casa = { col, row }
      if (col < 0 || row < 0 || col >= mapa.alcance.colunas || row >= mapa.alcance.linhas || !livre(casa)) continue
      const distancia = distanciaEntreFichas(pegadaDaCasa(casa), de)
      if (distancia > 0 && distanciaEntreFichas(pegadaDaCasa(casa), eu) === 1 && (melhor === null || distancia < melhor.distancia)) melhor = { casa, distancia }
    }
  }
  return melhor?.casa ?? null
}

/** B10 (L8b): a técnica de golpe cuja zona é armadilha, com a área "em volta de uma casa" (o centro escolhido). */
function ehArmadilhaNumaCasa(tecnica: TecnicaNoMenu): boolean {
  const pecas = pecasDoCartao(tecnica.cartao)
  const forma = pecas?.alvo.forma
  return pecas !== null && forma !== undefined && 'centro' in forma && forma.centro === 'ponto' && pecas.efeitos.some((efeito) => efeito.tipo === 'zona' && efeito.armadilha !== undefined)
}

/**
 * B10 ("Ficou da L8b" (a) do laboratório), a Esperta com o mapa, quando nenhum golpe alcança daqui: a armadilha no caminho
 * do inimigo mais perto até quem usa (`caminhoDoAndar`, o mesmo andar do robô), na 1ª casa dele que a área alcança
 * (`casaDaArmadilha`), no lugar do andar. Com um inimigo no alcance a armadilha cai nele como golpe (dispara na hora, o
 * mesmo dano sem esperar). Uma armadilha de pé de quem usa basta. `[]` = sem a técnica, ou nenhuma casa do caminho alcança.
 */
export function armadilhaDaVez(vez: VezDoRobo): PedidoDeAcao[] {
  const { mapa, carta, personagem, sistema } = vez
  const de = mapa?.pegada(carta.tokenId) ?? null
  if (mapa === null || de === null) return []
  if ((vez.turnos.zonas ?? []).some((zona) => zona.donoTokenId === carta.tokenId && zona.armadilha !== undefined)) return []
  const [maisPerto] = noTerreno(mapa, vez.inimigos).sort((a, b) => distanciaEntreFichas(de, a.ficha) - distanciaEntreFichas(de, b.ficha))
  if (maisPerto === undefined) return []
  const livre = (casa: Casa): boolean => !mapa.ocupada(casa, carta.tokenId)
  const chegada = casaColadaMaisPerto(de, maisPerto.ficha, livre, mapa)
  const andar = chegada === null ? null : caminhoDoAndar(maisPerto.ficha, chegada, mapa.alcance.colunas, mapa.alcance.linhas, (casa) => mapa.ocupada(casa, maisPerto.tokenId), mapa.paredes)
  if (andar === null) return []
  for (const tecnica of tecnicasDeApoio(vez)) {
    if (!utilizavel(tecnica, personagem, sistema) || papelDaTecnica(tecnica, true) !== 'golpe' || !ehArmadilhaNumaCasa(tecnica)) continue
    const alcance = alcanceDoGolpe(tecnica.cartao, grupoDoCartao(tecnica.cartao.id), mudancasDoAlcanceDeQuemAge(vez.turnos.selos, carta.tokenId, vez.personagem, vez.sistema))
    if (alcance === null) continue
    const casa = casaDaArmadilha(andar.caminho, conjuntoDasCasas(casasDaFormaDeQuemUsa(alcance.forma, de, null, mapa.alcance)), livre)
    if (casa !== null) return [comOnde(pedidoDaTecnica(tecnica, sistema, null, [], tecnica.perfurante, vez.imbuir), { ponto: casa })]
  }
  return []
}

/**
 * B10 (L8a): a ficha tem técnica com o 2º golpe que salta (sem ela, a escolha do alvo pelos saltos nem roda). B10g ("Ficou da
 * B10f" (h)): ou o item que salta (`vez.itens`, com `consumiveis`): o golpe dele já entra em `golpesNoAlvo` (`tecnicasDeGolpe`).
 */
export function temSalto(vez: VezDoRobo): boolean {
  const salta = (tecnica: TecnicaNoMenu): boolean => pecasDoCartao(tecnica.cartao)?.dano?.segundoGolpe?.salta !== undefined
  return vez.mapa !== null && (vez.menus.some((menu) => menu.tecnicas.some(salta)) || vez.itens.some((item) => salta(item.tecnica)))
}

/**
 * B10 (L8a): o dano que os saltos do golpe dariam dali, saindo do último alvo do pedido; 0 = não salta. B10e ("Ficou da
 * B10c" (c) e "Ficou da B10-robô" (d)): pelo peso da Esperta em cada salto (`rendeNoSalto`: o "toma 0" e o que passa da vida
 * não contam) e, com "quem usa escolhe", pela cadeia que ela manda (`valorDosSaltos`), não pela do motor com o dano cru.
 */
function rendeDoGolpe(vez: VezDoRobo, golpe: GolpeCandidato): number {
  const { mapa } = vez
  const { pedido } = golpe
  const alvos = pedido.tipo === 'habilidade' || pedido.tipo === 'item' ? pedido.alvos : []
  const ultimo = alvos[alvos.length - 1]
  const ficha = ultimo === undefined || mapa === null ? null : mapa.pegada(ultimo.tokenId)
  if (golpe.salta === undefined || mapa === null || ultimo === undefined || ultimo.dano === null || ficha === null) return 0
  const pegos = new Set(alvos.map((alvo) => alvo.tokenId))
  const livres = naOrdemDasCartas(vez, vez.inimigos.filter((inimigo) => !pegos.has(inimigo.vaga.tokenId)))
  const tecnica = [...vez.menus.flatMap((menu) => menu.tecnicas), ...vez.itens.map((item) => item.tecnica)].find((uma) => uma.cartao.id === golpe.cartaoId)
  if (tecnica === undefined) return rendeDosSaltos(ficha, ultimo.dano, noTerreno(mapa, livres), golpe.salta, mapa.alcance)
  const tipos = tiposDoGolpeDoRobo(tecnica.cartao, pedido.tipo === 'habilidade' ? pedido.respostas : undefined)
  return valorDosSaltos(ficha, ultimo.dano, noTerreno(mapa, livres), golpe.salta, mapa.alcance, rendeNoSalto(vez, livres, tecnica.cartao.nome, tipos))
}

/**
 * B10f ("Ficou da B10e" (c), a 2ª metade do "Ficou da B10-robô" (d)): os inimigos na ordem das cartas da cena, a que o motor
 * dá aos candidatos do salto (`baseDosSaltos` em golpe.ts): no empate de distância o salto vai no 1º das cartas, e o robô
 * contava pelo 1º da ordem dele (do mais ferido ao menos). Quem não tem carta vai no fim, na ordem de antes.
 */
function naOrdemDasCartas(vez: VezDoRobo, lutadores: readonly Lutador[]): Lutador[] {
  const ordem = new Map<string, number>()
  vez.turnos.cartas.forEach((carta, indice) => {
    if (!ordem.has(carta.tokenId)) ordem.set(carta.tokenId, indice)
  })
  const lugar = (lutador: Lutador): number => ordem.get(lutador.vaga.tokenId) ?? vez.turnos.cartas.length
  return [...lutadores].sort((a, b) => lugar(a) - lugar(b))
}

/** B10b e B10e: o que um salto de `dano` rende no inimigo livre `tokenId`, pelo peso da Esperta (`pesoNoAlvo`) e o que falta para ele cair. */
function rendeNoSalto(vez: VezDoRobo, livres: readonly Lutador[], nome: string, tipos: readonly TipoDoGolpe[]): (tokenId: string, dano: number) => RendeDoSalto {
  return (tokenId, dano) => {
    const quem = livres.find((inimigo) => inimigo.vaga.tokenId === tokenId)
    if (quem === undefined) return { abate: false, dano: 0 }
    const peso = pesoNoAlvo(vez, quem, nome, tipos, dano)
    const falta = quantoFaltaParaCair(quem.copia, vez.sistema, vez.opcoes.escudoAcimaDoMaximo)
    return falta === null ? { abate: false, dano: peso } : { abate: peso >= falta, dano: Math.min(peso, falta) }
  }
}

/**
 * B10b ("Ficou da L8c" (d) do laboratório), a Esperta com o mapa: o golpe de "quem usa escolhe para quem salta" leva no pedido
 * os saltos que rendem mais que os do motor (`saltosQueRendem`: mais inimigos derrubados, depois mais dano que conta, pelo
 * peso da Esperta em cada um). Rende igual: o pedido de antes, sem `saltos` (o motor salta para o mais perto). L8f ("Ficou
 * da L8e" (d) do laboratório): o item que salta leva os mesmos `saltos` (o pedido `item` os leva desde a L8e), pela técnica
 * que o item vira (`vez.itens`); o dano cru de cada alvo vai no pedido do item como no da técnica (`golpeNosAlvos`).
 */
export function pedidoComOsSaltos(vez: VezDoRobo, golpe: GolpeCandidato): PedidoDeAcao {
  const { mapa } = vez
  const { pedido } = golpe
  if (golpe.salta?.escolhe !== true || mapa === null || (pedido.tipo !== 'habilidade' && pedido.tipo !== 'item')) return pedido
  const ultimo = pedido.alvos[pedido.alvos.length - 1]
  const ficha = ultimo === undefined ? null : mapa.pegada(ultimo.tokenId)
  const tecnica = pedido.tipo === 'item' ? vez.itens.find((item) => item.vaga.id === pedido.vagaId)?.tecnica : vez.menus.flatMap((menu) => menu.tecnicas).find((uma) => uma.cartao.id === golpe.cartaoId)
  if (ultimo === undefined || ultimo.dano === null || ficha === null || tecnica === undefined) return pedido
  const pegos = new Set(pedido.alvos.map((alvo) => alvo.tokenId))
  const livres = naOrdemDasCartas(vez, vez.inimigos.filter((inimigo) => !pegos.has(inimigo.vaga.tokenId)))
  const tipos = tiposDoGolpeDoRobo(tecnica.cartao, pedido.respostas)
  const saltos = saltosQueRendem(ficha, ultimo.dano, noTerreno(mapa, livres), golpe.salta, mapa.alcance, rendeNoSalto(vez, livres, tecnica.cartao.nome, tipos))
  return saltos === null ? pedido : { ...pedido, saltos }
}

/**
 * B10 ("Ficou da L8a" (c) do laboratório), a Esperta com o mapa: o valor de cada inimigo é o do melhor golpe nele somado ao
 * que os saltos dele rendem dali; o que vale mais que o alvo de sempre (o sugerido) vira o alvo, com esse golpe na frente.
 * Empate fica com o de sempre. `undefined` = o de sempre vale mais, ou o melhor nele não salta (nada muda).
 */
export function alvoPelosSaltos(vez: VezDoRobo, sugestao: SugestaoDoNpc, deSempre: AbateDaVez): AbateDaVez | undefined {
  const validos = vez.opcoes.trocarAlvo ? vez.inimigos.filter((lutador) => podeSerAlvo(vez.turnos, lutador, vez.carta.tokenId)) : vez.inimigos
  let melhor: { visto: AbateDaVez; golpe: GolpeCandidato; valor: number; rende: number } | null = null
  // O de sempre primeiro: no empate, ele fica.
  for (const quem of [deSempre.quem, ...validos.filter((lutador) => lutador !== deSempre.quem)]) {
    const crus = quem === deSempre.quem ? deSempre.crus : candidatosNoAlvo(vez, quem)
    const golpes = quem === deSempre.quem ? deSempre.golpes : golpesNoAlvo(vez, quem, sugestao, crus)
    for (const golpe of golpes) {
      const rende = rendeDoGolpe(vez, golpe)
      const valor = golpe.dano + rende
      if (melhor === null || valor > melhor.valor) melhor = { visto: { quem, crus, golpes }, golpe, valor, rende }
    }
  }
  if (melhor === null || melhor.rende === 0) return undefined
  const { visto, golpe } = melhor
  return { ...visto, golpes: [golpe, ...visto.golpes.filter((outro) => outro !== golpe)] }
}

/** B7c (b): o cartão do pedido de apoio (a técnica da ficha ou o item da mochila); `null` = outro pedido. */
function cartaoDoApoio(vez: VezDoRobo, pedido: PedidoDeAcao): TecnicaNoMenu['cartao'] | null {
  if (pedido.tipo === 'habilidade') return tecnicasDeApoio(vez).find((tecnica) => tecnica.cartao.id === pedido.cartaoId)?.cartao ?? null
  if (pedido.tipo === 'item') return vez.itens.find((item) => item.vaga.id === pedido.vagaId)?.tecnica.cartao ?? null
  return null
}

/**
 * B7c (b): o andar até o aliado do apoio (`apoios`: o reviver, a cura e a ajuda, na ordem da vez), com o mapa. O primeiro
 * pedido de alvo escolhido num aliado (ou num caído) que já alcança daqui segura a ficha onde está (`'fica'`: o apoio
 * sai antes do andar até o inimigo); o que alcança de uma casa livre no que sobra do limite da vez faz andar até a mais
 * perto delas. `null` = nenhum apoio a buscar nesta vez: o andar de sempre, até o inimigo. Decisões do Claude (01/12): o
 * aliado que nem andando se alcança nesta vez não puxa a ficha (ela segue para o inimigo); a área de apoio (a cura em
 * volta) e o apoio "em si" saem de onde estiverem, como antes.
 */
export function andarDoApoio(vez: VezDoRobo & { acoes: AcoesDaVez }, apoios: readonly PedidoDeAcao[]): AndarDoRobo | 'fica' | null {
  const { mapa, acoes, carta } = vez
  const de = mapa?.pegada(carta.tokenId) ?? null
  if (mapa === null || de === null) return null
  const inimigosDePe = new Set(vez.inimigos.map((inimigo) => inimigo.vaga.tokenId))
  const restante = motivoDoBloqueio(vez.turnos.selos, carta.tokenId, 'naoMove') !== null ? 0 : (acoes.blocos.limite ?? CASAS_SEM_LIMITE) - acoes.blocos.andados
  for (const pedido of apoios) {
    const cartao = cartaoDoApoio(vez, pedido)
    const alvoId = tokensDoPedido(pedido)[0]
    if (cartao === null || alvoId === undefined || alvoId === carta.tokenId || inimigosDePe.has(alvoId)) continue
    const alcance = alcanceDoGolpe(cartao, grupoDoCartao(cartao.id), mudancasDoAlcanceDeQuemAge(vez.turnos.selos, carta.tokenId, vez.personagem, vez.sistema))
    const ficha = mapa.pegada(alvoId)
    if (alcance === null || alcance.forma.tipo === 'si' || formaDeArea(alcance.forma) || ficha === null) continue
    const { forma } = alcance
    const alcanca = (quemUsa: PegadaNaGrade): boolean => alcancaOAlvo(forma, quemUsa, { tokenId: alvoId, ficha }, mapa.alcance)
    if (alcanca(de)) return 'fica'
    if (restante <= 0) continue
    const para = destinoDoAndar({ de, restante, colunas: mapa.alcance.colunas, linhas: mapa.alcance.linhas, ocupada: (casa) => mapa.ocupada(casa, carta.tokenId), golpes: [alcanca], alvo: null, ...paredesDa(mapa) })
    if (para !== null) return { tokenId: carta.tokenId, de: { col: de.col, row: de.row }, para, semLimite: acoes.blocos.limite === null }
  }
  return null
}

/** L7 (MUR): as paredes da Muralha para o pedido do andar (`destinoDoAndar`); sem Muralha, nada. */
function paredesDa(mapa: MapaDaVista): { paredes?: readonly ParedeDoPasso[] } {
  const { paredes } = mapa
  return paredes === undefined || paredes.length === 0 ? {} : { paredes }
}

/**
 * B7 (`mapa`): para onde a ficha anda antes dos golpes (`destinoDoAndar`, em `movimentoDoRobo.ts`): os golpes no alvo na
 * ordem do robô, de qualquer casa; o que sobra do limite da vez (sem rank de Agilidade, `CASAS_SEM_LIMITE`). Quem não pode
 * se mover (o bloqueio `naoMove`) fica. `null` = sem mapa, já alcança, ou nada a ganhar andando.
 */
export function andarDaVez(vez: VezDoRobo & { acoes: AcoesDaVez }, alvo: Lutador, emOrdemDeQualquerCasa: readonly GolpeCandidato[]): AndarDoRobo | null {
  const { mapa, acoes, carta } = vez
  if (mapa === null || motivoDoBloqueio(vez.turnos.selos, carta.tokenId, 'naoMove') !== null) return null
  const restante = (acoes.blocos.limite ?? CASAS_SEM_LIMITE) - acoes.blocos.andados
  const de = mapa.pegada(carta.tokenId)
  if (restante <= 0 || de === null) return null
  const fichas = fichasDaVez(vez, mapa)
  const golpes = emOrdemDeQualquerCasa.map((golpe) => (quemUsa: PegadaNaGrade) => alcancaDe(mapa, golpe, quemUsa, fichas))
  const grade = { de, restante, colunas: mapa.alcance.colunas, linhas: mapa.alcance.linhas, ocupada: (casa: Casa) => (mapa.ocupadaNoAndar === undefined ? mapa.ocupada(casa, carta.tokenId) : mapa.ocupadaNoAndar(casa, carta.tokenId)), ...paredesDa(mapa), contornar: vez.opcoes.contornar }
  // B7c (b2): quem pôs a Guarda fica a até N casas de cada colega guardado; longe dele, volta antes de tudo.
  const guardados = guardadosDaVez(vez, mapa)
  const perto = (pegada: PegadaNaGrade): boolean => guardados.every((guardado) => distanciaEntreFichas(pegada, guardado.ficha) <= guardado.casas)
  const [primeiro] = guardados
  const para =
    primeiro !== undefined && !perto(de)
      ? destinoDoAndar({ ...grade, golpes: [perto], alvo: primeiro.ficha })
      : destinoDoAndar({ ...grade, golpes, alvo: mapa.pegada(alvo.vaga.tokenId), ...(guardados.length === 0 ? {} : { permitida: (casa: Casa) => perto(pegadaDaCasa(casa)) }) })
  return para === null ? null : { tokenId: carta.tokenId, de: { col: de.col, row: de.row }, para, semLimite: acoes.blocos.limite === null }
}

/**
 * B7c (b2): os colegas de pé que a Guarda desta ficha protege (o selo com `RegrasDoSelo.guarda` que ela pôs, `posPor`), com
 * a distância da guarda: a mesma leitura do host (`guardaNoAlvo` em lib/batalha/guarda.ts). Vazio = ninguém a guardar.
 */
function guardadosDaVez(vez: VezDoRobo, mapa: MapaDaVista): { ficha: PegadaNaGrade; casas: number }[] {
  const { carta } = vez
  const guardados: { ficha: PegadaNaGrade; casas: number }[] = []
  for (const selo of vez.turnos.selos ?? []) {
    const guarda = regrasDoSelo(selo)?.guarda
    if (guarda === undefined || selo.posPor === undefined || selo.posPor !== carta.personagemId || selo.tokenId === carta.tokenId) continue
    if (!vez.aliados.some((aliado) => aliado.vaga.tokenId === selo.tokenId)) continue
    const ficha = mapa.pegada(selo.tokenId)
    if (ficha !== null) guardados.push({ ficha, casas: guarda.casas })
  }
  return guardados
}
