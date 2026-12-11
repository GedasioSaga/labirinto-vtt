/**
 * O GIRO e as ÂNCORAS da tenda (`../tenda.ts`): girar ponto e forma em quartos de volta, levar o ponto do objeto
 * para a tela da 3/4, a peça de uma vista só, a âncora de cada grupo e a tela em que a 3/4 é desenhada. Saíram de
 * `tenda.ts` na Fase 3 da arrumação (11/12/2026), sem mudar nada.
 */
import type { Caixa, Forma, Ponto } from '../formas'
import { texturaDaClasse, type Cena, type CriarPeca, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from '../motor'
import { QUARTO } from '../contexto'

// ---------- o giro ----------

/** Os quartos de volta do giro do objeto (0 a 3). */
export function quartosDoGiro(giro: number): number {
  return ((Math.round(giro / 90) % 4) + 4) % 4
}

/** O ponto girado `q` quartos de volta no sentido da tela, como o `girarPonto` de `tresQuartos.ts`. */
export function girarPonto(x: number, y: number, q: number): Ponto {
  return q === 1 ? [-y, x] : q === 2 ? [-x, -y] : q === 3 ? [y, -x] : [x, y]
}

/** A forma girada `q` quartos de volta, como o `girarForma` de `tresQuartos.ts`. */
export function girarForma(f: Forma, q: number): Forma {
  if (q === 0) return f
  const b = f.b
  const girada: Caixa = q === 1 ? [-b[3], b[0], -b[1], b[2]] : q === 2 ? [-b[2], -b[3], -b[0], -b[1]] : [b[1], -b[2], b[3], -b[0]]
  const volta = 4 - q
  return {
    b: girada,
    d: (x, y) => {
      const [mx, my] = girarPonto(x, y, volta)
      return f.d(mx, my)
    },
  }
}

/** O ponto (x, y, z) do objeto na tela da 3/4, com o objeto girado `q` quartos de volta: o chão gira, a altura sobe. */
export function naTela(q: number, x: number, y: number, z: number): Ponto {
  const [tx, ty] = girarPonto(x, y, q)
  return [tx, ty - z]
}


// ---------- a peça de uma vista só e a âncora (as da tenda de adivinha e do gancho com carne) ----------

/**
 * A peça só é pintada NO LUGAR em que foi desenhada (`dy` zero). A 3/4 sobe
 * cada peça mexendo no `dy` dela: a da vista de cima (nasce com `dy` zero)
 * some quando sobe, e a de frente (nasce deslocada a altura da âncora) aparece
 * quando a 3/4 a traz de volta.
 */
export function soNoLugar(textura: Textura | null): Textura {
  return (u, v, x, y, p, s, escala) => {
    if (p.dy !== 0) {
      s[5] = 0
      return
    }
    if (textura !== null) textura(u, v, x, y, p, s, escala)
  }
}

/** A mesma forma com a caixa de pintura centrada em (cx, cy): é o meio da caixa que a 3/4 lê para saber em que âncora a peça está. */
export function presa(forma: Forma, cx: number, cy: number): Forma {
  const mx = Math.max(cx - forma.b[0], forma.b[2] - cx)
  const my = Math.max(cy - forma.b[1], forma.b[3] - cy)
  return { b: [cx - mx, cy - my, cx + mx, cy + my], d: (x, y) => forma.d(x, y) }
}

/** A âncora só contém o próprio ponto, com esta folga de conta; fora dele está longe de tudo, e nada dela é pintado. */
export const RAIO_DA_ANCORA = 1e-6
export const FORA_DA_ANCORA = 1e3
export const BORDA_DA_ANCORA = 0.05
/** Cada grupo aberto fica isto mais ao sul que o anterior: na mesma base, a 3/4 os pinta na ordem em que foram abertos. */
export const PASSO_DA_ORDEM = 1e-3
/** O que só aparece de cima sobe quase nada na 3/4: o bastante para sair do lugar e sumir. */
export const QUASE_NADA = 0.02

/** A âncora de um grupo no ponto (x, y) do chão da pegada já girada; `q` = os quartos de volta que a 3/4 ainda vai dar na cena. */
export function ancorar(cena: Cena, q: number, x: number, y: number, z: number): void {
  const ponto: Forma = {
    b: [x, y, x, y],
    d: (px, py) => (Math.abs(px - x) < RAIO_DA_ANCORA && Math.abs(py - y) < RAIO_DA_ANCORA ? -1 : FORA_DA_ANCORA),
  }
  cena.sombras.push({ forma: girarForma(ponto, (4 - q) % 4), z, solta: true, forca: 0, suave: BORDA_DA_ANCORA })
}

/** A peça de uma vista só não tem deslocamento nem sombra própria (a sombra dela cairia na outra vista). */
export type OpcoesDaVista = Omit<OpcoesDaPeca, 'dx' | 'dy' | 'projeta' | 'polar' | 'arco' | 'curvaY'>

/** Põe uma peça num grupo (a lista vai de baixo para cima). */
export type Por = (forma: Forma, mat: MaterialDaPeca, o?: OpcoesDaVista) => void

/** Um grupo de peças que sobem juntas, com a caixa de pintura justa em volta de `b`. */
export type Grupo = (b: Caixa) => Por

/** Um grupo que só aparece na vista de cima, em volta de (x, y): sobe quase nada na 3/4 e some. */
export function grupoDeCima(P: CriarPeca, cena: Cena, x: number, y: number): Por {
  ancorar(cena, 0, x, y, QUASE_NADA)
  return (forma, mat, o = {}) => {
    cena.partes.push(P(presa(forma, x, y), mat, { ...o, textura: soNoLugar(o.textura ?? texturaDaClasse(mat.classe)) }))
  }
}

/** A tela da 3/4: quem desenha nela escreve em coordenadas da tela, com a pegada já girada. */
export interface Tela {
  /** Abre um grupo de peças que sobem juntas: (x, base) dá a ordem do grupo; `meio` = o y da tela em volta do qual ficam as caixas, acima da base. */
  grupo(x: number, base: number, meio: number): Por
}

export function novaTela(P: CriarPeca, cena: Cena, q: number): Tela {
  const volta = (4 - q) % 4
  let abertos = 0
  return {
    grupo(x, base, meio) {
      const chao = base + abertos * PASSO_DA_ORDEM
      abertos += 1
      const z = chao - meio
      ancorar(cena, q, x, chao, z)
      const [dx, dy] = girarPonto(0, z, volta)
      return (forma, mat, o = {}) => {
        const noMeio = presa(forma, x, meio)
        if (q === 0) {
          cena.partes.push(P(noMeio, mat, { ...o, dy: z, textura: soNoLugar(o.textura ?? texturaDaClasse(mat.classe)) }))
          return
        }
        // Girada, a cena só serve à 3/4: a peça sai desgirada (a forma, o veio e o ponto que a textura lê) e a volta da 3/4 a põe como foi desenhada.
        const textura = o.textura
        cena.partes.push(
          P(girarForma(noMeio, volta), mat, {
            ...o,
            dx,
            dy,
            eixo: (o.eixo ?? 0) - q * QUARTO,
            textura:
              textura === undefined
                ? undefined
                : (u, v, tx, ty, p, s, escala) => {
                    const [sx, sy] = girarPonto(tx, ty, q)
                    textura(u, v, sx, sy, p, s, escala)
                  },
          }),
        )
      }
    },
  }
}
