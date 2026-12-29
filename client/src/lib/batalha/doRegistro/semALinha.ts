import type { CartaDaOrdem, TurnosDaCena } from '../turnos'
import type { AlvoDoGolpe, CombateDoPersonagem, CondicaoDaMantida, GolpeDaBatalha, LembreteDaPassiva, RastroDoCombate, SeloDaBatalha, SubidaNaRodada, UltimaAcaoDoRastro } from '../combate'
import type { Reversao } from './tipos'
import { ehLembreteDoCustoDaForma } from '../custoPorTurno'
import { ehLembreteDoSangramento } from '../condicoes'
import { ehLembreteDaPreparacao } from '../preparacao'
import { ehLembreteDaSaida } from '../condicoesNaVez'
import { derrubadosSemALinha } from '../derrubados'

/**
 * O campo sem a linha desfeita (corte de `registro.ts`, Fase 3): a ordem, o selo, a reação com
 * técnica, os números, o combate, os lembretes, as subidas e o rastro voltam só no que a linha mudou,
 * sem apagar o que mudou depois. Quem usa: `reverter.ts` e `vez.ts`.
 */

/** A ordem nos ids de `antes`; carta que não estava lá (entrou depois) vai ao fim, na ordem em que está. */
export function naOrdemDe(cartas: readonly CartaDaOrdem[], antes: readonly string[]): CartaDaOrdem[] {
  const porId = new Map(cartas.map((carta) => [carta.id, carta]))
  const ordem: CartaDaOrdem[] = []
  for (const id of antes) {
    const carta = porId.get(id)
    if (carta === undefined) continue
    ordem.push(carta)
    porId.delete(id)
  }
  return [...ordem, ...cartas.filter((carta) => porId.has(carta.id))]
}

export function comValor<T>(registro: Readonly<Record<string, T>>, chave: string, valor: T | null): Readonly<Record<string, T>> {
  const novo: Record<string, T> = { ...registro }
  if (valor === null) delete novo[chave]
  else novo[chave] = valor
  return novo
}

/** Os selos com o de `seloId` trocado por `selo` (no mesmo lugar); `null` tira. Ausente: o tirado volta no fim; o `editado` fica fora. */
export function comSelo(selos: readonly SeloDaBatalha[], seloId: string, selo: SeloDaBatalha | null, editado: boolean): readonly SeloDaBatalha[] {
  const indice = selos.findIndex((guardado) => guardado.id === seloId)
  if (selo === null) return indice === -1 ? selos : selos.filter((guardado) => guardado.id !== seloId)
  if (indice === -1) return editado ? selos : [...selos, selo]
  const lista = [...selos]
  lista[indice] = selo
  return lista
}

/**
 * Desfaz a reação com técnica: o alvo volta a esperar reação.
 *  - Golpe ainda pendente: o alvo volta ao de antes, salvo se ele se
 *    resolveu DEPOIS por outro caminho (rolou com a técnica e escolheu a
 *    saída do dado: o dano dessa escolha mora na linha do golpe).
 *  - Golpe fora dos pendentes (a reação resolveu o último alvo): volta à
 *    lista com este alvo esperando e só os alvos que já estavam resolvidos
 *    (um alvo que esperava e se resolveu depois não volta a esperar). Se a
 *    reação só rolou o dado, o golpe não volta.
 *  - Golpe pendente SEM este alvo (outra reação desfeita antes o refez
 *    de uma foto em que este ainda esperava): o alvo volta a esperar, no
 *    lugar dele, se a ficha segue na ordem.
 *  - O contra-ataque que a reação deu ("contra") sai.
 */
