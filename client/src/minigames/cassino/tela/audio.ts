import type { TamanhoDaFesta } from '../../../regras/cassino/maquinas'
import { carimbo, gritoAToa, gritoCerto, sinoDaBola, tensao } from '../bingo/som'
import { acertou, bolinhas, tocDaBola, ultimaPousou } from '../keno/som'
import { ENTRE_TIQUES_S, mola, naBoca, noPortao, portao, tique } from '../pachinko/som'
import { abriuOBau, comemora, denteDaAlavanca, fecho, festaNoMapa, ficha, GANHO_DO_CASSINO, negado, parouORolo, puxou, rolando, saidaDoCassino, segura, suspense } from '../som'

/** O som da máquina aberta. Nasce no primeiro gesto de quem joga: antes disso o navegador não deixa tocar. */
export interface SomDaMaquina {
  dente(): void
  puxou(): void
  rolando(): void
  parou(rolo: number, ultimo: boolean): void
  /** `quanto` = o que o mestre deixou, de 0 a 1. */
  suspense(duraS: number, quanto?: number): void
  segura(duraS: number): void
  /** O estouro e a contagem do valor, por `contagemS` segundos. */
  comemora(tamanho: TamanhoDaFesta, contagemS: number): void
  /** O valor chegou, ou ela mandou pular a contagem. */
  fecho(tamanho: TamanhoDaFesta): void
  /** A festa de outra pessoa, ouvida do mapa. */
  noMapa(tamanho: TamanhoDaFesta): void
  bau(): void
  /** KENO e BINGO: as bolas rolando no globo, de 0 (paradas) a 1. */
  bolinhas(forca: number): void
  /** KENO: a bola `i` pousou na bandeja. */
  bola(i: number): void
  /** KENO: com esta são `quantos` números dela. */
  acerto(quantos: number): void
  /** KENO: a última bola pousou. */
  ultima(dourada: boolean): void
  /** BINGO: a bola cantada chegou à frente. */
  bolaDoBingo(numero: number): void
  /** BINGO: o dedo marcou a cartela. */
  carimbo(): void
  /** BINGO: alguém gritou certo, linha ou cartela cheia. */
  gritoCerto(cheio: boolean): void
  /** BINGO: alguém gritou à toa. */
  gritoAToa(): void
  /** BINGO: falta uma para ela. */
  tensao(): void
  /** PACHINKO: a mola soltou uma bola, com força de 0 a 100. */
  mola(forca: number): void
  /** PACHINKO: a bola bateu, a `forca` mm/s, no ponto `onde` da mesa (0 a 1). `volume` = o que o mestre deixou, de 0 a 1. */
  tique(forca: number, onde: number, volume: number): void
  /** PACHINKO: a bola caiu numa boca. */
  naBoca(doMeio: boolean): void
  /** PACHINKO: na festa, a bola número `quantas` desta abertura entrou no portão. */
  noPortao(quantas: number): void
  /** PACHINKO: o portão abre ou fecha. */
  portao(abre: boolean): void
  ficha(): void
  negado(): void
  definirGanho(ganho: number): void
  retomar(): void
  fechar(): void
}

const SUAVIZAR_GANHO_S = 0.02

/** `null` = o navegador não tem áudio: a máquina segue muda. */
export function abrirSom(ganho: number): SomDaMaquina | null {
  if (typeof AudioContext !== 'function') return null
  try {
    const ctx = new AudioContext()
    const volume = saidaDoCassino(ctx, ganho)
    let calarRolos: ((quando: number) => void) | null = null
    const calar = (): void => {
      calarRolos?.(ctx.currentTime)
      calarRolos = null
    }
    let pararContagem: ((quando: number) => void) | null = null
    let mudarBolinhas: ((forca: number, quando: number) => void) | null = null
    let ultimoTique = -1
    return {
      dente: () => denteDaAlavanca(ctx, volume, ctx.currentTime),
      puxou: () => puxou(ctx, volume, ctx.currentTime),
      rolando: () => {
        calar()
        calarRolos = rolando(ctx, volume, ctx.currentTime)
      },
      parou: (rolo, ultimo) => {
        parouORolo(ctx, volume, rolo, ctx.currentTime)
        if (ultimo) calar()
      },
      suspense: (duraS, quanto = 1) => {
        if (quanto <= 0) return
        const parte = ctx.createGain()
        parte.gain.value = quanto
        parte.connect(volume)
        suspense(ctx, parte, ctx.currentTime, duraS)
      },
      segura: (duraS) => segura(ctx, volume, ctx.currentTime, duraS),
      comemora: (tamanho, contagemS) => {
        pararContagem = comemora(ctx, volume, tamanho, ctx.currentTime, contagemS)
      },
      fecho: (tamanho) => {
        pararContagem?.(ctx.currentTime)
        pararContagem = null
        fecho(ctx, volume, tamanho, ctx.currentTime)
      },
      noMapa: (tamanho) => festaNoMapa(ctx, volume, tamanho, ctx.currentTime),
      bau: () => abriuOBau(ctx, volume, ctx.currentTime),
      bolinhas: (forca) => {
        if (mudarBolinhas !== null) mudarBolinhas(forca, ctx.currentTime)
        else if (forca > 0) mudarBolinhas = bolinhas(ctx, volume, ctx.currentTime, forca)
        if (forca === 0) mudarBolinhas = null
      },
      bola: (i) => tocDaBola(ctx, volume, i, ctx.currentTime),
      acerto: (quantos) => acertou(ctx, volume, quantos, ctx.currentTime),
      ultima: (dourada) => ultimaPousou(ctx, volume, dourada, ctx.currentTime),
      bolaDoBingo: (numero) => sinoDaBola(ctx, volume, numero, ctx.currentTime),
      carimbo: () => carimbo(ctx, volume, ctx.currentTime),
      gritoCerto: (cheio) => gritoCerto(ctx, volume, cheio, ctx.currentTime),
      gritoAToa: () => gritoAToa(ctx, volume, ctx.currentTime),
      tensao: () => tensao(ctx, volume, ctx.currentTime),
      mola: (forca) => mola(ctx, volume, forca, ctx.currentTime),
      tique: (forca, onde, quanto) => {
        if (quanto <= 0 || ctx.currentTime - ultimoTique < ENTRE_TIQUES_S) return
        ultimoTique = ctx.currentTime
        tique(ctx, volume, { forca, onde }, quanto, ctx.currentTime)
      },
      naBoca: (doMeio) => naBoca(ctx, volume, doMeio, ctx.currentTime),
      noPortao: (quantas) => noPortao(ctx, volume, quantas, ctx.currentTime),
      portao: (abre) => portao(ctx, volume, abre, ctx.currentTime),
      ficha: () => ficha(ctx, volume, ctx.currentTime),
      negado: () => {
        calar()
        negado(ctx, volume, ctx.currentTime)
      },
      definirGanho: (g) => volume.gain.setTargetAtTime(g * GANHO_DO_CASSINO, ctx.currentTime, SUAVIZAR_GANHO_S),
      retomar: () => {
        if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
      },
      fechar: () => void ctx.close().catch(() => undefined),
    }
  } catch {
    return null
  }
}
