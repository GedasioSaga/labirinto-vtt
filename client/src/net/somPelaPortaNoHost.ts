/**
 * SOM PELA PORTA (ideia 7) no lado do host: par com `protocoloDoSomPelaPorta.ts`. Puro: o mapa da cena dela, as fichas
 * dela (os ouvidos), as salas secretas que ela já conhece e as zonas abertas a ela entram; sai a lista do que ela ouve, pela regra de
 * `regras/somPelaPorta.ts`. Quem chama: `sessao/somPelaPortaNaSessao.ts`.
 *
 * O que sai é LISTA BRANCA: apelido opaco da sala, fonte, volume, de vez em quando, trecho, corte do agudo, abafado,
 * lado e o texto do mestre. Nunca o id, o nome nem o lugar da sala; sala secreta que ela não conhece, ou na zona oculta,
 * só aparece se o mestre deixou vazar, e aí sem lado e com o texto do vazamento.
 *
 * SOM DO YOUTUBE (23/12/2026): das salas com vídeo que ela ouviria, vai uma só (`regras/umYoutubePorVez.ts`): a sala onde
 * ela está, senão a mais alta. O id das outras não viaja. O vídeo que não tocou na tela dela dá a vez a outro.
 */
import { SONS_AO_MESMO_TEMPO_MAX } from '../lib/sons/sonsDosObjetos/mistura'
import { chegadaParaOuvidos, ouvidosDaSala, passouDaPorta, salaSemSom, somDaSalaLigado, TEXTO_PADRAO_DO_SOM, TEXTO_PADRAO_DO_VAZAMENTO, videosQueChegam, type OpcoesDoOuvido, type VideoQueChega } from '../regras/somPelaPorta'
import { NINGUEM_NA_VEZ, proximaVez, youtubeDaVez, type VezDoYoutube } from '../regras/umYoutubePorVez'
import type { VideoDoYoutube } from '../lib/sons/biblioteca'
import { videoDaFonte } from '../lib/sons/youtube/refDoYoutube'
import type { MapData, Region, Token } from '../types/map'
import type { SomPelaPortaNoFio } from './protocoloDoSomPelaPorta'
import type { HostScene, HostWorld } from './sessao/mundoDaSessao'

/**
 * As salas pausadas para todos (a pílula "Das salas" do mestre, `stores/pausaDosSonsDaMesa.ts`): o mesmo mundo sem o
 * som das salas, para a sessão mandar a lista vazia a quem ouvia. Não muda o mapa do mestre nem o arquivo.
 */
export function mundoComSalasCaladas(mundo: HostWorld): HostWorld {
  const calar = (cena: HostScene): HostScene =>
    cena.map.regions.some((r) => r.som !== undefined) ? { ...cena, map: { ...cena.map, regions: cena.map.regions.map(salaSemSom) } } : cena
  return { ...mundo, open: calar(mundo.open), background: mundo.background.map(calar) }
}

/** Abaixo deste corte (Hz) o passo é fino; acima, grosso. */
const CORTE_DO_PASSO_FINO_HZ = 2_000
const PASSO_FINO_HZ = 10
const PASSO_GROSSO_HZ = 100
/** Passos do volume: 100 = de 1 em 1%. */
const PASSOS_DO_VOLUME = 100

/** Volume em passos de 1%, corte em passos de 10 Hz (abaixo de 2 kHz) ou 100 Hz: andar meia casa não vira mensagem. */
function arredondado(volume: number, filtroHz: number): { volume: number; filtroHz: number } {
  const passo = filtroHz < CORTE_DO_PASSO_FINO_HZ ? PASSO_FINO_HZ : PASSO_GROSSO_HZ
  return { volume: Math.round(volume * PASSOS_DO_VOLUME) / PASSOS_DO_VOLUME, filtroHz: Math.round(filtroHz / passo) * passo }
}

/** Das salas com vídeo que chegam, a que toca (o id dela); `null` = nenhuma. */
export type EscolhaDoVideo = (chegam: readonly VideoQueChega[]) => string | null

const semMemoria: EscolhaDoVideo = (chegam) => youtubeDaVez(chegam, null)?.chave ?? null

/**
 * O que UMA jogadora ouve agora. `fichas`: as dela na cena (só as que ouvem: à mostra). `conhecidas`: as salas
 * secretas que ela já descobriu. `apelido`: o nome opaco da sala nesta sessão. `zonaRevelada`: a zona oculta que o
 * mestre abriu só a ela. `escolherVideo`: qual vídeo do YouTube toca (o do host lembra o que ela já ouve).
 */
