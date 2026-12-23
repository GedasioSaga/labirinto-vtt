import { serializeMap } from '../../src/lib/mapFile'
import { createEmptyMap } from '../../src/lib/mapFactory'
import { novoPersonagem, type Personagem } from '../../src/lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../src/lib/sistemaOnePiece'
import { bibliotecaDeSonsVazia, comEfeitoNovo, serializarBiblioteca } from '../../src/lib/sons/biblioteca'
import type { CasaDaBarra } from '../../src/lib/barraDoMestre/tipos'
import type { MapData, Prop, Token, Wall } from '../../src/types/map'

/**
 * A CAMPANHA DA BARRA DE ATALHOS (item 45), no disco de mentira: duas cenas, dois sons (um que se repete), duas fichas e
 * uma alavanca que abre a comporta. Os nomes são segredos do mestre: nenhum pode aparecer no fio da jogadora.
 */
export const AVENTURA_DA_BARRA = 'TESTE Barra de atalhos'
export const DOCA = 'cena_doca'
export const FAROL = 'cena_farol'
export const JOGADORA = 'Ana'
const PASTA = 'C:/appdata/maps/map_barra'
const G = 50
const W = 20 * G
const H = 14 * G
const TROVAO = 'd'.repeat(64)
const CHUVA = 'e'.repeat(64)

/** Um segundo de tom baixo em WAV, para o motor de som do navegador ter o que tocar. */
function wav(segundos: number, hz: number): number[] {
  const taxa = 8000
  const n = Math.floor(segundos * taxa)
  const bytes = new Uint8Array(44 + n * 2)
  // DataView e não Buffer: o e2e não tem os tipos do Node (`recreate/node-shim.d.ts`).
  const dados = new DataView(bytes.buffer)
  const escrever = (texto: string, em: number) => bytes.set(new TextEncoder().encode(texto), em)
  escrever('RIFF', 0)
  dados.setUint32(4, 36 + n * 2, true)
  escrever('WAVEfmt ', 8)
  dados.setUint32(16, 16, true)
  dados.setUint16(20, 1, true)
  dados.setUint16(22, 1, true)
  dados.setUint32(24, taxa, true)
  dados.setUint32(28, taxa * 2, true)
  dados.setUint16(32, 2, true)
  dados.setUint16(34, 16, true)
  escrever('data', 36)
  dados.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i += 1) dados.setInt16(44 + i * 2, Math.round(3000 * Math.sin((2 * Math.PI * hz * i) / taxa)), true)
  return Array.from(bytes)
}

function muro(id: string, x1: number, y1: number, x2: number, y2: number, porta = false): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: porta ? { open: false, locked: false, kind: 'normal' } : null }
}

function doca(): MapData {
  const alavanca: Prop = {
    id: 'alavanca-da-comporta',
    src: '',
    x: 6 * G,
    y: 4 * G,
    width: G,
    height: G,
    rotation: 0,
    linkedMapPath: null,
    mobilia: 'alavancaDeParede',
    playerLabel: 'Alavanca',
    automacao: { quem: 'mestre', soDePerto: true, deNovo: 'volta', travaS: 0, efeitos: [{ tipo: 'porta', ligado: true, alvo: 'comporta', valor: 'abrir' }] },
  }
  const ana: Token = { id: 'tok-ana', characterId: null, name: JOGADORA, x: 5 * G + G / 2, y: 7 * G + G / 2, size: 1, image: null }
  const capataz: Token = { id: 'tok-capataz', characterId: null, name: 'Capataz traidor', x: 15 * G + G / 2, y: 4 * G + G / 2, size: 1, image: null, color: '#b8452f' }
  return {
    ...createEmptyMap('map_barra', AVENTURA_DA_BARRA, 20, 14, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: W / 2, cy: H / 2, w: W - 20, h: H - 20 }, op: 'add', modifiers: {} }],
    walls: [
      muro('w-n', 0, 0, W, 0),
      muro('w-l', W, 0, W, H),
      muro('w-s', W, H, 0, H),
      muro('w-o', 0, H, 0, 0),
      muro('meio-1', 10 * G, 0, 10 * G, 6 * G),
      muro('comporta', 10 * G, 6 * G, 10 * G, 8 * G, true),
      muro('meio-2', 10 * G, 8 * G, 10 * G, H),
    ],
    props: [alavanca],
    tokens: [ana, capataz],
  }
}

function farol(): MapData {
  return {
    ...createEmptyMap('map_barra_farol', 'Farol', 20, 14, G),
    floor: [{ id: 'chao', shape: { kind: 'ellipse', cx: W / 2, cy: H / 2, rx: 6 * G, ry: 6 * G }, op: 'add', modifiers: {} }],
  }
}

function sons(): string {
  const comTrovao = comEfeitoNovo(bibliotecaDeSonsVazia(), { nome: 'Trovão perto', fonte: { tipo: 'arquivo', ref: `midia:${TROVAO}.wav`, bytes: 8_000 }, loop: false }, 'som_trovao')
  const comChuva = comTrovao === null ? null : comEfeitoNovo(comTrovao.biblioteca, { nome: 'Chuva no convés', fonte: { tipo: 'arquivo', ref: `midia:${CHUVA}.wav`, bytes: 8_000 }, loop: true }, 'som_chuva')
  if (comChuva === null) throw new Error('a biblioteca de sons não montou')
  // A chuva é a tecla 1 dos Sons: a barra usa Shift+1 e não pode tomá-la.
  return serializarBiblioteca({ ...comChuva.biblioteca, efeitos: comChuva.biblioteca.efeitos.map((e) => (e.id === 'som_chuva' ? { ...e, atalho: 1 } : e)) })
}

function personagens(): Personagem[] {
  return [
    { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Capitã Severa'), id: 'p-severa' },
    { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Ana da Proa'), id: 'p-ana' },
  ]
}

export interface DiscoDaBarra {
  arquivos: Record<string, string>
  binarios: Record<string, number[]>
}

/** `barra` = as casas já gravadas (as fotos); a jornada começa sem nenhuma. */
export function discoDaBarra(barra?: readonly CasaDaBarra[]): DiscoDaBarra {
  const aventura = {
    version: 1,
    id: 'adv_barra',
    name: AVENTURA_DA_BARRA,
    startSceneId: DOCA,
    scenes: [
      { id: DOCA, name: 'Doca dos contrabandistas', file: 'map.json' },
      { id: FAROL, name: 'Farol apagado', file: 'scenes/farol/map.json' },
    ],
    sistemaDeRpg: 'one-piece',
    personagens: personagens(),
    ...(barra === undefined ? {} : { barra }),
  }
  return {
    arquivos: {
      [`${PASTA}/map.json`]: serializeMap(doca()),
      [`${PASTA}/scenes/farol/map.json`]: serializeMap(farol()),
      [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
      'C:/appdata/sons/sons.json': sons(),
    },
    // O motor do mestre lê da mídia do app; a mesa, da pasta da biblioteca de sons.
    binarios: Object.fromEntries(['C:/appdata/midia', 'C:/appdata/sons/midia'].flatMap((pasta) => [[`${pasta}/${TROVAO}.wav`, wav(1, 70)], [`${pasta}/${CHUVA}.wav`, wav(2, 180)]])),
  }
}
