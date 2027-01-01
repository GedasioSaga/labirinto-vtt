/**
 * O QUE CADA TRAÇO E CADA BOTÃO DO CONSTRUTOR VIRA: a mesma forma (à mão, reta, círculo, pincel) é rua, bairro, árvore ou borracha, conforme a
 * gaveta aberta. A barrinha, a ficha, o teclado e o mapa chamam os mesmos gestos daqui. Quem faz a conta é `fazerNoConstrutor`.
 */
import { comprimento, entre, type Ponto } from '../../regras/cidade/contas'
import { PINCEL_DO_MAR } from '../../regras/cidade/mar/acomodar'
import { marDaCosta } from '../../regras/cidade/obstaculos'
import { formaDoPincel } from '../../regras/construtor/bairro'
import { tipoDeRua } from '../../regras/construtor/catalogo'
import type { Onde } from '../../regras/construtor/gestos'
import { circulo } from '../../regras/construtor/indice'
import { olharDe, type Olhar } from '../../regras/construtor/olhar'
import { TAMANHO_DO_MOINHO } from '../../regras/cidade/estilo'
import { ehMoinhoDoLugar, numeroDoMoinho, plantasDoLugar } from '../../regras/construtor/pegarDoLugar'
import { anelDaRua, linhasDaGrade } from '../../regras/construtor/ruas'
import type { Casa, Escolhido, Lado, Planta } from '../../regras/construtor/tipos'
import type { JeitoDaZona } from '../../regras/construtor/zonas'
import { fazerNaCidade } from '../cidade/fazerACidade'
import { useMapStore } from '../mapStore'
import { useConstrutorStore } from './construtorStore'
import { dadosDoConstrutor, fazerNoConstrutor, selecaoQueExiste } from './fazerNoConstrutor'
import { ehArea, useMaoDoConstrutor, type FormaDoTraco } from './maoDoConstrutor'

/** Em quantos pontos de puxar a roda se desenha: o bairro é curvo, e bastam poucos. */
const [PONTOS_DA_RODA, PONTOS_DO_BAIRRO] = [16, 8]
const QUARTO_DE_VOLTA = Math.PI / 2
/** A cópia do Ctrl+D nasce ao lado, a esta distância do original. */
const AO_LADO = 4

/** A cidade de agora, para ler; `null` enquanto o worker não leu o mapa. */
export function olharDeAgora(): Olhar | null {
  const { map } = useMapStore.getState()
  const dados = dadosDoConstrutor(map)
  return dados === null ? null : olharDe(dados, plantasDoLugar(map.cidade, map))
}
export const avisar = (frase: string): void => useConstrutorStore.setState({ recado: { frase, onde: null } })
const mao = (): ReturnType<typeof useMaoDoConstrutor.getState> => useMaoDoConstrutor.getState()
export const jeitoDe = (tipo: JeitoDaZona['tipo']): JeitoDaZona => ({ tipo, estilo: mao().estilo, cores: mao().cores })

/** O contorno ou a linha que o traço desenhou. */
export function contornoDoGesto(forma: FormaDoTraco, pontos: readonly Ponto[], lados = PONTOS_DA_RODA): readonly Ponto[] {
  const [a] = pontos
  const b = pontos[pontos.length - 1]
  if (forma === 'retangulo') return [a, [b[0], a[1]], b, [a[0], b[1]]]
  if (forma === 'circulo') return circulo(a[0], a[1], Math.max(1, comprimento(b[0] - a[0], b[1] - a[1])), lados)
  return pontos
}
export function ondeDoTraco(forma: FormaDoTraco, pontos: readonly Ponto[], raio: number, lados?: number): Onde {
  if (forma === 'pincel') return { como: 'pincel', linha: pontos, raio }
  if (forma === 'quarteirao') return { como: 'quarteirao', em: pontos[0] }
  if (forma === 'laco') return { como: 'mao', linha: pontos }
  return { como: 'forma', contorno: contornoDoGesto(forma, pontos, lados) }
}

