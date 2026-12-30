/**
 * A ZONA NO CHÃO (kit magnético, docs/design/kit-magnetico/PLANO.md E4, D9; no molde de `aura.ts`). A técnica com o efeito
 * Zona deixa a área dela no chão por N rodadas (ou presa a quem usou, andando com ele). A zona só põe condições: cada pega
 * diz quem pega (aliados, inimigos ou todos, pelo lado de quem usou), a condição do catálogo e, se houver, o teste.
 *  - pega SEM teste: vale enquanto a ficha está dentro (o selo leva `daZona`) e sai quando ela sai ou a zona acaba;
 *  - pega COM teste: quem entra (ou já está dentro quando a zona nasce) e quem começa a vez dentro testa; falhou = a
 *    condição pelos turnos dela (um selo comum, que fica depois de sair); passou = testa de novo na próxima vez dentro.
 * A zona some no começo da vez de quem usou na rodada `ateRodada`, ou no fim da batalha. A casa (ou a ficha) do centro
 * é da zona: quem usou, de pé no centro, está dentro (o "Campo Magnético" no próprio Vagn).
 *
 * Puro: a store (`stores/batalha/nucleo.ts`) põe e tira os selos, rola os testes e escreve as linhas; o mapa do mestre
 * desenha as casas (`pixi/drawZonas.ts`), e o palco da Arena também, com a mesma camada (L1 do laboratório de
 * mecânicas). Sem onde cada ficha está (`MesaDaBatalha.posicaoDoToken`: o treino, o duelo do Worker) a zona não nasce
 * (D10); a Arena tem a grade dela e a zona nasce lá.
 */
import { distanciaEntreFichas, ehDiagonal, fichaNaArea, fichaPertoDoCentro, ladoReto, PASSO_DO_LADO, pegadaDaCasa, type Casa, type Diagonal, type FormaDaArea, type PegadaNaGrade } from './area'
import type { FichaNaAura, MesmoLadoNaLuta } from './aura'
import { MAPA_SEM_PAREDES, type MapaDoAlcance } from './alcance/quemEntra'
import type { ParedeDoPasso } from './blocos'
import type { ArmadilhaDaZonaNoGolpe, ArmadilhaParaJogador, MuralhaDaZona, PegaDaZonaNoGolpe, SeloDaBatalha, ZonaDaBatalha, ZonaDoGolpe } from './combate'
import type { CdDaDisputa } from './disputa'
import { nomeDaCondicaoDoSelo } from './condicoes'
import { chaveDaCondicao } from '../condicoes/modelo'
import type { Wall } from '../../types/map'

/** Zonas ao mesmo tempo na batalha: a mais velha sai quando entra uma além do teto. As rodadas e as pegas têm o teto no modelo (`RODADAS_DA_ZONA_MAX`, `PEGAS_DA_ZONA_MAX`, mecanica/modelo.ts). */
export const ZONAS_MAX = 8

/** Uma pega da zona numa ficha: qual zona, qual pega e em quem. */
export interface PegaDaZonaNaFicha {
  zona: ZonaDaBatalha
  pega: PegaDaZonaNoGolpe
  tokenId: string
}

/** O que muda nas pegas sem teste: as que entram e os selos que saem. Nada = as duas listas vazias. */
export interface MudancaDasZonas {
  entram: readonly PegaDaZonaNaFicha[]
  saem: readonly SeloDaBatalha[]
}

const SEM_MUDANCA: MudancaDasZonas = { entram: [], saem: [] }

function chaveNaFicha(tokenId: string, nome: string): string {
  return `${tokenId}|${chaveDaCondicao(nomeDaCondicaoDoSelo({ nome }))}`
}

/** Até onde a forma vai a partir da pegada (o raio da caixa que contém a zona), para varrer as casas. */
function alcanceDaForma(forma: FormaDaArea): number {
  switch (forma.tipo) {
    case 'raio':
    case 'cruz':
    case 'leque':
      return forma.casas
    case 'linha':
      return forma.alcance
    case 'frente':
      return forma.lado
  }
}

/** A pegada de onde a zona sai agora: a dela (no chão), ou a de quem usou (presa a ele). `null` = quem usou está fora do mapa. */
export function pegadaDaZona(zona: Pick<ZonaDaBatalha, 'origem' | 'donoTokenId'>, pegadaDe: (tokenId: string) => PegadaNaGrade | null): PegadaNaGrade | null {
  return zona.origem ?? pegadaDe(zona.donoTokenId)
}

