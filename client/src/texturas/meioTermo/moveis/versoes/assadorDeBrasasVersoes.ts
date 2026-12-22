/**
 * As VERSÕES do assador de brasas (22/12/2026, família "Balcão e fogo da taverna"). A 1ª, `comAssado`, é a de partida e
 * mora em `../assadorDeBrasas.ts`:
 *
 * - `espetoVazio`: a tora tostada no meio, com os dois garfos de ferro à espera da carne;
 * - `semEspeto`: só o cocho, com o fogo mais alto e a pá de brasa largada em cima da pedra;
 * - `deFerro`: o cocho de chapa rebitada, de pés abertos, com uma alça de pau em cada ponta para dois carregarem. A pedra
 *   escolhida não aparece nela;
 * - `apagado`: a cinza por cima do carvão frio e o espeto caído de través. É a taverna fechada.
 */
import { hash, type Rgb } from '../../../ruido'
import type { VersoesDesenhadas } from '.'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { cadeia, caixa, capsula, menos, poligono, type Caixa, type Ponto } from '../formas'
import { contato, ruido, texturaDaClasse, type Cena, type Textura } from '../motor'
import { claridade, liso, luzNaCoisa, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { coisaEm, cravo, tenaz } from '../apoioDasMiudezasDeMesa'
import { passo } from '../fossoDeArena'
import { CARVAO, carvoes, CINZA_FRIA } from '../fogueiraApagada'
import {
  ALTURA_DA_BORDA, amarrado, BORDA, calorNaBorda, chamasBaixas, cochoDePedra, EIXO_DO_ESPETO, ESCURO_DO_CARVAO, espetoDeTora, FERRO_DO_GANCHO, fogosDoLeito, fuligemNaBorda, gancho, leitoDeBrasas,
  medidaDoAssador, molduraDePedra, type Fogo,
} from '../assadorDeBrasas'

const noAssador = (desenhar: (c: ContextoDoMovel, cena: Cena, medida: Ponto) => void): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CARVAO
  const medida = medidaDoAssador(c)
  noTamanho(c, cena, medida, (alvo) => desenhar(c, alvo, medida))
}

// ---------- com o espeto vazio ----------

/** O garfo que segura a carne: a luva de ferro na tora e os dois dentes para o meio. */
function garfoDeCarne(c: ContextoDoMovel, cena: Cena, x: number, y: number, para: 1 | -1, sem: number): void {
  const { por } = coisaEm(c, cena, { x, y, ang: para > 0 ? 0 : Math.PI })
  const projeta = { dist: 3, forca: 0.42, suave: 1.2 } as const
  for (const lado of [-1, 1]) por(cadeia([[0, 2.4 * lado], [0.6, 7 * lado], [3, 8.2 * lado], [11.4, 7.4 * lado]], 1), FERRO_DO_GANCHO, { tabua: 0, bisel: 0.9, contorno: 0.22, metal: 0.3, tom: 1.16, semente: sem + lado + 1, projeta })
  por(caixa(-2.6, -4.2, 2.4, 4.2, 1.4), FERRO_DO_GANCHO, { tabua: 0, bisel: 1.6, contorno: 0.24, metal: 0.24, tom: 1.1, semente: sem + 3, projeta })
  cravo(por, 0, 0, 1.2, FERRO_DO_GANCHO, sem + 4, 1.4)
}

const espetoVazio = noAssador((c, cena, medida) => {
  const vao = cochoDePedra(c, cena, medida, 0.96, 0.6, 11300)
  chamasBaixas(c, cena, vao, fogosDoLeito(vao, 26, 11320), 11330)
  const y = EIXO_DO_ESPETO.y + 2
  const pe = medida[0] / 2 - BORDA / 2
  for (const [i, x] of [-pe, pe].entries()) gancho(c, cena, x, y, 'baixo', 11340 + i * 5)
  espetoDeTora(c, cena, { x: 0, y, ang: -EIXO_DO_ESPETO.torto * 2, meio: medida[0] / 2 - 1.4, queimado: 40, sem: 11350 }, 11)
  for (const [i, x] of [-pe, pe].entries()) gancho(c, cena, x, y, 'pontas', 11340 + i * 5)
  garfoDeCarne(c, cena, -30, y + 0.4, 1, 11360)
  garfoDeCarne(c, cena, 34, y - 0.4, -1, 11370)
  amarrado(c, cena, pe - 15, pe - 6, y - 0.6, 3.5, 11380)
})

