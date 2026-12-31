/**
 * VISTA 3/4 DOS MÓVEIS (fatia MT11): a cena "de cima com volume" de qualquer
 * móvel do catálogo vira a 3/4 do protótipo aprovado (`docs/design/objetos/
 * prototipo/objetos.js`, vista '34'): o TAMPO sobe pela altura do móvel e a
 * FRENTE aparece embaixo dele, mais escura (0,74, a `FRENTE` do protótipo),
 * com a base apoiada na pegada e a sombra de baixo no pé.
 *
 * As alturas não são inventadas aqui: saem das SOMBRAS que cada móvel já
 * declara na vista de cima. Sombra presa ao chão com altura (`z > 0`, sem
 * `solta`) é uma COLUNA (o corpo do barril, a perna da mesa, o mourão); sombra
 * `solta` é um TAMPO no ar (o da mesa, o assento, a trave do arco). Cada peça
 * sobe a altura da estrutura em que está (a mais alta que contém o meio
 * dela); cada coluna ganha a frente varrida do chão até a altura dela, e cada
 * tampo, a beirada. As estruturas saem do norte para o sul (a base mais ao sul
 * por cima), cada uma com a frente por baixo das peças dela.
 *
 * Os móveis que JÁ são desenhados em pé (a lápide, o quadro de avisos, a
 * barraca e a vista Lado dos tipos com vista) ficam como estão e ganham só a
 * sombra de baixo, como no protótipo (as colunas "Lado, de cima" e "Lado,
 * 3/4" da folha aprovada quase não diferem).
 *
 * GIRO: na 3/4 a frente fica sempre embaixo NA TELA. O quarto de volta do
 * objeto é pintado na cena (`girarCena`, com a luz e a sombra fixas, como a
 * placa de seta da MT5) antes de subir o tampo; o que sobra do giro gira a
 * imagem inteira, como sempre.
 */
import type { TipoMobilia } from '../../../lib/mobilia/tipos'
import { G, PREGO, QUARTO, type LadoDoMovel } from './contexto'
import { elipse, type Caixa, type Forma } from './formas'
import { contato, type Cena, type CriarPeca, type CurvaY, type MaterialDaPeca, type Peca, type Sombra } from './motor'
import { EM_PE, ESPESSURA_DO_TAMPO, FORCA_DA_SOMBRA_DE_BAIXO, TOM_DA_FRENTE, type PerfilDoTresQuartos } from './daTresQuartos/perfil'
import { PERFIS_DA_PRIMEIRA_METADE } from './daTresQuartos/perfisPrimeiraMetade'
import { PERFIS_DA_SEGUNDA_METADE } from './daTresQuartos/perfisSegundaMetade'

// O perfil da 3/4 (o tipo, as constantes e os dois perfis de base) e a tabela dos perfis, em duas metades, moram em
// `daTresQuartos/` desde a Fase 3 da arrumação (11/12/2026); daqui eles saem de novo para quem já importava.
export { ALTURA_DA_MESA_POSTA, ESPESSURA_DO_TAMPO, TOM_DA_FRENTE, type ModoDoTresQuartos, type PerfilDoTresQuartos } from './daTresQuartos/perfil'

/**
 * O perfil de cada tipo do catálogo. Um tipo novo no catálogo sem perfil não compila. As linhas moram nas duas
 * metades de `daTresQuartos/`, na ordem de sempre; tipo novo entra no fim da segunda.
 */
export const PERFIS: Readonly<Record<TipoMobilia, PerfilDoTresQuartos>> = {
  ...PERFIS_DA_PRIMEIRA_METADE,
  ...PERFIS_DA_SEGUNDA_METADE,
}

/** O perfil do móvel nesta vista Frente/Lado: o de Lado já é desenhado em pé. */
export function perfilDoTresQuartos(tipo: TipoMobilia, lado: LadoDoMovel): PerfilDoTresQuartos {
  return lado === 'lado' ? EM_PE : PERFIS[tipo]
}

/**
 * O quarto de volta vai PINTADO na 3/4 (a frente fica embaixo na tela)? Sim
 * nos móveis derivados; a placa de seta já pinta o dela no desenho; o móvel
 * em pé gira a imagem inteira, como sempre.
 */
export function pintaOGiroNaTresQuartos(tipo: TipoMobilia, lado: LadoDoMovel): boolean {
  return tipo !== 'placaDeSeta' && perfilDoTresQuartos(tipo, lado).modo === 'derivado'
}

// ---------- varrer: a forma arrastada do chão até a altura ----------

