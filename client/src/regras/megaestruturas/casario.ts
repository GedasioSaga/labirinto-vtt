/**
 * O CASARIO EM VOLTA DE UMA MEGAESTRUTURA: casas e oficinas pequenas em que se entra, cada uma com o seu ofício, tamanho, telhado e giro. É o que
 * dá o tamanho do colosso: ao lado dele, a casa some. A casa se arruma reta, num terreno só dela, e depois é assentada no lugar. Puro.
 */
import type { MaterialDaMega } from '../../types/mapa/megaestruturas'
import type { TelhadoDaSala } from '../../types/mapa/telhados'
import { cantosDoRetangulo, distanciaAoTrecho, retangulosSeTocam, type Cantos, type Ponto } from '../cidade/contas'
import { comodo, obraDaIndustria } from '../dieselpunk/obra'
import type { PlantaDoLugar } from '../lugares/planta'
import { telhadoDeChapa } from './cara'
import type { ObraDaMega } from './obra'

const OFICIOS = ['moradia', 'oficina', 'deposito', 'taverna', 'forja', 'dormitorio'] as const // as const: a lista é fixa
export type Oficio = (typeof OFICIOS)[number]
const CHAO_DO_OFICIO: Readonly<Record<Oficio, string>> = { moradia: 'assoalho-claro', oficina: 'ladrilho-de-fabrica-gasto', deposito: 'concreto', taverna: 'madeira-gasta', forja: 'ladrilho-de-fabrica', dormitorio: 'assoalho-claro' }
const TELHADOS: readonly TelhadoDaSala[] = [{ forma: 'duasAguas' }, { forma: 'umaAgua', calha: true }, { forma: 'quatroAguas' }, { forma: 'mansarda' }, { forma: 'berco', claraboias: 2 }, { forma: 'duasAguas', atravessada: true }, { forma: 'dentesDeSerra' }]
const CORES: readonly string[] = ['#6b4a3c', '#56595e', '#74665a', '#4e5a57', '#7d6245', '#5d5560', '#82736a']
/** O vão em volta da casa solta, com a margem do canto da obra. */
const MARGEM = 2

/** A casa sozinha, de porta para o sul, no meio de um terreno só dela. */
function casa(semente: number, oficio: Oficio, [w, h]: Ponto, material: MaterialDaMega): PlantaDoLugar {
  const o = obraDaIndustria(semente, w + MARGEM * 2, h + MARGEM * 2)
  const c = comodo(MARGEM, MARGEM, MARGEM + w, MARGEM + h)
  o.quarto(c, { parede: material === 'pedra' ? 'pedra-rustica' : 'tijolo-com-fuligem', espessura: 14, chao: CHAO_DO_OFICIO[oficio], vestir: { ...telhadoDeChapa(o.escolhe(TELHADOS), o.escolhe(CORES)), chamine: o.sorte() < 0.45 } })
  const porta: Ponto = [c.x0 + w * o.entre(0.34, 0.66), c.y1]
  o.porta(porta, 1.2, 'normal', 'deitada')
  o.passagem(0.5, [porta, [porta[0], (c.y0 + c.y1) / 2]])
  if (oficio === 'moradia') {
    o.naParede(c, ['norte', 'oeste'], w > 6 ? 'camaDeCasal' : 'catreDeFerro', 0.15)
    o.naParede(c, ['leste', 'norte'], 'salamandra', 0.3)
    o.mesaComCadeira(c, 'mesaQuadrada', [c.x1 - 1.6, c.y1 - 1.5], { giro: o.entre(-9, 9), folga: 0.3 }, 'cadeira')
    o.naParede(c, ['oeste', 'sul', 'norte'], 'armario', 0.7)
  } else if (oficio === 'oficina') {
    o.naParede(c, 'norte', 'bancadaDeFerramentas', 0.3)
    o.naParede(c, ['leste', 'oeste'], 'tornoDeVolante', 0.4)
    o.solto(c, 'carrinhoDeFerramentas', [c.x0 + 1.4, c.y1 - 1.4], { giro: o.entre(-40, 40) }, 1.5)
    o.naParede(c, ['norte', 'oeste'], 'prateleiraDeDeposito', 0.85)
  } else if (oficio === 'deposito') {
    o.solto(c, 'pilhaTortaDeCaixotes', [c.x0 + 1.5, c.y0 + 1.4], { versao: o.escolhe(['trio', 'quina', 'comBarris']), giro: o.entre(-12, 12) }, 1.6)
    o.solto(c, 'sacosEmPilha', [c.x1 - 1.3, c.y0 + 1.3], { versao: o.escolhe(['monte', 'dupla']), giro: o.entre(-20, 20) }, 1.6)
    o.naParede(c, ['oeste', 'leste'], 'barrisDeitados', 0.8)
  } else if (oficio === 'taverna') {
    o.naParede(c, 'norte', 'balcaoDeAtendimento', 0.5, { versao: 'aberto', vezes: Math.min(1.4, (w - 1) / 2.4) })
    o.solto(c, 'mesaRedonda', [c.x0 + 1.5, c.y1 - 1.6], { folga: 0.35 }, 1.6)
    o.solto(c, 'banqueta', [c.x0 + 2.5, c.y1 - 1.6], { folga: 0.05 }, 0.9)
    o.solto(c, 'mesaRedonda', [c.x1 - 1.5, c.y1 - 1.8], { folga: 0.35, vezes: 0.9 }, 1.6)
    o.naParede(c, ['leste', 'oeste'], 'barril', 0.25)
  } else if (oficio === 'forja') {
    o.naParede(c, 'norte', 'fornalha', 0.3)
    o.solto(c, 'bigorna', [(c.x0 + c.x1) / 2 + 0.8, c.y0 + 2.2], { giro: o.entre(-20, 20) }, 1.4)
    o.naParede(c, ['oeste', 'norte'], 'bancadaDeFerramentas', 0.6)
    o.solto(c, 'pilhaDeMinerio', [c.x1 - 1.1, c.y0 + 1.1], { versao: 'carvao', giro: o.entre(0, 360) }, 1.4)
  } else {
    o.naParede(c, 'norte', 'beliche', 0.12)
    o.naParede(c, 'norte', 'beliche', 0.42)
    o.naParede(c, ['leste', 'norte'], 'armarioDeFerro', 0.3)
    o.naParede(c, ['oeste', 'sul'], 'bancoCorrido', 0.75)
  }
  return o.pronta([], [porta[0], c.y1 + 1], [[porta[0], c.y1 - 1.1]])
}

