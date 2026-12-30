/**
 * MONTAR O TELHADO: dos pontos da sala e da escolha do mestre (`RoomMeta.telhado`) ao telhado que responde, em qualquer ponto
 * do mapa, o que há ali (`amostra.ts`). É a porta deste assunto: o pintor da sala usa, e o da cidade pode usar igual, porque
 * só pede pontos, escolha, casa em px e giro. Puro.
 *
 * O telhado gira com a sala (a planta e a descida contam a partir dela); a luz não entra aqui, porque é do mapa.
 */
import { amostrarAgua, dentroDoPoligono, novaAmostraDaAgua, prepararAguas, type GeometriaDasAguas, type PontoDoTelhado } from '../../lib/telhado/aguas'
import { LIMITES_DO_TELHADO, type FormaDoTelhado, type TelhadoDaSala } from '../../types/mapa/telhados'
import { novaAmostraDoTelhado, type AmostraDoTelhado, type MotorDaForma } from './amostra'
import { ehLaje, formaQueCabe, type MotivoDaTroca } from './catalogo'
import { mansarda, pagode, PONTA_DO_PAGODE_PX, quatroAguas } from './formas/esqueleto'
import { laje, MURETA_PARA_FORA_PX } from './formas/laje'
import { cone, octogonal, piramide } from './formas/leque'
import { perfil } from './formas/perfil'
import { correNoX, larguraDe, lerPlanta, type PlantaDoTelhado } from './planta'

export interface CaixaDoTelhado {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

export interface TelhadoMontado {
  /** A forma que entrou, que pode não ser a pedida. */
  readonly forma: FormaDoTelhado
  readonly motivo?: MotivoDaTroca
  readonly planta: PlantaDoTelhado
  readonly geo: GeometriaDasAguas
  readonly beiral: number
  readonly grade: number
  /** Graus que a sala já girou. */
  readonly giro: number
  /** Para onde a água desce na forma de uma água, no mapa. */
  readonly descida: { readonly x: number; readonly y: number }
  /** O raio da maior roda que cabe na sala. */
  readonly raio: number
  readonly caixa: CaixaDoTelhado
  /** O ponto mais alto, em px do mapa. */
  readonly alturaMaxima: number
  /** O que há no ponto; `false` = não há telhado. */
  readonly amostrar: (x: number, y: number, saida: AmostraDoTelhado) => boolean
}

const FORMAS_COM_EMPENA: readonly FormaDoTelhado[] = ['duasAguas', 'umaAgua', 'celeiro', 'duploM', 'borboleta', 'dentesDeSerra', 'berco', 'cruzado']
/** A água que corre para uma parede tem beiral nela; menos que isto e a parede é empena. */
const CORRE_PARA_A_PAREDE = 0.35
/** A tábua clara que fecha a empena. */
export const TESTEIRA_PX = 3

/** O raio da maior roda dentro da sala: uma peneira grossa e um passo cada vez menor em volta do melhor ponto. */
function raioDeDentro(geo: GeometriaDasAguas): number {
  const a = novaAmostraDaAgua()
  const fundo = (x: number, y: number) => (dentroDoPoligono(geo, x, y) && amostrarAgua(geo, x, y, true, 0, a) ? a.dist : 0)
  const PASSOS = 20
  let melhor = { x: geo.minX, y: geo.minY, d: 0 }
  const tentar = (x: number, y: number) => {
    const d = fundo(x, y)
    if (d > melhor.d) melhor = { x, y, d }
  }
  const px = (geo.maxX - geo.minX) / PASSOS
  const py = (geo.maxY - geo.minY) / PASSOS
  for (let j = 0; j < PASSOS; j += 1) for (let i = 0; i < PASSOS; i += 1) tentar(geo.minX + (i + 0.5) * px, geo.minY + (j + 0.5) * py)
  for (let passo = Math.max(px, py); passo > 0.2; passo /= 2) {
    const { x, y } = melhor
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) tentar(x + dx * passo, y + dy * passo)
  }
  return Math.max(1, melhor.d)
}

