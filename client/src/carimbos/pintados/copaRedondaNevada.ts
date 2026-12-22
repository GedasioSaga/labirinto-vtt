/**
 * COPA REDONDA NEVADA (22/12/2026): a mesma árvore fechada da `copaRedonda.ts`, no inverno. Como lê a 25% de zoom: uma
 * calota branca de beira recortada dentro de uma coroa de folhas verde-escuras.
 *
 * A neve segura onde a copa é alta e some para fora: a folha coberta empresta o recorte à calota, a da divisa leva neve só
 * na metade que olha para a luz, e a da beira fica verde. Rasgos em forma de folha mostram a folhagem debaixo da calota:
 * com folhas pintadas por cima, a neve lia como um prato de folhas caídas. A geada não tem calota: cada folha embranquece,
 * do meio da copa para fora.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { DA_FOLHA, DE_VERAO, folhasDoGomo, gomosDaCopa, meioDaFolha, porFolhasDaCopa, porMassa, porMiolo, SOLTA, type FolhaDaCopa, type Folhagem } from './_copasRedondas'
import { alturaDaCopa, calotaDeNeve, NEVE, ondeSegura, SOMBRA_DA_NEVE, TONS_DA_NEVE, type Calota, type Campo } from './_copasRedondasNeve'
import { LUZ_X, LUZ_Y, porFolha, sorteioDaPeca, texturaDaFolha, tomDaEscada, type Folha } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 3
const RAIO = 83

/** O verde de inverno, do fundo entre as folhas à que pega sol. */
const FRIO = ['#1d4f47', '#255c51', '#2f7060', '#41826f', '#5a9682', '#78ab98'].map(rgb)
/** O escuro em que a folha é levantada: frio, no lugar do verde de verão, que aqui lia como terra entre as folhas. */
const PISO: Rgb = [0x24, 0x48, 0x44]
/** A mesma escada debaixo da geada. */
const GEADO = ['#3f726c', '#5d8d88', '#83aeab', '#a9c9ca', '#cadde0', '#e2ecef'].map(rgb)

const DE_INVERNO: Folhagem = { ...DE_VERAO, soltas: 4, cheia: 0.28 }

const verdeFrio = (tom: number): Rgb => tomDaEscada(FRIO, Math.round(tom * 2) / 2)

/** A folha com `cor` só na metade que olha para a luz, da altura do pé em diante; `quanto` de 0 a 1. */
function meiaBranca(f: Folha, cor: Rgb, quanto: number): Textura {
  const base = texturaDaFolha(f, DA_FOLHA.dobra, DA_FOLHA.nervura)
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const lado = -si * LUZ_X + co * LUZ_Y > 0 ? 1 : -1
  return (u, v, x, y, p, s, escala) => {
    base(u, v, x, y, p, s, escala)
    const dx = x - f.x
    const dy = y - f.y
    const t = (dx * co + dy * si) / f.comprimento
    const daNervura = (dy * co - dx * si - f.curva * f.comprimento * t * t) * lado
    const k = quanto * passoSuave(0.1, 1.1, daNervura + ruido(x * 0.33 + p.su, y * 0.33 + p.sv) * 2.2) * passoSuave(0.12, 0.38, t)
    for (let i = 0; i < 3; i += 1) s[i] += (cor[i] - s[i]) * k
  }
}

// ---------- a calota ----------

/** Folha com tanta neve em cima não aparece: nem se pinta. */
const ENTERRADA = 0.2
/** Até onde, fora da calota, a folha ainda leva neve, e que parte delas leva. */
const DIVISA = 0.2
const POLVILHADAS = 0.55
/**
 * A distância entre dois rasgos (px), e a grossura de neve que já não rasga: o alto dos gomos fica inteiro. Dá de 20 a 24
 * na calota grande, dos quais 6 a 11 abrem e os outros só vincam a neve, e de 14 a 17 na pequena, dos quais 3 a 6 abrem.
 */
const ENTRE_RASGOS = 17
const GROSSA = 0.58

/** A folha com o tamanho e a largura em frações do comprimento dela, sem sair do lugar. */
function encolhida(f: Folha, tamanho: number, largura: number): Folha {
  const [x, y] = meioDaFolha(f)
  const comprimento = f.comprimento * tamanho
  return { ...f, x: x - Math.cos(f.rumo) * comprimento * 0.5, y: y - Math.sin(f.rumo) * comprimento * 0.5, comprimento, largura: comprimento * largura, bojo: 0.35, cheia: 0.3 }
}

/**
 * Os rasgos em forma de folha, no lugar e no rumo de folhas cobertas, primeiro onde a neve é mais fina: o vinco entre dois
 * gomos e a beira. Do mesmo tamanho e espalhados por igual, eles liam como semente de morango.
 */