/** Precisão da distância perto da borda (px do protótipo): o erro some no chanfro. */
const PASSO_MINIMO_DA_VARREDURA = 0.4
/** Longe da forma a distância exata não importa (a cobertura e o chanfro só leem perto da borda). */
const LONGE_DA_VARREDURA = 4
/** Fundo o bastante: nenhum chanfro passa disto. */
const FUNDO_DA_VARREDURA = -4

/**
 * A forma `f` arrastada para CIMA na tela de 0 a `altura` px (a parede de uma
 * coluna vista de frente): a menor distância de `f` ao longo da vertical,
 * andando em passos que a distância garante (a distância muda no máximo 1 por
 * px andado), com erro menor que `PASSO_MINIMO_DA_VARREDURA` perto da borda.
 */
export function varrer(f: Forma, altura: number): Forma {
  if (!(altura > 0)) return f
  const b = f.b
  return {
    b: [b[0], b[1] - altura, b[2], b[3]],
    d(x, y) {
      let melhor = Infinity
      let t = 0
      for (;;) {
        const v = f.d(x, y + t)
        if (v < melhor) {
          melhor = v
          if (melhor <= FUNDO_DA_VARREDURA) return melhor
        }
        if (t >= altura) return melhor
        const alvo = melhor < LONGE_DA_VARREDURA ? melhor : LONGE_DA_VARREDURA
        const passo = v - alvo + PASSO_MINIMO_DA_VARREDURA
        t = t + passo > altura ? altura : t + passo
      }
    },
  }
}

// ---------- girar a cena um quarto de volta ----------

type Quartos = 1 | 2 | 3

/** O ponto do móvel girado `q` quartos de volta no sentido da tela (y para baixo: horário). */
function girarPonto(x: number, y: number, q: Quartos): [number, number] {
  return q === 1 ? [-y, x] : q === 2 ? [-x, -y] : [y, -x]
}

/** O ponto da tela de volta no referencial do móvel. */
function desgirarPonto(x: number, y: number, q: Quartos): [number, number] {
  return q === 1 ? [y, -x] : q === 2 ? [-x, -y] : [-y, x]
}

function girarCaixa(b: Caixa, q: Quartos): Caixa {
  return q === 1 ? [-b[3], b[0], -b[1], b[2]] : q === 2 ? [-b[2], -b[3], -b[0], -b[1]] : [b[1], -b[2], b[3], -b[0]]
}

export function girarForma(f: Forma, q: Quartos): Forma {
  return {
    b: girarCaixa(f.b, q),
    d(x, y) {
      const [mx, my] = desgirarPonto(x, y, q)
      return f.d(mx, my)
    },
  }
}

/** A curva da tampa (normal inclinada ao longo de y) depois do giro: em y (meia volta) ou em x (quarto). */
function girarCurva(curva: CurvaY | undefined, q: Quartos): { curvaY: CurvaY | undefined; curvaX?: CurvaY } {
  if (curva === undefined) return { curvaY: undefined }
  if (q === 2) return { curvaY: { ...curva, c: -curva.c } }
  return { curvaY: undefined, curvaX: q === 1 ? { ...curva, c: -curva.c } : curva }
}

/**
 * A peça girada: a forma, o deslocamento, o veio, o centro do anel e do arco
 * e a curva giram; a luz, o recesso e a projeção ficam na tela (luz fixa). A
 * textura própria lê o ponto no referencial do móvel, com a peça de antes.
 */
function girarPeca(p: Peca, q: Quartos): Peca {
  const [dx, dy] = girarPonto(p.dx, p.dy, q)
  const giro = q * QUARTO
  const tex = p.tex
  const polar = p.polar === undefined ? undefined : (() => {
    const [cx, cy] = girarPonto(p.polar.cx, p.polar.cy, q)
    return { ...p.polar, cx, cy }
  })()
  const arco = p.arco === undefined ? undefined : (() => {
    const [cx, cy] = girarPonto(p.arco.cx, p.arco.cy, q)
    return { ...p.arco, cx, cy, a0: p.arco.a0 + giro }
  })()
  return {
    ...p,
    forma: girarForma(p.forma, q),
    dx,
    dy,
    eixo: p.eixo + giro,
    polar,
    arco,
    ...girarCurva(p.curvaY, q),
    tex:
      tex === null
        ? null
        : (u, v, x, y, _girada, s, escala) => {
            const [mx, my] = desgirarPonto(x, y, q)
            tex(u, v, mx, my, p, s, escala)
          },
  }
}

