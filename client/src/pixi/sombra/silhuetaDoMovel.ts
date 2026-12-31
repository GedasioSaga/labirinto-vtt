/**
 * A SILHUETA DO MÓVEL VISTA DE CIMA (22/12/2026, itens 1 e 2): os contornos do que o desenho do Meio-Termo ocupa, tirados
 * das peças dele (`montarCena`). A mesa redonda tem pé redondo, a cadeira tem o recorte dela, e o vão do meio é buraco.
 * O brilho, o halo e a sombra pintados em volta dele não tapam o chão: ficam fora.
 * O móvel de imagem (o PNG do estúdio) tem a silhueta da própria imagem.
 *
 * Este módulo puxa o motor dos móveis: entra SÓ por `import()` (`pecasDaSombra.ts`), como o raster deles. Quem chama
 * antes de ele chegar usa a caixa ou a elipse do móvel.
 *
 * A MANCHA (`manchaDoMovel`, 25/12/2026): os mesmos contornos com a cor média do desenho. É o que se vê no lugar do móvel
 * enquanto a imagem dele é pintada (`drawPropSilhouettes.ts`).
 */
import type { Prop, RegionPoint } from '../../types/map'
import { contornoSimplificado } from '../../lib/abismo'
import { marchingSquares } from '../../lib/floorContour'
import { ehMovelDeImagem, type TipoDeImagem } from '../../lib/mobilia/moveisDeImagem'
import { FICHAS_DAS_PECAS_NOVAS } from '../../lib/mobilia/pecasNovas'
import { chaveDoMovel, giroDaImagem, textoDaChave, type MovelParaImagem } from '../moveis/chaveDoMovel'
import { assinarMoveisDesenhados } from '../../texturas/desenhado/moveis'
import { montarCena, preparoDaCena } from '../../texturas/meioTermo/moveis'
import { G } from '../../texturas/meioTermo/moveis/contexto'
import type { Peca } from '../../texturas/meioTermo/moveis/doMotor/tipos'
import { pedirImagemDoMovel } from '../../texturas/moveisDeImagem/carregador'
import { PX_POR_CASA_DO_ESTUDIO } from '../../texturas/moveisDeImagem/planejar'
import type { Contornos } from './pinturaDoBloco'

/** Mais ralo que isto (o vapor, o brilho, o vidro, a sombra pintada) não tapa o chão. */
const ALFA_QUE_TAPA = 0.6
/** O passo da medida, em px do desenho (56 por casa): a peça pequena pede mais pontos, a grande se contenta com menos. */
const PASSO_MIUDO = 1.75
const PONTOS_NO_LADO_MAIOR = 96
/** Quanto o contorno pode fugir do desenho, em px dele: 1/50 de casa. */
const TOLERANCIA = 1.1
/** Ilhota menor que isto (px ao quadrado) é parafuso, e não pé. */
const AREA_MINIMA = 9
/** A imagem pode passar da pegada (as lajes em volta da lareira são piso): o pé fica nela, com esta folga. */
const FOLGA_DA_PEGADA = 1.1
/** O tanto de silhuetas guardadas; passou, solta a que ninguém pede há mais tempo. */
const TETO_DE_SILHUETAS = 600

/** Um móvel no mapa: o que a chave do desenho lê e onde ele está. */
type MovelNoMapa = MovelParaImagem & Pick<Prop, 'x' | 'y'>

interface Silhueta {
  /** Em frações da pegada do objeto, do meio dele (-0,5 a 0,5), já com o quarto de volta pintado. */
  readonly contornos: Contornos
  /** A cor média do desenho, 0xRRGGBB. */
  readonly cor: number
}

const guardadas = new Map<string, Silhueta | null>()

/** A cor média é lida nesta grade de pontos sobre a pegada: chega para o tom, e custa pouco perto dos contornos. */
const PONTOS_DA_COR = 9