/** A ficha `alvo` está dentro da zona que sai de `origem` (a casa ou a ficha do centro conta como dentro). */
export function fichaDentroDaZona(zona: Pick<ZonaDaBatalha, 'forma' | 'longe' | 'direcao'>, origem: PegadaNaGrade, alvo: PegadaNaGrade): boolean {
  if (distanciaEntreFichas(origem, alvo) === 0) return true
  if (zona.longe) return fichaPertoDoCentro(origem, alcanceDaForma(zona.forma), alvo)
  // L7: a linha mirada na diagonal ("Inclui diagonal") fica na diagonal; as outras formas olham para o lado reto, como a mira.
  if (zona.forma.tipo === 'linha' && zona.forma.diagonal === true && ehDiagonal(zona.direcao)) return fichaNaLinhaDiagonal(zona.forma.alcance, origem, zona.direcao, alvo)
  return fichaNaArea(zona.forma, origem, ladoReto(zona.direcao), alvo)
}

/** L7: a ficha `alvo` pisa a linha diagonal que sai de alguma casa de `origem`, a até `alcance` casas (a conta da mira, `alcance/casas.ts`). */
function fichaNaLinhaDiagonal(alcance: number, origem: PegadaNaGrade, diagonal: Diagonal, alvo: PegadaNaGrade): boolean {
  const passo = PASSO_DO_LADO[diagonal]
  for (let col = alvo.col; col < alvo.col + alvo.tamanho; col += 1) {
    for (let row = alvo.row; row < alvo.row + alvo.tamanho; row += 1) {
      for (let deCol = origem.col; deCol < origem.col + origem.tamanho; deCol += 1) {
        for (let deRow = origem.row; deRow < origem.row + origem.tamanho; deRow += 1) {
          const andou = (col - deCol) * passo.col
          if (andou >= 1 && andou <= alcance && andou === (row - deRow) * passo.row) return true
        }
      }
    }
  }
  return false
}

function casaNaPegada(casa: Casa, pegada: PegadaNaGrade): boolean {
  return casa.col >= pegada.col && casa.col < pegada.col + pegada.tamanho && casa.row >= pegada.row && casa.row < pegada.row + pegada.tamanho
}

/** L7 (MUR): as casas da Muralha que nasce em `origem`: as da zona, menos as ocupadas (a Muralha não nasce em casa ocupada). */
export function muralhaNascida(zona: Pick<ZonaDaBatalha, 'forma' | 'longe' | 'direcao'>, origem: PegadaNaGrade, ocupadas: readonly PegadaNaGrade[], visao: boolean): MuralhaDaZona {
  return { casas: casasDaZona(zona, origem).filter((casa) => !ocupadas.some((pegada) => casaNaPegada(casa, pegada))), visao }
}

/** L7 (MUR): as Muralhas que duram (as zonas com casas de parede). O mapa da aventura manda só isto ao jogador (`EstadoParaJogador.muralhas`). */
export function muralhasDasZonas(zonas: readonly ZonaDaBatalha[] | undefined): MuralhaDaZona[] {
  return (zonas ?? []).flatMap((zona) => (zona.muralha === undefined ? [] : [zona.muralha]))
}

/** L7 (MUR): as casas que são parede nestas Muralhas; `soVisao` = só as que barram a visão também (a mira). */
export function casasDasMuralhas(muralhas: readonly MuralhaDaZona[] | undefined, soVisao = false): Casa[] {
  return (muralhas ?? []).flatMap((muralha) => (soVisao && !muralha.visao ? [] : muralha.casas))
}

/** L7 (MUR): as casas que são parede agora (as Muralhas que duram); `soVisao` = só as que barram a visão também (a mira). */
export function casasDaMuralha(zonas: readonly ZonaDaBatalha[] | undefined, soVisao = false): Casa[] {
  return casasDasMuralhas(muralhasDasZonas(zonas), soVisao)
}

/**
 * L7 (MUR): o mapa do alcance com a Muralha "passagem e visão" como parede: a mira e o host não miram através dela.
 * Sem essa Muralha = o mesmo `mapa` (`null` fica `null`); com ela e sem mapa, a grade sem paredes (`MAPA_SEM_PAREDES`) ganha as dela.
 */