function rasgosNaNeve(cobertas: readonly FolhaDaCopa[], segura: Campo, sorte: (i: number, k: number) => number): Folha[] {
  const daMaisFina = cobertas
    .map((f) => ({ f, lugar: meioDaFolha(f.folha), grossura: segura(...meioDaFolha(f.folha)) + 0.3 * sorte(f.semente, 4) }))
    .filter(({ grossura }) => grossura < GROSSA)
    .sort((p, q) => p.grossura - q.grossura)
  const escolhidas: typeof daMaisFina = []
  for (const nova of daMaisFina) {
    if (escolhidas.every(({ lugar }) => Math.hypot(lugar[0] - nova.lugar[0], lugar[1] - nova.lugar[1]) > ENTRE_RASGOS)) escolhidas.push(nova)
  }
  return escolhidas.map(({ f }) => encolhida(f.folha, 0.45 + 0.45 * sorte(f.semente, 8), 0.34 + 0.2 * sorte(f.semente, 10)))
}

function montarCalota(calota: Calota) {
  return (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = PISO
    const sorte = sorteioDaPeca(c.semente, 6500)
    const gomos = gomosDaCopa(c.giro, c.semente, RAIO)
    const altura = alturaDaCopa(gomos)
    const segura = ondeSegura(altura, RAIO, calota)
    const cobertas: FolhaDaCopa[] = []
    porMiolo(c, cena, RAIO * 0.6, FRIO[0])
    gomos.forEach((gomo, numero) => {
      porMassa(c, cena, gomo, numero, FRIO[0])
      for (const f of folhasDoGomo(c.semente, DE_INVERNO, gomo, numero)) {
        const neve = segura(...meioDaFolha(f.folha)) + (sorte(f.semente, 1) - 0.5) * 0.14
        if (neve > 0) cobertas.push(f)
        if (neve > ENTERRADA) continue
        const polvilhada = neve < 0 && neve > -DIVISA && sorte(f.semente, 2) < POLVILHADAS
        porFolha(c, cena, f.folha, verdeFrio(f.tom), { ...DA_FOLHA, semente: f.semente, ...(polvilhada ? { textura: meiaBranca(f.folha, SOMBRA_DA_NEVE, 0.75) } : {}) })
      }
    })
    const { forma, textura, rasgados } = calotaDeNeve(cobertas, rasgosNaNeve(cobertas, segura, sorte), altura, segura, RAIO, sorte)
    rasgados.forEach((rasgo, i) => {
      const debaixo = encolhida(rasgo, 1.15, 0.8)
      porFolha(c, cena, debaixo, verdeFrio(3.4 + 1.2 * sorte(i, 11)), { ...DA_FOLHA, semente: 1000 + i, textura: meiaBranca(debaixo, SOMBRA_DA_NEVE, 0.6) })
    })
    cena.partes.push(c.peca(forma, { classe: 'liso', rgb: NEVE }, { bisel: 0, contorno: 0, semente: 3, textura, projeta: { dist: 2.4, forca: 0.32, suave: 1.6 } }))
  }
}

// ---------- a geada ----------

/** Abaixo disto a folha da beira fica verde, sem geada nenhuma. */
const SEM_GEADA = 0.08

function montarGeada(c: ContextoDoCarimbo, cena: Cena): void {
  cena.corDoPiso = PISO
  const sorte = sorteioDaPeca(c.semente, 6800)
  porMiolo(c, cena, RAIO * 0.6, FRIO[0])
  /** Quanto a folha embranquece: toda no meio da copa, do lado da luz, e nada na beira. */
  const gelo = (f: FolhaDaCopa): number => {
    const [x, y] = meioDaFolha(f.folha)
    const longe = Math.hypot(x - LUZ_X * 9, y - LUZ_Y * 9) / RAIO
    return Math.min(1, Math.max(0, passoSuave(0.92, 0.35, longe) + (sorte(f.semente, 1) - 0.5) * 0.36))
  }
  gomosDaCopa(c.giro, c.semente, RAIO).forEach((gomo, numero) => {
    porMassa(c, cena, gomo, numero, FRIO[0])
    const folhas = folhasDoGomo(c.semente, SOLTA, gomo, numero)
    const cor = (f: FolhaDaCopa): Rgb => misturar(verdeFrio(f.tom), tomDaEscada(GEADO, Math.round(f.tom * 2) / 2 + 0.4), gelo(f))
    porFolhasDaCopa(c, cena, folhas, cor, (f) => {
      const branco = gelo(f)
      return branco < SEM_GEADA ? {} : { textura: meiaBranca(f.folha, NEVE, 0.25 + 0.6 * branco), projeta: { dist: 2.4, forca: 0.24 - 0.08 * branco, suave: 1.6 } }
    })
  })
}

// ---------- as três ----------

function copa(id: string, nome: string, montar: (c: ContextoDoCarimbo, cena: Cena) => void): CarimboPintado {
  return carimboPintado({ id, nome, casas: CASAS, altura: 2, sombra: 'deitada', montar })
}

/** Com a calota de dois terços do diâmetro. */
export const carimbo = copa('copa-redonda-nevada', 'Copa redonda nevada', montarCalota({ corte: 0.34, doLonge: 0.72 }))
/** Com a calota até a metade: a neve que já derreteu na beira. */
export const pouca = copa('copa-redonda-nevada-pouca', 'Copa redonda com pouca neve', montarCalota({ corte: 0.36, doLonge: 1.25 }))
/** Sem calota: as folhas geadas. */
export const geada = copa('copa-redonda-geada', 'Copa redonda geada', montarGeada)

export const paleta: readonly Rgb[] = [...FRIO, ...GEADO, ...TONS_DA_NEVE]
