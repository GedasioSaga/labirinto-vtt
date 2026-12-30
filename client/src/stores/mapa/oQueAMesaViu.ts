/**
 * O QUE A MESA JÁ VIU do mapa aberto (23/12/2026), para apagar uma sala secreta ou um móvel nunca tirar da tela de um jogador
 * o que ele vê: as fichas de jogador e as salas secretas já descobertas. As regras que usam isto são puras
 * (`regras/salaSecretaApagada.ts`, `regras/interior/oQueEstaEmCima.ts`); aqui só se lê quem sabe.
 *
 * As fichas da aventura e a memória da sessão entram por LIGAÇÃO, e não por import: a `adventureStore` assina a store do mapa
 * ao carregar, e um import daqui para ela fecharia o ciclo.
 */
import { fichasDeJogadorNoMapa } from '../../lib/npcWatch'
import { isUsablePolygon, secretRoomsOf, strictlyInside } from '../../lib/nevoa/salaSecreta'
import type { Personagem } from '../../lib/personagem'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { fichasNoCasco } from '../../regras/veiculo/noAr'
import type { OQueAMesaViu, VistoPelosJogadores } from '../../regras/salaSecretaApagada'
import type { MapData } from '../../types/map'
import { useDonosDasFichasStore } from '../donosDasFichasStore'
import { useRevelacoesDaMesaStore } from '../revelacoesDaMesaStore'
import { useVisaoDosJogadoresStore } from '../visaoDosJogadoresStore'

type LerPersonagens = () => readonly Pick<Personagem, 'id' | 'tipo'>[]
type LerMemoria = (map: MapData) => VistoPelosJogadores

const SEM_PERSONAGENS: LerPersonagens = () => []
/** Sem mesa aberta, ou sem memória dela. */
export const NADA_VISTO: VistoPelosJogadores = { salas: new Set(), pisos: new Set() }
const SEM_SESSAO: LerMemoria = () => NADA_VISTO

let personagens = SEM_PERSONAGENS
let daSessao = SEM_SESSAO

/** A `adventureStore` liga aqui, ao carregar, a lista de personagens em uso. */
export function ligarPersonagensDaMesa(ler: LerPersonagens): void {
  personagens = ler
}

/** O App liga aqui a memória da mesa (`HostBridge.vistoPelosJogadores`). `null` = desligada. */
export function ligarMemoriaDaMesa(ler: LerMemoria | null): void {
  daSessao = ler ?? SEM_SESSAO
}

export function oQueAMesaViu(map: MapData): OQueAMesaViu {
  const fichas = personagens()
  const lembrado = daSessao(map)
  // A definição da casa (`fichasDeJogadorNoMapa`: o dono, a marca e a ficha de personagem) mais o NPC emprestado, que um jogador controla.
  const deJogador = new Set([...fichasDeJogadorNoMapa(map.tokens, fichas, useDonosDasFichasStore.getState().posse), ...useVisaoDosJogadoresStore.getState().acordos.keys()])
  // A sala abre para quem está dentro dela pela régua do recorte (`faseDasSalasSecretas.ts`): em cima do muro ainda é fora.
  const deles = map.tokens.filter((t) => deJogador.has(t.id))
  const noCasco = fichasNoCasco(map)
  const ocupadas = secretRoomsOf(map).filter((sala) => isUsablePolygon(sala.points) && deles.some((t) => !noCasco.has(t.id) && pisoDe(t) === pisoDe(sala) && strictlyInside(sala.points, t)))
  const reveladas = Object.entries(useRevelacoesDaMesaStore.getState().porItem).filter(([, quem]) => quem.length > 0)
  // Mapa solto, ou a aventura dela em outra pasta: a ficha ligada a quem não está aqui pode ser de jogador, e não some. Mas
  // não conta como quem descobriu a sala: um guarda sem ficha mostraria o segredo inteiro.
  const conhecidas = new Set(fichas.map((ficha) => ficha.id))
  const semAFicha = map.tokens.filter((t) => t.characterId !== null && t.npc !== true && !conhecidas.has(t.characterId))
  return {
    deJogador: new Set([...deJogador, ...semAFicha.map((t) => t.id)]),
    descobertas: new Set([...lembrado.salas, ...ocupadas.map((sala) => sala.id), ...reveladas.map(([id]) => id)]),
    pisos: new Set([...lembrado.pisos, ...deles.map(pisoDe)]),
  }
}
