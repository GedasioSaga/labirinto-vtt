/**
 * T3d do esgoto abandonado (plano 10, seção 4 e seção 6, linha T3d): os 12 selos, o cofre dos selos, os 6 desafios
 * opcionais e o segundo caminho do escritório. Os dados (ids, nomes, lugares) moram em `pecasDaT3d.ts`; aqui só se
 * monta. Sem história: cada coisa tem um nome pelo lugar e pelo que parece, e a pista é placa, luz ou peça à vista.
 *
 * - Selos: pinos de uma coleção do app (`Pin.colecao`); completa, ela mostra a combinação do cofre dos selos.
 * - Cofre dos selos: sala nova sob a tribuna do Mercado, porta de cofre de disco; dentro, a chave-mestra.
 * - Desafios: cada um numa sala nova (4 casas por 3) ao lado de uma sala do setor, com o prêmio dentro e a volta pela
 *   mesma porta. A câmara que enche usa a alavanca simples do app (1 água por puxão); o tempo dela é [A] (T3b).
 * - Segundo caminho: a janela gradeada do escritório (gazua), no lugar da bolinha da `porta-m-9`. O da cisterna já
 *   existia (o sifão, com a água baixa): só a prova o mostra (`provasDaT3d.ts`).
 */
import { deslizantesPadrao } from '../../src/puzzles/deslizantes/deslizantes'
import { fiosPadrao } from '../../src/puzzles/fios/fios'
import type { MapData } from '../../src/types/map'
import { item, mudarPorta, pino, porta, sala } from './geometria'
import { comDesafioDePuzzle, puzzleComFuturo } from './pecasDaT1b'
import { ponteDePedra, tanqueReto } from './pecasDaT3'
import {
  CHAVE_MESTRA,
  COMBINACAO_DO_COFRE,
  DESAFIOS,
  FRASE_DOS_SELOS,
  JANELA_DO_ESCRITORIO,
  NOME_DA_COLECAO,
  PILAR_RISCADO,
  PORTA_DO_COFRE_DOS_SELOS,
  PREFIXO_DA_T3D,
  PREFIXO_DO_AVISO_DO_DESAFIO,
  SALA_DO_COFRE_DOS_SELOS,
  SELOS,
  TOTAL_DE_SELOS,
  type DesafioOpcional,
} from './pecasDaT3d'

const COR_DO_SETOR: Readonly<Record<DesafioOpcional['setor'], string>> = { r: '#4f5a4a', centro: '#5b5650' }
const COR_DO_COFRE = '#7a5a44'
/** O gás da fatia: a despensa entra nele (o mesmo clique de dano do mestre, sem ligação à mão nova). */
const GAS_DO_ESGOTO = 'gas-do-esgoto'
/** Quanto o aviso e o puzzle entram na sala de fora (casas), e quanto se afastam do vão para o lado. */
const PARA_FORA = 1.3
const PARA_O_LADO = 0.9
/** O passo (em casas) da porta para o lado de fora. */
const PARA_ONDE: Readonly<Record<DesafioOpcional['ladoDeFora'], readonly [number, number]>> = { n: [0, -1], s: [0, 1], l: [1, 0], o: [-1, 0] }

/** O ponto do puzzle e o do aviso, do lado de quem chega, um de cada lado do vão. */
function pontosDeFora(d: DesafioOpcional): { puzzle: { x: number; y: number }; aviso: { x: number; y: number } } {
  const { x, y } = d.porta
  const [dx, dy] = PARA_ONDE[d.ladoDeFora]
  const cx = x + dx * PARA_FORA
  const cy = y + dy * PARA_FORA
  // O lado corre ao longo da parede: em x se a porta está numa parede horizontal, em y se vertical.
  const [lx, ly] = dy === 0 ? [0, PARA_O_LADO] : [PARA_O_LADO, 0]
  return { puzzle: { x: cx + lx, y: cy + ly }, aviso: { x: cx - lx, y: cy - ly } }
}

/** Acrescenta as casas do retângulo (x0, y0, x1, y1) ao gás `GAS_DO_ESGOTO`. */
function maisGasNoEsgoto(mapa: MapData, [x0, y0, x1, y1]: readonly [number, number, number, number]): MapData {
  const cena = mapa.gas
  if (!cena || !cena.gases.some((g) => g.id === GAS_DO_ESGOTO)) throw new Error(`sem o ${GAS_DO_ESGOTO}`)
  const gases = cena.gases.map((g) => {
    if (g.id !== GAS_DO_ESGOTO) return g
    const antes = Uint8Array.from(atob(g.casas[0]?.bits ?? ''), (c) => c.charCodeAt(0))
    const bits = new Uint8Array(Math.max(antes.length, Math.ceil((cena.colunas * cena.linhas) / 8)))
    bits.set(antes)
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const i = y * cena.colunas + x
        bits[i >> 3] |= 1 << (i & 7)
      }
    }
    return { ...g, casas: [{ ...g.casas[0], bits: btoa(String.fromCharCode(...bits)) }, ...g.casas.slice(1)] }
  })
  return { ...mapa, gas: { ...cena, gases } }
}

