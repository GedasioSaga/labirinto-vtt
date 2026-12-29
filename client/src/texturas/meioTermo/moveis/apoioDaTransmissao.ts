/**
 * AJUDANTE DA SALA DE RÁDIO E DA BASE DE TRANSMISSÃO (29/12/2026): o que as vinte e quatro peças dividem por cima da OBRA de
 * `apoioDaLoja.ts`. Aqui moram o latão, a chapa azul-ardósia dos painéis, o mostrador de ponteiro, o visor, o botão, a fileira de
 * chaves, o rolo de papel, a lanterna, o desenho do mapa e o EMBLEMA da casa: um anel fino com uma estrela de quatro pontas e quatro
 * marcas, que é desenho nosso e não lembra bandeira de lugar nenhum.
 *
 * Medidas e referências em `docs/planos/transmissao/LISTA.md`.
 */
import { misturar, type Rgb } from '../../ruido'
import { GRAFITE } from './apoioDaDelegacia'
import { entre, naRepeticao, tinta, type Obra, type Pincel } from './apoioDaLoja'
import { anel, caixa, capsula, elipse, poligono, type Forma, type Ponto } from './formas'
import { ruido, type MaterialDaPeca } from './motor'

export const LATAO: Rgb = [0xc2, 0x9e, 0x62]
export const LATAO_FUNDO: Rgb = [0x90, 0x72, 0x48]
/** O latão que ninguém lustra mais: esverdeado e sem brilho. */
export const LATAO_BACO: Rgb = [0x92, 0x8a, 0x66]
export const COBRE: Rgb = [0xb6, 0x7e, 0x5e]
export const DE_LATAO: MaterialDaPeca = { classe: 'metal', rgb: LATAO }
export const CHAPA: Rgb = [0x62, 0x70, 0x7c]
export const CHAPA_CLARA: Rgb = [0x92, 0x9c, 0xa2]
export const MARINHO: Rgb = [0x4a, 0x60, 0x7e]
export const COURO_AZUL: Rgb = [0x54, 0x72, 0x98]
export const COURO_PARDO: Rgb = [0x92, 0x66, 0x48]
export const FUNDO_DO_MOSTRADOR: Rgb = [0xe2, 0xd8, 0xbe]
export const TELA_VERDE: Rgb = [0x46, 0x66, 0x58]
export const TELA_AMBAR: Rgb = [0x7c, 0x66, 0x48]
export const FERRUGEM: Rgb = [0x9a, 0x6a, 0x4e]
export const PAPEL_VELHO: Rgb = [0xd2, 0xbc, 0x90]
export const DO_PONTEIRO: Rgb = [0xa8, 0x5c, 0x4e]

/** De 0 a 1: quanto a distância `d` já está dentro, com meio px de beira macia. Sem isso o risco fino sai serrilhado. */
export const dentro = (d: number, macio = 0.7): number => Math.min(1, Math.max(0, 0.5 - d / macio))

/** Puxa a cor do ponto para `cor`, de 0 a 1. */
export function puxar(s: Float32Array, [r, g, b]: Rgb, quanto: number): void {
  s[0] += (r - s[0]) * quanto
  s[1] += (g - s[1]) * quanto
  s[2] += (b - s[2]) * quanto
}

/** A ferrugem em manchas, mais forte onde o ruído sobe. */
export const enferrujado = (quanto: number, semente = 0): Pincel => (x, y, s) => {
  const mancha = ruido(x * 0.09 + semente, y * 0.09) + 0.5 * ruido(x * 0.24, y * 0.24 + semente)
  puxar(s, FERRUGEM, Math.min(1, Math.max(0, (mancha + 0.08) * 1.5)) * quanto)
}

interface DoMostrador {
  /** Para onde o ponteiro aponta, em radianos: 0 é a direita e o negativo sobe. */
  readonly rumo?: number
  readonly camada?: number
  readonly aro?: Rgb
  readonly fundo?: Rgb
}

