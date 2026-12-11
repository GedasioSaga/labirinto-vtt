/**
 * MONTANHA de cima com volume (16/11/2026, leva E2 item 11 do mestre), em três tamanhos: a pequena (4 x 4 casas,
 * um cume), a média (6 x 6, dois cumes) e a grande (10 x 8, três cumes numa serra). Arte original no Meio-Termo.
 *
 * TERCEIRA versão (16/11/2026, noite). A segunda, vista no app, ainda não lia como montanha: a silhueta era uma
 * bolha com um bulbo (o morro solto da grande e o ombro da média), o cume tinha raios de leque (a serra lida em
 * ângulo em volta de cada cume), o pé soltava dedos (os braços do esqueleto passavam da massa), a rocha era cinza
 * chapado e escura a 47% e a neve parecia um respingo. Agora:
 *
 * - A FORMA vem primeiro (`distanciaAoPe`): o pé é um maciço compacto em volta da CRISTA principal, a união suave
 *   de cápsulas de largura variável ao longo dela, com a beira irregular pelo ruído e presa na caixa. Uma crista só
 *   por tamanho, sem cume solto: não sobra bulbo. O relevo nunca passa do pé (o `teto` sobe do pé com inclinação
 *   branda), então nenhuma crista vira dedo para fora.
 * - O RELEVO é um CAMPO DE ALTURA (grade de 1 px, cache por tamanho e giro): a crista principal, com os cumes e os
 *   colos, e os ESPORÕES que descem dela para os dois lados, alternados, cada um com os seus ramos. Cada pedaço é
 *   uma aresta de encosta côncava (íngreme no fio, mais branda embaixo); o relevo é o mais alto deles. As GROTAS
 *   ficam entre dois esporões e descem do alto para o pé; por cima, os sulcos miúdos (`erodir`) correm morro abaixo
 *   pela inclinação da forma grande e ramificam. Nada é lido em ângulo em volta do cume.
 * - A COR (`sombrear`): rocha cinza-parda quente (a pedra escolhida puxada para o barranco do Meio-Termo e
 *   clareada), a face virada para a luz do mapa clara e a do outro lado fria e mais escura, a grota funda e a aresta
 *   com fio de luz, nas duas escalas (a larga é a que se lê a 47%); o alto mais claro. O pé é cascalho e capim em
 *   manchas e o alfa cai nos últimos px do pé: a montanha some no chão, sem beira dura.
 * - A NEVE (opcional) cobre os cumes, segue a crista e desce pelas grotas altas (o côncavo segura neve, a aresta e a
 *   face a prumo a soltam), em beira irregular. Nunca uma mancha em volta de um ponto.
 * - A 3/4 é desenhada AQUI (o perfil `propria`, `tresQuartos.ts`): o relevo projetado (a tela é y - z), coluna por
 *   coluna, da frente para trás (`projetar`); a cor é a mesma conta. Um fio escuro separa a crista da frente do que
 *   fica atrás dela.
 *
 * No chão: a sombra do relevo inteiro para baixo à direita (a conta da luz de `SOMBRA_X`/`SOMBRA_Y`, uma varredura).
 *
 * TEMPO: montar o relevo da grande leva dezenas de ms. O raster não o monta de uma vez ao abrir o mapa: pede antes o
 * PREPARO (`prepararRelevo`, os mesmos passos com uma pausa a cada faixa de linhas), que anda nas fatias da fila
 * dele, e só depois monta a cena, já com o relevo guardado. O teste e a folha montam direto (`rodar`).
 *
 * GIRO: o relevo é montado NA TELA (a luz fica no lugar) e devolvido ao referencial do objeto (`desgirarCena`): o
 * giro da imagem (`girarCena`) o traz de volta como foi montado. Material: `pedra`. A neve e o capim são fixos.
 *
 * PEGADA SÓLIDA (para a colisão, `lib/obstaculosDeObjeto.ts`): a elipse de `RAIO_SOLIDO_DA_MONTANHA` da caixa.
 *
 * ONDE MORA CADA PARTE (Fase 3 da arrumação, 11/12/2026): a crista de cada tamanho, o pé e o esqueleto, o campo de
 * altura e a projeção da 3/4 em `daMontanha/`; aqui ficam o cache, o preparo, a cor e a cena.
 */