const corDe = (r: number, g: number, b: number): number => {
  const canal = (v: number): number => Math.max(0, Math.min(255, Math.round(v)))
  return (canal(r) << 16) | (canal(g) << 8) | canal(b)
}

const area = (anel: readonly RegionPoint[]): number => Math.abs(areaComSinal(anel))

/** O sinal é o sentido do anel: o de fora gira para um lado, o vão de dentro para o outro. */
function areaComSinal(anel: readonly RegionPoint[]): number {
  let soma = 0
  let a = anel[anel.length - 1]
  for (const b of anel) {
    soma += a.x * b.y - b.x * a.y
    a = b
  }
  return soma / 2
}

/** O que a textura da peça escreve: [r, g, b, luz, emissão, alfa, pontilhado] (`motor.ts`). */
const SAIDA = new Float32Array(7)
const ALFA = 5
const VOLTA_INTEIRA = Math.PI * 2

/**
 * Quanto a peça tapa em cada ponto dela, de 0 a 1: o alfa dela vezes o que a textura diz ali. É na textura que mora o halo
 * (o do lampião tem 5 vezes a largura dele e 10% de força), e a peça inteira diz alfa 1. As contas de `u` e `v` são as de
 * `pintarParte`, em `motor.ts`. `null` = a peça é lisa, e tapa por igual.
 */
function opacidadeDa(p: Peca): ((x: number, y: number) => number) | null {
  const ler = leitorDa(p)
  return ler === null ? null : (x, y) => p.alfa * ler(x, y)[ALFA]
}

/** O que a textura da peça escreve em cada ponto dela (`SAIDA`). `null` = a peça é lisa. */
function leitorDa(p: Peca): ((x: number, y: number) => Float32Array) | null {
  const { tex, polar, arco } = p
  if (tex === null) return null
  const cos = Math.cos(p.eixo)
  const sen = Math.sin(p.eixo)
  return (x, y) => {
    let u = x * cos + y * sen
    let v = y * cos - x * sen
    if (polar !== undefined) {
      u = Math.hypot(x - polar.cx, y - polar.cy)
      v = Math.atan2(y - polar.cy, x - polar.cx) * polar.r
    } else if (arco !== undefined) {
      const volta = Math.atan2(y - arco.cy, x - arco.cx) - arco.a0
      u = (volta - Math.round(volta / VOLTA_INTEIRA) * VOLTA_INTEIRA) * arco.r
      v = Math.hypot(x - arco.cx, y - arco.cy) - arco.r
    }
    SAIDA.set(p.base)
    SAIDA[3] = p.luz
    SAIDA[4] = 0
    SAIDA[ALFA] = 1
    SAIDA[6] = 0
    tex(u + p.su, v + p.sv, x, y, p, SAIDA, 1)
    return SAIDA
  }
}

/** A cor média do que se vê do desenho: em cada ponto, as peças uma por cima da outra, sem a luz do chanfro. */
function corMediaDasPecas(partes: readonly Peca[], w: number, h: number): number {
  const pecas = partes.map((peca) => ({ peca, ler: leitorDa(peca) }))
  let r = 0
  let g = 0
  let b = 0
  let peso = 0
  for (let j = 0; j < PONTOS_DA_COR; j += 1) {
    for (let i = 0; i < PONTOS_DA_COR; i += 1) {
      const x = ((i + 0.5) / PONTOS_DA_COR - 0.5) * w
      const y = ((j + 0.5) / PONTOS_DA_COR - 0.5) * h
      let pr = 0
      let pg = 0
      let pb = 0
      let tapa = 0
      for (const { peca, ler } of pecas) {
        const dx = x - peca.dx
        const dy = y - peca.dy
        if (peca.forma.d(dx, dy) > 0) continue
        const lido = ler === null ? null : ler(dx, dy)
        const alfa = Math.min(1, peca.alfa * (lido === null ? 1 : lido[ALFA]))
        const luz = 1 + (lido === null ? peca.luz : lido[3])
        pr += ((lido === null ? peca.base[0] : lido[0]) * luz - pr) * alfa
        pg += ((lido === null ? peca.base[1] : lido[1]) * luz - pg) * alfa
        pb += ((lido === null ? peca.base[2] : lido[2]) * luz - pb) * alfa
        tapa += (1 - tapa) * alfa
      }
      // O ponto ralo (só a sombra ou o brilho em volta) não é a cor do móvel.
      if (tapa < ALFA_QUE_TAPA) continue
      r += pr
      g += pg
      b += pb
      peso += 1
    }
  }
  if (peso > 0) return corDe(r / peso, g / peso, b / peso)
  const maior = partes.find((p) => p.alfa >= ALFA_QUE_TAPA) ?? partes[0]
  return corDe(maior.base[0], maior.base[1], maior.base[2])
}