export function mapaComAMuralha(mapa: MapaDoAlcance | null, zonas: readonly ZonaDaBatalha[] | undefined): MapaDoAlcance | null {
  return mapaComAsMuralhas(mapa, muralhasDasZonas(zonas))
}

/** L7 (MUR): o `mapaComAMuralha` a partir das Muralhas já tiradas das zonas (a tela do jogador só recebe estas). */
export function mapaComAsMuralhas(mapa: MapaDoAlcance | null, muralhas: readonly MuralhaDaZona[] | undefined): MapaDoAlcance | null {
  const casas = casasDasMuralhas(muralhas, true)
  if (casas.length === 0) return mapa
  const base = mapa ?? MAPA_SEM_PAREDES
  return { ...base, segmentos: [...base.segmentos, ...paredesDaMuralha(casas, base.grade)] }
}

/** L7 (MUR): o começo do id das paredes da Muralha no arrasto do mestre (`paredesDaMuralhaNoMapa`): o aviso diz "Muralha", não "porta". */
const ID_DA_PAREDE_DA_MURALHA = 'muralha:'

/** L7 (MUR): a parede que barrou o arrasto do mestre é da Muralha? */
export function ehParedeDaMuralha(id: string): boolean {
  return id.startsWith(ID_DA_PAREDE_DA_MURALHA)
}

/**
 * L7 (MUR): as mesmas paredes de `paredesDaMuralha`, como paredes do mapa (`Wall`, com id), para o arrasto do mestre
 * (`describeBlockedMove` em `stores/mapStore.ts`). Nunca entram no arquivo do mapa: valem só enquanto a Muralha dura.
 */
export function paredesDaMuralhaNoMapa(casas: readonly Casa[], grade: number): Wall[] {
  return paredesDaMuralha(casas, grade).map((parede, i) => ({ ...parede, id: `${ID_DA_PAREDE_DA_MURALHA}${i}`, blocksLight: false, door: null }))
}

/**
 * L7 (MUR): as 4 bordas de cada casa da Muralha como parede, em px de mundo (`grade` px por casa): o andar dá a volta
 * (`passoEmBatalha`), e a linha de visão não passa (`MapaDoAlcance.segmentos`). A mesma parede do mapa, sem porta.
 */
export function paredesDaMuralha(casas: readonly Casa[], grade: number): ParedeDoPasso[] {
  return casas.flatMap((casa) => {
    const x1 = casa.col * grade
    const y1 = casa.row * grade
    const x2 = x1 + grade
    const y2 = y1 + grade
    return [
      { x1, y1, x2, y2: y1, blocksMove: true, door: null },
      { x1: x2, y1, x2, y2, blocksMove: true, door: null },
      { x1, y1: y2, x2, y2, blocksMove: true, door: null },
      { x1, y1, x2: x1, y2, blocksMove: true, door: null },
    ]
  })
}

/** As casas da zona na grade (a do centro junto), para o mapa desenhar. Sem lugar = nenhuma. */
export function casasDaZona(zona: Pick<ZonaDaBatalha, 'forma' | 'longe' | 'direcao'>, origem: PegadaNaGrade): Casa[] {
  const alcance = alcanceDaForma(zona.forma) + origem.tamanho
  const casas: Casa[] = []
  for (let col = origem.col - alcance; col <= origem.col + alcance; col += 1) {
    for (let row = origem.row - alcance; row <= origem.row + alcance; row += 1) {
      if (fichaDentroDaZona(zona, origem, pegadaDaCasa({ col, row }))) casas.push({ col, row })
    }
  }
  return casas
}

/** A pega vale nesta ficha, pelo lado de quem usou (quem usou é aliado dele mesmo). */
export function pegaValeNaFicha(pega: Pick<PegaDaZonaNoGolpe, 'quem'>, zona: Pick<ZonaDaBatalha, 'donoTokenId' | 'donoPersonagemId'>, ficha: Pick<FichaNaAura, 'tokenId' | 'personagemId'>, mesmoLado: MesmoLadoNaLuta): boolean {
  if (pega.quem === 'todos') return true
  const aliado = ficha.tokenId === zona.donoTokenId || mesmoLado(zona.donoPersonagemId, ficha.personagemId)
  return pega.quem === 'aliados' ? aliado : !aliado
}