/** O número guardado, dentro do limite: quem chama pode passar o que veio da rede. */
const noLimite = (valor: number | undefined, { min, max, fabrica }: { min: number; max: number; fabrica: number }): number =>
  valor === undefined || !Number.isFinite(valor) ? fabrica : Math.min(max, Math.max(min, valor))

/** A direção no mapa, `quartos` de volta depois da frente da sala. */
function daFrente(giro: number, quartos: number): { x: number; y: number } {
  const r = ((giro + quartos * 90) * Math.PI) / 180
  return { x: -Math.sin(r), y: Math.cos(r) }
}

/** A direção pedida, encaixada no eixo da planta mais perto dela. */
function noEixo(planta: PlantaDoTelhado, d: { x: number; y: number }): { x: number; y: number } {
  const x = d.x * planta.cos + d.y * planta.sen
  const y = d.y * planta.cos - d.x * planta.sen
  return Math.abs(x) > Math.abs(y) + 1e-6 ? { x: Math.sign(x), y: 0 } : { x: 0, y: Math.sign(y) || 1 }
}

/** Os dentes correm no comprido da sala. A descida escolhe a ponta; de fábrica, a telha olha para a esquerda da sala. */
function descidaDosDentes(planta: PlantaDoTelhado, giro: number, quartos: number, atravessada: boolean): { x: number; y: number } {
  const noX = correNoX(planta.caixa) !== atravessada
  const pedida = noEixo(planta, daFrente(giro, quartos))
  if ((pedida.x !== 0) === noX) return pedida
  const esquerda = daFrente(giro, 1)
  const x = esquerda.x * planta.cos + esquerda.y * planta.sen
  const y = esquerda.y * planta.cos - esquerda.x * planta.sen
  return noX ? { x: Math.sign(x) || 1, y: 0 } : { x: 0, y: Math.sign(y) || 1 }
}

/**
 * A EMPENA: na ponta em que a água não corre para a parede, uma tábua clara fecha o telhado. A que olha para baixo no mapa
 * mostra também o triângulo da parede, como tudo o que se vê de cima e um pouco de frente. Fica dentro do beiral e de um
 * fio da sala: não muda o tamanho do telhado nem cobre a porta.
 */
function porEmpenas(geo: GeometriaDasAguas, beiral: number, alturaDaEmpena: number, alturaMaxima: number): (x: number, y: number, saida: AmostraDoTelhado) => void {
  const { n, ax, ay, dx, dy, nx, ny, comprimento, concavo } = geo
  return (x, y, saida) => {
    let melhor = Infinity
    for (let i = 0; i < n; i += 1) {
      const px = x - ax[i]
      const py = y - ay[i]
      const daBeira = beiral + px * nx[i] + py * ny[i]
      if (daBeira < -0.5 || daBeira > alturaDaEmpena + TESTEIRA_PX) continue
      const t = px * dx[i] + py * dy[i]
      if (t < (concavo[i] === 1 ? 0 : -beiral - 0.5) || t > comprimento[i] + (concavo[(i + 1) % n] === 1 ? 0 : beiral + 0.5)) continue
      if (-nx[i] * saida.dx - ny[i] * saida.dy >= CORRE_PARA_A_PAREDE) continue
      const parede = alturaDaEmpena * Math.max(0, -ny[i]) * Math.min(1, saida.z / alturaMaxima)
      const daTabua = daBeira - parede
      if (daTabua < melhor) melhor = daTabua
    }
    if (melhor < 0) {
      saida.tipo = 'empena'
      saida.ate = -melhor
      saida.emenda = 'degrau'
      saida.acima = false
      saida.forca = 1
    } else if (melhor < TESTEIRA_PX) saida.testeira = melhor
  }
}