export function semAReacaoComTecnica(turnos: TurnosDaCena, reversao: Extract<Reversao, { tipo: 'reacaoComTecnica' }>): TurnosDaCena {
  const { golpe, tokenId, alvoAntes } = reversao
  const depois = golpe.alvos.find((alvo) => alvo.tokenId === tokenId)
  const resolveuNaReacao = depois?.danoFinal !== undefined
  const golpes = turnos.golpes ?? []
  const pendente = golpes.find((candidato) => candidato.id === golpe.id)
  let novosGolpes: readonly GolpeDaBatalha[] = golpes
  if (pendente !== undefined) {
    const agora = pendente.alvos.find((alvo) => alvo.tokenId === tokenId)
    const resolvidoDepois = !resolveuNaReacao && agora?.danoFinal !== undefined
    const lugar = (alvo: AlvoDoGolpe): number => golpe.alvos.findIndex((candidato) => candidato.tokenId === alvo.tokenId)
    const alvosDeVolta = (alvos: readonly AlvoDoGolpe[]): readonly AlvoDoGolpe[] =>
      agora === undefined ? [...alvos, alvoAntes].sort((a, b) => lugar(a) - lugar(b)) : alvos.map((alvo) => (alvo.tokenId === tokenId ? alvoAntes : alvo))
    const volta = agora === undefined ? turnos.cartas.some((carta) => carta.tokenId === tokenId) : !resolvidoDepois
    if (volta) novosGolpes = golpes.map((candidato) => (candidato.id !== golpe.id ? candidato : { ...candidato, alvos: alvosDeVolta(candidato.alvos) }))
  } else if (resolveuNaReacao) {
    const alvos = golpe.alvos.filter((alvo) => alvo.tokenId === tokenId || alvo.danoFinal !== undefined).map((alvo) => (alvo.tokenId === tokenId ? alvoAntes : alvo))
    novosGolpes = [...golpes, { ...golpe, alvos }]
  }
  // L8c (b): os saltos que a reação parou voltam a esperar (os que já voltaram por outro caminho ficam como estão).
  const deVolta = (reversao.saltosParados ?? []).filter((parado) => !novosGolpes.some((candidato) => candidato.id === parado.id))
  if (deVolta.length > 0) novosGolpes = [...novosGolpes, ...deVolta]
  const contras = turnos.contras ?? []
  const semOContra = depois?.saida === 'contra' ? contras.filter((contra) => !(contra.golpeId === golpe.id && contra.tokenId === tokenId)) : contras
  if (novosGolpes === golpes && semOContra.length === contras.length) return turnos
  return { ...turnos, golpes: novosGolpes, contras: semOContra }
}

/** O número do cartão no mapa; ausente = 0. Só as chaves do próprio objeto (o id vem da ficha). */
export function numeroDe(mapa: Readonly<Record<string, number>>, chave: string): number {
  return Object.hasOwn(mapa, chave) ? (mapa[chave] ?? 0) : 0
}

/**
 * Recargas ou usos de agora sem o que a linha somou: por delta, para não
 * apagar o uso de outra linha; 0 ou menos sai. `daVez` (bug 3): a recarga que
 * a vez desceu e que outra linha tirou depois (a técnica que a pôs foi
 * desfeita) não volta: o delta a ressuscitaria com 1.
 */
function numerosSemALinha(atual: Readonly<Record<string, number>>, antes: Readonly<Record<string, number>>, depois: Readonly<Record<string, number>>, daVez = false): Readonly<Record<string, number>> {
  const volta: Record<string, number> = { ...atual }
  for (const chave of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    const somou = numeroDe(depois, chave) - numeroDe(antes, chave)
    if (somou === 0) continue
    if (daVez && numeroDe(depois, chave) > 0 && numeroDe(volta, chave) === 0) continue
    const valor = numeroDe(volta, chave) - somou
    if (valor > 0) volta[chave] = valor
    else delete volta[chave]
  }
  return volta
}

/** O campo volta ao de antes só se a linha o mudou e ninguém mudou depois (o de agora ainda é o que ela deixou). */
export function campoSemALinha<T>(atual: T, antes: T, depois: T, igual: (a: T, b: T) => boolean = Object.is): T {
  return !igual(antes, depois) && igual(atual, depois) ? antes : atual
}

function mesmaConcentracao(a: CombateDoPersonagem['concentrouCom'], b: CombateDoPersonagem['concentrouCom']): boolean {
  return a === b || (a !== undefined && b !== undefined && a.acao === b.acao && a.linhaId === b.linhaId)
}

function mesmosAtaquesExtras(a: CombateDoPersonagem['ataquesExtras'], b: CombateDoPersonagem['ataquesExtras']): boolean {
  return a === b || (a !== undefined && b !== undefined && a.rodada === b.rodada && a.usados === b.usados)
}

function mesmasArmas(a: readonly string[] | null, b: readonly string[] | null): boolean {
  return a === b || (a !== null && b !== null && a.length === b.length && a.every((id, i) => id === b[i]))
}