/** As fichas dentro da zona agora (vazio = a zona sem lugar). */
export function fichasDentroDaZona(zona: ZonaDaBatalha, fichas: readonly FichaNaAura[]): FichaNaAura[] {
  const origem = pegadaDaZona(zona, (tokenId) => fichas.find((ficha) => ficha.tokenId === tokenId)?.pegada ?? null)
  return origem === null ? [] : fichas.filter((ficha) => fichaDentroDaZona(zona, origem, ficha.pegada))
}

/** Algum selo da cena veio de zona, ou há zona com pega sem teste: o atalho de quem chama a cada gravação. */
export function temPegaSemTeste(zonas: readonly ZonaDaBatalha[] | undefined, selos: readonly SeloDaBatalha[] | undefined): boolean {
  return (zonas ?? []).some((zona) => zona.pegas.some((pega) => pega.teste === undefined)) || (selos ?? []).some((selo) => selo.daZona !== undefined)
}

/**
 * As pegas sem teste em dia (como `mudancaDasAuras`): a que deve valer e já vale fica com o mesmo selo; a que deixou de
 * valer (saiu da zona, a zona acabou) sai; a que falta entra. Quem já tem a condição por conta própria não ganha outra.
 */
export function mudancaDasZonas(zonas: readonly ZonaDaBatalha[] | undefined, selos: readonly SeloDaBatalha[] | undefined, fichas: readonly FichaNaAura[], mesmoLado: MesmoLadoNaLuta): MudancaDasZonas {
  const lista = selos ?? []
  if (!temPegaSemTeste(zonas, lista)) return SEM_MUDANCA
  const proprias = new Set(lista.filter((selo) => selo.daZona === undefined).map((selo) => chaveNaFicha(selo.tokenId, selo.nome)))
  const devem = new Map<string, PegaDaZonaNaFicha>()
  for (const zona of zonas ?? []) {
    const semTeste = zona.pegas.filter((pega) => pega.teste === undefined)
    if (semTeste.length === 0) continue
    for (const ficha of fichasDentroDaZona(zona, fichas)) {
      for (const pega of semTeste) {
        const chave = chaveNaFicha(ficha.tokenId, pega.selo.nome)
        if (proprias.has(chave) || devem.has(chave) || !pegaValeNaFicha(pega, zona, ficha, mesmoLado)) continue
        devem.set(chave, { zona, pega, tokenId: ficha.tokenId })
      }
    }
  }
  const ficam = new Set<string>()
  const saem: SeloDaBatalha[] = []
  for (const selo of lista) {
    if (selo.daZona === undefined) continue
    const chave = chaveNaFicha(selo.tokenId, selo.nome)
    if (devem.get(chave)?.zona.id === selo.daZona && !ficam.has(chave)) ficam.add(chave)
    else saem.push(selo)
  }
  const entram = [...devem].filter(([chave]) => !ficam.has(chave)).map(([, pega]) => pega)
  return entram.length === 0 && saem.length === 0 ? SEM_MUDANCA : { entram, saem }
}

/** A ficha já tem a condição da pega (pelo nome, sem acento nem caixa): não testa de novo. */
function jaTem(selos: readonly SeloDaBatalha[] | undefined, tokenId: string, nome: string): boolean {
  const chave = chaveNaFicha(tokenId, nome)
  return (selos ?? []).some((selo) => chaveNaFicha(selo.tokenId, selo.nome) === chave)
}

/** As pegas com teste que valem na ficha e que ela ainda não tem: o que ela testa agora. */
export function testesDaFicha(zona: ZonaDaBatalha, ficha: Pick<FichaNaAura, 'tokenId' | 'personagemId'>, selos: readonly SeloDaBatalha[] | undefined, mesmoLado: MesmoLadoNaLuta): PegaDaZonaNoGolpe[] {
  return zona.pegas.filter((pega) => pega.teste !== undefined && pegaValeNaFicha(pega, zona, ficha, mesmoLado) && !jaTem(selos, ficha.tokenId, pega.selo.nome))
}

/** Quem entrou na zona desde a última conferência com teste, e as fichas dentro agora (o `dentro` novo). */
export function entradasNaZona(zona: ZonaDaBatalha, fichas: readonly FichaNaAura[]): { entraram: FichaNaAura[]; dentro: string[] } {
  const agora = fichasDentroDaZona(zona, fichas)
  const antes = new Set(zona.dentro)
  return { entraram: agora.filter((ficha) => !antes.has(ficha.tokenId)), dentro: agora.map((ficha) => ficha.tokenId) }
}

