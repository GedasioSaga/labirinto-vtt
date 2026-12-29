/**
 * O ESTADO DA PEÇA QUE ABRE E FECHA (ideia 8, 26/12/2026): está ligada? aberta? o que dela barra agora? Vale nos dois lados: o mestre
 * lê `Prop.abreEFecha`, e a página da jogadora, a marca `Prop.passagemNaTela` que o recorte põe.
 */
import type { AbreEFecha, PassagemNaTela, Prop, RegionPoint, TipoMobilia } from '../../types/map'
import { normalizarVersaoDoMovel, versaoEmVigor } from '../../lib/mobilia/versoes'
import { rotatePointAround, rotationTrig } from '../../lib/roomRotation'
import { DANO_DA_PASSAGEM, LETRAS_DA_CHAVE, pecaQueAbre, SEGUNDOS_DA_PASSAGEM, type ParDeVersoes, type RetanguloDaPlanta } from './tabela'

type PecaDoMapa = Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'abreEFecha' | 'passagemNaTela'>

export function abreEFechaLigado(prop: PecaDoMapa): boolean {
  if (pecaQueAbre(prop.mobilia) === undefined) return false
  return prop.passagemNaTela !== undefined || (prop.abreEFecha !== undefined && prop.abreEFecha.desligado !== true)
}

/** Arrombada: conta como aberta, e não fecha mais. */
export function passagemQuebrada(prop: PecaDoMapa): boolean {
  const versao = versaoEmVigor(prop.mobilia, prop.mobiliaVersao)
  return versao !== undefined && pecaQueAbre(prop.mobilia)?.quebradas?.includes(versao) === true
}

/** A aberta e a fechada do feitio em que a peça está; `undefined` = o objeto não abre. */
export function parDaPassagem(prop: Pick<Prop, 'mobilia' | 'mobiliaVersao'>): ParDeVersoes | undefined {
  const peca = pecaQueAbre(prop.mobilia)
  const versao = versaoEmVigor(prop.mobilia, prop.mobiliaVersao)
  return peca?.modelos?.find(({ aberta, fechada }) => versao === aberta || versao === fechada) ?? peca
}

/** De pedra cheia: não se vê através dela (o portão de rocha). */
export const passagemMacica = (tipo: TipoMobilia | undefined): boolean => pecaQueAbre(tipo)?.macica === true

/** Está fechada? A versão que não é fechada nem arrombada é a aberta. */
export function passagemFechada(prop: PecaDoMapa): boolean {
  const versao = versaoEmVigor(prop.mobilia, prop.mobiliaVersao)
  if (versao === undefined) return false
  return versao === parDaPassagem(prop)?.fechada || pecaQueAbre(prop.mobilia)?.outrasFechadas?.includes(versao) === true
}

/** O objeto novo: já nasce abrindo e fechando. O tipo que não abre não ganha nada. */
export function passagemAoNascer(tipo: TipoMobilia): Pick<Prop, 'abreEFecha' | 'mobiliaVersao'> {
  const peca = pecaQueAbre(tipo)
  if (peca === undefined) return {}
  // A jaula de partida tem um preso desenhado: a nova nasce vazia, para caber uma ficha.
  const versao = peca.outrasFechadas === undefined ? undefined : normalizarVersaoDoMovel(tipo, peca.fechada)
  return { abreEFecha: {}, ...(versao === undefined ? {} : { mobiliaVersao: versao }) }
}

/** A peça aberta ou fechada. A que já está assim, a desligada e a arrombada voltam a MESMA. */
export function comPassagem(prop: Prop, abrir: boolean): Prop {
  const par = parDaPassagem(prop)
  if (par === undefined || !abreEFechaLigado(prop) || passagemQuebrada(prop) || passagemFechada(prop) !== abrir) return prop
  const { mobiliaVersao: _versao, ...resto } = prop
  const nova = normalizarVersaoDoMovel(prop.mobilia, abrir ? par.aberta : par.fechada)
  return { ...resto, ...(nova === undefined ? {} : { mobiliaVersao: nova }) }
}

/** O tempo de abrir, em segundos. */
export function segundosParaAbrir(prop: PecaDoMapa): number {
  const escolhido = (prop.passagemNaTela ?? prop.abreEFecha)?.segundos
  return escolhido ?? pecaQueAbre(prop.mobilia)?.segundos ?? 1
}

export function somDaPassagem(prop: PecaDoMapa): number {
  return (prop.passagemNaTela ?? prop.abreEFecha)?.som ?? 1
}

/** O que o recorte da jogadora leva: só o que muda a tela dela. `undefined` = a peça é só um enfeite. */
export function marcaDaPassagem(prop: Prop): PassagemNaTela | undefined {
  if (!abreEFechaLigado(prop)) return undefined
  const { jogador, segundos, som } = prop.abreEFecha ?? {}
  return {
    ...(jogador === true && !passagemQuebrada(prop) ? { toca: true as const } : {}),
    ...(segundos === undefined ? {} : { segundos }),
    ...(som === undefined ? {} : { som }),
  }
}