import { limitar01, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import { montanhaComNeve } from '../../../lib/mobilia/montanha'
import { PALETA_MEIO_TERMO } from '../paleta'
import type { ContextoDoMovel, MontarMovel, PrepararCena } from './contexto'
import { type Forma } from './formas'
import { ruido, type Cena, type Textura } from './motor'
import { desgirarCena, quartosDoGiro } from './pipaDeitada'
import { RELEVOS, type Relevo } from './daMontanha/relevos'
import { lerTerreno, LIDO, montarTerreno, naGrade, type Terreno } from './daMontanha/campoDeAltura'
import { projetar, yVisto, type Projecao } from './daMontanha/projecao'

/** A elipse que barra, em fração da caixa: o pé da encosta, sem a saia de cascalho que some no chão. */
export const RAIO_SOLIDO_DA_MONTANHA = 0.86

// ---------- o cache e o preparo ----------

/** Quantos relevos ficam guardados: as duas vistas, a neve e os níveis de um tamanho e giro leem o mesmo. */
const GUARDADOS_NO_MAXIMO = 4
const GUARDADOS = new Map<string, Terreno>()

function chaveDoRelevo(relevo: Relevo, w: number, h: number, q: number): string {
  return `${relevo.nome}|${w}|${h}|${q}`
}

function guardar(chave: string, t: Terreno): void {
  GUARDADOS.set(chave, t)
  if (GUARDADOS.size > GUARDADOS_NO_MAXIMO) GUARDADOS.delete(GUARDADOS.keys().next().value as string)
}

/** Roda os passos até o fim e devolve o que eles montam (o caminho de uma vez: o teste, a folha e o relevo frio sem preparo). */
function rodar<T>(passos: Generator<void, T, void>): T {
  let r = passos.next()
  while (r.done !== true) r = passos.next()
  return r.value
}

/**
 * O PREPARO do raster: monta (em passos) o relevo deste tamanho e giro e, na 3/4, a projeção, e guarda. Já guardado,
 * não faz nada. Roda antes de `montarCena`, que então só lê o cache.
 */
function* prepararRelevo(relevo: Relevo, w: number, h: number, q: number, tres: boolean): Generator<void, void, void> {
  const chave = chaveDoRelevo(relevo, w, h, q)
  let t = GUARDADOS.get(chave)
  if (t === undefined) {
    t = yield* montarTerreno(relevo, w, h, q)
    guardar(chave, t)
  }
  if (tres && t.tres === undefined) t.tres = yield* projetar(t)
}

function terrenoDe(relevo: Relevo, w: number, h: number, q: number): Terreno {
  const chave = chaveDoRelevo(relevo, w, h, q)
  const guardado = GUARDADOS.get(chave)
  if (guardado !== undefined) {
    // O mais usado vai para o fim (o primeiro do mapa é o que sai).
    GUARDADOS.delete(chave)
    GUARDADOS.set(chave, guardado)
    return guardado
  }
  const novo = rodar(montarTerreno(relevo, w, h, q))
  guardar(chave, novo)
  return novo
}

function projecaoDe(t: Terreno): Projecao {
  if (t.tres === undefined) t.tres = rodar(projetar(t))
  return t.tres
}

/** O preparo de um tamanho, como o raster o pede: `null` quando o relevo (e a projeção, na 3/4) já está guardado. */
function preparoDe(relevo: Relevo): PrepararCena {
  return (w, h, giro, vista) => {
    const q = quartosDoGiro(giro)
    const t = GUARDADOS.get(chaveDoRelevo(relevo, w, h, q))
    const tres = vista === 'tres-quartos'
    if (t !== undefined && (!tres || t.tres !== undefined)) return null
    return prepararRelevo(relevo, w, h, q, tres)
  }
}

// ---------- a cor ----------

/** A luz NA TELA: a do motor (`motor.ts`, de cima à esquerda, um pouco mais da esquerda). */
const LUZ_X = -0.62
const LUZ_Y = -0.48
/** A face virada para a luz clareia e a do outro lado escurece (luz somada), a encosta íngreme escurece um pouco, e o teto dos dois lados. */
const FORCA_DA_ENCOSTA = 0.58
const ESCURO_DO_INGREME = 0.16
const LUZ_MAIS_ESCURA = -0.4
const LUZ_MAIS_CLARA = 0.24
/** A grota escurece e a aresta ganha um fio de luz: na escala miúda e na larga (a que se lê a 47%). */
const ESCURO_DO_VALE = 0.1
const LUZ_DA_CRISTA = 0.06
const ESCURO_DO_VALE_LARGO = 0.12
const LUZ_DA_CRISTA_LARGA = 0.06
/** O alto fica mais claro (o ar entre o olho e o pé). */
const CLARO_DO_ALTO = 0.04
/** O grão da rocha (luz somada) e as manchas de tom, uma mais quente e outra mais fria, e o tamanho delas (1/px). */
const GRAO_DA_ROCHA = 0.035
const MANCHA_DA_ROCHA = 0.22
const ONDA_DA_MANCHA = 0.028
/** A face na sombra puxa para o frio (a luz do céu), no máximo isto. */
const FRIO_NA_SOMBRA = 0.32
/** O fio escuro da crista da frente na 3/4. */
const ESCURO_DO_FIO = 0.2

/** A SAIA do pé: até que altura (fração do cume mais alto), em que inclinação ela some e quanto toma da cor. */
const ALTURA_DA_SAIA = 0.12
const INCLINACAO_DA_SAIA = 1.05
const COR_DA_SAIA = 0.85
/** O alfa cai na saia, do pé até esta altura (fração do cume mais alto, nunca menos de 6 px): a montanha some no chão, sem beira, qualquer que seja o chão. */
const DESBOTA_DO_PE = 0.09
const DESBOTA_MINIMO = 6

/** A neve no sol e na sombra (azulada, contida). */
const NEVE_NO_SOL: Rgb = [0xe2, 0xe4, 0xe0]
const NEVE_NA_SOMBRA: Rgb = [0xa9, 0xb4, 0xc1]
/** A linha da neve (fração do cume mais alto) e o que a mexe: a grota segura, a face a prumo e a aresta soltam, a sombra guarda. */
const LINHA_DA_NEVE = 0.54
const NEVE_NO_CONCAVO = 0.18
const NEVE_NO_LARGO = 0.08
const NEVE_ESCORRE_DE = 1.7
const NEVE_ESCORRE_ATE = 2.5
const NEVE_NA_FACE_A_PRUMO = 0.16
const NEVE_NA_SOMBRA_GUARDA = 0.07
const RASGO_DA_NEVE = 0.055
/** A borda da neve (fração do cume mais alto, de cada lado): estreita, a neve tem beira. */
const BEIRA_DA_NEVE = 0.022
/** Na neve a luz da encosta fica mais branda. */
const LUZ_NA_NEVE = 0.4

/** Os tons fixos do Meio-Termo: o cinza-pardo da telha de madeira e um tico do barranco esquentam a rocha, a pedra clareia, o capim é a grama na sombra com musgo. */
const PARDO: Rgb = rgb(PALETA_MEIO_TERMO.telhaMadeira.base)
const BARRANCO: Rgb = rgb(PALETA_MEIO_TERMO.barranco.base)
const PEDRA_CLARA: Rgb = rgb(PALETA_MEIO_TERMO.pedra.base)
const CAPIM: Rgb = misturar(rgb(PALETA_MEIO_TERMO.grama.base), rgb(PALETA_MEIO_TERMO.musgo.base), 0.3)
const FRIO: Rgb = rgb(PALETA_MEIO_TERMO.telhaAzulClara.base)
/** Quanto a rocha puxa para o pardo, para o barranco (o quente) e para a pedra clara (não lê escura a 47%). */
const PARDO_DA_ROCHA = 0.45
const QUENTE_DA_ROCHA = 0.08
const CLARO_DA_ROCHA = 0.05
/** O escuro em que o pixel escuro demais é levantado (o piso de luz da pedra: cinza quente). */
const ESCURO_DA_PEDRA: Rgb = [0x45, 0x43, 0x40]

interface Clima {
  readonly neve: boolean
  readonly maisAlto: number
  readonly rocha: Rgb
  readonly quente: Rgb
  readonly fria: Rgb
  readonly alta: Rgb
  readonly cascalho: Rgb
  /** A altura (px) em que o alfa do pé chega a 1. */
  readonly desbota: number
}

function puxar(s: Float32Array, cor: Rgb, k: number): void {
  s[0] += (cor[0] - s[0]) * k
  s[1] += (cor[1] - s[1]) * k
  s[2] += (cor[2] - s[2]) * k
}

/**
 * A COR de um ponto (x, y) do relevo em `s` (a conta do pintor: cor, luz somada, emissão, alfa, pontilhado): a
 * rocha com as manchas e o grão, a luz pela encosta, a grota e a aresta nas duas escalas, o alto, a saia, o alfa do
 * pé e a neve.
 */
function sombrear(t: Terreno, clima: Clima, x: number, y: number, s: Float32Array): void {
  lerTerreno(t, x, y)
  const h = LIDO[0]
  const gx = LIDO[1]
  const gy = LIDO[2]
  const concavo = LIDO[3]
  const largo = LIDO[4]
  const relativa = h / clima.maisAlto
  // A rocha: o tom do alto (mais claro) e as manchas largas, uma mais quente e outra mais fria.
  s[0] = clima.rocha[0]
  s[1] = clima.rocha[1]
  s[2] = clima.rocha[2]
  puxar(s, clima.alta, passoSuave(0.3, 1, relativa) * 0.4)
  const mancha = ruido(x * ONDA_DA_MANCHA + 11, y * ONDA_DA_MANCHA + 3) * 2
  puxar(s, mancha > 0 ? clima.quente : clima.fria, Math.abs(mancha) * MANCHA_DA_ROCHA)
  // A luz da encosta: só a parte de lado da normal (a face de frente para a luz clareia, a de costas escurece, a de
  // lado fica), e a encosta íngreme um pouco mais escura.
  const inclinacao = Math.sqrt(gx * gx + gy * gy)
  const nz = 1 / Math.sqrt(inclinacao * inclinacao + 1)
  const sol = (-gx * LUZ_X - gy * LUZ_Y) * nz
  let luz = FORCA_DA_ENCOSTA * sol - ESCURO_DO_INGREME * (1 - nz)
  luz -= ESCURO_DO_VALE * passoSuave(0.15, 1.1, concavo)
  luz += LUZ_DA_CRISTA * passoSuave(0.15, 1.1, -concavo)
  luz -= ESCURO_DO_VALE_LARGO * passoSuave(0.1, 1, largo)
  luz += LUZ_DA_CRISTA_LARGA * passoSuave(0.1, 1, -largo)
  luz += CLARO_DO_ALTO * relativa
  luz += GRAO_DA_ROCHA * (ruido(x * 0.5 + 3, y * 0.5) + 0.6 * ruido(x * 1.3, y * 1.3 + 7))
  luz = luz < LUZ_MAIS_ESCURA ? LUZ_MAIS_ESCURA : luz > LUZ_MAIS_CLARA ? LUZ_MAIS_CLARA : luz
  // A face de costas para a luz puxa para o frio do céu: a sombra não é só o mesmo cinza mais escuro.
  if (sol < 0) puxar(s, FRIO, Math.min(1, -sol * 2.4) * FRIO_NA_SOMBRA)
  s[3] += luz
  // A saia do pé: cascalho e capim em manchas, onde o pé é baixo e não é a prumo; o alfa cai no fim dela.
  if (relativa < ALTURA_DA_SAIA) {
    const saia = (1 - passoSuave(ALTURA_DA_SAIA * 0.3, ALTURA_DA_SAIA, relativa)) * (1 - passoSuave(INCLINACAO_DA_SAIA * 0.55, INCLINACAO_DA_SAIA, inclinacao))
    if (saia > 0) {
      const capim = passoSuave(-0.08, 0.12, ruido(x * 0.045 + 5, y * 0.045) + 0.5 * ruido(x * 0.13, y * 0.13 + 9))
      const k = COR_DA_SAIA * saia
      puxar(s, clima.cascalho, k * (1 - capim))
      puxar(s, CAPIM, k * capim)
      s[3] -= luz * saia * 0.5
    }
  }
  s[5] *= passoSuave(0, clima.desbota, h)
  if (!clima.neve || relativa < LINHA_DA_NEVE - 0.35) return
  // A linha da neve: desce nas grotas, foge da aresta e da face a prumo, fica mais na sombra e se rasga no ruído.
  const rasgo = ruido(x * 0.06 + 3, y * 0.06 + 41) * 1.2 + ruido(x * 0.19 + 7, y * 0.19) * 0.6
  const prumo = passoSuave(NEVE_ESCORRE_DE, NEVE_ESCORRE_ATE, inclinacao)
  const excesso =
    relativa -
    LINHA_DA_NEVE +
    NEVE_NO_CONCAVO * Math.max(-0.6, Math.min(1.4, concavo)) +
    NEVE_NO_LARGO * Math.max(-1, Math.min(1, largo)) -
    NEVE_NA_FACE_A_PRUMO * prumo -
    NEVE_NA_SOMBRA_GUARDA * sol * 2 +
    RASGO_DA_NEVE * rasgo
  const neve = passoSuave(-BEIRA_DA_NEVE, BEIRA_DA_NEVE, excesso)
  if (neve <= 0) return
  const sombra = limitar01(-sol * 2.2 + 0.25 * (1 - nz))
  s[0] += (NEVE_NO_SOL[0] + (NEVE_NA_SOMBRA[0] - NEVE_NO_SOL[0]) * sombra - s[0]) * neve
  s[1] += (NEVE_NO_SOL[1] + (NEVE_NA_SOMBRA[1] - NEVE_NO_SOL[1]) * sombra - s[1]) * neve
  s[2] += (NEVE_NO_SOL[2] + (NEVE_NA_SOMBRA[2] - NEVE_NO_SOL[2]) * sombra - s[2]) * neve
  s[3] -= neve * (1 - LUZ_NA_NEVE) * luz
}

// ---------- a cena ----------

/** A sombra no chão: a força e o borrão (px). */
const FORCA_DA_SOMBRA = 0.24
const BORRAO_DA_SOMBRA = 2.6

/** A forma lida de uma grade de distâncias, com a caixa dada (fora da grade, longe). */
function formaDaGrade(g: Float32Array, nx: number, ny: number, x0: number, y0: number, caixa: readonly [number, number, number, number]): Forma {
  return { b: [caixa[0], caixa[1], caixa[2], caixa[3]], d: (x, y) => naGrade(g, nx, ny, x0, y0, x, y, 50) }
}

function montarRelevo(relevo: Relevo, c: ContextoDoMovel, cena: Cena): void {
  const q = quartosDoGiro(c.giro)
  const t = terrenoDe(relevo, c.w, c.h, q)
  const p = c.vista === 'tres-quartos' ? projecaoDe(t) : null
  const pedra = c.m.pedra
  const rocha = misturar(misturar(misturar(pedra.rgb, PARDO, PARDO_DA_ROCHA), BARRANCO, QUENTE_DA_ROCHA), PEDRA_CLARA, CLARO_DA_ROCHA)
  const clima: Clima = {
    neve: montanhaComNeve(c.variante),
    maisAlto: t.maisAlto,
    rocha,
    quente: misturar(rocha, BARRANCO, 0.35),
    fria: misturar(rocha, FRIO, 0.4),
    alta: misturar(rocha, PEDRA_CLARA, 0.35),
    cascalho: misturar(rocha, PEDRA_CLARA, 0.15),
    desbota: Math.max(DESBOTA_MINIMO, DESBOTA_DO_PE * t.maisAlto),
  }
  const tela: Cena = { partes: [], sombras: [], corDoPiso: ESCURO_DA_PEDRA }

  // No chão (as duas vistas): a sombra do relevo. Sem contato escuro em volta do pé: a saia some no chão.
  tela.sombras.push({ forma: formaDaGrade(t.sombra, t.nx, t.ny, t.x0, t.y0, t.caixaDaSombra), z: 0, suave: BORRAO_DA_SOMBRA, forca: FORCA_DA_SOMBRA })

  // O corpo: de cima, a curva do pé; na 3/4, a silhueta do relevo projetado. A cor é a mesma conta.
  const corpo = p === null ? formaDaGrade(t.pe, t.nx, t.ny, t.x0, t.y0, t.caixaDoPe) : formaDaGrade(p.silhueta, t.nx, p.nl, t.x0, p.y0, p.caixa)
  const textura: Textura =
    p === null
      ? (_u, _v, x, y, _peca, s) => sombrear(t, clima, x, y, s)
      : (_u, _v, x, y, _peca, s) => {
          sombrear(t, clima, x, yVisto(t, p, x, y), s)
          s[3] -= ESCURO_DO_FIO * naGrade(p.fio, t.nx, p.nl, t.x0, p.y0, x, y, 0)
        }
  tela.partes.push(c.peca(corpo, pedra, { tabua: 0, bisel: 0, contorno: 0, textura, semente: 2200 }))

  if (q === 0) {
    cena.partes.push(...tela.partes)
    cena.sombras.push(...tela.sombras)
    cena.corDoPiso = tela.corDoPiso
  } else desgirarCena(tela, q, cena)
}

export const montarMontanhaPequena: MontarMovel = (c, cena) => montarRelevo(RELEVOS.pequena, c, cena)
export const montarMontanhaMedia: MontarMovel = (c, cena) => montarRelevo(RELEVOS.media, c, cena)
export const montarMontanhaGrande: MontarMovel = (c, cena) => montarRelevo(RELEVOS.grande, c, cena)

export const prepararMontanhaPequena: PrepararCena = preparoDe(RELEVOS.pequena)
export const prepararMontanhaMedia: PrepararCena = preparoDe(RELEVOS.media)
export const prepararMontanhaGrande: PrepararCena = preparoDe(RELEVOS.grande)