/** O traço terminou: vira o gesto da gaveta aberta. */
export function concluirTraco(forma: FormaDoTraco, pontos: readonly Ponto[]): void {
  const { gaveta, fica, abrir, zonas } = mao()
  if (gaveta === 'ruas') fazerRua(forma, pontos)
  else if (gaveta === 'zonas') fazerBairro(forma, pontos)
  else if (gaveta === 'verde') {
    const { grupo, faz, sai, quanto, raio } = mao().verde
    const onde = ondeDoTraco(forma, pontos, raio)
    fazerNoConstrutor(faz === 'planta' ? { tipo: 'plantar', grupo, onde, quanto } : { tipo: faz === 'tira' ? 'arrancar' : 'devolver', onde, grupos: sai === 'tudo' ? null : [sai] })
  } else if (gaveta === 'chao') mexerNoChao(forma, pontos)
  else if (gaveta === 'apagar') {
    const { oQue, raio } = mao().apagar
    fazerNoConstrutor({ tipo: 'limparQuarteirao', onde: ondeDoTraco(forma, pontos, raio), casas: oQue !== 'plantas', plantas: oQue !== 'casas' })
  }
  else if (gaveta === 'gente') {
    const { faz, raio, quanto } = mao().gente
    fazerNoConstrutor({ tipo: 'pintarGente', onde: ondeDoTraco(forma, pontos, raio), quanto: faz === 'tira' ? -quanto : quanto })
  }
  if (gaveta !== 'selecionar' && gaveta !== 'vistas' && !fica[gaveta] && zonas.zona === 0) {
    const { itens } = useConstrutorStore.getState().selecao
    abrir('selecionar')
    useConstrutorStore.getState().escolher(itens)
  }
}

const SEM_MAR = 'Este mapa não tem mar para virar terra. Para pôr chão, escolha Põe.'
const temMar = (): boolean => marDaCosta(useMapStore.getState().map) !== undefined
/** A conta da costa aceita pincel até certo tamanho: a tela desenha o que ela vai usar. */
export function raioDoChao(): number {
  const { faz, raio } = mao().chao
  return (faz === 'aterra' || faz === 'alaga') && temMar() ? entre(raio, PINCEL_DO_MAR.minimo / 2, PINCEL_DO_MAR.maximo / 2) : raio
}
/** O mar é da conta da costa, que acerta a praia e as casas em volta. Sem mar, a água que ele pinta é um lago. */
function mexerNoChao(forma: FormaDoTraco, pontos: readonly Ponto[]): void {
  const { faz, material, plantas } = mao().chao
  const raio = raioDoChao()
  const onde = ondeDoTraco(forma, pontos, raio)
  if (faz === 'poe') return fazerNoConstrutor({ tipo: 'porChao', onde, material, plantas })
  if (faz === 'tira') return fazerNoConstrutor({ tipo: 'tirarChao', onde })
  const contorno = contornoDoGesto(forma, pontos)
  if (temMar()) return fazerNaCidade({ tipo: 'puxarABeira', traco: contorno, faz: faz === 'aterra' ? 'terra' : 'agua', jeito: forma === 'pincel' ? 'pincel' : 'contorno', tamanho: raio * 2, beira: 'praia' })
  if (faz === 'aterra') return avisar(SEM_MAR)
  const linha = forma === 'pincel' ? formaDoPincel(pontos, raio) : contorno
  return linha === null ? undefined : fazerNoConstrutor({ tipo: 'desenharAgua', qual: 'lago', linha })
}

function fazerRua(forma: FormaDoTraco, pontos: readonly Ponto[]): void {
  const o = mao().ruas
  const lados: readonly Lado[] = o.lados === 'ed' ? ['e', 'd'] : [o.lados]
  const jeito = { tipo: o.tipo, largura: o.largura || tipoDeRua(o.tipo).largura, reta: forma === 'reta' || forma === 'grade', mao: forma === 'mao', travessia: o.travessia, ...(o.nascem === null ? {} : { nascem: jeitoDe(o.nascem) }), lados }
  const [a] = pontos
  const b = pontos[pontos.length - 1]
  if (forma === 'grade') fazerNoConstrutor({ tipo: 'puxarRuas', linhas: linhasDaGrade(a, b, o.quarteirao), jeito })
  else fazerNoConstrutor({ tipo: 'puxarRua', linha: forma === 'circulo' ? anelDaRua(a, comprimento(b[0] - a[0], b[1] - a[1])) : pontos, jeito })
}