/** A lista de agora sem o que a linha pôs e com o que ela tirou (o que já saiu ou já voltou fica como está). */
function listaSemALinha(atual: readonly string[], antes: readonly string[], depois: readonly string[]): readonly string[] {
  const pos = depois.filter((item) => !antes.includes(item))
  const tirou = antes.filter((item) => !depois.includes(item) && !atual.includes(item))
  if (pos.length === 0 && tirou.length === 0) return atual
  return [...atual.filter((item) => !pos.includes(item)), ...tirou]
}

function mesmoLembrete(a: LembreteDaPassiva | undefined, b: LembreteDaPassiva | undefined): boolean {
  return a === b || (a !== undefined && b !== undefined && a.tipo === b.tipo && a.chave === b.chave && a.rodada === b.rodada && a.tokenId === b.tokenId)
}

/**
 * O lembrete que o Desfazer devolve ainda vale? "A cada turno": só com a
 * passiva ligada. "Ativar": só desligada e com a chave em `lembradas` (o
 * Desfazer do dano que o pôs tira a chave: o lembrete não volta com a vida
 * acima do gatilho).
 */
function lembreteVale(lembrete: LembreteDaPassiva, lembradas: readonly string[], ligadas: ReadonlySet<string>): boolean {
  // Conserto das fichas F1 (P6): o custo por turno da FORMA volta sempre (a parte "ficha" da mesma linha religa a forma).
  if (ehLembreteDoCustoDaForma(lembrete)) return true
  // S4: o do Sangramento e o da Preparação também voltam (não dependem de passiva ligada).
  if (ehLembreteDoSangramento(lembrete) || ehLembreteDaPreparacao(lembrete)) return true
  // Rework das condições (E5/E8): o "Tentar sair" de um selo é da regra, como o do Sangramento; o Desfazer o devolve.
  if (ehLembreteDaSaida(lembrete)) return true
  return lembrete.tipo === 'porTurno' ? ligadas.has(lembrete.cartaoId) : !ligadas.has(lembrete.cartaoId) && lembradas.includes(lembrete.chave)
}

/** Os lembretes de agora com os da linha desfeitos, passiva a passiva: o que ela pôs sai e o que ela tirou volta, se ninguém mexeu depois. */
function lembretesSemALinha(
  atual: readonly LembreteDaPassiva[],
  antes: readonly LembreteDaPassiva[],
  depois: readonly LembreteDaPassiva[],
  lembradas: readonly string[],
  ligadas: ReadonlySet<string>,
): readonly LembreteDaPassiva[] {
  const daPassiva = (lista: readonly LembreteDaPassiva[], cartaoId: string): LembreteDaPassiva | undefined => lista.find((lembrete) => lembrete.cartaoId === cartaoId)
  let volta = atual
  for (const cartaoId of new Set([...antes, ...depois].map((lembrete) => lembrete.cartaoId))) {
    const deAntes = daPassiva(antes, cartaoId)
    const deixou = daPassiva(depois, cartaoId)
    if (mesmoLembrete(deAntes, deixou) || !mesmoLembrete(daPassiva(volta, cartaoId), deixou)) continue
    const ficam = volta.filter((lembrete) => lembrete.cartaoId !== cartaoId)
    volta = deAntes !== undefined && lembreteVale(deAntes, lembradas, ligadas) ? [...ficam, deAntes] : ficam
  }
  return volta
}

/**
 * O combate de agora sem o que a linha mudou (`antes` → `depois`), e nada
 * mais: recargas e usos por delta; o resto campo a campo, só se ninguém o
 * mudou depois. O combate inteiro de antes apagaria a evolução, o lembrete ou
 * o uso de uma linha posterior, e devolveria o que outra linha já desfez.
 * Lista vazia e campo ausente saem do objeto.
 */