// ---------- sem espeto ----------

/** A pá de brasa: o cabo de pau, a haste e a chapa de beira virada, com uns torrões ainda acesos em cima. */
function paDeBrasa(c: ContextoDoMovel, cena: Cena, x: number, y: number, ang: number, sem: number): void {
  const coisa = coisaEm(c, cena, { x, y, ang })
  const { por, luz, pintada } = coisa
  const projeta = { dist: 3, forca: 0.42, suave: 1.3 } as const
  por(capsula(-9, 0, 7, 0, 1.15), FERRO_DO_GANCHO, { tabua: 0, bisel: 1, contorno: 0.24, metal: 0.24, tom: 1.06, semente: sem, projeta })
  por(poligono([[-34, -1.7], [-33, -2.3], [-28, -2], [-16, -1.7], [-8, -1.9], [-8, 1.9], [-16, 1.7], [-28, 2], [-33, 2.3], [-34, 1.7]]), c.m.madeira, { tabua: 0, bisel: 1.7, contorno: 0.24, tom: 1.08, semente: sem + 1, projeta })
  por(caixa(-10.4, -2.1, -7, 2.1, 0.4), FERRO_DO_GANCHO, { tabua: 0, bisel: 1, contorno: 0.24, metal: 0.24, tom: 1.1, semente: sem + 2 })
  const chapa = poligono([[5.6, -2.6], [9, -6.6], [22, -7.2], [23.6, -5.8], [23.6, 5.8], [22, 7.2], [9, 6.6], [5.6, 2.6]])
  por(chapa, FERRO_DO_GANCHO, { tabua: 0, bisel: 1.5, contorno: 0.24, metal: 0.2, tom: 1.1, semente: sem + 3, projeta })
  // O fundo afundado da chapa, com a fuligem.
  const fundo = pintada((px, py, s) => {
    const t = Math.max(Math.abs(py) / 5.4, (px - 9) / 13.4)
    s[3] += 0.5 * claridade(luz, 0, py * 0.1) - 0.1 * passo(0.7, 1, t)
    tingir(s, CARVAO, 0.5 * passo(-0.2, 0.2, ruido(px * 0.2 + sem, py * 0.2)))
  })
  por(poligono([[8.4, -2.4], [10.4, -5], [21.4, -5.4], [22.2, -4.4], [22.2, 4.4], [21.4, 5.4], [10.4, 5], [8.4, 2.4]]), FERRO_DO_GANCHO, { tabua: 0, bisel: 0, contorno: 0.1, tom: 0.86, textura: fundo, semente: sem + 4 })
}

/** Os fogos do cocho sem espeto: juntos em dois montes, mais altos que os de baixo da carne. */
const FOGOS_ALTOS: readonly Fogo[] = [[-0.74, 0.34, 0.9], [-0.6, 0.02, 1.36], [-0.44, 0.42, 1.12], [-0.16, 0.2, 0.8], [0.14, 0.46, 1.06], [0.3, 0.08, 1.5], [0.46, 0.4, 1.2], [0.6, 0.16, 0.86]]

const semEspeto = noAssador((c, cena, medida) => {
  const vao = cochoDePedra(c, cena, medida, 1.06, 0.4, 11400)
  chamasBaixas(c, cena, vao, FOGOS_ALTOS, 11430)
  const [hx, hy] = [medida[0] / 2, medida[1] / 2]
  paDeBrasa(c, cena, hx - 38, hy - 27, Math.PI + 0.3, 11440)
})

// ---------- de ferro ----------

/** A folga das alças nas pontas e a dos pés nos lados (px). */
const FOLGA_DO_COCHO: Ponto = [11, 5.4]
const PAREDE = 3.4