function fazerBairro(forma: FormaDoTraco, pontos: readonly Ponto[]): void {
  const o = mao().zonas
  const onde = ondeDoTraco(forma, pontos, o.raio)
  if (o.modo === 'aumentar' || o.modo === 'diminuir') {
    if (onde.como !== 'quarteirao') fazerNoConstrutor({ tipo: 'somarAoBairro', id: o.zona, traco: onde, mais: o.modo === 'aumentar' })
  } else if (o.modo === 'refazer') fazerNoConstrutor({ tipo: 'refazerQuarteirao', onde })
  else if (o.modo === 'tirar') esvaziar(onde)
  else if (ehArea(o.tipo)) fazerNoConstrutor({ tipo: 'desenharArea', area: o.tipo, onde })
  // Num quarteirão ele se enche todo; com o pincel, só a beira das ruas que já existem.
  else if (onde.como === 'quarteirao') fazerNoConstrutor({ tipo: 'encherQuarteirao', onde, jeito: jeitoDe(o.tipo) })
  else if (o.modo === 'pintar') fazerNoConstrutor({ tipo: 'pintarBeira', onde, jeito: jeitoDe(o.tipo) })
  else {
    const traco = forma === 'circulo' ? ondeDoTraco(forma, pontos, o.raio, PONTOS_DO_BAIRRO) : onde
    if (traco.como !== 'quarteirao') fazerNoConstrutor({ tipo: 'desenharBairro', traco, jeito: { ...jeitoDe(o.tipo), tracado: o.tracado, torto: o.torto, curva: forma === 'circulo' || (forma !== 'retangulo' && o.curva) } })
  }
}
/** A borracha de bairro tira o que houver embaixo: a praça e a plantação também, quando o pincel passa por uma. */
function esvaziar(onde: Onde): void {
  const naArea = onde.como === 'pincel' && onde.linha.some(([x, y]) => olharDeAgora()?.alvoEm(x, y, 0)?.tabela === 'areas')
  fazerNoConstrutor(naArea && onde.como === 'pincel' ? { tipo: 'comerArea', linha: onde.linha, raio: onde.raio } : { tipo: 'pintarBeira', onde, jeito: null })
}

/** Põe a casa ou a peça que está na mão. */
export function porOQueEstaNaMao(em: Ponto, giro: number, solta: boolean): void {
  const { predios: o, estilo, cores, fica, abrir } = mao()
  if (o.grupo === 'solta') fazerNoConstrutor({ tipo: 'porPeca', qual: o.peca, em, giro: o.giro })
  else fazerNoConstrutor({ tipo: 'porCasa', predio: o.peca, em, ...(solta ? { giro, solta } : {}), jeito: { estilo, cores, ...(o.loja === null ? {} : { loja: o.loja }) } })
  if (!fica.predios) abrir('selecionar')
}

// ---------------------------------------------------------------- o que está escolhido

const unicoEscolhido = (): Escolhido | null => {
  const itens = selecaoQueExiste()
  return itens.length === 1 ? itens[0] : null
}
/** No quarteirão: as casas dele; o resto do bairro não muda. */
function noQuarteirao(em: Ponto, faz: 'refazer' | 'limpar'): void {
  const onde: Onde = { como: 'quarteirao', em }
  useMaoDoConstrutor.setState({ voltarAo: em })
  fazerNoConstrutor(faz === 'refazer' ? { tipo: 'refazerQuarteirao', onde } : { tipo: 'limparQuarteirao', onde, casas: true, plantas: false })
}
export function encherOQuarteirao(em: Ponto, jeito: JeitoDaZona): void {
  useMaoDoConstrutor.setState({ voltarAo: em })
  fazerNoConstrutor({ tipo: 'encherQuarteirao', onde: { como: 'quarteirao', em }, jeito })
}
export const refazerOQuarteirao = (em: Ponto): void => noQuarteirao(em, 'refazer')