export function combateSemALinha(atual: CombateDoPersonagem, antes: CombateDoPersonagem, depois: CombateDoPersonagem, ligadas: ReadonlySet<string>, daVez = false): CombateDoPersonagem {
  const { concentrouEm: _concentrou, concentrouCom: _com, semReacao: _semReacao, ataquesExtras: _extras, lembradas: _lembradas, lembretes: _lembretes, evoluidas: _evoluidas, jaJogou: _jogou, gastouSp: _gastou, mantidas: _mantidas, condicoesDaMantida: _condicoesDaMantida, viramLutar: _viram, reordenarNaVirada: _reordenar, rastro: _rastro, acumuladores: _acumuladores, acumuladoresUsados: _usados, subidasNaRodada: _subidas, vezesDoDono: _vezesDoDono, derrubou: _derrubou, derrubouDesde: _derrubouDesde, ...fixos } = atual
  // F2 (revisão da fatia D): as técnicas mantidas voltam uma a uma (a linha que ligou o Giro desliga só ele).
  const mantidas = listaSemALinha(atual.mantidas ?? [], antes.mantidas ?? [], depois.mantidas ?? [])
  // Bug do dono (30/11/2026): as condições de cada mantida voltam chave a chave (a linha que parou o Abraço devolve só as dele).
  const condicoesDaMantida = condicoesDaMantidaSemALinha(atual.condicoesDaMantida ?? {}, antes.condicoesDaMantida ?? {}, depois.condicoesDaMantida ?? {})
  // Conserto das fichas F1: o "+10 SP por vez" (jaJogou, gastouSp) volta campo a campo.
  const jaJogou = campoSemALinha(atual.jaJogou, antes.jaJogou, depois.jaJogou)
  const gastouSp = campoSemALinha(atual.gastouSp, antes.gastouSp, depois.gastouSp)
  const semReacao = campoSemALinha(atual.semReacao, antes.semReacao, depois.semReacao)
  const ataquesExtras = campoSemALinha(atual.ataquesExtras, antes.ataquesExtras, depois.ataquesExtras, mesmosAtaquesExtras)
  const concentrouEm = campoSemALinha(atual.concentrouEm, antes.concentrouEm, depois.concentrouEm)
  const concentrouCom = campoSemALinha(atual.concentrouCom, antes.concentrouCom, depois.concentrouCom, mesmaConcentracao)
  const lembradas = listaSemALinha(atual.lembradas ?? [], antes.lembradas ?? [], depois.lembradas ?? [])
  const lembretes = lembretesSemALinha(atual.lembretes ?? [], antes.lembretes ?? [], depois.lembretes ?? [], lembradas, ligadas)
  const evoluidas = listaSemALinha(atual.evoluidas ?? [], antes.evoluidas ?? [], depois.evoluidas ?? [])
  // F2b (revisão): quem viu o dono lutar sai um a um (o Desfazer do golpe devolve a Surpresa só aos que ele marcou).
  const viramLutar = listaSemALinha(atual.viramLutar ?? [], antes.viramLutar ?? [], depois.viramLutar ?? [])
  // F2b (revisão, Ignição): a marca de reordenar na virada volta campo a campo (a da forma e a da virada).
  const reordenarNaVirada = campoSemALinha(atual.reordenarNaVirada, antes.reordenarNaVirada, depois.reordenarNaVirada)
  // REQUISITOS B3: o rastro campo a campo (as contagens por delta) e o nível dos acumuladores por delta.
  const rastro = rastroSemALinha(atual.rastro ?? {}, antes.rastro ?? {}, depois.rastro ?? {})
  const acumuladores = numerosSemALinha(atual.acumuladores ?? {}, antes.acumuladores ?? {}, depois.acumuladores ?? {})
  // REQUISITOS C: a rodada do último uso de cada acumulador, também por delta.
  const acumuladoresUsados = numerosSemALinha(atual.acumuladoresUsados ?? {}, antes.acumuladoresUsados ?? {}, depois.acumuladoresUsados ?? {})
  // Kit magnético (E2): o teto por rodada de cada regra de subir volta chave a chave (a linha que subiu devolve a conta dela).
  const subidasNaRodada = subidasSemALinha(atual.subidasNaRodada ?? {}, antes.subidasNaRodada ?? {}, depois.subidasNaRodada ?? {})
  // G1 (L2): a conta das vezes do dono volta por diferença (a vez desfeita tira só a dela).
  const vezesDoDono = Math.max(0, (atual.vezesDoDono ?? 0) - ((depois.vezesDoDono ?? 0) - (antes.vezesDoDono ?? 0)))
  return {
    ...fixos,
    recargas: numerosSemALinha(atual.recargas, antes.recargas, depois.recargas, daVez),
    usos: numerosSemALinha(atual.usos, antes.usos, depois.usos),
    overload: campoSemALinha(atual.overload, antes.overload, depois.overload),
    carga: campoSemALinha(atual.carga, antes.carga, depois.carga),
    armas: campoSemALinha(atual.armas, antes.armas, depois.armas, mesmasArmas),
    ...(concentrouEm === undefined ? {} : { concentrouEm }),
    ...(concentrouCom === undefined ? {} : { concentrouCom }),
    ...(semReacao === undefined ? {} : { semReacao }),
    ...(ataquesExtras === undefined ? {} : { ataquesExtras }),
    ...(lembradas.length === 0 ? {} : { lembradas }),
    ...(lembretes.length === 0 ? {} : { lembretes }),
    ...(evoluidas.length === 0 ? {} : { evoluidas }),
    ...(mantidas.length === 0 ? {} : { mantidas }),
    ...(Object.keys(condicoesDaMantida).length === 0 ? {} : { condicoesDaMantida }),
    ...(jaJogou === undefined ? {} : { jaJogou }),
    ...(gastouSp === undefined ? {} : { gastouSp }),
    ...(viramLutar.length === 0 ? {} : { viramLutar }),
    ...(reordenarNaVirada === undefined ? {} : { reordenarNaVirada }),
    ...(rastro === undefined ? {} : { rastro }),
    ...(Object.keys(acumuladores).length === 0 ? {} : { acumuladores }),
    ...(Object.keys(acumuladoresUsados).length === 0 ? {} : { acumuladoresUsados }),
    ...(Object.keys(subidasNaRodada).length === 0 ? {} : { subidasNaRodada }),
    ...(vezesDoDono === 0 ? {} : { vezesDoDono }),
    ...derrubadosSemALinha(atual, antes, depois),
  }
}