/** As zonas de quem começa a vez que acabam agora (a rodada chegou na `ateRodada`). */
export function zonasQueAcabam(zonas: readonly ZonaDaBatalha[] | undefined, tokenIdDaVez: string, rodada: number): ZonaDaBatalha[] {
  return (zonas ?? []).filter((zona) => zona.donoTokenId === tokenIdDaVez && rodada >= zona.ateRodada)
}

function noChao(pegada: PegadaNaGrade | null): PegadaNaGrade | null {
  if (pegada?.foraDoChao === undefined) return pegada
  const { foraDoChao: _altura, ...resto } = pegada
  return resto
}

/**
 * A zona que nasce do golpe: no chão (na pegada de quem usou, ou no centro escolhido da área longe) ou presa a ele.
 * `null` = sem lugar (sem mapa, ou o centro escolhido fora dele): a store escreve a nota (D10).
 */
export function zonaNascida(golpe: ZonaDoGolpe, quem: { id: string; nome: string; donoTokenId: string; donoPersonagemId: string | null; rodada: number; carga?: number }, pegadaDoDono: PegadaNaGrade | null, centro: PegadaNaGrade | null, ocupadas: readonly PegadaNaGrade[] = []): ZonaDaBatalha | null {
  if (pegadaDoDono === null) return null
  // A zona fica no chão e vai a quem joga: a altura de quem a pôs não fica nela.
  const origem = golpe.presa === 'quemUsa' ? null : noChao(golpe.longe ? centro : pegadaDoDono)
  if (golpe.presa === 'chao' && origem === null) return null
  const zona: ZonaDaBatalha = {
    id: quem.id,
    nome: quem.nome,
    donoTokenId: quem.donoTokenId,
    donoPersonagemId: quem.donoPersonagemId,
    forma: golpe.forma,
    longe: golpe.longe,
    origem,
    direcao: golpe.direcao ?? 'norte',
    ateRodada: quem.rodada + golpe.rodadas,
    pegas: golpe.pegas,
    dentro: [],
  }
  if (quem.carga !== undefined && quem.carga > 0) zona.carga = quem.carga
  // L7 (MUR): a Muralha fica no chão (a leitura recusa a presa a quem usa); as casas saem agora, sem as ocupadas.
  if (golpe.bloqueia !== undefined && origem !== null) zona.muralha = muralhaNascida(zona, origem, ocupadas, golpe.bloqueia === 'visao')
  // L8 (ARM): a armadilha fica no chão (a leitura recusa a presa a quem usa), com os disparos dela.
  if (golpe.armadilha !== undefined && origem !== null) zona.armadilha = golpe.armadilha
  return zona
}

/**
 * L8d ("Ficou da L8b" (b)): a zona que testa quem entra nela: a armadilha ou uma pega COM teste. A pega sem teste é a
 * aura da zona, que já entra em dia em toda gravação da cena (`comZonasEmDia`); estas rolam o d20, então só rodam quando a
 * ficha anda (`recalcularAuras`).
 */
export function zonaTestaQuemEntra(zona: Pick<ZonaDaBatalha, 'armadilha' | 'pegas'>): boolean {
  return zona.armadilha !== undefined || zona.pegas.some((pega) => pega.teste !== undefined)
}

/** L8 (ARM): a armadilha da zona pega esta ficha (pelo lado de quem pôs, a mesma regra da pega). */
export function armadilhaPega(zona: Pick<ZonaDaBatalha, 'armadilha' | 'donoTokenId' | 'donoPersonagemId'>, ficha: Pick<FichaNaAura, 'tokenId' | 'personagemId'>, mesmoLado: MesmoLadoNaLuta): boolean {
  return zona.armadilha !== undefined && pegaValeNaFicha(zona.armadilha, zona, ficha, mesmoLado)
}

/**
 * L8 (ARM): quem vê a armadilha. A não escondida, todos; a escondida, só quem pôs (o token dele, ou outra ficha do
 * mesmo personagem). O mestre vê todas (o mapa dele e a Arena desenham todas, `zonasNoMapa`).
 */