/**
 * A opacidade é lida num ponto a cada 2 por 2, e só onde esse já é ralo se lê cada um: a maioria das texturas é cheia, e ler
 * tudo dobrava o tempo das silhuetas ao abrir o mapa.
 */
const LADO_DA_CELULA = 2
const NAO_LIDA = -1

function contornosDasPecas(partes: readonly Peca[]): Contornos {
  const tapam = partes.filter((p) => p.alfa >= ALFA_QUE_TAPA)
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const { forma, dx, dy } of tapam) {
    x0 = Math.min(x0, forma.b[0] + dx)
    y0 = Math.min(y0, forma.b[1] + dy)
    x1 = Math.max(x1, forma.b[2] + dx)
    y1 = Math.max(y1, forma.b[3] + dy)
  }
  if (!(x1 > x0) || !(y1 > y0)) return []
  const passo = Math.max(PASSO_MIUDO, Math.max(x1 - x0, y1 - y0) / PONTOS_NO_LADO_MAIOR)
  // Uma moldura de 2 pontos por fora: todo anel fecha.
  x0 -= 2 * passo
  y0 -= 2 * passo
  const colunas = Math.ceil((x1 - x0) / passo) + 3
  const linhas = Math.ceil((y1 - y0) / passo) + 3
  const valores = new Float32Array(colunas * linhas).fill(passo)
  for (const peca of tapam) {
    const { forma, dx, dy } = peca
    const de = Math.max(1, Math.floor((forma.b[0] + dx - x0) / passo) - 1)
    const ate = Math.min(colunas - 2, Math.ceil((forma.b[2] + dx - x0) / passo) + 1)
    const cima = Math.max(1, Math.floor((forma.b[1] + dy - y0) / passo) - 1)
    const baixo = Math.min(linhas - 2, Math.ceil((forma.b[3] + dy - y0) / passo) + 1)
    const opacidade = opacidadeDa(peca)
    const celulas = opacidade === null ? null : new Float32Array(Math.ceil(colunas / LADO_DA_CELULA))
    for (let j = cima; j <= baixo; j += 1) {
      if (j === cima || j % LADO_DA_CELULA === 0) celulas?.fill(NAO_LIDA)
      for (let i = de; i <= ate; i += 1) {
        const onde = j * colunas + i
        // Já bem dentro de outra peça: a conta desta não muda nada.
        if (valores[onde] <= -passo) continue
        const x = x0 + i * passo - dx
        const y = y0 + j * passo - dy
        let d = forma.d(x, y)
        if (d >= valores[onde]) continue
        let tapa = 1
        if (opacidade !== null && celulas !== null) {
          const celula = Math.floor(i / LADO_DA_CELULA)
          if (celulas[celula] === NAO_LIDA) celulas[celula] = opacidade(x, y)
          tapa = celulas[celula] >= ALFA_QUE_TAPA ? 1 : opacidade(x, y)
        }
        // Ralo ali: fora do pé, e tanto mais quanto mais ralo, para a beira do que some aos poucos sair lisa.
        if (tapa < ALFA_QUE_TAPA) d = Math.max(d, passo * (1 - tapa / ALFA_QUE_TAPA))
        if (d < valores[onde]) valores[onde] = d
      }
    }
  }
  return marchingSquares(valores, colunas, linhas, x0, y0, passo)
    .filter((anel) => anel.length >= 3 && area(anel) >= AREA_MINIMA)
    .map((anel) => contornoSimplificado(anel, TOLERANCIA))
    .filter((anel) => anel.length >= 3)
}

