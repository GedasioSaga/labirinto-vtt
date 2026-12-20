/**
 * RETOQUES DO GRANDE (ordem do dono, 19/12/2026, recortes 13 a 17): só a CÓPIA da fatia dentro do mapa grande
 * muda (a fatia publicada fica como está). Três assuntos:
 *   1. a água faz sentido: todo rio tem origem e destino, atravessa parede só por abertura, a comporta fica
 *      atravessada no canal, nada em ciclo fechado (a conferência é `agua-faz-sentido.ts`);
 *   2. objetos no lugar certo: encostados na FACE da parede, fora da porta, sem sobrepor outro
 *      (a conferência é `docs/design/referencias-casas/diagnostico/conferir-objetos.cjs`);
 *   3. o piso de esgoto: uma textura do cartão Esgoto do app por sala (nenhuma textura nova).
 * Coordenadas em casas.
 */
import type { Agua, MapData, Prop } from '../../src/types/map'
import { CASA, objeto, px, vao } from './geometria'
import { prefixoDosIds } from './ids'

const pontos = (lista: [number, number][]): Agua['pontos'] => lista.map(([x, y]) => ({ x: px(x), y: px(y) }))

function trocarAgua(mapa: MapData, id: string, campos: Partial<Agua>): MapData {
  if (!(mapa.aguas ?? []).some((a) => a.id === id)) throw new Error(`água ${id} não existe`)
  return { ...mapa, aguas: (mapa.aguas ?? []).map((a) => (a.id === id ? ({ ...a, ...campos } as Agua) : a)) }
}

function trocarObjeto(mapa: MapData, id: string, campos: Partial<Prop>): MapData {
  if (!mapa.props.some((p) => p.id === id)) throw new Error(`objeto ${id} não existe`)
  return { ...mapa, props: mapa.props.map((p) => (p.id === id ? { ...p, ...campos } : p)) }
}

/** O rio passa a parede por um vão da largura dele, com a grade do bueiro atravessada no vão. */
export function bueiroNaParede(mapa: MapData, id: string, x: number, y: number, larguraDoRio: number, deitada: boolean): MapData {
  const m = vao(mapa, x, y, larguraDoRio - 0.1)
  return objeto(m, id, 'gradeDeCorredor', x, y, larguraDoRio - 0.2, 0.25, { rotation: deitada ? 0 : 90 })
}

/**
 * Um anel fechado vira um U que corre: os dois braços do U encostam na mesma parede (a ilha continua cercada
 * pela água e pela parede), a água sai de uma boca na parede e some num bueiro no chão.
 */
export function canalEmU(cantos: [number, number][]): Agua['pontos'] {
  const saida: [number, number][] = []
  for (let i = 0; i + 1 < cantos.length; i += 1) {
    const [x1, y1] = cantos[i]
    const [x2, y2] = cantos[i + 1]
    // Um ponto por casa prende a curva do app no traço reto (com só os cantos ela estufa).
    const passos = Math.max(1, Math.round(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))))
    for (let k = 0; k < passos; k += 1) saida.push([x1 + ((x2 - x1) * k) / passos, y1 + ((y2 - y1) * k) / passos])
  }
  saida.push(cantos[cantos.length - 1])
  return pontos(saida)
}