/** A casa no lugar dela: `giro` em graus inteiros leva a porta, que nasce ao sul. Devolve o ponto de dentro a que se tem de chegar. */
export function assentar(o: ObraDaMega, planta: PlantaDoLugar, [cx, cy]: Ponto, giro: number, semTeto = false): Ponto {
  const a = (giro * Math.PI) / 180
  const la = ([x, y]: Ponto): Ponto => {
    const [dx, dy] = [x - planta.largura / 2, y - planta.altura / 2]
    return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)]
  }
  for (const s of planta.salas) o.sala({ ...s, pontos: s.pontos.map(la), ...(semTeto ? { semTeto: true } : {}) })
  for (const { em, vao, tipo } of planta.portas) o.porta(la(em), vao, tipo, 'deitada')
  for (const { tipo, em, giro: g, versao, vezes } of planta.objetos) o.peca(tipo, la(em), { giro: g + giro, vezes, ...(versao === undefined ? {} : { versao }) })
  o.reservarCaixa([cx, cy], planta.largura - MARGEM * 2 + 0.7, planta.altura - MARGEM * 2 + 0.7, giro)
  return la(planta.visitas[0])
}

export interface Rua {
  readonly pontos: readonly Ponto[]
  readonly meia: number
}
/** Um lote que se tenta: o meio, e para onde a porta olha, em graus. */
export interface Lote {
  readonly em: Ponto
  readonly giro: number
}

const FOLGA_ENTRE_CASAS = 1.15

/** Espalha as casas pelos lotes que o lugar oferece, longe das ruas e umas das outras. Devolve aonde se tem de chegar, dentro de cada uma. */
export function espalharCasas(o: ObraDaMega, { quantas, material, ruas, lote, serve, semTeto = () => false, semente }: {
  readonly quantas: number
  readonly material: MaterialDaMega
  readonly ruas: readonly Rua[]
  readonly lote: (tentativa: number, lados: Ponto) => Lote
  /** Nenhum canto da casa pode cair fora daqui. */
  readonly serve: (p: Ponto) => boolean
  readonly semTeto?: () => boolean
  readonly semente: number
}): readonly Ponto[] {
  const postas: { readonly cantos: Cantos }[] = []
  const visitas: Ponto[] = []
  const comeco = Math.floor(o.sorte() * OFICIOS.length)
  for (let i = 0, tentativa = 0; i < quantas && tentativa < quantas * 60; tentativa += 1) {
    const lados: Ponto = [Math.round(o.entre(4.6, 7.4) * 10) / 10, Math.round(o.entre(3.9, 5.4) * 10) / 10]
    const { em, giro } = lote(tentativa, lados)
    const cantos = cantosDoRetangulo(em[0], em[1], (giro * Math.PI) / 180, lados[0], lados[1])
    const beira = cantos.flatMap(([x, y], k): Ponto[] => {
      const [bx, by] = cantos[(k + 1) % 4]
      return [0, 0.25, 0.5, 0.75].map((t) => [x + (bx - x) * t, y + (by - y) * t])
    })
    if (!beira.every(serve) || postas.some((p) => retangulosSeTocam(p.cantos, cantos, FOLGA_ENTRE_CASAS))) continue
    const naRua = ruas.some(({ pontos, meia }) => pontos.some((p, k) => k > 0 && [...beira, em].some(([x, y]) => distanciaAoTrecho(x, y, pontos[k - 1][0], pontos[k - 1][1], p[0], p[1]) < meia + 0.35)))
    if (naRua) continue
    postas.push({ cantos })
    visitas.push(assentar(o, casa(semente * 31 + i * 7 + 3, OFICIOS[(comeco + i) % OFICIOS.length], lados, material), em, giro, semTeto()))
    i += 1
  }
  return visitas
}