/** O PNG de um móvel chegou: quem tinha usado a caixa no lugar dele refaz. */
export const assinarImagens = assinarMoveisDesenhados

/** A silhueta do PNG do estúdio. */
function silhuetaDaImagem(tipo: TipoDeImagem): Silhueta | 'esperando' | null {
  const img = pedirImagemDoMovel(tipo)
  if (img === null || img === 'esperando') return img
  const { largura, altura } = FICHAS_DAS_PECAS_NOVAS[tipo].tamanho
  const w = largura * PX_POR_CASA_DO_ESTUDIO
  const h = altura * PX_POR_CASA_DO_ESTUDIO
  const passo = Math.max(2, Math.ceil(Math.max(img.w, img.h) / PONTOS_NO_LADO_MAIOR))
  const colunas = Math.ceil(img.w / passo) + 4
  const linhas = Math.ceil(img.h / passo) + 4
  const valores = new Float32Array(colunas * linhas).fill(255)
  let r = 0
  let g = 0
  let b = 0
  let peso = 0
  for (let j = 2; j < linhas - 2; j += 1) {
    for (let i = 2; i < colunas - 2; i += 1) {
      const x = Math.min(img.w - 1, (i - 2) * passo)
      const y = Math.min(img.h - 1, (j - 2) * passo)
      if (Math.abs(x - img.w / 2) > (w / 2) * FOLGA_DA_PEGADA || Math.abs(y - img.h / 2) > (h / 2) * FOLGA_DA_PEGADA) continue
      const onde = (y * img.w + x) * 4
      valores[j * colunas + i] = ALFA_QUE_TAPA * 255 - img.px[onde + 3]
      if (img.px[onde + 3] < ALFA_QUE_TAPA * 255) continue
      r += img.px[onde]
      g += img.px[onde + 1]
      b += img.px[onde + 2]
      peso += 1
    }
  }
  const contornos = marchingSquares(valores, colunas, linhas, -2 * passo - img.w / 2, -2 * passo - img.h / 2, passo)
    .filter((anel) => anel.length >= 3 && area(anel) >= AREA_MINIMA * passo)
    .map((anel) => contornoSimplificado(anel, TOLERANCIA * 2))
    .filter((anel) => anel.length >= 3)
  if (contornos.length === 0 || peso === 0) return null
  return { contornos: contornos.map((anel) => anel.map((p) => ({ x: p.x / w, y: p.y / h }))), cor: corDe(r / peso, g / peso, b / peso) }
}

