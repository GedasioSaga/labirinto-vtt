/**
 * Fatia da store do mapa: a GENTE DE FUNDO que o mestre monta (rotina de NPC, R1.1, R1.2 e R1.4), cada passo com
 * desfazer. A regra é `lib/vida/gente/area.ts` e `lib/vida/gente/virarFicha.ts`; os figurantes em si (e a posição de
 * cada um) moram no `vidaStore`, fora do desfazer e do arquivo.
 */
import type { MapData } from '../../types/map'
import { SENTA_LIGADO, type NivelDaGente } from '../../types/mapa/genteDeFundo'
import { areaDaSala, comAreaMudada, comGenteNaSala, comZonaNasSalas, type MudancaDaArea, semArea, semZonaNaArea } from '../../lib/vida/gente/area'
import { comFichaDoMorador, type MoradorQueViraFicha } from '../../lib/vida/gente/moradorViraFicha'
import { comPedacoPintado, semPedaco, semPedacos } from '../../lib/vida/gente/pedaco'
import { comFichaDoFigurante, type FiguranteQueViraFicha } from '../../lib/vida/gente/virarFicha'
import type { Casa } from '../../regras/gas'
import { comBancasSoNaRua } from '../../regras/populacao/bancasDaFeira'
import { comRuaPintada, type PinceladaDaRua, semCasasDaRua } from '../../regras/populacao/rua/mancha'
import type { ContextoDaStore } from './contexto'
import { type AcoesDaMoradia, criarFatiaDaMoradia } from './fatiaDaMoradia'

/**
 * A ÁREA NOVA NASCE SENTANDO (volta 1 do conselho da V2, 18/12/2026: o mestre punha gente na loja e ninguém sentava,
 * porque o Senta nascia desligado). A área criada agora grava `senta` ligado no arquivo; a que já existe e não tem o
 * campo segue desligada (o padrão de leitura, `SENTA_DA_GENTE_PADRAO`, não muda: o mapa de antes abre igual). Trocar o
 * nível de uma área que já existe não mexe no Senta dela.
 */
export function comGenteNovaSentando(map: MapData, salaId: string, nivel: NivelDaGente): MapData {
  const depois = comGenteNaSala(map, salaId, nivel)
  const nova = areaDaSala(map, salaId) === null ? areaDaSala(depois, salaId) : null
  return nova === null ? depois : comAreaMudada(depois, nova.id, { senta: { ...SENTA_LIGADO } })
}

export interface AcoesDaGente extends AcoesDaMoradia {
  /** Pôr gente na sala (ou mudar o nível da que já tem): Pouca 12, Média 24, Cheia 40. A área nova nasce com o Senta ligado. */
  porGenteNaSala: (salaId: string, nivel: NivelDaGente) => void
  /** Mudar uma opção da área. `arrasto` junta os passos de um mesmo controle deslizante num só Ctrl+Z. */
  mudarAreaDeGente: (areaId: string, mudanca: MudancaDaArea, arrasto?: string) => void
  /** "Tirar a gente": a área sai do mapa; Ctrl+Z devolve. */
  tirarAGente: (areaId: string) => void
  /** "Falo com aquele ali": o figurante vira uma ficha no mesmo lugar. Devolve se a ficha nasceu. */
  faloComAqueleAli: (e: FiguranteQueViraFicha) => boolean
  /** O mesmo com quem mora numa casa da cena: a casa fica com um a menos, e a ficha dorme na cama dele (População, fatia 3). */
  faloComOMorador: (e: MoradorQueViraFicha) => boolean
  /**
   * O PINCEL DE ZONA (Cidade viva, B4): a pincelada inteira (todas as salas tocadas) é UM passo do Ctrl+Z. Cada sala
   * passa a apontar para a zona; desde a parte 6, fatia c, a sala sem gente ganha a área no mesmo passo. Devolve as
   * salas que ganharam gente agora (para o aviso). A Sala que tinha pedaços volta a ser toda da zona.
   */
  pintarZonaNasSalas: (salaIds: readonly string[], zonaId: string) => string[]
  /** "Só onde eu pintar": as casas de UMA Sala em que a gente da zona fica (`lib/vida/gente/pedaco.ts`), num passo do Ctrl+Z. */
  pintarPedaco: (salaId: string, zonaId: string, casas: readonly Casa[]) => void
  /** A borracha do pedaço: as casas saem de todas as zonas da Sala, num passo do Ctrl+Z. */
  apagarPedaco: (salaId: string, casas: readonly Casa[]) => void
  /**
   * O PINCEL DE ZONA NA RUA (B5): o traço inteiro é um passo do Ctrl+Z. As casas entram na rua da zona (que nasce, se não
   * existe) e saem das outras, com as bancas da feira nelas. `cercada`: o traço começou dentro de um lugar fechado por paredes.
   */
  pintarRua: (zonaId: string, pincelada: PinceladaDaRua, cercada: boolean) => void
  /** A borracha do pincel de zona: as casas saem da rua de qualquer zona, com as bancas da feira nelas, e as salas tocadas ficam sem gente, num passo só. */
  apagarDaZona: (pincelada: PinceladaDaRua, salaIds: readonly string[]) => void
  /** "Arrumar de novo": a feira ou a festa desta cena arrumada outra vez, num passo do Ctrl+Z. Quem sabe a conta é `stores/bancasDaFeira.ts`. */
  arrumarOEvento: (arruma: (map: MapData) => MapData) => void
  /** "Só esta área": a área solta da zona (um passo do Ctrl+Z). */
  soltarDaZona: (areaId: string) => void
}

