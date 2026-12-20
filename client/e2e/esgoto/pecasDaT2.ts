/**
 * AS PEÇAS DA T2 (plano `docs/design/esgoto-grande/10-plano-do-abandonado.md`, seção 6): os efeitos novos da automação
 * que a Fornalha e as Eclusas usam (luz, gás, vapor), o gás pintado de um bolsão próprio (para uma lista poder
 * desligá-lo sozinho), o nicho de válvula com grade do Esgoto, a porta de mão única e o rótulo dos lugares de
 * história. Só peças que o app já tem; coordenadas em casas.
 */
import { sideOfWall } from '../../src/lib/doorReach'
import { setRoomHazard } from '../../src/lib/hazards'
import type { EfeitoDaAutomacao, GasPintado, MapData } from '../../src/types/map'
import { LARGURA } from './base'
import { luz, mudarPorta, pino, porta, px, sala } from './geometria'
import { fiosPadrao } from '../../src/puzzles/fios/fios'
import { interruptoresPadrao } from '../../src/puzzles/interruptores/interruptores'
import type { Puzzle } from '../../src/puzzles/tipos'
import { automacaoDaValvula, puzzleComFuturo } from './pecasDaT1b'
import { COR_DO_NICHO, GRADE_DO_ESGOTO, LUZ_DO_ESGOTO, VERDE } from './t1b'

export const efeitoLuz = (alvo: string, valor: 'acender' | 'apagar'): EfeitoDaAutomacao => ({ tipo: 'luz', ligado: true, alvo, valor })
export const efeitoGas = (alvo: string, valor: 'ligar' | 'desligar'): EfeitoDaAutomacao => ({ tipo: 'gas', ligado: true, alvo, valor })
export const efeitoVapor = (sala: string, valor: 'por' | 'tirar'): EfeitoDaAutomacao => ({ tipo: 'perigo', ligado: true, alvo: sala, valor, perigo: 'vapor' })

/** Um gás pintado novo (id próprio), nas casas dos retângulos [x1, y1, x2, y2) e com a resposta pronta do gás da fatia. */
export function gasProprio(mapa: MapData, id: string, retangulos: ReadonlyArray<readonly [number, number, number, number]>): MapData {
  const cena = mapa.gas
  const base = cena?.gases[0]
  if (!cena || !base || cena.colunas !== LARGURA) throw new Error('sem o gás da fatia')
  const bits = new Uint8Array(Math.ceil((cena.colunas * cena.linhas) / 8))
  for (const [x1, y1, x2, y2] of retangulos) {
    for (let y = y1; y < y2; y += 1) {
      for (let x = x1; x < x2; x += 1) {
        const i = y * cena.colunas + x
        bits[i >> 3] |= 1 << (i & 7)
      }
    }
  }
  const novo: GasPintado = { id, cor: base.cor, ...(base.resposta === undefined ? {} : { resposta: base.resposta }), casas: [{ bits: btoa(String.fromCharCode(...bits)) }] }
  return { ...mapa, gas: { ...cena, gases: [...cena.gases, novo] } }
}

/**
 * O vapor que tapa a vista (vê-se 2 casas) na sala, pela regra do painel Perigo. O id é o que o efeito Vapor da
 * automação dá à zona que nasce (`regras/automacao/efeitos/vapor.ts`): tirar e pôr de novo pela lista devolve o
 * mesmo mapa (com outro id, a volta trocava o id e a prova "muda e volta" reprovava).
 */
export function vaporNaSala(mapa: MapData, salaId: string): MapData {
  return setRoomHazard(mapa, salaId, 'vapor', () => `automacao-vapor-${salaId}`)
}

/** A porta passa a abrir só do lado onde está o ponto (casas). */
export function abreSoDoLado(mapa: MapData, portaId: string, x: number, y: number): MapData {
  const parede = mapa.walls.find((w) => w.id === portaId && w.door)
  if (!parede) throw new Error(`porta ${portaId} não existe`)
  const lado = sideOfWall({ x: px(x), y: px(y) }, parede)
  if (lado === null) throw new Error(`o ponto está em cima da porta ${portaId}`)
  return mudarPorta(mapa, portaId, { locked: false, opensFrom: lado })
}

/** Um nicho de válvula de linha: a sala pequena, a grade do Esgoto, a luz verde e a válvula (pino Alavanca) dentro. */
export function nichoDeValvula(
  mapa: MapData,
  n: { id: string; nome: string; caixa: [number, number, number, number]; grade: [number, number]; valvula: string; rotulo: string; texto: string; efeitos: EfeitoDaAutomacao[] },
): MapData {
  const [x0, y0, x1, y1] = n.caixa
  let m = sala(mapa, n.id, n.nome, x0, y0, x1, y1, COR_DO_NICHO)
  m = porta(m, `grade-${n.id}`, n.grade[0], n.grade[1], 2, 'gate')
  m = mudarPorta(m, `grade-${n.id}`, { locked: true, open: false, porEstado: GRADE_DO_ESGOTO })
  m = luz(m, `luz-${n.id}`, (x0 + x1) / 2, (y0 + y1) / 2, 2, VERDE, { porEstado: LUZ_DO_ESGOTO })
  return valvula(m, n.valvula, (x0 + x1) / 2, (y0 + y1) / 2, n.rotulo, n.texto, n.efeitos)
}

/** Uma válvula de linha solta numa sala (pino Alavanca com a lista; emperra com o Esgoto Parado). */
export function valvula(mapa: MapData, id: string, x: number, y: number, rotulo: string, texto: string, efeitos: EfeitoDaAutomacao[]): MapData {
  return pino(mapa, id, x, y, 'alavanca', rotulo, texto, { automacao: automacaoDaValvula(efeitos) })
}

/** Os 3 lugares de história de um setor: pinos sem texto, rótulo neutro ("O-1"), para o dono escrever (plano 10, §3). */
export function lugaresDeHistoria(mapa: MapData, setor: string, pontos: ReadonlyArray<readonly [number, number]>): MapData {
  return pontos.reduce((m, [x, y], i) => pino(m, `historia-${setor.toLowerCase()}-${i + 1}`, x, y, 'interrogacao', `${setor}-${i + 1}`, ''), mapa)
}

/** Puzzle de tela dos fusíveis (interruptores do app), com o embaralho fixo. */
export const puzzleDeInterruptores = (nome: string, embaralho: number): Puzzle => puzzleComFuturo(nome, interruptoresPadrao(embaralho))
/** Puzzle de tela dos fios (ligar as pontas), com o embaralho fixo. */
export const puzzleDeFios = (nome: string, embaralho: number): Puzzle => puzzleComFuturo(nome, fiosPadrao(embaralho))