/** A silhueta do desenho dele (guardada por desenho, não por objeto) e o giro que ela já traz. */
function silhuetaGuardada(prop: MovelParaImagem): { silhueta: Silhueta; giro: number } | 'esperando' | null {
  if (ehMovelDeImagem(prop.mobilia)) {
    const texto = `I|${prop.mobilia}`
    const pronta = guardadas.get(texto) ?? silhuetaDaImagem(prop.mobilia)
    if (pronta === null || pronta === 'esperando') return pronta
    guardadas.set(texto, pronta)
    return { silhueta: pronta, giro: 0 }
  }
  const chave = chaveDoMovel(prop, 1, 1)
  if (chave === null) return null
  const texto = textoDaChave(chave)
  let silhueta = guardadas.get(texto)
  if (silhueta === undefined) {
    const { casasW, casasH, giro } = chave.desenho
    if (preparoDaCena(chave.desenho) !== null) silhueta = null
    else {
      const { partes } = montarCena(chave.desenho)
      const contornos = contornosDasPecas(partes)
      // Quarto ímpar pintado: o x do desenho corre na altura do objeto.
      const deitado = ((giro ?? 0) / 90) % 2 === 1
      const w = (deitado ? casasH : casasW) * G
      const h = (deitado ? casasW : casasH) * G
      silhueta = contornos.length === 0 ? null : { contornos: contornos.map((anel) => anel.map((p) => ({ x: p.x / w, y: p.y / h }))), cor: corMediaDasPecas(partes, w, h) }
    }
  }
  guardadas.delete(texto)
  guardadas.set(texto, silhueta)
  if (guardadas.size > TETO_DE_SILHUETAS) {
    const maisVelha = guardadas.keys().next()
    if (maisVelha.done !== true) guardadas.delete(maisVelha.value)
  }
  return silhueta === null ? null : { silhueta, giro: giroDaImagem(prop) }
}

/**
 * Os contornos do móvel no mundo, em px, com o giro e o esticar do mestre. `'esperando'` = a imagem dele ainda chega;
 * `null` = o desenho não sai das peças (a montanha, o que ainda não tem textura): quem chama usa a caixa ou a elipse.
 */
export function silhuetaDoMovel(prop: MovelNoMapa): Contornos | 'esperando' | null {
  const achada = silhuetaGuardada(prop)
  return achada === null || achada === 'esperando' ? achada : noMundo(prop, achada.silhueta.contornos, achada.giro)
}

/** A silhueta dele sai sem montar o desenho, que é a conta cara? */
function saiNaHora(prop: MovelNoMapa): boolean {
  const chave = ehMovelDeImagem(prop.mobilia) ? null : chaveDoMovel(prop, 1, 1)
  return chave === null || guardadas.has(textoDaChave(chave))
}

/**
 * A silhueta no mundo com a cor média do desenho; `null` = ainda não dá para saber (a imagem do estúdio não chegou); `'depois'` = ela pede a conta, e
 * `cabe` disse que este quadro já está cheio.
 */
export function manchaDoMovel(prop: MovelNoMapa, cabe: () => boolean = () => true): { contornos: Contornos; cor: number } | 'depois' | null {
  if (!saiNaHora(prop) && !cabe()) return 'depois'
  let achada: ReturnType<typeof silhuetaGuardada>
  try {
    achada = silhuetaGuardada(prop)
  } catch {
    // Desenho com defeito: o raster o monta também, e é ele que registra o erro. Aqui fica a caixa.
    return null
  }
  if (achada === null || achada === 'esperando') return null
  const { contornos, cor } = achada.silhueta
  // Cheia: o anel que gira ao contrário do maior é o vão de dentro, e pintado por cima ficaria mais escuro.
  const maior = contornos.reduce((a, b) => (area(b) > area(a) ? b : a))
  const sentido = Math.sign(areaComSinal(maior))
  return { contornos: noMundo(prop, contornos.filter((anel) => Math.sign(areaComSinal(anel)) === sentido), achada.giro), cor }
}

/** Das frações da pegada para o mundo; `giroPintado` já está no desenho, então aqui só gira o resto. */
function noMundo(prop: MovelNoMapa, fracoes: Contornos, giroPintado: number): Contornos {
  const deitado = (giroPintado / 90) % 2 === 1
  const w = deitado ? prop.height : prop.width
  const h = deitado ? prop.width : prop.height
  const giro = (((prop.rotation ?? 0) - giroPintado) * Math.PI) / 180
  const cos = Math.cos(giro)
  const sen = Math.sin(giro)
  return fracoes.map((anel) =>
    anel.map((p) => {
      const x = p.x * w
      const y = p.y * h
      return { x: prop.x + x * cos - y * sen, y: prop.y + x * sen + y * cos }
    }),
  )
}
