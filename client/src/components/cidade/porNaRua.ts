/** "PÔR NA RUA" (P32): o morador da casa vira ficha diante da porta, com o nome só para o mestre, e a cidade passa a lembrar dele. */
import { corDaRoupa } from '../../pixi/gente/desenhoDoBoneco'
import { GIRO, MODELO, medidaDoModelo, X, Y } from '../../regras/cidade/modelos'
import { censoDaPessoa, fichaDaPessoa } from '../../regras/cidade/quemMora'
import { consultar, type PessoaDoCenso } from '../../regras/populacao/censo'
import { valoresDaZona } from '../../regras/populacao/zonas'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { selectionOfItem } from '../../lib/selectionModel'
import { useAdventureStore } from '../../stores/adventureStore'
import { criarToken } from '../../stores/criarToken'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { CasaLeve } from '../../types/mapa/cidade'
import type { Cidade, Zona } from '../../types/populacao'
import { CENSO_CHEIO } from '../populacao/pessoa/rotulosDaPessoa'

/** Da parede da frente até o meio da ficha, em casas do mapa. */
const PASSO_ATE_A_RUA = 0.75

/** A casa da cidade de antes, ou a do Construtor: o meio dela, para onde olha e o fundo, em quadrados da cidade. */
export type CasaComPorta = CasaLeve | { readonly x: number; readonly y: number; readonly giro: number; readonly d: number }
function dianteDaPorta(casa: CasaComPorta): { x: number; y: number } {
  const { cidade, grid } = useMapStore.getState().map
  const grade = cidade?.grade ?? grid
  const { x, y, giro, d } = 'giro' in casa ? casa : { x: casa[X], y: casa[Y], giro: casa[GIRO], d: medidaDoModelo(casa[MODELO])[1] }
  const longe = (d / 2) * grade + PASSO_ATE_A_RUA * grid
  return { x: x * grade - Math.sin(giro) * longe, y: y * grade + Math.cos(giro) * longe }
}

export function porNaRua(casa: CasaComPorta, cidade: Cidade, zona: Zona, pessoa: PessoaDoCenso): void {
  const { adventure, consultarPessoa } = useAdventureStore.getState()
  const endereco = { zona: pessoa.zona, n: pessoa.n }
  // Perguntado antes: sem lugar no censo, a ficha não nasce sem memória.
  if (!consultar(cidade, endereco, adventure?.populacao?.sessao ?? 1).ok) {
    useToastStore.getState().push('info', CENSO_CHEIO)
    return
  }
  // A casa é do térreo: a ficha nasce lá, com o mestre olhando.
  const { pisoAtivo, setPisoAtivo } = useMapStore.getState()
  if (pisoAtivo !== 0) setPisoAtivo(0)
  const cor = corDaRoupa(valoresDaZona(zona).lugar, pessoa.rosto.roupa, zona.padrao)
  if (criarToken(pessoa.nome, { at: dianteDaPorta(casa), npc: true, cor, censo: censoDaPessoa(cidade, pessoa) }, null) === null) return
  // O grupo a conhece com o ofício que a casa mostra: o da dona da loja não está no censo até este dia.
  consultarPessoa(cidade.id, endereco, pessoa.oficio)
  useToastStore.getState().push('info', `${pessoa.nome} está diante da casa. Os jogadores veem a ficha, sem o nome.`)
}

/** Seleciona a ficha que a pessoa já é e leva o mapa até ela. */
export function acharNaRua(cidade: Cidade, pessoa: PessoaDoCenso): void {
  const ficha = fichaDaPessoa(useMapStore.getState().map.tokens, censoDaPessoa(cidade, pessoa))
  if (ficha !== undefined) acharAFicha(ficha.id)
}
/** O mesmo, para uma ficha qualquer do mapa. */
export function acharAFicha(id: string): void {
  const { map, activeTool, pisoAtivo, setActiveTool, setPisoAtivo, setSelection } = useMapStore.getState()
  const ficha = map.tokens.find((t) => t.id === id)
  if (ficha === undefined) return
  // Trocar de piso limpa a seleção: vai antes dela.
  if (pisoDe(ficha) !== pisoAtivo) setPisoAtivo(pisoDe(ficha))
  if (activeTool !== 'select') setActiveTool('select')
  setSelection(selectionOfItem({ kind: 'token', id: ficha.id }))
  useAdventureStore.getState().goToPoint(null, { x: ficha.x, y: ficha.y })
}