export function sonsPelaPortaParaJogadora(
  map: MapData,
  fichas: readonly Token[],
  conhecidas: ReadonlySet<string>,
  apelido: (salaId: string) => string,
  zonaRevelada?: (zoneId: string) => boolean,
  escolherVideo: EscolhaDoVideo = semMemoria,
): SomPelaPortaNoFio[] {
  const opcoesDe = (sala: Region): OpcoesDoOuvido => ({ conhece: conhecidas.has(sala.id), zonaRevelada })
  const daVez = escolherVideo(videosQueChegam(map, fichas, opcoesDe))
  const lista: SomPelaPortaNoFio[] = []
  for (const sala of map.regions) {
    const som = somDaSalaLigado(sala)
    if (som === undefined || (videoDaFonte(som.fonte) !== null && sala.id !== daVez)) continue
    const ouvidos = ouvidosDaSala(sala, fichas).map(({ x, y }) => ({ x, y }))
    if (ouvidos.length === 0) continue
    const chegada = chegadaParaOuvidos(map, sala, ouvidos, opcoesDe(sala))
    if (chegada === null) continue
    const { volume, filtroHz } = arredondado(chegada.volume, chegada.filtroHz)
    if (volume <= 0) continue
    const tocar = { fonte: som.fonte, volume, alcance: 1, ...(som.aCada === undefined ? {} : { aCada: som.aCada }), ...(som.corte === undefined ? {} : { corte: som.corte }) }
    const texto = (chegada.vaza ? (som.vaza?.texto ?? TEXTO_PADRAO_DO_VAZAMENTO) : (som.texto ?? TEXTO_PADRAO_DO_SOM)).trim() || TEXTO_PADRAO_DO_SOM
    const item: SomPelaPortaNoFio = { chave: apelido(sala.id), som: tocar, filtroHz, texto }
    if (chegada.abafado) item.abafado = true
    if (chegada.lado !== null) item.lado = chegada.lado
    lista.push(item)
  }
  // Só os mais fortes tocam: o resto ficaria por baixo, sem se ouvir.
  return lista.sort((a, b) => b.som.volume - a.som.volume || (a.chave < b.chave ? -1 : 1)).slice(0, SONS_AO_MESMO_TEMPO_MAX)
}

export interface SomPelaPortaNoHost {
  /** O apelido da sala nesta sessão: sempre o mesmo para a mesma sala, sem dizer qual. */
  apelido(salaId: string): string
  /** Guarda e diz se a lista desta conexão mudou desde o último envio (a primeira vazia não conta). */
  mudou(clientId: string, lista: readonly SomPelaPortaNoFio[]): boolean
  /** Qual vídeo esta conexão ouve agora, a partir do que ela já ouvia. `falhou`: o vídeo não tocou na tela dela. */
  escolhaDoVideo(clientId: string, map: MapData, fichas: readonly Token[], falhou?: (video: VideoDoYoutube) => boolean): EscolhaDoVideo
  /** O id da sala cujo vídeo esta conexão ouve, pela última escolha; `null` = nenhum. */
  videoAtual(clientId: string): string | null
  /** Esquece quem não está mais: quem voltar recebe de novo. */
  manterSo(presentes: ReadonlySet<string>): void
}

export function criarSomPelaPortaNoHost(agoraMs: () => number = () => Date.now()): SomPelaPortaNoHost {
  const apelidos = new Map<string, string>()
  const enviados = new Map<string, string>()
  const vezes = new Map<string, VezDoYoutube>()
  return {
    apelido(salaId) {
      const ja = apelidos.get(salaId)
      if (ja !== undefined) return ja
      const novo = `s${(apelidos.size + 1).toString(36)}`
      apelidos.set(salaId, novo)
      return novo
    },
    escolhaDoVideo: (clientId, map, fichas, falhou = () => false) => (chegam) => {
      const candidatos = chegam.map((c) => (falhou(c.video) ? { ...c, falhou: true } : c))
      const vez = proximaVez(vezes.get(clientId) ?? NINGUEM_NA_VEZ, candidatos, agoraMs(), (de, para) => passouDaPorta(map, fichas, de, para))
      vezes.set(clientId, vez)
      return vez.chave
    },
    videoAtual: (clientId) => vezes.get(clientId)?.chave ?? null,
    mudou(clientId, lista) {
      const chave = JSON.stringify(lista)
      const antes = enviados.get(clientId)
      if (antes === chave || (antes === undefined && lista.length === 0)) return false
      enviados.set(clientId, chave)
      return true
    },
    manterSo(presentes) {
      for (const clientId of [...enviados.keys()]) if (!presentes.has(clientId)) enviados.delete(clientId)
      for (const clientId of [...vezes.keys()]) if (!presentes.has(clientId)) vezes.delete(clientId)
    },
  }
}