/** O mostrador de ponteiro: o aro de latão, a face creme com as marcas em arco e o ponteiro vermelho. */
export function porMostrador(o: Obra, x: number, y: number, r: number, z: number, n: number, { rumo = -1, camada = 4, aro = LATAO, fundo = FUNDO_DO_MOSTRADOR }: DoMostrador = {}): void {
  const q = o.em(x, y)
  const face = r - 1.5
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  q.bloco(elipse(0, 0, r, r), z, z + 1.4, aro, n, { camada, contorno: 0.42 })
  q.chapa(elipse(0, 0, face, face), z + 1.6, fundo, n + 1, {
    camada, contorno: 0.24, bisel: 0.3,
    pincel: (px, py, s) => {
      const [d, ang] = [Math.hypot(px, py), Math.atan2(py, px)]
      const naMarca = Math.abs(naRepeticao(ang + Math.PI / 12, Math.PI / 6) - Math.PI / 12) * d
      if (py < face * 0.42) puxar(s, GRAFITE, dentro(naMarca - 0.42) * dentro(Math.abs(d - face * 0.78) - face * 0.13))
      const [ao, fora] = [px * co + py * si, Math.abs(py * co - px * si)]
      puxar(s, DO_PONTEIRO, dentro(fora - 0.6) * dentro(Math.abs(ao - face * 0.32) - face * 0.42))
      puxar(s, GRAFITE, dentro(d - 1.1))
      s[3] -= (px + py) * 0.006
    },
  })
}

/** O botão redondo de girar, com o risco de onde ele está. */
export function porBotao(o: Obra, x: number, y: number, r: number, z: number, n: number, rumo = -0.8, cor: Rgb = GRAFITE, camada = 4): void {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  o.em(x, y).bloco(elipse(0, 0, r, r), z, z + 2.6, cor, n, {
    camada, bisel: 1, contorno: 0.42,
    pincel: (px, py, s, _z, topo) => { if (topo && px * co + py * si > 0) puxar(s, FUNDO_DO_MOSTRADOR, dentro(Math.abs(py * co - px * si) - 0.4) * 0.9) },
  })
}

/** A fileira de chaves de alavanca: o rasgo escuro e a haste de latão, uma para cima e outra para baixo. */
export function porChaves(o: Obra, [x0, x1]: Ponto, y: number, z: number, n: number, { passo = 5, chapa = CHAPA_CLARA, camada = 4 }: { passo?: number; chapa?: Rgb; camada?: number } = {}): void {
  o.chapa(caixa(x0, y - 3, x1, y + 3, 1), z, chapa, n, {
    camada, contorno: 0.3,
    pincel: (x, py, s) => {
      const i = Math.floor((x - x0) / passo)
      const px = naRepeticao(x - x0, passo) - passo / 2
      if (x0 + (i + 1) * passo > x1 + 0.01) return
      const ligada = (i * 7 + n) % 3 !== 0
      if (Math.abs(px) < 1 && Math.abs(py - y) < 2.1) tinta(s, GRAFITE)
      const v = (py - y) * (ligada ? 1 : -1)
      if (Math.abs(px) < 0.95 && entre(v, -2.1, 0.2)) { tinta(s, ligada ? LATAO : [0xb8, 0xb2, 0xa4]); s[3] += 0.1 }
    },
  })
}

/** A grade do alto-falante: os furinhos em fila. */
export const furinhos = (passo: number, raio: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const linha = Math.floor(y / passo)
  const [px, py] = [naRepeticao(x + (linha % 2 === 0 ? 0 : passo / 2), passo) - passo / 2, naRepeticao(y, passo) - passo / 2]
  s[3] -= 0.42 * dentro(Math.hypot(px, py) - raio)
}

interface DoVisor {
  readonly tela?: Rgb
  readonly aro?: Rgb
  readonly camada?: number
  /** Quanto se vê a linha que o visor mostra, a onda do rádio: de 0 (nada) a 1. */
  readonly onda?: number
}

/** O visor: a moldura, o vidro fundo com a quadrícula, a onda e o reflexo da janela. */
export function porVisor(o: Obra, x: number, y: number, [mx, my]: Ponto, z: number, n: number, { tela = TELA_VERDE, aro = LATAO, camada = 4, onda = 0.85 }: DoVisor = {}): void {
  const q = o.em(x, y)
  const claro = misturar(tela, [0xd8, 0xe6, 0xc8], 0.55)
  q.bloco(caixa(-mx - 2, -my - 2, mx + 2, my + 2, 2), z, z + 1.6, aro, n, { camada, contorno: 0.42 })
  q.chapa(caixa(-mx, -my, mx, my, 1.2), z + 1.8, tela, n + 1, {
    camada, contorno: 0.3,
    pincel: (px, py, s) => {
      const nela = Math.min(naRepeticao(px + 0.4, 5), naRepeticao(py + 0.4, 5))
      if (nela < 0.8) s[3] += 0.07
      if (onda > 0) puxar(s, claro, dentro(Math.abs(py - my * 0.44 * Math.sin(px * 0.62) * Math.cos(px * 0.13)) - 0.5) * onda)
      if (entre(px + py * 0.7, -mx * 0.72, -mx * 0.4)) s[3] += 0.1
    },
  })
}