export function armadilhaVistaPor(zona: Pick<ZonaDaBatalha, 'armadilha' | 'donoTokenId' | 'donoPersonagemId'>, ehDeQuemVe: (tokenId: string, personagemId: string | null) => boolean): boolean {
  const { armadilha } = zona
  if (armadilha === undefined) return false
  return !armadilha.escondida || ehDeQuemVe(zona.donoTokenId, zona.donoPersonagemId)
}

/** L8 (ARM): as casas das armadilhas que quem vê enxerga (a tela do jogador). A casa fora do mapa fica de fora. */
export function armadilhasVistas(zonas: readonly ZonaDaBatalha[] | undefined, ehDeQuemVe: (tokenId: string, personagemId: string | null) => boolean): ArmadilhaParaJogador[] {
  return (zonas ?? []).flatMap((zona) => (zona.origem === null || !armadilhaVistaPor(zona, ehDeQuemVe) ? [] : [{ casas: casasDaZona(zona, zona.origem).filter((casa) => casa.col >= 0 && casa.row >= 0) }])).filter((armadilha) => armadilha.casas.length > 0)
}

/** L8 (ARM): as casas das armadilhas que a ficha vê e que a pegam (as que o robô não pisa). Sem armadilha = nenhuma. */
export function casasDasArmadilhasQueEvita(zonas: readonly ZonaDaBatalha[] | undefined, ficha: Pick<FichaNaAura, 'tokenId' | 'personagemId'>, mesmoLado: MesmoLadoNaLuta): Casa[] {
  const daFicha = (tokenId: string, personagemId: string | null): boolean => tokenId === ficha.tokenId || (personagemId !== null && personagemId === ficha.personagemId)
  return (zonas ?? []).flatMap((zona) => (zona.origem === null || !armadilhaVistaPor(zona, daFicha) || !armadilhaPega(zona, ficha, mesmoLado) ? [] : casasDaZona(zona, zona.origem)))
}

/** L8 (ARM): o dano de um disparo: o da técnica, ou a metade (para baixo) para quem passou no teste. */
export function danoDoDisparo(armadilha: Pick<ArmadilhaDaZonaNoGolpe, 'dano'>, passou: boolean): number {
  return passou ? Math.floor(armadilha.dano / 2) : armadilha.dano
}

/** L8 (ARM): a armadilha depois de um disparo: os disparos que faltam, ou `null` (era o último: ela some). */
export function armadilhaDepoisDoDisparo(armadilha: ArmadilhaDaZonaNoGolpe): ArmadilhaDaZonaNoGolpe | null {
  return armadilha.disparos <= 1 ? null : { ...armadilha, disparos: armadilha.disparos - 1 }
}

/** As zonas com a nova no fim; acima do teto, a mais velha sai (`saiu`). */
export function zonasComANova(zonas: readonly ZonaDaBatalha[] | undefined, nova: ZonaDaBatalha): { zonas: ZonaDaBatalha[]; saiu: ZonaDaBatalha | null } {
  const todas = [...(zonas ?? []), nova]
  if (todas.length <= ZONAS_MAX) return { zonas: todas, saiu: null }
  const [saiu, ...ficam] = todas
  return { zonas: ficam, saiu: saiu ?? null }
}

/** "raio 2", "linha 4", "cruz 2", "leque 3", "3x3 à frente": a forma da zona na frase. */
export function textoDaFormaDaZona(forma: FormaDaArea): string {
  switch (forma.tipo) {
    case 'raio':
      return `raio ${forma.casas}`
    case 'linha':
      return `linha ${forma.alcance}`
    case 'cruz':
      return `cruz ${forma.casas}`
    case 'leque':
      return `leque ${forma.casas}`
    case 'frente':
      return `${forma.lado}x${forma.lado} à frente`
  }
}

const QUEM_DA_ZONA_NO_TEXTO: Readonly<Record<PegaDaZonaNoGolpe['quem'], string>> = { inimigos: 'inimigo', aliados: 'aliado', todos: 'quem' }

/**
 * "fica 2 rodadas: inimigo que entrar testa Espírito CD 13; aliado dentro fica Campo Magnético": a zona na mira e no
 * papel do editor (uma frase só para os dois). `cdDoTeste` resolve a CD com a ficha de quem usa (`cdDaDisputa`).
 */