/** A água da caixa da fatia, copiada no grande: cada rio com origem, destino e abertura na parede. */
export function retocarAguasDaFatia(mapa: MapData): MapData {
  prefixoDosIds('r')
  let m = mapa
  // Recorte 13: o coletor B batia na parede da cisterna e acabava fora do lago. Agora desce reto pelo bueiro
  // da parede (82,5; 45) e cai dentro do lago da cisterna.
  m = trocarAgua(m, 'coletor-b', { pontos: pontos([[87, 21.4], [87, 40.5], [86.2, 42.6], [84, 43.6], [82.5, 44.3], [82.5, 45.7], [81.4, 47], [79, 47.8]]) })
  m = bueiroNaParede(m, 'bueiro-do-coletor-b', 82.5, 45, 2.9, true)
  // A enxurrada entra na junção por baixo da parede norte (a grade do bueiro mostra a passagem).
  m = bueiroNaParede(m, 'bueiro-da-enxurrada', 75.3, 31, 1.5, true)
  // Recorte 14: a comporta-mestra fica NA parede sul da cisterna, atravessada no canal que desce (a água de cima
  // dela, o leito seco de baixo). O canal passa a rocha por baixo e entra na caverna pela grade; some no ralo.
  m = trocarObjeto(m, 'comporta-mestra-15', { x: px(69.2), y: px(55), width: px(2), height: px(0.8), rotation: 0 })
  m = objeto(m, 'grade-da-saida-da-cisterna', 'gradeDeCorredor', 69.3, 61, 1.9, 0.25)
  m = trocarAgua(m, 'saida-cisterna', { pontos: pontos([[72.6, 53.5], [69.2, 53.5], [69.2, 63], [66, 68], [66, 71.4]]) })
  m = objeto(m, 'ralo-da-saida-da-cisterna', 'bueiro', 66, 72, 1.5, 1.5)
  // O vertedouro: a água do desvio sai do cano na parede norte, desce a cascata (o desnível) e some no ralo do sul.
  m = objeto(m, 'boca-do-vertedouro', 'saidaDeEsgoto', 43, 61.25, 1, 0.5)
  m = trocarObjeto(m, 'cascata-do-vertedouro', { y: px(63) })
  m = objeto(m, 'ralo-do-vertedouro', 'bueiro', 43, 70.4, 1.5, 1.2)
  // Recorte 17: o anel do acampamento vira um U que corre: sai da boca na parede norte, contorna a ilha
  // (as 2 passarelas continuam sobre ele) e some no bueiro do canto nordeste.
  m = trocarAgua(m, 'anel-do-acampamento', { anel: undefined, nome: 'Canal do acampamento', pontos: canalEmU([[54.5, 39.5], [54.5, 44.5], [58.5, 44.5], [58.5, 39.5]]) })
  m = objeto(m, 'boca-do-canal-do-acampamento', 'saidaDeEsgoto', 54.5, 39.5)
  m = objeto(m, 'ralo-do-canal-do-acampamento', 'bueiro', 58.5, 39.6)
  return m
}

type Retangulo = { x0: number; y0: number; x1: number; y1: number }

function caixa(p: Prop): Retangulo {
  const deitado = Math.round((p.rotation ?? 0) / 90) % 2 !== 0
  const w = deitado ? p.height : p.width
  const h = deitado ? p.width : p.height
  return { x0: p.x - w / 2, y0: p.y - h / 2, x1: p.x + w / 2, y1: p.y + h / 2 }
}

/** Meia parede: a linha de 2 px do arquivo, 1 px de cada lado do eixo. */
const MEIA_PAREDE = 1

/**
 * Encosta a peça na FACE da parede mais perto, se ela está solta a menos de 0,9 casa (o "quase encostado" da
 * conferência de objetos). Só paredes retas de eixo (todas as do esgoto), sem porta.
 */
