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
import { distanciaEntreFichas, fichaNaArea, fichaPertoDoCentro, pegadaDaCasa, type Casa, type FormaDaArea, type PegadaNaGrade } from './area'
import type { FichaNaAura, MesmoLadoNaLuta } from './aura'
import type { PegaDaZonaNoGolpe, SeloDaBatalha, ZonaDaBatalha, ZonaDoGolpe } from './combate'
import type { CdDaDisputa } from './disputa'
import { nomeDaCondicaoDoSelo } from './condicoes'
import { chaveDaCondicao } from '../condicoes/modelo'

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
  return fichaNaArea(zona.forma, origem, zona.direcao, alvo)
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

/**
 * A zona que nasce do golpe: no chão (na pegada de quem usou, ou no centro escolhido da área longe) ou presa a ele.
 * `null` = sem lugar (sem mapa, ou o centro escolhido fora dele): a store escreve a nota (D10).
 */
export function zonaNascida(golpe: ZonaDoGolpe, quem: { id: string; nome: string; donoTokenId: string; donoPersonagemId: string | null; rodada: number; carga?: number }, pegadaDoDono: PegadaNaGrade | null, centro: PegadaNaGrade | null): ZonaDaBatalha | null {
  if (pegadaDoDono === null) return null
  const origem = golpe.presa === 'quemUsa' ? null : golpe.longe ? centro : pegadaDoDono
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
  return zona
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
export function textoDaZonaDoGolpe(zona: Pick<ZonaDoGolpe, 'rodadas' | 'presa' | 'pegas'>, nomeDoAtributo: (id: string) => string, cdDoTeste: (cd: CdDaDisputa) => number | 'acerta' | null): string {
  const pegas = zona.pegas.map((pega) => {
    const quem = QUEM_DA_ZONA_NO_TEXTO[pega.quem]
    if (pega.teste === undefined) return `${quem} dentro fica ${pega.selo.nome.trim()}`
    // 'acerta' = nesta carga pega sem teste; `null` = a fórmula da CD não fechou com a ficha de quem usa.
    const cd = cdDoTeste(pega.teste.cd)
    if (cd === 'acerta') return `${quem} que entrar fica ${pega.selo.nome.trim()}`
    return `${quem} que entrar testa ${nomeDoAtributo(pega.teste.atributoId)} ${cd === null ? 'contra a CD da fórmula' : `CD ${cd}`}`
  })
  return `fica ${zona.rodadas} ${zona.rodadas === 1 ? 'rodada' : 'rodadas'}${zona.presa === 'quemUsa' ? ' e anda com quem usa' : ''}: ${pegas.join('; ')}`
}

/** "Campo de Arrasto: zona raio 2 por 2 rodadas (anda com quem usa)": a nota do golpe quando a zona nasce. */
export function textoDaZonaNascida(nome: string, zona: Pick<ZonaDoGolpe, 'forma' | 'rodadas' | 'presa'>): string {
  return `${nome}: zona ${textoDaFormaDaZona(zona.forma)} por ${zona.rodadas} ${zona.rodadas === 1 ? 'rodada' : 'rodadas'}${zona.presa === 'quemUsa' ? ' (anda com quem usa)' : ''}`
}