/** A cena girada `quartos` quartos de volta (0 = a mesma cena). */
export function girarCena(cena: Cena, quartos: number): Cena {
  const q = ((Math.round(quartos) % 4) + 4) % 4
  if (q === 0) return cena
  const qq = q as Quartos
  return {
    ...cena,
    partes: cena.partes.map((p) => girarPeca(p, qq)),
    sombras: cena.sombras.map((s) => ({ ...s, forma: girarForma(s.forma, qq) })),
  }
}

// ---------- a 3/4 ----------

interface Estrutura {
  readonly forma: Forma
  readonly z: number
  readonly coluna: boolean
  readonly partes: Peca[]
}

function areaDaCaixa(b: Caixa): number {
  return (b[2] - b[0]) * (b[3] - b[1])
}

/** A estrutura em que a peça está: a mais alta que contém o meio dela (empate: a menor, a mais justa). */
function estruturaDaPeca(p: Peca, estruturas: readonly Estrutura[]): Estrutura | null {
  const b = p.forma.b
  return estruturaNoPonto((b[0] + b[2]) / 2 + p.dx, (b[1] + b[3]) / 2 + p.dy, estruturas)
}

/** As estruturas da 3/4 derivada: as sombras com altura e, no móvel de poste, o poste até a mais alta. */
function estruturasDaCena(cena: Cena, perfil: PerfilDoTresQuartos): Estrutura[] {
  const estruturas: Estrutura[] = []
  for (const s of cena.sombras) {
    if (!(s.z > 0)) continue
    estruturas.push({ forma: s.forma, z: s.z, coluna: s.solta !== true, partes: [] })
  }
  if (perfil.poste !== undefined && estruturas.length > 0) {
    const topo = Math.max(...estruturas.map((e) => e.z))
    estruturas.push({ forma: elipse(0, 0, perfil.poste, perfil.poste), z: topo, coluna: true, partes: [] })
  }
  return estruturas
}

/** As estruturas da mais alta para a mais baixa (empate: a menor, a mais justa): a primeira que contém o ponto é a dele. */
function daMaisAlta(estruturas: readonly Estrutura[]): Estrutura[] {
  return [...estruturas].sort((a, b) => b.z - a.z || areaDaCaixa(a.forma.b) - areaDaCaixa(b.forma.b))
}

/**
 * Quanto sobe na 3/4 o que a vista de cima desenha no ponto (x, y), em px do protótipo (29/11/2026: a boca do vapor):
 * a peça de cima que cobre o ponto sobe pela estrutura dela, como em `cenaEmTresQuartos`; fora das peças, a estrutura
 * mais alta que contém o ponto. Na 3/4 própria ou em pé nada sobe. A peça que só a 3/4 vê (a porta do armário de
 * evidências, de frente) fica de fora: de cima ela não está no ponto, e a subida dela é a do meio da porta, não a do teto.
 */
export function subidaDoPontoNaTresQuartos(cena: Cena, perfil: PerfilDoTresQuartos, x: number, y: number): number {
  if (perfil.propria === true || perfil.modo === 'em-pe') return 0
  const estruturas = daMaisAlta(estruturasDaCena(cena, perfil))
  let naBoca: Peca | undefined
  for (let i = cena.partes.length - 1; i >= 0 && naBoca === undefined; i -= 1) {
    const p = cena.partes[i]
    if (p.soNaTresQuartos !== true && p.forma.d(x - p.dx, y - p.dy) <= 0) naBoca = p
  }
  const e = naBoca === undefined ? estruturaNoPonto(x, y, estruturas) : estruturaDaPeca(naBoca, estruturas)
  return e === null ? (perfil.alturaSolta ?? 0) : e.z
}

/** A mais alta que contém o ponto; `estruturas` vem de `daMaisAlta`. */
function estruturaNoPonto(cx: number, cy: number, estruturas: readonly Estrutura[]): Estrutura | null {
  for (const e of estruturas) if (!(e.forma.d(cx, cy) > 0)) return e
  return null
}

/** O material da maior peça. */
function materialDaMaior(partes: readonly Peca[]): MaterialDaPeca {
  let maior = partes[0]
  for (const p of partes) if (areaDaCaixa(p.forma.b) > areaDaCaixa(maior.forma.b)) maior = p
  return maior.mat
}

/** A forma `f` subida `d` px na tela (a sombra da mesa posta, no tampo). */
function subida(f: Forma, d: number): Forma {
  return { b: [f.b[0], f.b[1] - d, f.b[2], f.b[3] - d], d: (x, y) => f.d(x, y + d) }
}