/** O telhado pronto para responder; `null` = a sala não tem telhado (menos de três cantos). */
export function montarTelhado(pontos: readonly PontoDoTelhado[], escolha: TelhadoDaSala, grade: number, giro = 0): TelhadoMontado | null {
  const geo = prepararAguas(pontos)
  const planta = lerPlanta(pontos)
  if (geo === null || planta === null) return null
  const casa = Number.isFinite(grade) && grade > 0 ? grade : 64
  const { forma, motivo } = formaQueCabe(escolha.forma ?? 'quatroAguas', planta, casa)
  const graus = noLimite(escolha.inclinacao, LIMITES_DO_TELHADO.inclinacao)
  const beiral = noLimite(escolha.beiral, LIMITES_DO_TELHADO.beiral)
  const alcance = forma === 'pagode' ? beiral + PONTA_DO_PAGODE_PX : ehLaje(forma) ? Math.min(beiral, MURETA_PARA_FORA_PX) : beiral
  const raio = raioDeDentro(geo)
  const agua = novaAmostraDaAgua()
  const atravessada = escolha.atravessada === true && planta.tipo !== 'asas'
  const noLocal = forma === 'dentesDeSerra' ? descidaDosDentes(planta, giro, escolha.descida ?? 0, atravessada) : noEixo(planta, daFrente(giro, escolha.descida ?? 0))

  const motor = ((): MotorDaForma => {
    switch (forma) {
      case 'quatroAguas':
        return quatroAguas(geo, agua, graus, beiral)
      case 'mansarda':
        return mansarda(geo, agua, graus, beiral, raio)
      case 'pagode':
        return pagode(geo, agua, graus, beiral, raio)
      case 'piramide':
        return piramide(geo, graus, beiral)
      case 'octogonal':
        return octogonal(geo, planta, graus, beiral)
      case 'cone':
        return cone(planta, graus, beiral, alcance)
      case 'terraco':
      case 'jardim':
        return laje(geo, planta, agua, raio, forma === 'jardim', alcance)
      default:
        return perfil(forma, geo, planta, { graus, beiral, atravessada, paraX: noLocal.x, paraY: noLocal.y, grade: casa })
    }
  })()

  function semEmpena(x: number, y: number, saida: AmostraDoTelhado): boolean {
    if (!amostrarAgua(geo as GeometriaDasAguas, x, y, dentroDoPoligono(geo as GeometriaDasAguas, x, y), alcance, agua)) return false
    saida.tipo = 'agua'
    saida.emenda = 'nenhuma'
    saida.ate = Infinity
    saida.acima = false
    saida.forca = 1
    saida.testeira = Infinity
    saida.luzExtra = 0
    saida.u = Number.NaN
    saida.ponta = agua.dist + alcance
    if (!motor(x, y, agua.dist, saida)) return false
    // Ao longo da face: perpendicular à descida. Cada face com um começo próprio, senão as peças se espelham na cumeeira.
    if (Number.isNaN(saida.u)) saida.u = y * saida.dx - x * saida.dy + saida.face * 41
    return true
  }

  const alturaMaxima = alturaDe(geo, semEmpena)
  const altoDaEmpena = beiral + Math.min(12, 0.11 * larguraDe(planta.asas[0]))
  const empenas = FORMAS_COM_EMPENA.includes(forma) ? porEmpenas(geo, beiral, altoDaEmpena, alturaMaxima) : null
  return {
    forma,
    ...(motivo === undefined ? {} : { motivo }),
    planta,
    geo,
    beiral,
    grade: casa,
    giro,
    descida: { x: noLocal.x * planta.cos - noLocal.y * planta.sen, y: noLocal.x * planta.sen + noLocal.y * planta.cos },
    raio,
    caixa: { x0: geo.minX - alcance, y0: geo.minY - alcance, x1: geo.maxX + alcance, y1: geo.maxY + alcance },
    alturaMaxima,
    amostrar(x, y, saida) {
      if (!semEmpena(x, y, saida)) return false
      empenas?.(x, y, saida)
      return true
    },
  }
}

/** O mais alto, por uma peneira na sala: a cumeeira cai entre dois furos por no máximo meio passo dela. */
function alturaDe(geo: GeometriaDasAguas, amostrar: (x: number, y: number, saida: AmostraDoTelhado) => boolean): number {
  const a = novaAmostraDoTelhado()
  const FUROS = 32
  let alto = 1
  for (let j = 0; j <= FUROS; j += 1)
    for (let i = 0; i <= FUROS; i += 1) {
      const x = geo.minX + ((geo.maxX - geo.minX) * i) / FUROS
      const y = geo.minY + ((geo.maxY - geo.minY) * j) / FUROS
      if (amostrar(x, y, a) && a.z > alto) alto = a.z
    }
  return alto
}