/** Bug do dono (30/11/2026): a técnica cuja lista a linha mudou (e que ninguém mudou depois) volta à de antes; as outras ficam. */
function condicoesDaMantidaSemALinha(
  atual: Readonly<Record<string, readonly CondicaoDaMantida[]>>,
  antes: Readonly<Record<string, readonly CondicaoDaMantida[]>>,
  depois: Readonly<Record<string, readonly CondicaoDaMantida[]>>,
): Record<string, readonly CondicaoDaMantida[]> {
  const ids = (lista: readonly CondicaoDaMantida[] | undefined): string => (lista ?? []).map((condicao) => condicao.seloId).join('|')
  const volta: Record<string, readonly CondicaoDaMantida[]> = { ...atual }
  for (const cartaoId of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    if (ids(antes[cartaoId]) === ids(depois[cartaoId]) || ids(atual[cartaoId]) !== ids(depois[cartaoId])) continue
    const deAntes = antes[cartaoId]
    if (deAntes === undefined || deAntes.length === 0) delete volta[cartaoId]
    else volta[cartaoId] = deAntes
  }
  return volta
}

/** Kit magnético (E2): a chave que a linha mudou (e que ninguém mudou depois) volta ao antes; o resto fica como está. */
function subidasSemALinha(atual: Readonly<Record<string, SubidaNaRodada>>, antes: Readonly<Record<string, SubidaNaRodada>>, depois: Readonly<Record<string, SubidaNaRodada>>): Record<string, SubidaNaRodada> {
  const volta: Record<string, SubidaNaRodada> = { ...atual }
  const mesma = (a: SubidaNaRodada | undefined, b: SubidaNaRodada | undefined): boolean => a === b || (a !== undefined && b !== undefined && a.rodada === b.rodada && a.n === b.n)
  for (const chave of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    const deAntes = antes[chave]
    if (mesma(deAntes, depois[chave]) || !mesma(atual[chave], depois[chave])) continue
    if (deAntes === undefined) delete volta[chave]
    else volta[chave] = deAntes
  }
  return volta
}

function mesmaUltimaAcao(a: UltimaAcaoDoRastro | undefined, b: UltimaAcaoDoRastro | undefined): boolean {
  if (a === b) return true
  if (a === undefined || b === undefined || a.tipo !== b.tipo) return false
  return a.tipo !== 'cartao' || (b.tipo === 'cartao' && a.cartaoId === b.cartaoId && a.nome === b.nome)
}

function mesmaVezDoRastro(a: RastroDoCombate['vez'], b: RastroDoCombate['vez']): boolean {
  return a === b || (a !== undefined && b !== undefined && a.chave === b.chave && a.acoes === b.acoes && a.acertou === b.acertou)
}