export function criarFatiaDaGente(ctx: ContextoDaStore) {
  return {
    ...criarFatiaDaMoradia(ctx),
    porGenteNaSala: (salaId: string, nivel: NivelDaGente) => {
      ctx.passoSeMudou((map) => comGenteNovaSentando(map, salaId, nivel))
    },
    mudarAreaDeGente: (areaId: string, mudanca: MudancaDaArea, arrasto?: string) => {
      ctx.passoSeMudou((map) => comAreaMudada(map, areaId, mudanca), arrasto === undefined ? undefined : `gente:${areaId}:${arrasto}`)
    },
    tirarAGente: (areaId: string) => {
      ctx.passoSeMudou((map) => semArea(map, areaId))
    },
    faloComAqueleAli: (e: FiguranteQueViraFicha) => {
      const antes = ctx.get().map
      ctx.passoSeMudou((map) => comFichaDoFigurante(map, e))
      return ctx.get().map !== antes
    },
    faloComOMorador: (e: MoradorQueViraFicha) => {
      const antes = ctx.get().map
      ctx.passoSeMudou((map) => comFichaDoMorador(map, e))
      return ctx.get().map !== antes
    },
    arrumarOEvento: (arruma: (map: MapData) => MapData) => {
      ctx.passoSeMudou(arruma)
    },
    pintarZonaNasSalas: (salaIds: readonly string[], zonaId: string) => {
      let novas: string[] = []
      ctx.passoSeMudou((map) => {
        const feito = comZonaNasSalas(semPedacos(map, salaIds, zonaId), salaIds, zonaId)
        novas = feito.novas
        return feito.map
      })
      return novas
    },
    pintarPedaco: (salaId: string, zonaId: string, casas: readonly Casa[]) => {
      ctx.passoSeMudou((map) => comPedacoPintado(map, zonaId, salaId, casas))
    },
    apagarPedaco: (salaId: string, casas: readonly Casa[]) => {
      ctx.passoSeMudou((map) => semPedaco(map, salaId, casas))
    },
    pintarRua: (zonaId: string, pincelada: PinceladaDaRua, cercada: boolean) => {
      ctx.passoSeMudou((map) => comBancasSoNaRua(map, comRuaPintada(map, zonaId, pincelada, cercada)))
    },
    apagarDaZona: (pincelada: PinceladaDaRua, salaIds: readonly string[]) => {
      ctx.passoSeMudou((map) => (map.gente ?? []).filter((a) => salaIds.includes(a.sala)).reduce((m, a) => semArea(m, a.id), comBancasSoNaRua(map, semCasasDaRua(map, pincelada))))
    },
    soltarDaZona: (areaId: string) => {
      ctx.passoSeMudou((map) => semZonaNaArea(map, areaId))
    },
  } satisfies AcoesDaGente
}
