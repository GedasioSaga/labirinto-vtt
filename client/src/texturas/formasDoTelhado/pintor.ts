/**
 * O PINTOR DO TELHADO DE FORMA (30/12/2026): do que `regras/telhado/montar.ts` responde em cada ponto aos pixels. Ele mora ao
 * lado do pintor de fábrica (`texturas/telhado.ts`) e não no lugar dele: a sala que nunca mexeu na forma não passa por aqui,
 * e sai igual byte a byte.
 *
 * Mesmo contrato do outro (`PinturaDoTelhado`): a imagem já existe vazia e cada chamada pinta mais linhas, com os mesmos bytes
 * de uma vez ou em fatias. Puro, sem canvas e sem `Math.random`.
 *
 * A luz é a do mapa, de cima à esquerda. A face virada para ela clareia, e quanto mais em pé, mais: é a inclinação que se lê.
 * Perto de emenda o pixel é a média de quatro pontos, para a linha sair sem serrilha.
 */
import type { PontoDoTelhado } from '../../lib/telhado/aguas'
import { corDoTetoOuPadrao, type ModeloDoTeto } from '../../lib/telhado/paletas'
import { LUZ_X, LUZ_Y, novaAmostraDoTelhado } from '../../regras/telhado/amostra'
import { materialDaForma } from '../../regras/telhado/catalogo'
import { enfeitesDoTelhado, type EnfeitesNoTelhado } from '../../regras/telhado/enfeites'
import { montarTelhado, TESTEIRA_PX, type TelhadoMontado } from '../../regras/telhado/montar'
import type { TelhadoDaSala } from '../../types/mapa/telhados'
import { PALETA_MEIO_TERMO } from '../meioTermo/paleta'
import { pintarChamineNaLinha } from '../meioTermo/chamine'
import { fbm, misturar, passoSuave, rgb, type Rgb } from '../ruido'
import { escalaDoTelhado, type ImagemDoTelhado, type PinturaDoTelhado } from '../telhado'
import { BRILHO_DA_AGUA_DO_METAL, SAIDA_DO_MATERIAL, S_PARA_O_NEUTRO } from '../telhadoMateriais'
import { ALCANCE_DA_EMENDA_PX, luzDaEmenda, luzDasContas } from './emendas'
import { alcanceDosEnfeites, pintarEnfeitesNaLinha } from './enfeites'
import { canteiroNoPonto, franjaNaBeira, graoNoPonto, materialNaFace, type NoCanteiro } from './materiais'

const FORCA_DA_LUZ_NA_FACE = 0.15
const LUZ_SOMADA = 24
const TAN_DE_FABRICA = Math.tan(Math.PI / 6)
/** Quanto a inclinação pode apagar ou acender a diferença entre as águas. */
const CONTRASTE = { menor: 0.3, maior: 2.2 }
/** A ponta escura do beiral, em px do mapa. */
const PONTA_ESCURA_PX = 2.2
const CALHA_PX = 3.4

const LINHO = rgb(PALETA_MEIO_TERMO.linho.base)
const REBOCO = rgb(PALETA_MEIO_TERMO.reboco.base)
const PEDRA = rgb(PALETA_MEIO_TERMO.pedra.base)
const FERRO = rgb(PALETA_MEIO_TERMO.ferro.base)
const GRAMA = rgb(PALETA_MEIO_TERMO.telhaVerde.base)
/** O verde da moita, puxado para o da grama: sozinho ele fica azulado e salta do resto do mapa. */
const FOLHA = misturar(rgb(PALETA_MEIO_TERMO.folhaEscura.base), GRAMA, 0.4)
const FLORES: readonly Rgb[] = [rgb(PALETA_MEIO_TERMO.rosa.base), rgb(PALETA_MEIO_TERMO.amarelo.base), rgb(PALETA_MEIO_TERMO.branco.base)]
/** O vidro de dia: azul-acinzentado, com o céu mais claro numa ponta. */
export const VIDRO: Rgb = [108, 137, 146]
export const VIDRO_CLARO: Rgb = [168, 192, 196]

/** A neve do telhado: a mesma da peça nevada, e o azul da sombra dela. */
const NEVE = rgb('#dce5ec')
const NEVE_SOMBRA = rgb('#a9b9c9')
/** O lado do ladrilho do ruído dela, em px do mapa, e quantas ondas largas cabem nele. */
const NEVE_NO_LADRILHO_PX = 1600
const NEVE_ONDAS = 11
const NEVE_NO_RINCAO_PX = 26
/** A que distância se compara a altura do monte, para a luz de cima à esquerda. */
const NEVE_RELEVO_PX = 9