function mesmasContagens(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean {
  const chaves = Object.keys(a)
  return chaves.length === Object.keys(b).length && chaves.every((chave) => numeroDe(a, chave) === numeroDe(b, chave))
}

function mesmaRodadaDoRastro(a: RastroDoCombate['naRodada'], b: RastroDoCombate['naRodada']): boolean {
  return a === b || (a !== undefined && b !== undefined && a.rodada === b.rodada && mesmasContagens(a.usadas, b.usadas))
}

/**
 * B3: a vez do rastro sem o que a linha mudou. Ninguém mexeu depois = a de antes; outra vez depois
 * (ou a vez sumiu) = a de agora; a mesma vez mexida depois = tira só a parte desta linha (as ações
 * por delta, o "acertou" campo a campo).
 */
function vezDoRastroSemALinha(atual: RastroDoCombate['vez'], antes: RastroDoCombate['vez'], depois: RastroDoCombate['vez']): RastroDoCombate['vez'] {
  if (mesmaVezDoRastro(antes, depois)) return atual
  if (mesmaVezDoRastro(atual, depois)) return antes
  if (atual === undefined || depois === undefined || atual.chave !== depois.chave) return atual
  const desta = antes?.chave === depois.chave ? antes : undefined
  const acoes = Math.max(0, atual.acoes - (depois.acoes - (desta?.acoes ?? 0)))
  const acertou = campoSemALinha(atual.acertou, desta?.acertou, depois.acertou)
  if (desta === undefined && acoes === 0 && acertou === undefined) return antes
  return { chave: atual.chave, acoes, ...(acertou === undefined ? {} : { acertou }) }
}

/** B3: as técnicas da rodada sem as que a linha contou (por delta), se ainda é a rodada dela. */
function rodadaDoRastroSemALinha(atual: RastroDoCombate['naRodada'], antes: RastroDoCombate['naRodada'], depois: RastroDoCombate['naRodada']): RastroDoCombate['naRodada'] {
  if (mesmaRodadaDoRastro(antes, depois)) return atual
  if (mesmaRodadaDoRastro(atual, depois)) return antes
  if (atual === undefined || depois === undefined || atual.rodada !== depois.rodada) return atual
  const desta = antes?.rodada === depois.rodada ? antes.usadas : {}
  const usadas = numerosSemALinha(atual.usadas, desta, depois.usadas)
  if (Object.keys(usadas).length > 0) return { rodada: atual.rodada, usadas }
  return antes?.rodada === depois.rodada ? undefined : antes
}

/**
 * B3: o rastro de agora sem o que a linha mudou. A ação de antes e o último ataque campo a campo
 * (só se ninguém trocou depois); as usadas e o dano desde a vez por delta (o de outra linha fica).
 * Nada sobrou = `undefined`.
 */
function rastroSemALinha(atual: RastroDoCombate, antes: RastroDoCombate, depois: RastroDoCombate): RastroDoCombate | undefined {
  const volta: RastroDoCombate = {}
  const vez = vezDoRastroSemALinha(atual.vez, antes.vez, depois.vez)
  if (vez !== undefined) volta.vez = vez
  const ultimoAtaque = campoSemALinha(atual.ultimoAtaque, antes.ultimoAtaque, depois.ultimoAtaque)
  if (ultimoAtaque !== undefined) volta.ultimoAtaque = ultimoAtaque
  const ultimaAcao = campoSemALinha(atual.ultimaAcao, antes.ultimaAcao, depois.ultimaAcao, mesmaUltimaAcao)
  if (ultimaAcao !== undefined) volta.ultimaAcao = ultimaAcao
  const usadas = numerosSemALinha(atual.usadas ?? {}, antes.usadas ?? {}, depois.usadas ?? {})
  if (Object.keys(usadas).length > 0) volta.usadas = usadas
  const naRodada = rodadaDoRastroSemALinha(atual.naRodada, antes.naRodada, depois.naRodada)
  if (naRodada !== undefined) volta.naRodada = naRodada
  const dano = (atual.danoDesdeAVez ?? 0) - ((depois.danoDesdeAVez ?? 0) - (antes.danoDesdeAVez ?? 0))
  if (dano > 0) volta.danoDesdeAVez = dano
  return Object.keys(volta).length === 0 ? undefined : volta
}
