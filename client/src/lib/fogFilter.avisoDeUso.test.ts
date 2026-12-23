/**
 * AVISO DE QUE DÁ PARA USAR (23/12/2026, `regras/avisoDeUso.ts`) no RECORTE DO JOGADOR: a jogadora recebe só o que
 * desenhar (`avisoNaTela`), na peça que ela vê agora. A secreta, a escondida, a de trás da parede e a que só avisa de
 * perto não contam que existe evento, nem pela rede.
 */
import { expect, it } from 'vitest'
import type { AutomacaoDoAcionavel, MapData, Pin, Prop, Token, Wall } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { buildPin, createEmptyMap } from './mapFactory'

const CASA = 40
const LISTA: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 0, efeitos: [{ ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'Algo range.' }] }

const manivela = (id: string, x: number, resto: Partial<Prop> = {}): Prop => ({ id, src: '', x, y: 240, width: CASA, height: CASA, linkedMapPath: null, mobilia: 'manivelaDeValvula', automacao: LISTA, ...resto })
const alavanca = (id: string, x: number, resto: Partial<Pin> = {}): Pin => ({ ...buildPin(id, { x, y: 160 }, 'alavanca'), automacao: LISTA, ...resto })

function cena(heroiX: number): MapData {
  const heroi: Token = { id: 'heroi', characterId: null, name: 'Herói', x: heroiX, y: 200, size: 1, image: null }
  const muro: Wall = { id: 'muro', x1: 700, y1: 0, x2: 700, y2: 1000, blocksLight: true, blocksMove: true, door: null }
  return {
    ...createEmptyMap('m', 'M', 1000, 1000, CASA),
    avisosDeUso: { jeito: 'ambos', someDepois: true },
    tokens: [heroi],
    walls: [muro],
    props: [
      manivela('segueACena', 200),
      manivela('temOProprio', 260, { avisoDeUso: { jeito: 'seta', cor: '#7cc8ff' } }),
      manivela('soDePerto', 480, { avisoDeUso: { jeito: 'contorno', perto: 3 } }),
      manivela('desligada', 320, { avisoDeUso: { jeito: 'nada' } }),
      manivela('soOMestre', 100, { automacao: { ...LISTA, quem: 'mestre' } }),
      manivela('semEvento', 60, { automacao: undefined }),
      manivela('jaUsada', 380, { avisoUsado: true }),
      manivela('secreta', 220, { secret: true }),
      manivela('escondida', 240, { hidden: true }),
      manivela('atrasDoMuro', 800),
    ],
    pins: [alavanca('puxavel', 200), alavanca('marcoAtrasDoMuro', 800, { marco: true })],
  }
}

it('o aviso de uso vai só na peça que ela vê agora, já decidido, e de perto quando o mestre pediu', () => {
  const recorte = (x: number) => filterMapForPlayer(cena(x), 'p1', { p1: ['heroi'] }, 700)
  const avisos = (x: number) => Object.fromEntries([...recorte(x).map.props, ...recorte(x).map.pins].map((p) => [p.id, p.avisoNaTela]))

  expect(avisos(180), 'longe da manivela que só avisa de perto (6 casas)').toEqual({
    segueACena: { jeito: 'ambos' },
    temOProprio: { jeito: 'seta', cor: '#7cc8ff' },
    soDePerto: undefined,
    desligada: undefined,
    soOMestre: undefined,
    semEvento: undefined,
    jaUsada: undefined,
    puxavel: { jeito: 'ambos' },
    marcoAtrasDoMuro: undefined,
  })
  expect(avisos(340).soDePerto, 'a até 3 casas dela').toEqual({ jeito: 'contorno' })

  const texto = JSON.stringify(recorte(180))
  for (const segredo of ['avisosDeUso', 'avisoDeUso', 'avisoUsado', 'someDepois', '"perto"', 'secreta', 'escondida', '"atrasDoMuro"']) expect(texto, segredo).not.toContain(segredo)
})

it('na beira da luz, a peça que só encosta nela vai sem aviso; com o meio à vista, ou presa na parede que ela vê, avisa', () => {
  const parede: Wall = { id: 'parede', x1: 240, y1: 0, x2: 240, y2: 1000, blocksLight: true, blocksMove: true, door: null }
  const naBeira = manivela('naBeira', 95)
  const naParede = manivela('naParede', 240, { y: 200, mobilia: 'alavancaDeParede' })
  // O alcance da vista dela é de 100 px: a manivela em 95 fica com o canto dentro e o meio fora quando a ficha está em 190.
  const recorte = (x: number) => filterMapForPlayer({ ...cena(x), walls: [parede], props: [naBeira, naParede], pins: [] }, 'p1', { p1: ['heroi'] }, 100).map.props
  expect(recorte(190).map((p) => [p.id, p.avisoNaTela])).toEqual([['naBeira', undefined], ['naParede', { jeito: 'ambos' }]])
  expect(recorte(150).map((p) => [p.id, p.avisoNaTela])).toEqual([['naBeira', { jeito: 'ambos' }], ['naParede', { jeito: 'ambos' }]])
})