const deFerro = noAssador((c, cena, medida) => {
  const [hx, hy] = [medida[0] / 2 - FOLGA_DO_COCHO[0], medida[1] / 2 - FOLGA_DO_COCHO[1]]
  const ferro = FERRO_DO_GANCHO
  const P = c.peca
  const L = cena.partes
  for (const [i, [sx, sy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) {
    const pe = capsula(sx * (hx - 7), sy * (hy - 3), sx * (hx + 1.6), sy * (hy + 3), 2.3)
    cena.sombras.push(contato(pe, 0.36), { forma: pe, z: 5 })
    L.push(P(pe, ferro, { tabua: 0, bisel: 2, contorno: 0.24, metal: 0.14, tom: 0.9, semente: 11500 + i }))
  }
  for (const [i, lado] of [-1, 1].entries()) {
    const arco = cadeia([[lado * (hx - 1), -11], [lado * (hx + 5.4), -11], [lado * (hx + 8), -8.6], [lado * (hx + 8), 8.6], [lado * (hx + 5.4), 11], [lado * (hx - 1), 11]], 1.35)
    const pega = capsula(lado * (hx + 8), -6.4, lado * (hx + 8), 6.4, 2.5)
    cena.sombras.push({ forma: arco, z: ALTURA_DA_BORDA * 0.8, forca: 0.28, suave: 1.4 }, { forma: pega, z: ALTURA_DA_BORDA * 0.8, forca: 0.3, suave: 1.4 })
    L.push(P(arco, ferro, { tabua: 0, bisel: 1.3, contorno: 0.22, metal: 0.26, tom: 1.12, semente: 11510 + i }))
    L.push(P(pega, c.m.madeira, { eixo: Math.PI / 2, tabua: 0, bisel: 2.2, contorno: 0.24, tom: 1.1, semente: 11512 + i }))
  }
  const fora = caixa(-hx, -hy, hx, hy, 5)
  const boca: Caixa = [-hx + PAREDE, -hy + PAREDE, hx - PAREDE, hy - PAREDE]
  const vao: Caixa = [boca[0] + 2.4, boca[1] + 2.4, boca[2] - 2.4, boca[3] - 2.4]
  cena.sombras.push(contato(fora, 0.34), { forma: fora, z: ALTURA_DA_BORDA })
  leitoDeBrasas(c, cena, { caixa: vao, sem: 11520, calor: 1.02, cinza: 0.45 })
  // A parede de dentro, que desce até a brasa: escura, com o fogo batendo no pé dela.
  L.push(P(menos(caixa(boca[0] - 1, boca[1] - 1, boca[2] + 1, boca[3] + 1, 4), caixa(...vao, 2)), ferro, { tabua: 0, bisel: 0, contorno: 0, metal: 0, tom: 0.66, semente: 11525, projeta: { dist: 1.6, forca: 0.36, suave: 1.6 } }))
  calorNaBorda(c, cena, vao, 5, 0.8, 11526)
  chamasBaixas(c, cena, vao, fogosDoLeito(vao, 26, 11528), 11530)
  const chapa = texturaDaClasse('metal')
  const beira: Textura = (u, v, x, y, p, s, escala) => {
    chapa?.(u, v, x, y, p, s, escala)
    // O fio de luz na dobra da chapa, falhado onde ela amassou.
    const d = Math.min(hx - Math.abs(x), hy - Math.abs(y))
    s[3] += 0.34 * traco(d - PAREDE * 0.56, 0.42, escala) * passo(-0.3, 0.1, ruido(x * 0.09, y * 0.09 + 3))
  }
  L.push(P(menos(fora, caixa(...boca, 3)), ferro, { tabua: 0, bisel: 1.4, contorno: 0.16, metal: 0.16, tom: 1.08, textura: beira, semente: 11540, projeta: { dist: 3.4, forca: 0.42, suave: 1.6 } }))
  // As cintas que emendam as chapas, com dois rebites cada; nos cantos, um só.
  const { por } = coisaEm(c, cena, { x: 0, y: 0, ang: 0 })
  const cintas = Math.max(2, Math.round((2 * hx) / 74))
  for (let i = 0; i < cintas; i += 1) {
    const x = -hx + ((i + 0.5 + (hash(i, 1, 11550) - 0.5) * 0.24) / cintas) * 2 * hx
    for (const lado of [-1, 1]) {
      const y = lado * (hy - PAREDE / 2)
      por(caixa(x - 4.4, y - 2.5, x + 4.4, y + 2.5, 0.8), ferro, { tabua: 0, bisel: 0.9, contorno: 0.24, metal: 0.2, tom: 1.16, semente: 11552 + i, projeta: { dist: 1.2, forca: 0.36, suave: 0.8 } })
      for (const dx of [-2.6, 2.6]) cravo(por, x + dx, y, 0.95, ferro, 11560 + i, 1.5)
    }
  }
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cravo(por, sx * (hx - 3.2), sy * (hy - 3.2), 1.15, ferro, 11570, 1.5)
  tenaz(c, cena, { x: hx * 0.42, y: hy - 4.6, ang: 0.34, k: 1.5 }, 11580)
})

// ---------- apagado ----------

/** A cinza assentada: parda e fosca. A cinza clara da fogueira, no cocho inteiro, lia como neve. */
const CINZA_ASSENTADA: Rgb = [0x9e, 0x96, 0x8b]

/** O leito frio: a cinza cobre tudo em ondas macias, com a fuligem no fundo delas e o farelo de carvão onde o fogo era mais alto. */
function leitoDeCinza(c: ContextoDoMovel, cena: Cena, [x0, y0, x1, y1]: Caixa, sem: number): void {
  const luz = luzNaCoisa(c.giro, 0)
  const altura = (px: number, py: number): number => ruido(px * 0.055 + sem, py * 0.085) * 8 + ruido(px * 0.2, py * 0.2 + sem) * 1.7
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const h = altura(px, py)
    s[3] += Math.max(-0.3, Math.min(0.16, 0.62 * claridade(luz, (altura(px + 0.6, py) - h) / 0.6, (altura(px, py + 0.6) - h) / 0.6)))
    const fundo = ruido(px * 0.055 + sem, py * 0.085)
    tingir(s, CARVAO, 0.42 * passo(0.02, -0.34, fundo + ruido(px * 0.3, py * 0.3 + sem) * 0.3))
    tingir(s, CINZA_FRIA, 0.6 * passo(0.12, 0.4, fundo + ruido(px * 0.24 + sem, py * 0.24) * 0.3))
    // O farelo junta em manchas: salpicado por igual, lia como granito.
    const farelo = ruido(px * 0.62 + sem, py * 0.62) + 0.55 * ruido(px * 0.07, py * 0.1 + sem * 2)
    tingir(s, CARVAO, 0.84 * passo(0.4, 0.47, farelo))
  }
  cena.partes.push(c.peca(caixa(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 1), liso(CINZA_ASSENTADA), { tabua: 0, bisel: 0, contorno: 0, textura, semente: sem }))
}

/** Um monte de carvão frio: os torrões juntos em volta do ponto, os grandes no meio. */
function carvaoFrio([x, y]: Ponto, n: number, longe: number, sem: number): (readonly [number, number, number])[] {
  return Array.from({ length: n }, (_, i): readonly [number, number, number] => {
    const t = Math.sqrt((i + 0.4) / n)
    const rumo = i * 2.4 + hash(i, 1, sem) * 0.9
    return [x + Math.cos(rumo) * longe * t, y + Math.sin(rumo) * longe * 0.6 * t, (3.5 - 2 * t) * (0.76 + 0.44 * hash(i, 2, sem))]
  })
}

const apagado = noAssador((c, cena, medida) => {
  const [hx, hy] = [medida[0] / 2 - 0.4, medida[1] / 2 - 2.6]
  const vao: Caixa = [-hx + BORDA, -hy + BORDA, hx - BORDA, hy - BORDA]
  leitoDeCinza(c, cena, vao, 11600)
  molduraDePedra(c, cena, [hx, hy], 11700)
  fuligemNaBorda(c, cena, vao, 6.5, 0.6, 11800)
  const montes = Math.max(2, Math.round((vao[2] - vao[0]) / 50))
  for (let i = 0; i < montes; i += 1) {
    const x = vao[0] + ((i + 0.5 + (hash(i, 1, 11610) - 0.5) * 0.5) / montes) * (vao[2] - vao[0])
    carvoes(c, cena, carvaoFrio([x, (hash(i, 2, 11610) - 0.5) * hy * 0.7], 9 + Math.round(4 * hash(i, 3, 11610)), 12, 11620 + i), 11630 + i * 20, 1.4)
  }
  // Um torrão que saltou para cima da pedra, com o farelo dele.
  carvoes(c, cena, [[hx * 0.3, hy - 4.6, 2.1], [hx * 0.33, hy - 7.2, 1.2]], 11690, 1.2)
  // O espeto caiu do gancho: uma ponta dentro da cinza, a outra em cima da pedra.
  const pe = medida[0] / 2 - BORDA / 2
  for (const [i, x] of [-pe, pe].entries()) {
    gancho(c, cena, x, 0, 'baixo', 11640 + i * 5)
    gancho(c, cena, x, 0, 'pontas', 11640 + i * 5)
  }
  espetoDeTora(c, cena, { x: -4, y: 1.6, ang: 0.21, meio: Math.min(66, medida[0] / 2 - 18), queimado: 30, sem: 11650 }, 6)
})

export const versoesDoAssadorDeBrasas: VersoesDesenhadas = { espetoVazio, semEspeto, deFerro, apagado }
