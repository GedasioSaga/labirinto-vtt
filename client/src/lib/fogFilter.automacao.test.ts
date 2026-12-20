/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS no RECORTE DO JOGADOR (fatia a do plano
 * `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md`). A jogadora recebe a alavanca e a manivela para poder
 * tocá-las, mas NUNCA a lista: quem aciona, os alvos (a porta atrás da névoa, a água, o estado), os valores, a frase
 * da emperrada nem as marcas da volta. O recorte é lista do que vai (`pinForPlayer`, `propForPlayer`): este teste
 * prende isso.
 */
import { describe, expect, it } from 'vitest'
import type { AutomacaoDoAcionavel, MapData, Prop, Token, Wall } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { buildPin, createEmptyMap } from './mapFactory'

const SEGREDOS = ['automacao', 'porta-cofre-9f3a', 'agua-coletor-7b2', 'estado_esgoto_4f1', 'eixo-mestre', 'manômetro', 'Roda da Grande Comporta', 'quemTocou', 'puxada', 'travaS']

const LISTA: AutomacaoDoAcionavel = {
  quem: 'sozinho',
  soDePerto: true,
  deNovo: 'volta',
  travaS: 2,
  emperrada: { ligada: true, quando: { tipo: 'semItem', item: 'Roda da Grande Comporta' }, frase: 'A válvula não gira: o eixo-mestre está parado.', fraseAoJogador: true },
  efeitos: [
    { ligado: true, tipo: 'porta', alvo: 'porta-cofre-9f3a', valor: 'abrir', antes: 'fechada' },
    { ligado: true, tipo: 'nivel', alvo: 'agua-coletor-7b2', valor: 'baixa' },
    { ligado: true, tipo: 'estado', alvo: 'estado_esgoto_4f1', valor: 'Parado' },
    { ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'O manômetro da cisterna sobe.' },
  ],
  puxada: true,
}

function cena(): MapData {
  const heroi: Token = { id: 'heroi', characterId: null, name: 'Herói', x: 180, y: 200, size: 1, image: null }
  const muro: Wall = { id: 'muro', x1: 500, y1: 0, x2: 500, y2: 1000, blocksLight: true, blocksMove: true, door: null }
  const cofre: Wall = { id: 'porta-cofre-9f3a', x1: 800, y1: 0, x2: 800, y2: 1000, blocksLight: true, blocksMove: true, door: { open: false, locked: false, kind: 'normal' } }
  const manivela: Prop = { id: 'valvula', src: '', x: 220, y: 240, width: 40, height: 40, linkedMapPath: null, mobilia: 'manivelaDeValvula', automacao: LISTA }
  return {
    ...createEmptyMap('m', 'M', 1000, 1000, 40),
    tokens: [heroi],
    walls: [muro, cofre],
    pins: [{ ...buildPin('alav', { x: 200, y: 200 }, 'alavanca'), description: 'Uma alavanca enferrujada.', automacao: LISTA }],
    props: [manivela],
  }
}

describe('filterMapForPlayer — automação dos acionáveis', () => {
  it('a alavanca e a manivela chegam, sem a lista', () => {
    const out = filterMapForPlayer(cena(), 'p1', { p1: ['heroi'] }, 700)
    const pino = out.map.pins.find((p) => p.id === 'alav')
    const objeto = out.map.props.find((p) => p.id === 'valvula')
    expect(pino?.kind).toBe('alavanca')
    expect(objeto?.mobilia).toBe('manivelaDeValvula')
    expect(pino !== undefined && 'automacao' in pino).toBe(false)
    expect(objeto !== undefined && 'automacao' in objeto).toBe(false)
  })

  it('SEGURANÇA: nada da lista aparece em lugar nenhum do pacote', () => {
    const texto = JSON.stringify(filterMapForPlayer(cena(), 'p1', { p1: ['heroi'] }, 700))
    expect(texto).toContain('"alavanca"')
    for (const segredo of SEGREDOS) expect(texto).not.toContain(segredo)
  })
})