function selos(mapa: MapData): MapData {
  return SELOS.reduce(
    (m, s) => pino(m, s.id, s.x, s.y, 'exclamacao', s.nome, `Chapa de latão número ${s.n}.`, { colecao: { nome: NOME_DA_COLECAO, parte: s.n, total: TOTAL_DE_SELOS, inteira: FRASE_DOS_SELOS } }),
    mapa,
  )
}

/** Os prêmios que não são selo: o centro da sala do desafio. */
const PREMIOS_EM_ITEM: Readonly<Record<string, readonly [nome: string, descricao: string]>> = {
  't3d-premio-lampiao': ['Lampião de mina', 'Luz para as salas escuras.'],
  't3d-premio-mascara': ['Máscara de couro', 'Protege do gás.'],
}

function desafio(mapa: MapData, d: DesafioOpcional): MapData {
  const { sala: s, porta: p, trava: t } = d
  let m = sala(mapa, s.id, s.nome, s.x0, s.y0, s.x1, s.y1, COR_DO_SETOR[d.setor], s.escura === true)
  m = porta(m, p.id, p.x, p.y, 2, p.grade ? 'gate' : 'normal')
  const { puzzle, aviso } = pontosDeFora(d)
  const idDoAviso = `${PREFIXO_DO_AVISO_DO_DESAFIO}${d.id}`
  if (t.tipo === 'puzzle') {
    const futuro = t.jogo === 'deslizantes' ? deslizantesPadrao(t.semente) : fiosPadrao(t.semente)
    m = mudarPorta(m, p.id, { locked: true, open: false })
    m = comDesafioDePuzzle(m, `${PREFIXO_DA_T3D}${d.id}`, puzzleComFuturo(d.nome, futuro), puzzle.x, puzzle.y, p.id)
  }
  if (t.tipo === 'fechadura') m = mudarPorta(m, p.id, { locked: true, open: false, fechadura: t.fechadura })
  if (t.tipo === 'gas') m = maisGasNoEsgoto(m, t.retangulo)
  if (t.tipo === 'agua') {
    const [x0, y0, x1, y1] = t.retangulo
    m = tanqueReto(m, t.agua, 'Câmara que enche', x0, y0, x1, y1)
    // A água barra também na Baixa (regra do app): a ponte de pedra, coberta na Alta, é a passagem na Baixa.
    m = ponteDePedra(m, `ponte-da-${t.agua}`, (x0 + x1) / 2, (y0 + y1) / 2, y1 - y0 + 1, true)
    // A alavanca simples do app (1 água por puxão, sem lista): o registro É o aviso.
    m = pino(m, idDoAviso, aviso.x, aviso.y, 'alavanca', d.aviso.nome, d.aviso.texto, { aguaLigada: t.agua })
  } else {
    m = pino(m, idDoAviso, aviso.x, aviso.y, 'interrogacao', d.aviso.nome, d.aviso.texto)
  }
  const premio = PREMIOS_EM_ITEM[d.premio]
  if (premio) m = pino(m, d.premio, (s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, 'exclamacao', premio[0], '', item(premio[0], premio[1], 'Ferramenta', true))
  return m
}

/** O cofre dos selos, sob a tribuna: cofre de disco com a combinação que a coleção completa mostra. */
function cofreDosSelos(mapa: MapData): MapData {
  let m = sala(mapa, SALA_DO_COFRE_DOS_SELOS, 'M: Cofre dos selos', 16, 16, 19, 20, COR_DO_COFRE)
  m = porta(m, PORTA_DO_COFRE_DOS_SELOS, 19, 18)
  m = mudarPorta(m, PORTA_DO_COFRE_DOS_SELOS, { locked: true, open: false, fechadura: { tipo: 'cofre', dificuldade: 'normal', combinacao: [...COMBINACAO_DO_COFRE], dica: 'Cofre dos selos, sob a tribuna.' } })
  return pino(m, CHAVE_MESTRA, 17.5, 18, 'exclamacao', 'Chave-mestra', '', item('Chave-mestra', 'Abre as portas de mão única pelos dois lados.', 'Chaves', true))
}

/** O segundo caminho do escritório: a janela gradeada da parede leste, aberta com a gazua. */
function janelaDoEscritorio(mapa: MapData): MapData {
  const m = porta(mapa, JANELA_DO_ESCRITORIO, 45, 6, 1.5, 'gate')
  return mudarPorta(m, JANELA_DO_ESCRITORIO, { locked: true, open: false, fechadura: { tipo: 'lockpick', dificuldade: 'dificil', dica: 'Janela gradeada do escritório.' } })
}

export function montarT3d(mapa: MapData): MapData {
  let m = DESAFIOS.reduce(desafio, mapa)
  m = pino(m, PILAR_RISCADO.id, PILAR_RISCADO.x, PILAR_RISCADO.y, 'interrogacao', PILAR_RISCADO.nome, PILAR_RISCADO.texto)
  m = cofreDosSelos(m)
  m = janelaDoEscritorio(m)
  return selos(m)
}