/** O que o pintor precisa saber além da sala: a escolha do mestre e se há chaminé (que tem campo próprio). */
export interface EscolhaParaPintar {
  readonly telhado: TelhadoDaSala
  readonly chamine: boolean
}

function vazia(escala: number): PinturaDoTelhado {
  const imagem: ImagemDoTelhado = { largura: 0, altura: 0, origemX: 0, origemY: 0, escala: escalaDoTelhado(1, 1, escala), pixels: new Uint8ClampedArray(0) }
  return { imagem, pintarLinhas: () => true }
}

/** A cor de cada ponto do telhado, somada em `soma` (vermelho, verde, azul, quanto cobre). */
function corDoPonto(t: TelhadoMontado, escolha: TelhadoDaSala, modelo: ModeloDoTeto, base: Rgb, k: number, soma: Float64Array): (x: number, y: number) => number {
  const a = novaAmostraDoTelhado()
  const canteiro: NoCanteiro = { luz: 0, folha: 0, flor: 0, sorteio: 0 }
  const inclinado = materialNaFace(modelo, false)
  const noPiso = materialNaFace(modelo, true)
  const brilho = modelo === 'metal' ? BRILHO_DA_AGUA_DO_METAL : 1
  // No alto da abóbada a chapa está deitada e os dois lados têm a mesma luz: um mínimo de contraste marcaria uma cumeeira que não há.
  const menorContraste = t.forma === 'berco' ? 0 : CONTRASTE.menor
  const palha = modelo === 'palha'
  const neutro = (base[0] + base[1] + base[2]) / 3
  const tabua = misturar(base, LINHO, 0.62)
  const parede = misturar(REBOCO, base, 0.2)
  const mureta = misturar(base, PEDRA, 0.55)
  const { cos, sen } = t.planta
  const comContas = escolha.cumeeiraEnfeitada === true
  const comCalha = escolha.calha === true && t.forma !== 'terraco' && t.forma !== 'jardim'
  // A luz nos eixos da laje, para a moita do canteiro.
  const luzU = LUZ_X * cos + LUZ_Y * sen
  const luzV = LUZ_Y * cos - LUZ_X * sen

  const neve = (escolha.neve ?? 0) / 100
  /** O que `comNeve` devolve: um só, reusado a cada ponto. */
  const nevado: { cor: Rgb; luz: number } = { cor: base, luz: 0 }

  /** Meio telhado, em px do mapa: até onde a neve teria de subir para o cobrir. */
  const meio = Math.min(t.caixa.x1 - t.caixa.x0, t.caixa.y1 - t.caixa.y0) / 2
  /** Quanto ela já subiu, na mesma régua do ruído: no fim da régua não sobra telha à vista. */
  const subiu = neve * 1.5 + neve ** 3 * 0.12 - 0.04

  /**
   * A NEVE no ponto: escorrega e junta na beira e no rincão, e o meio, com o calor de dentro e o vento da cumeeira, é o último que ela cobre. Com 100%
   * não sobra telha à vista. A resposta fica em `nevado`.
   */
  const comNeve = (cor: Rgb, luz: number, x: number, y: number): void => {
    nevado.cor = cor
    nevado.luz = luz
    if (neve === 0) return
    const mancha = fbm(x / NEVE_NO_LADRILHO_PX, y / NEVE_NO_LADRILHO_PX, NEVE_ONDAS, 4, 8800)
    const naEmenda = a.emenda === 'rincao' ? passoSuave(NEVE_NO_RINCAO_PX, 0, a.ate) * 0.2 : a.emenda === 'espigao' || a.emenda === 'cumeeira' ? -passoSuave(9, 0, a.ate) * 0.14 : 0
    const altura = subiu - Math.min(1, a.ponta / meio) * 0.85 + (mancha - 0.5) * 1.1 + naEmenda
    const cobre = passoSuave(0, 0.05, altura)
    if (cobre <= 0) {
      nevado.luz = luz - 0.14 * passoSuave(-0.05, 0, altura)
      return
    }
    // A borda do monte é azul do lado que desce; o miolo é claro, com a cova macia do próprio ruído.
    const doMonte = mancha - fbm((x - NEVE_RELEVO_PX) / NEVE_NO_LADRILHO_PX, (y - NEVE_RELEVO_PX) / NEVE_NO_LADRILHO_PX, NEVE_ONDAS, 4, 8800)
    const naSombra = passoSuave(0.09, 0.01, altura) * 0.45 + passoSuave(0.015, -0.07, doMonte) * 0.7
    nevado.cor = misturar(cor, misturar(NEVE, NEVE_SOMBRA, Math.min(1, naSombra)), cobre)
    // Clara demais ela vira papel branco: a luz da água e o risco da telha quase somem embaixo.
    nevado.luz = luz + (Math.max(-0.2, Math.min(0.05, luz * 0.36)) - luz) * cobre
  }

  const por = (cor: Rgb, luz: number, cobre: number): void => {
    const s = LUZ_SOMADA * luz
    soma[0] += (cor[0] * (1 + luz) + s) * cobre
    soma[1] += (cor[1] * (1 + luz) + s) * cobre
    soma[2] += (cor[2] * (1 + luz) + s) * cobre
    soma[3] += cobre
  }

  /** Devolve os px até a linha mais perto que pede suavizar. */
  return (x, y) => {
    if (!t.amostrar(x, y, a)) return 0.5
    let ponta = a.ponta
    if (palha && a.tipo === 'agua' && ponta < 5) ponta -= franjaNaBeira(a.u)
    const cobre = Math.min(1, ponta * k + 0.5)
    if (cobre <= 0) return 0
    const grao = graoNoPonto(x, y)
    const emenda = luzDaEmenda(a)
    switch (a.tipo) {
      case 'empena':
        // A parede da ponta, na sombra da tábua que a fecha.
        por(parede, emenda - 0.06 + grao, cobre)
        return Math.min(a.ate, a.ponta)
      case 'vidro': {
        const faixa = 0.5 + 0.5 * Math.sin(a.u * 0.05 + 0.6)
        const caixilho = Math.abs(((a.u % 13) + 13) % 13 - 6.5) > 5.7
        por(caixilho ? FERRO : misturar(VIDRO, VIDRO_CLARO, faixa * 0.6), emenda + grao, cobre)
        return a.ate
      }
      case 'parapeito': {
        const naLuz = a.dx * LUZ_X + a.dy * LUZ_Y
        // A capa da mureta: a beira do lado da luz clareia, a outra escurece, e uma junta a cada 22 px.
        const v = a.v
        const dentro = Math.max(0, 1 - Math.abs(v - 1.2) / 1.6) * naLuz * 0.2
        const junta = Math.abs(((a.u % 22) + 22) % 22 - 11) < 0.5 ? -0.16 : 0
        comNeve(mureta, 0.08 + dentro + junta + (v < 1 ? -0.16 : 0) + grao, x, y)
        por(nevado.cor, nevado.luz, cobre)
        return 0.9
      }
      case 'verde': {
        canteiroNoPonto(a.u, a.v, luzU, luzV, canteiro)
        const cor = canteiro.flor > 0 ? FLORES[Math.floor(canteiro.sorteio * 97) % FLORES.length] : canteiro.folha > 0 ? FOLHA : GRAMA
        por(cor, canteiro.luz + a.luzExtra + grao, cobre)
        return 0.5
      }
      case 'laje': {
        const luz = noPiso(a.v, a.u, luzU) + 0.06 + a.luzExtra + grao
        const lavado = SAIDA_DO_MATERIAL[S_PARA_O_NEUTRO]
        comNeve(lavado > 0 ? misturar(base, [neutro, neutro, neutro], lavado) : base, luz, x, y)
        por(nevado.cor, nevado.luz, cobre)
        return 9
      }
      case 'agua': {
        if (a.testeira < TESTEIRA_PX) {
          // A tábua que fecha a empena: clara, com um fio de sombra de cada lado.
          const beira = Math.min(a.testeira, TESTEIRA_PX - a.testeira)
          por(tabua, (a.testeira < 0.7 ? -0.2 : beira < 0.5 ? -0.12 : 0.08) + grao, cobre)
          return beira
        }
        const contraste = Math.min(CONTRASTE.maior, Math.max(menorContraste, a.tan / TAN_DE_FABRICA))
        const naLuz = a.dx * LUZ_X + a.dy * LUZ_Y
        const aoLongo = a.dx * LUZ_Y - a.dy * LUZ_X
        const contas = comContas ? luzDasContas(a) : 0
        let luz = naLuz * FORCA_DA_LUZ_NA_FACE * brilho * contraste + inclinado(a.v, a.u, aoLongo)
        const lavado = SAIDA_DO_MATERIAL[S_PARA_O_NEUTRO]
        luz += (contas !== 0 ? contas : emenda) + a.luzExtra + grao
        if (comCalha && ponta < CALHA_PX) {
          // A calha de ferro na beira: o fundo escuro entre dois fios claros.
          por(FERRO, (Math.abs(ponta - CALHA_PX / 2) < 0.8 ? -0.28 : 0.14) + grao, cobre)
          return Math.abs(ponta - CALHA_PX)
        }
        if (ponta < PONTA_ESCURA_PX) luz -= 0.3 * (1 - passoSuave(0, PONTA_ESCURA_PX, ponta))
        if (palha && luz > 0) {
          // O claro da palha vai para o neutro (ponta queimada de sol), como no telhado de fábrica.
          const d = luz * (neutro + LUZ_SOMADA)
          comNeve([base[0] + d, base[1] + d, base[2] + d], 0, x, y)
          por(nevado.cor, nevado.luz, cobre)
        } else {
          comNeve(lavado > 0 ? misturar(base, [neutro, neutro, neutro], lavado) : base, luz, x, y)
          por(nevado.cor, nevado.luz, cobre)
        }
        // Longe de emenda, e no meio da tábua da ponta, um ponto basta.
        return Math.min(a.ate < ALCANCE_DA_EMENDA_PX ? a.ate : 9, a.testeira - TESTEIRA_PX < 0.5 ? 0 : 9)
      }
    }
  }
}

