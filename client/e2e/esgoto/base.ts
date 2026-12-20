/**
 * A BASE DESLOCADA (T1): a fatia de hoje (`docs/design/esgoto-grande/fatia/map.json`, só leitura) entra
 * no mapa de 140 x 96 casas deslocada (+30, +21) casas, com todos os ids, nomes, áreas, pinos, fichas,
 * objetos, águas, gás e neblina. Depois, a única mudança no que existe: a roda sai da sala da roda
 * (fica o suporte vazio, um bilhete e marcas de arrasto); as portas novas das bordas vêm nos setores.
 */
import { deserializeMap } from '../../src/lib/mapFile'
import type { MapData } from '../../src/types/map'
import { CASA, DESLOCA_X, DESLOCA_Y, objeto, pino } from './geometria'

export const LARGURA = 140
export const ALTURA = 96
export const ID_DO_MAPA = 'map_esgoto_grande'
export const NOME_DO_MAPA = 'Esgoto: o grande'

type Ponto = { x: number; y: number }
type Cru = Record<string, unknown>

const dx = DESLOCA_X * CASA
const dy = DESLOCA_Y * CASA
const mover = (p: Ponto): Ponto => ({ ...p, x: p.x + dx, y: p.y + dy })
const lista = (cru: Cru, chave: string): Cru[] => (Array.isArray(cru[chave]) ? (cru[chave] as Cru[]) : [])

/** O gás da fatia (bits por casa, 80 x 54) refeito na grade nova, com as casas deslocadas. */
function gasDeslocado(gas: Cru): Cru {
  const colunas = Number(gas.colunas)
  const linhas = Number(gas.linhas)
  const gases = lista(gas, 'gases').map((g) => ({
    ...g,
    casas: lista(g, 'casas').map((c) => {
      const velhos = Uint8Array.from(atob(String(c.bits)), (ch) => ch.charCodeAt(0))
      const novos = new Uint8Array(Math.ceil((LARGURA * ALTURA) / 8))
      for (let i = 0; i < colunas * linhas; i += 1) {
        if (((velhos[i >> 3] ?? 0) & (1 << (i & 7))) === 0) continue
        const j = (Math.floor(i / colunas) + DESLOCA_Y) * LARGURA + (i % colunas) + DESLOCA_X
        novos[j >> 3] = (novos[j >> 3] ?? 0) | (1 << (j & 7))
      }
      return { ...c, bits: btoa(String.fromCharCode(...novos)) }
    }),
  }))
  return { ...gas, colunas: LARGURA, linhas: ALTURA, gases }
}

/** O texto do `map.json` da fatia deslocado, no mapa novo de 140 x 96 (só números de posição mudam). */
export function fatiaDeslocada(textoDaFatia: string): MapData {
  const cru = JSON.parse(textoDaFatia) as Cru
  const novo: Cru = {
    ...cru,
    id: ID_DO_MAPA,
    name: NOME_DO_MAPA,
    width: LARGURA,
    height: ALTURA,
    walls: lista(cru, 'walls').map((w) => ({ ...w, x1: Number(w.x1) + dx, y1: Number(w.y1) + dy, x2: Number(w.x2) + dx, y2: Number(w.y2) + dy })),
    lights: lista(cru, 'lights').map((l) => mover(l as Ponto)),
    regions: lista(cru, 'regions').map((r) => ({ ...r, points: (r.points as Ponto[]).map(mover) })),
    tokens: lista(cru, 'tokens').map((t) => mover(t as Ponto)),
    props: lista(cru, 'props').map((p) => mover(p as Ponto)),
    pins: lista(cru, 'pins').map((p) => mover(p as Ponto)),
    stairs: lista(cru, 'stairs').map((s) => ({ ...s, segments: lista(s, 'segments').map((g) => ({ ...g, x1: Number(g.x1) + dx, y1: Number(g.y1) + dy, x2: Number(g.x2) + dx, y2: Number(g.y2) + dy })) })),
    floor: lista(cru, 'floor').map((f) => {
      const forma = f.shape as Cru
      if (forma.kind === 'rect') return { ...f, shape: { ...forma, cx: Number(forma.cx) + dx, cy: Number(forma.cy) + dy } }
      return { ...f, shape: { ...forma, points: (forma.points as Ponto[]).map(mover) } }
    }),
    aguas: lista(cru, 'aguas').map((a) => {
      const enchente = a.enchente as Cru | undefined
      const ralo = enchente?.ralo as Ponto | undefined
      return {
        ...a,
        pontos: (a.pontos as Ponto[]).map(mover),
        ...(enchente ? { enchente: { ...enchente, ...(ralo ? { ralo: mover(ralo) } : {}) } } : {}),
      }
    }),
    ...(cru.gas ? { gas: gasDeslocado(cru.gas as Cru) } : {}),
  }
  for (const chave of ['drawings', 'lines', 'markers', 'concealZones']) {
    if (lista(cru, chave).length > 0) throw new Error(`a fatia tem ${chave}: o deslocamento não sabe mover esse campo`)
  }
  return deserializeMap(JSON.stringify(novo))
}

/** Centro do cofre do Boro, no Mercado (onde a roda vai parar). */
export const CENTRO_DO_COFRE = { x: 38.5, y: 5.5 }

/**
 * A roda sai da sala da roda e vai para o cofre do Boro. Na sala da roda ficam o suporte vazio,
 * um bilhete (item) e as marcas de arrasto, que seguem pela antecâmara até o Mercado.
 */
export function rodaParaOCofre(mapa: MapData): MapData {
  const roda = mapa.pins.find((p) => p.id === 'roda-da-grande-comporta')
  if (!roda) throw new Error('a fatia não tem o pino da roda')
  let novo: MapData = {
    ...mapa,
    pins: mapa.pins.map((p) =>
      p.id === 'roda-da-grande-comporta'
        ? { ...p, x: CENTRO_DO_COFRE.x * CASA, y: CENTRO_DO_COFRE.y * CASA, description: 'Uma roda de ferro vermelha, pesada, embrulhada em lona no fundo do cofre do Boro. Encaixa no eixo da Grande Comporta, no hub.' }
        : p,
    ),
  }
  novo = objeto(novo, 'suporte-vazio-da-roda', 'suporteDeArmas', 51.5, 31, 1.5, 1)
  novo = pino(novo, 'suporte-vazio', 51.5, 30.5, 'interrogacao', 'Suporte vazio', 'O suporte de ferro onde ficava a roda vermelha está vazio. Os parafusos foram tirados com calma, não arrancados.')
  novo = pino(novo, 'bilhete-do-boro', 49, 29, 'exclamacao', 'Bilhete', 'Um bilhete preso no suporte com um prego.', {
    item: { nome: 'Bilhete do capataz', descricao: '"A roda fica comigo até a água baixar. Ninguém mexe na comporta. B." O selo é o do Mercado da Represa.', categoria: 'Pista', livre: true },
  })
  novo = pino(novo, 'marcas-de-arrasto', 50, 28, 'interrogacao', 'Marcas de arrasto', 'Duas riscas fundas no chão, de algo pesado e redondo arrastado para o norte, pela antecâmara.')
  novo = pino(novo, 'marcas-de-arrasto-antecamara', 50, 23, 'interrogacao', 'Marcas de arrasto (antecâmara)', 'As riscas sobem a escadaria para o norte, até o Mercado da Represa. Há graxa vermelha num degrau.')
  return novo
}