/** Forma redonda (o canto da caixa fica fora dela): o veio da frente corre de pé, como as aduelas do barril. */
function ehRedonda(f: Forma): boolean {
  const b = f.b
  const lado = Math.min(b[2] - b[0], b[3] - b[1])
  return f.d(b[0] + lado * 0.08, b[1] + lado * 0.08) > 0
}

/** A sombra de baixo do móvel em pé: um borrão achatado logo debaixo da base. */
function sombraDeBaixoDoEmPe(cena: Cena, forca: number): Sombra | null {
  let x0 = Infinity
  let x1 = -Infinity
  let base = -Infinity
  for (const p of cena.partes) {
    if (p.alfa < 0.5) continue
    x0 = Math.min(x0, p.forma.b[0] + p.dx)
    x1 = Math.max(x1, p.forma.b[2] + p.dx)
    base = Math.max(base, p.forma.b[3] + p.dy)
  }
  if (!Number.isFinite(base)) return null
  const rx = ((x1 - x0) / 2) * 0.92
  return { forma: elipse((x0 + x1) / 2, base - 0.6, rx, Math.max(1.6, 0.05 * G)), z: 0, suave: 1.6, forca }
}

/**
 * A cena na vista 3/4. `peca` = a fábrica de peças com a semente do móvel
 * (a frente ganha veio próprio, sempre o mesmo para o mesmo desenho).
 */
export function cenaEmTresQuartos(cena: Cena, perfil: PerfilDoTresQuartos, peca: CriarPeca): Cena {
  if (perfil.propria === true) return cena
  if (perfil.modo === 'em-pe') {
    const sombra = sombraDeBaixoDoEmPe(cena, perfil.forcaDaSombraDeBaixo ?? FORCA_DA_SOMBRA_DE_BAIXO)
    return sombra === null ? cena : { ...cena, sombras: [...cena.sombras, sombra] }
  }
  const estruturas = estruturasDaCena(cena, perfil)
  const porAltura = daMaisAlta(estruturas)
  const soltas: Peca[] = []
  const alturaSolta = perfil.alturaSolta ?? 0
  for (const p of cena.partes) {
    const e = estruturaDaPeca(p, porAltura)
    if (e === null) soltas.push({ ...p, dy: p.dy - alturaSolta })
    else e.partes.push({ ...p, dy: p.dy - e.z })
  }
  // Do norte para o sul pela base da estrutura; na mesma base, a mais baixa antes (a cabeceira alta por cima do colchão).
  const ordem = estruturas
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.forma.b[3] - b.e.forma.b[3] || a.e.z - b.e.z || a.i - b.i)
    .map(({ e }) => e)
  const partes: Peca[] = [...soltas]
  const sombras: Sombra[] = perfil.sombrasSobem === true ? cena.sombras.map((s) => ({ ...s, forma: subida(s.forma, alturaSolta) })) : [...cena.sombras]
  // A frente é do material da maior peça da estrutura; sem peça, do da maior do móvel, achado uma vez só: a cidade que anda tem 4,6 mil estruturas.
  const daObra = cena.partes.filter((p) => p.decalque !== true)
  const doMovel = estruturas.length > 0 ? materialDaMaior(daObra.length > 0 ? daObra : cena.partes) : undefined
  ordem.forEach((e, i) => {
    const mat = e.partes.length > 0 || doMovel === undefined ? materialDaMaior(e.partes) : doMovel
    const veio = { eixo: ehRedonda(e.forma) ? QUARTO : 0, tom: TOM_DA_FRENTE, bisel: 0.8, contorno: 0.2, semente: 900 + i }
    if (e.coluna) {
      partes.push(peca(varrer(e.forma, e.z), e.partes.length > 0 ? mat : perfil.poste !== undefined ? PREGO : mat, veio))
      sombras.push(contato(e.forma, FORCA_DA_SOMBRA_DE_BAIXO))
    } else {
      const espessura = Math.min(perfil.espessura ?? ESPESSURA_DO_TAMPO, e.z)
      partes.push(peca(varrer(e.forma, espessura), mat, { ...veio, dy: -(e.z - espessura) }))
      // Beirada que desce até o chão (a sebe) apoia como coluna.
      if (espessura >= e.z) sombras.push(contato(e.forma, FORCA_DA_SOMBRA_DE_BAIXO))
    }
    partes.push(...e.partes)
  })
  return { ...cena, partes, sombras }
}