function encostar(mapa: MapData, id: string): MapData {
  const p = mapa.props.find((q) => q.id === id)
  if (!p) throw new Error(`objeto ${id} não existe`)
  const r = caixa(p)
  let melhor: { dx: number; dy: number; folga: number } | null = null
  for (const w of mapa.walls) {
    if (w.door) continue
    const horizontal = Math.abs(w.y1 - w.y2) < 0.5
    const vertical = Math.abs(w.x1 - w.x2) < 0.5
    let folga = Infinity
    let dx = 0
    let dy = 0
    if (horizontal && Math.min(w.x1, w.x2) < r.x1 - 1 && Math.max(w.x1, w.x2) > r.x0 + 1) {
      if (w.y1 <= r.y0) { folga = r.y0 - w.y1 - MEIA_PAREDE; dy = -folga }
      else if (w.y1 >= r.y1) { folga = w.y1 - r.y1 - MEIA_PAREDE; dy = folga }
    } else if (vertical && Math.min(w.y1, w.y2) < r.y1 - 1 && Math.max(w.y1, w.y2) > r.y0 + 1) {
      if (w.x1 <= r.x0) { folga = r.x0 - w.x1 - MEIA_PAREDE; dx = -folga }
      else if (w.x1 >= r.x1) { folga = w.x1 - r.x1 - MEIA_PAREDE; dx = folga }
    }
    if (folga > 0.5 && folga < 0.9 * CASA && (!melhor || folga < melhor.folga)) melhor = { dx, dy, folga }
  }
  if (!melhor) return mapa
  const arred = (v: number): number => Math.round(v * 1000) / 1000
  return trocarObjeto(mapa, id, { x: arred(p.x + melhor.dx), y: arred(p.y + melhor.dy) })
}

/** As peças que a conferência de objetos achou soltas perto da parede (a comporta no rio fica onde o rio pede). */
const ENCOSTAR = [
  'manivela-b-6', 'bomba-da-casa-1', 'bomba-da-casa-2', 'roda-dagua-da-casa', 'manivela-de-desvio', 'fungos-1', 'fungos-3',
  'fungos-4', 'ossos-do-ninho', 'entulho-do-ninho', 'escada-do-poco-mercado', 'balcao-da-taverna', 'bigorna-do-ferreiro',
  'potes-da-boticaria', 'balanca-do-cambista', 'tribuna-arquibancada', 'leito-1', 'leito-2', 'prateleira-do-deposito',
  'bombas-do-mercado',
]

/** Objetos da caixa da fatia e dos setores novos no lugar certo. */
export function retocarObjetos(mapa: MapData): MapData {
  // O feixe de canos do desvio cruzava a parede sul e ficava por baixo da manivela: sobe até a face da parede.
  let m = trocarObjeto(mapa, 'feixe-de-canos-desvio', { y: px(47) - px(0.5) - MEIA_PAREDE })
  // Duas passadas: a peça de canto encosta nas 2 paredes (a 2ª passada acha a outra).
  for (const id of ENCOSTAR) m = encostar(encostar(m, id), id)
  return m
}

/** Textura de esgoto que o app já tem, por sala: caverna, galeria (corredor comprido) ou lajotas. */
function texturaDaSala(nome: string, largura: number, altura: number): string {
  if (/caverna/i.test(nome)) return 'rocha-de-caverna'
  const comprida = Math.max(largura, altura) >= 3 * Math.min(largura, altura)
  if (/galeria|túnel|rampa|corredor|cano/i.test(nome) || comprida) return 'galeria-redonda'
  return 'lajotas-do-esgoto'
}

/** O piso de esgoto: um balde por sala, as maiores primeiro (a sala de dentro pinta por cima da de fora). */
export function texturasDeEsgoto(mapa: MapData): MapData {
  const salas = mapa.regions
    .filter((r) => r.room)
    .map((r) => {
      const xs = r.points.map((p) => p.x)
      const ys = r.points.map((p) => p.y)
      const largura = (Math.max(...xs) - Math.min(...xs)) / CASA
      const altura = (Math.max(...ys) - Math.min(...ys)) / CASA
      return { id: r.id, nome: r.room?.name ?? '', largura, altura }
    })
    .sort((a, b) => b.largura * b.altura - a.largura * a.altura || a.id.localeCompare(b.id))
  const texturas = salas.map((s) => ({ id: `piso-${s.id}`, tipo: 'balde' as const, textura: texturaDaSala(s.nome, s.largura, s.altura), forca: 1, alvo: { tipo: 'regiao' as const, id: s.id } }))
  return { ...mapa, texturas: [...(mapa.texturas ?? []), ...texturas] }
}