export function textoDaZonaDoGolpe(zona: Pick<ZonaDoGolpe, 'rodadas' | 'presa' | 'pegas' | 'bloqueia' | 'armadilha'>, nomeDoAtributo: (id: string) => string, cdDoTeste: (cd: CdDaDisputa) => number | 'acerta' | null): string {
  const pegas = zona.pegas.map((pega) => {
    const quem = QUEM_DA_ZONA_NO_TEXTO[pega.quem]
    if (pega.teste === undefined) return `${quem} dentro fica ${pega.selo.nome.trim()}`
    // 'acerta' = nesta carga pega sem teste; `null` = a fórmula da CD não fechou com a ficha de quem usa.
    const cd = cdDoTeste(pega.teste.cd)
    if (cd === 'acerta') return `${quem} que entrar fica ${pega.selo.nome.trim()}`
    return `${quem} que entrar testa ${nomeDoAtributo(pega.teste.atributoId)} ${cd === null ? 'contra a CD da fórmula' : `CD ${cd}`}`
  })
  const muralha = zona.bloqueia === undefined ? [] : [TEXTO_DA_MURALHA[zona.bloqueia]]
  const armadilha = zona.armadilha === undefined ? [] : [textoDaArmadilha(zona.armadilha, nomeDoAtributo, cdDoTeste)]
  return `fica ${zona.rodadas} ${zona.rodadas === 1 ? 'rodada' : 'rodadas'}${zona.presa === 'quemUsa' ? ' e anda com quem usa' : ''}: ${[...muralha, ...armadilha, ...pegas].join('; ')}`
}

/**
 * L8 (ARM): "armadilha: inimigo que pisar toma o dano (testa Agilidade CD 13 para a metade); some no 1º disparo; escondida".
 * O número do dano sai no golpe (a ficha de quem pôs): a mira fala "o dano".
 */
function textoDaArmadilha(armadilha: ArmadilhaDaZonaNoGolpe, nomeDoAtributo: (id: string) => string, cdDoTeste: (cd: CdDaDisputa) => number | 'acerta' | null): string {
  const quem = QUEM_DA_ZONA_NO_TEXTO[armadilha.quem]
  const cd = armadilha.teste === undefined ? null : cdDoTeste(armadilha.teste.cd)
  const teste = armadilha.teste === undefined || cd === 'acerta' ? '' : ` (testa ${nomeDoAtributo(armadilha.teste.atributoId)} ${cd === null ? 'contra a CD da fórmula' : `CD ${cd}`} para a metade)`
  const some = armadilha.disparos === 1 ? 'some no 1º disparo' : `some depois de ${armadilha.disparos} disparos`
  return `armadilha: ${quem} que pisar toma o dano${teste}; ${some}${armadilha.escondida ? '; escondida' : ''}`
}

/** L7 (MUR): o que a Muralha barra, na frase. */
const TEXTO_DA_MURALHA: Readonly<Record<NonNullable<ZonaDoGolpe['bloqueia']>, string>> = {
  passagem: 'as casas viram parede (ninguém passa)',
  visao: 'as casas viram parede (ninguém passa nem vê através)',
}

/** "Campo de Arrasto: zona raio 2 por 2 rodadas (anda com quem usa)": a nota do golpe quando a zona nasce. L7: "muralha linha 3". */
export function textoDaZonaNascida(nome: string, zona: Pick<ZonaDoGolpe, 'forma' | 'rodadas' | 'presa' | 'bloqueia' | 'armadilha'>): string {
  // L8 (ARM): "Runa Explosiva: armadilha raio 1 (50 de dano) por 3 rodadas"; a escondida não diz onde (a linha vai ao jogador).
  if (zona.armadilha !== undefined) return `${nome}: armadilha${zona.armadilha.escondida ? ' escondida' : ` ${textoDaFormaDaZona(zona.forma)}`} (${zona.armadilha.dano} de dano) por ${zona.rodadas} ${zona.rodadas === 1 ? 'rodada' : 'rodadas'}`
  return `${nome}: ${zona.bloqueia === undefined ? 'zona' : 'muralha'} ${textoDaFormaDaZona(zona.forma)} por ${zona.rodadas} ${zona.rodadas === 1 ? 'rodada' : 'rodadas'}${zona.presa === 'quemUsa' ? ' (anda com quem usa)' : ''}`
}