/** O telhado de forma sendo pintado: `escala` pixels por px do mapa, `grade` px do mapa por casa, `giro` graus da sala. */
export function comecarTelhadoDeForma(pontos: readonly PontoDoTelhado[], escolha: EscolhaParaPintar, modelo: ModeloDoTeto, corHex: string, escala: number, grade: number, giro: number): PinturaDoTelhado {
  const t = montarTelhado(pontos, escolha.telhado, grade, giro)
  if (t === null) return vazia(escala)
  const material = materialDaForma(t.forma, modelo)
  const base = rgb(corDoTetoOuPadrao(material, corHex))
  const enfeites: EnfeitesNoTelhado = enfeitesDoTelhado(t, escolha.telhado, escolha.chamine)
  const caixa = alcanceDosEnfeites(t.caixa, enfeites)
  const origemX = Math.floor(caixa.x0 - 1)
  const origemY = Math.floor(caixa.y0 - 1)
  const larguraMundo = Math.ceil(caixa.x1 + 1) - origemX
  const alturaMundo = Math.ceil(caixa.y1 + 1) - origemY
  const k = escalaDoTelhado(larguraMundo, alturaMundo, escala)
  const largura = Math.ceil(larguraMundo * k)
  const altura = Math.ceil(alturaMundo * k)
  const pixels = new Uint8ClampedArray(largura * altura * 4)
  const imagem: ImagemDoTelhado = { largura, altura, origemX, origemY, escala: k, pixels }
  const passo = 1 / k
  const soma = new Float64Array(4)
  const cor = corDoPonto(t, escolha.telhado, material, base, k, soma)
  const quarto = passo / 4
  const alcance = t.caixa

  function pintarLinha(py: number): void {
    const y = origemY + (py + 0.5) * passo
    if (y < alcance.y0 - 1 || y > alcance.y1 + 1) return
    const px0 = Math.max(0, Math.floor((alcance.x0 - 1 - origemX) * k))
    const px1 = Math.min(largura - 1, Math.ceil((alcance.x1 + 1 - origemX) * k))
    for (let px = px0; px <= px1; px += 1) {
      const x = origemX + (px + 0.5) * passo
      soma.fill(0)
      const ateALinha = cor(x, y)
      let amostras = 1
      if (ateALinha < 0.75 * passo && soma[3] > 0) {
        // Na linha entre duas faces o pixel é a média dos quatro cantos dele.
        soma.fill(0)
        cor(x - quarto, y - quarto)
        cor(x + quarto, y - quarto)
        cor(x - quarto, y + quarto)
        cor(x + quarto, y + quarto)
        amostras = 4
      }
      const cobre = soma[3]
      if (cobre <= 0) continue
      const o = (py * largura + px) * 4
      pixels[o] = soma[0] / cobre
      pixels[o + 1] = soma[1] / cobre
      pixels[o + 2] = soma[2] / cobre
      pixels[o + 3] = (cobre / amostras) * 255
    }
  }

  let linha = 0
  return {
    imagem,
    pintarLinhas(quantas) {
      const ate = Math.min(altura, linha + Math.max(1, quantas))
      for (; linha < ate; linha += 1) {
        pintarLinha(linha)
        pintarEnfeitesNaLinha(imagem, linha, enfeites, material, base)
        for (const c of enfeites.chamines) pintarChamineNaLinha(pixels, largura, origemX, origemY, k, linha, c)
      }
      return linha >= altura
    },
  }
}