const UM_QUARTO_DE_VOLTA = 90

/** A peça como a planta a lê: a que corre pelo lado maior e está em pé vira a deitada, com um quarto de volta. */
export function comoNaPlanta(prop: Prop): Prop {
  if (pecaQueAbre(prop.mobilia)?.peloLadoMaior !== true || prop.width >= prop.height) return prop
  return { ...prop, width: prop.height, height: prop.width, rotation: (prop.rotation ?? 0) + UM_QUARTO_DE_VOLTA }
}

/** Do desenho da planta para o mundo, com o tamanho e o giro do objeto. */
export function noMundoDaPeca(objeto: Prop, largura: number, altura: number): (x: number, y: number) => RegionPoint {
  const prop = comoNaPlanta(objeto)
  const giro = prop.rotation !== undefined && Number.isFinite(prop.rotation) ? prop.rotation : 0
  const trig = rotationTrig(giro)
  const centro = { x: prop.x, y: prop.y }
  return (x, y) => {
    const reto = { x: prop.x + (x * prop.width) / largura, y: prop.y + (y * prop.height) / altura }
    return giro === 0 ? reto : rotatePointAround(reto, centro, trig)
  }
}

/** Do mundo para a planta, em casas a partir do centro da peça. */
export function naPlantaDaPeca(objeto: Prop, largura: number, altura: number, ponto: RegionPoint): RegionPoint {
  const prop = comoNaPlanta(objeto)
  const giro = prop.rotation !== undefined && Number.isFinite(prop.rotation) ? prop.rotation : 0
  const reto = giro === 0 ? ponto : rotatePointAround(ponto, { x: prop.x, y: prop.y }, rotationTrig(-giro))
  return { x: ((reto.x - prop.x) * largura) / prop.width, y: ((reto.y - prop.y) * altura) / prop.height }
}

/** Os contornos que barram o passo agora, no mundo: as partes fixas e, fechada, a folha. */
export function contornosDaPassagem(prop: Prop): readonly (readonly RegionPoint[])[] {
  const peca = pecaQueAbre(prop.mobilia)
  if (peca === undefined || ![prop.x, prop.y, prop.width, prop.height].every(Number.isFinite) || !(prop.width > 0) || !(prop.height > 0)) return []
  const noMundo = noMundoDaPeca(prop, peca.largura, peca.altura)
  const partes: readonly RetanguloDaPlanta[] = passagemFechada(prop) ? [...peca.fixas, peca.folha] : peca.fixas
  return partes.map(({ x0, y0, x1, y1 }) => [noMundo(x0, y0), noMundo(x1, y0), noMundo(x1, y1), noMundo(x0, y1)])
}

function numeroNaFaixa(valor: unknown, minimo: number, maximo: number): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) ? Math.min(maximo, Math.max(minimo, valor)) : undefined
}

function textoCurto(valor: unknown): string | undefined {
  const texto = typeof valor === 'string' ? valor.trim().slice(0, LETRAS_DA_CHAVE) : ''
  return texto === '' ? undefined : texto
}

/** As regras em ordem: número na faixa, texto curto, e o que é de fábrica fica ausente. */
export function regrasLimpas(cru: { readonly [K in keyof AbreEFecha]?: unknown }): AbreEFecha {
  const dano = numeroNaFaixa(cru.dano, DANO_DA_PASSAGEM.minimo, DANO_DA_PASSAGEM.maximo)
  const segundos = numeroNaFaixa(cru.segundos, SEGUNDOS_DA_PASSAGEM.minimo, SEGUNDOS_DA_PASSAGEM.maximo)
  const som = numeroNaFaixa(cru.som, 0, 1)
  const chave = textoCurto(cru.chave)
  return {
    ...(cru.desligado === true ? { desligado: true as const } : {}),
    ...(cru.trancado === true ? { trancado: true as const } : {}),
    ...(chave === undefined ? {} : { chave }),
    ...(cru.jogador === true ? { jogador: true as const } : {}),
    ...(cru.naoEmpurra === true ? { naoEmpurra: true as const } : {}),
    ...(cru.sobeComGente === true ? { sobeComGente: true as const } : {}),
    ...(cru.espera === true ? { espera: true as const } : {}),
    ...(dano === undefined || Math.round(dano) === 0 ? {} : { dano: Math.round(dano) }),
    ...(segundos === undefined ? {} : { segundos }),
    ...(som === undefined || som === 1 ? {} : { som }),
  }
}

/** A leitura do disco: torto sai, o resto vale; a marca do fio nunca vem do arquivo. */
export function lerAbreEFechaDoArquivo(prop: Prop): Prop {
  if (prop.abreEFecha === undefined && prop.passagemNaTela === undefined) return prop
  const { abreEFecha: cru, passagemNaTela: _fio, ...resto } = prop
  const lido: unknown = cru
  if (pecaQueAbre(prop.mobilia) === undefined || typeof lido !== 'object' || lido === null || Array.isArray(lido)) return resto
  return { ...resto, abreEFecha: regrasLimpas(lido) }
}