export function apagarOEscolhido(): void {
  const { quarteirao } = useConstrutorStore.getState().selecao
  if (quarteirao !== null) return noQuarteirao(quarteirao, 'limpar')
  const selecao = selecaoQueExiste()
  if (selecao.length === 0) return undefined
  const unico = unicoEscolhido()
  return fazerNoConstrutor(unico?.tabela === 'zonas' ? { tipo: 'apagarBairro', id: unico.id } : { tipo: 'apagar', selecao })
}
export function copiarOEscolhido(): boolean {
  const selecao = selecaoQueExiste()
  if (selecao.length === 0) return false
  fazerNoConstrutor({ tipo: 'copiar', selecao })
  useMaoDoConstrutor.setState({ temCopia: true })
  return true
}
export function duplicarOEscolhido(): void {
  const unico = unicoEscolhido()
  // O moinho acha sozinho o lugar mais perto em que a cópia cabe.
  if (unico?.tabela === 'plantas' && ehMoinhoDoLugar(unico.id)) return fazerNoConstrutor({ tipo: 'copiarMoinho', id: numeroDoMoinho(unico.id) })
  const caixa = olharDeAgora()?.caixaDe(selecaoQueExiste()) ?? null
  if (caixa === null || !copiarOEscolhido()) return
  fazerNoConstrutor({ tipo: 'colar', em: [(caixa[0] + caixa[2]) / 2 + (caixa[2] - caixa[0]) + AO_LADO, (caixa[1] + caixa[3]) / 2] })
}
/** Gira o que está escolhido: a casa e a planta em volta de si; o bairro, a rua e o grupo em volta do meio. */
export function girarOEscolhido(quanto: number, emVolta?: Ponto): void {
  const olhar = olharDeAgora()
  const unico = unicoEscolhido()
  const casa = unico?.tabela === 'casas' ? (olhar?.pega('casas', unico.id) ?? null) : null
  const planta = unico?.tabela === 'plantas' ? (olhar?.pega('plantas', unico.id) ?? null) : null
  if (casa !== null) return fazerNoConstrutor({ tipo: 'girarCasa', id: casa.id, giro: casa.giro + quanto })
  if (planta !== null) return fazerNoConstrutor({ tipo: 'mudarPlanta', id: planta.id, partes: { giro: planta.giro + quanto } })
  const selecao = selecaoQueExiste()
  const caixa = olhar?.caixaDe(selecao) ?? null
  if (caixa === null) return undefined
  return fazerNoConstrutor({ tipo: 'girar', selecao, meio: emVolta ?? [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2], giro: quanto })
}
/** Leva o que está escolhido para este ponto, pelo meio dele. */
export function levarOEscolhido([x, y]: Ponto): void {
  const selecao = selecaoQueExiste()
  const caixa = olharDeAgora()?.caixaDe(selecao) ?? null
  if (caixa !== null) fazerNoConstrutor({ tipo: 'mover', selecao, dx: x - (caixa[0] + caixa[2]) / 2, dy: y - (caixa[1] + caixa[3]) / 2 })
}
const [TAMANHO_DA_PLANTA, DO_MOINHO]: readonly [Ponto, Ponto] = [[0.5, 2.5], [TAMANHO_DO_MOINHO.minimo, TAMANHO_DO_MOINHO.maximo]]
/** O menor e o maior tamanho da planta, da peça solta ou do moinho. */
export const tamanhosDa = ({ id }: Pick<Planta, 'id'>): Ponto => (ehMoinhoDoLugar(id) ? DO_MOINHO : TAMANHO_DA_PLANTA)
export const PASSO_DO_TAMANHO = 0.1
export function mudarTamanho({ id, tam: antes, r }: Planta, pedido: number, juntar?: string): void {
  const tam = Math.round(entre(pedido, ...tamanhosDa({ id })) * 100) / 100
  fazerNoConstrutor({ tipo: 'mudarPlanta', id, partes: { tam, r: Math.round((r / antes) * tam * 100) / 100 } }, { juntar })
}
export const umQuartoDeVolta = (casa: Casa): void => fazerNoConstrutor({ tipo: 'girarCasa', id: casa.id, giro: casa.giro + QUARTO_DE_VOLTA })