/** As quatro cantoneiras de latão de um tampo, na altura dele. */
export function porCantoneiras(o: Obra, a: number, b: number, z: number, n: number, lado = 6, cor: Rgb = LATAO, camada = 3): void {
  for (const [i, [sx, sy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) {
    o.chapa(poligono([[sx * a, sy * b], [sx * (a - lado), sy * b], [sx * a, sy * (b - lado)]]), z, cor, n + i, {
      camada, bisel: 0.7, contorno: 0.36, pincel: (x, y, s) => { if (Math.hypot(x - sx * (a - lado * 0.28), y - sy * (b - lado * 0.28)) < 0.7) s[3] -= 0.3 },
    })
  }
}

/** Um rolo de papel deitado, com a boca em espiral numa ponta e a fita no meio. */
export function porRoloDePapel(o: Obra, x: number, y: number, ang: number, meia: number, r: number, z: number, cor: Rgb, n: number, fita: Rgb | null = MARINHO, camada = 4): void {
  o.em(x, y, ang).bloco(caixa(-meia, -r, meia, r, 0.8), z, z + r * 1.6, cor, n, {
    camada, bisel: 0.6, contorno: 0.36,
    pincel: (px, py, s) => {
      const t = py / r
      s[3] -= 0.16 * t * t + 0.1 * t
      if (fita !== null && Math.abs(px + meia * 0.1) < 1.5) tinta(s, fita)
      if (px > meia - 1.6 && Math.abs(naRepeticao(Math.abs(py) * 2, 2) - 1) < 0.5) s[3] -= 0.26
    },
  })
}

/** A lanterna de latão vista por cima: a base de oito lados, o vidro quente em volta e o chapéu com a argola. */
export function porLanterna(o: Obra, x: number, y: number, r: number, z: number, n: number, { vidro = [0xf4, 0xe2, 0xb4], metal = LATAO, camada = 4 }: { vidro?: Rgb; metal?: Rgb; camada?: number } = {}): void {
  const q = o.em(x, y)
  const oito = (raio: number): Forma => poligono(Array.from({ length: 8 }, (_nada, i): Ponto => {
    const ang = ((i + 0.5) * Math.PI) / 4
    return [Math.cos(ang) * raio, Math.sin(ang) * raio]
  }))
  q.bloco(oito(r), z, z + 1.6, metal, n, { camada, contorno: 0.42 })
  q.bloco(oito(r * 0.86), z + 1.6, z + 6, vidro, n + 1, {
    camada, contorno: 0.26,
    pincel: (px, py, s) => { if (naRepeticao(Math.atan2(py, px) + Math.PI / 8, Math.PI / 4) * Math.hypot(px, py) < 0.9) tinta(s, metal); else s[4] = 0.4 },
  })
  q.bloco(oito(r * 0.56), z + 6, z + 7.6, misturar(metal, LATAO_FUNDO, 0.45), n + 2, { camada, bisel: 1.2, contorno: 0.42 })
  q.bloco(elipse(0, 0, r * 0.24, r * 0.24), z + 7.6, z + 9, LATAO_FUNDO, n + 3, { camada, contorno: 0.4 })
}

/** Quanto do emblema de raio `raio` cobre o ponto, de 0 a 1: o anel fino, a estrela de quatro pontas e as quatro marcas. */
export function noEmblema(x: number, y: number, raio: number): number {
  const d = Math.hypot(x, y)
  const [ax, ay] = [Math.abs(x) / raio, Math.abs(y) / raio]
  const doAnel = dentro(Math.abs(d - raio * 0.93) - raio * 0.05, 0.9)
  const doAnelDeDentro = dentro(Math.abs(d - raio * 0.8) - raio * 0.018, 0.9) * 0.7
  const pontas = (Math.sqrt(ax) + Math.sqrt(ay)) ** 2
  const daEstrela = dentro((pontas - 0.72) * raio * 0.32, 0.8)
  const marca = Math.abs(ax - 0.4) + Math.abs(ay - 0.4)
  return Math.min(1, Math.max(doAnel, doAnelDeDentro, daEstrela, dentro((marca - 0.1) * raio, 0.9)))
}

/** O tom do emblema: claro no pano fundo e fundo no pano claro, para sempre se ler. */
export function tomDoEmblema(pano: Rgb): Rgb {
  const luz = pano[0] * 0.3 + pano[1] * 0.59 + pano[2] * 0.11
  return luz > 150 ? misturar(pano, [0x5a, 0x48, 0x38], 0.62) : [0xdc, 0xc4, 0x8c]
}

export interface DesenhoDoMapa {
  readonly mar: Rgb
  readonly terra: Rgb
  readonly tinta: Rgb
  /** O meio da rosa dos ventos e o raio dela. */
  readonly rosa: readonly [x: number, y: number, raio: number]
  readonly semente: number
}

export const MAPA_DOS_MARES: DesenhoDoMapa = { mar: [0x9c, 0xb4, 0xb0], terra: [0xd2, 0xc0, 0x92], tinta: [0x5c, 0x5e, 0x5a], rosa: [0, 0, 10], semente: 3 }
export const MAPA_ANTIGO: DesenhoDoMapa = { mar: [0xd0, 0xb8, 0x8a], terra: [0xb4, 0x92, 0x64], tinta: [0x76, 0x58, 0x40], rosa: [0, 0, 10], semente: 8 }

/** O mapa: as ilhas de costa recortada, a sombra da água rasa, a quadrícula, as linhas de rumo e a rosa dos ventos. */
export const pintarMapa = ({ mar, terra, tinta: traco, rosa: [rx, ry, raio], semente }: DesenhoDoMapa): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const relevo = ruido(x * 0.036 + semente * 7.3, y * 0.036 + semente) + 0.42 * ruido(x * 0.11, y * 0.11 + semente * 3) + 0.16 * ruido(x * 0.3 + semente, y * 0.3)
  const costa = (0.1 - relevo) * 26
  tinta(s, mar)
  s[3] += ruido(x * 0.05, y * 0.05 + 40) * 0.08
  if (entre(costa, 0, 3)) s[3] -= 0.09
  puxar(s, terra, dentro(costa))
  puxar(s, traco, dentro(Math.abs(costa) - 0.45) * 0.8)
  if (costa < -4) s[3] -= Math.max(0, ruido(x * 0.4, y * 0.4)) * 0.2
  puxar(s, traco, dentro(Math.min(naRepeticao(x + 0.4, 17), naRepeticao(y + 0.4, 17)) - 0.5) * 0.3)
  const [dx, dy] = [x - rx, y - ry]
  const d = Math.hypot(dx, dy)
  if (d > raio) puxar(s, traco, dentro(Math.abs(naRepeticao(Math.atan2(dy, dx) + Math.PI / 8, Math.PI / 4) - Math.PI / 8) * d - 0.3) * 0.22)
  else {
    tinta(s, FUNDO_DO_MOSTRADOR)
    puxar(s, traco, Math.max(dentro(Math.abs(d - raio * 0.92) - 0.35), dentro((Math.sqrt(Math.abs(dx) / raio) + Math.sqrt(Math.abs(dy) / raio)) ** 2 * raio * 0.34 - raio * 0.25)))
  }
}

/** O caderno, o livro e a pilha deles: a capa, o miolo claro e o risco da lombada. */
export function porLivro(o: Obra, x: number, y: number, [mx, my]: Ponto, ang: number, z: number, cor: Rgb, n: number, camada = 4): void {
  const q = o.em(x, y, ang)
  q.bloco(caixa(-mx, -my, mx, my, 0.8), z, z + 2.6, cor, n, {
    camada, contorno: 0.38,
    pincel: (px, py, s, _z, topo) => {
      if (!topo) { if (py > 0 && Math.abs(px) < mx - 1) tinta(s, FUNDO_DO_MOSTRADOR) } else if (Math.abs(px + mx - 2.4) < 0.4) s[3] -= 0.2
      else if (Math.abs(py) < my * 0.4 && Math.abs(px - 1) < mx * 0.4 && Math.abs(Math.abs(py) - my * 0.3) < 0.4) puxar(s, LATAO, 0.8)
    },
  })
}

/** Um aro de latão chato, de `r` para dentro. */
export const aro = (x: number, y: number, r: number, grosso: number): Forma => anel(x, y, r, r, r - grosso, r - grosso)
/** A haste de latão de um ponto ao outro. */
export function porHaste(o: Obra, [ax, ay]: Ponto, [bx, by]: Ponto, r: number, z: number, n: number, cor: Rgb = LATAO, camada = 4): void {
  o.bloco(capsula(ax, ay, bx, by, r), z, z + r * 1.6, cor, n, { camada, bisel: r * 0.7, contorno: 0.4 })
}
