/**
 * OS MÓVEIS QUE MEXEM (I0-e ligado na tela, 29/11/2026; plano de arte por tema, `docs/design/arte-temas/PLANO.md`,
 * regra 7): o registro que diz, por tipo e versão, a PARTE PARADA (a imagem que fica no mapa) e as PEÇAS QUE MEXEM
 * (cada uma pintada numa imagem própria e girada, balançada ou acesa por cima pela tela, `pixi/pecasQueMexem.ts`), e
 * o VAPOR (os fios que sobem do pivô, `pixi/vaporDosMoveis.ts`). Fica do lado do raster (carregado sob demanda): a
 * tela só lê isto depois que o módulo dos móveis chegou.
 *
 * A imagem inteira (a de `MONTADORES` e das versões) continua a do catálogo e a da folha. No mapa, o móvel que mexe
 * sai como a parte parada mais as peças por cima, no repouso com "menos movimento": o mesmo desenho, em camadas.
 * As máquinas a vapor (29/12/2026) trazem as duas coisas na própria versão (`vapor/indice.ts`).
 */
import type { AnimacaoDoMovel, EscalaDoPivo } from '../../../lib/mobilia/animadores'
import { TIPOS_MOBILIA, type TipoMobilia } from '../../../lib/mobilia/tipos'
import type { MontarMovel } from './contexto'
import { ANIMACAO_DA_ANTENA_GIRATORIA, montarAntenaGiratoriaParada, montarAntenaGiratoriaQueMexe, montarAntenaPequenaParada, montarAntenaPequenaQueMexe } from './antenaGiratoria'
import { ANIMACAO_DO_BRITADOR, montarBritadorParado, montarBritadorQueMexe } from './britador'
import { montarBussolaDePedestal, PECAS_QUE_GIRAM_DA_BUSSOLA_DE_PEDESTAL } from './bussolaDePedestal'
import { ANIMACAO_DO_CALDEIRA_A_VAPOR } from './caldeiraAVapor'
import { ANIMACAO_DA_CALDEIRA_COLOSSAL } from './caldeiraColossal'
import { ANIMACAO_DA_CHAMINE_INDUSTRIAL } from './chamineIndustrial'
import { ANIMACAO_DA_COLUNA_DE_DESCARGA, montarColunaDeDescargaQueMexe, montarColunaDeDescargaSemArcos } from './colunaDeDescarga'
import { ANIMACAO_DO_DESTILADOR_INDUSTRIAL } from './destiladorIndustrial'
import { ANIMACAO_DO_DINAMO_GIGANTE, montarDinamoGiganteFixo, montarDinamoGiganteQueMexe } from './dinamoGigante'
import { PARTES_PARADAS_DA_ENGRENAGEM, PECAS_QUE_GIRAM_DA_ENGRENAGEM } from './engrenagem'
import { PARTES_PARADAS_DA_ESFERA_ARMILAR, PECAS_QUE_GIRAM_DA_ESFERA_ARMILAR } from './esferaArmilar'
import { ANIMACAO_DO_GUINCHO_DE_MINA, montarGuinchoDeMinaParado, montarGuinchoDeMinaQueMexe } from './guinchoDeMina'
import { ANIMACAO_DO_LAMINA_PENDULAR, montarLaminaPendular, montarLaminaPendularQueMexe } from './laminaPendular'
import { montarMostradorDeRelogio, PECAS_QUE_GIRAM_DO_MOSTRADOR_DE_RELOGIO } from './mostradorDeRelogio'
import { ANIMACAO_DO_PORTAL_MAGICO, PARTES_PARADAS_DO_PORTAL_MAGICO, VORTICE_DO_PORTAL_MAGICO } from './portalMagico'
import { ANIMACAO_DO_RELOGIO_DE_PE, montarRelogioDePe, montarRelogioDePeQueMexe } from './relogioDePe'
import { ANIMACAO_DO_RESPIRADOURO_VULCANICO } from './respiradouroVulcanico'
import { ANIMACAO_DO_RESPIRO_BLINDADO } from './respiroBlindado'
import { ANIMACAO_DO_SEMAFORO, montarSemaforoCicloParado, montarSemaforoQueMexe } from './semaforo'
import { TIPOS_DA_BASE_POR_FORA_COM_NUVEM, TIPOS_DA_BASE_POR_FORA_QUE_MEXEM, versaoDaBasePorFora } from './basePorFora/indice'
import { TIPOS_DAS_BASES_QUE_MEXEM, versaoDaBaseNoCeu } from './basesNoCeu/indice'
import { TIPOS_DOS_PONTOS_QUE_MEXEM, versaoDoPontoTuristico } from './pontosTuristicos/indice'
import { TIPOS_DOS_PASSEIOS_COM_NUVEM, TIPOS_DOS_PASSEIOS_QUE_MEXEM, versaoDoPasseio } from './pontosTuristicos/parte2/indice'
import { TIPOS_DO_CEU_COM_NUVEM, TIPOS_DO_CEU_QUE_MEXEM, versaoDoCeu } from './dirigiveis/indice'
import { TIPOS_DO_VAPOR_COM_NUVEM, TIPOS_DO_VAPOR_QUE_MEXEM, versaoDoVapor } from './vapor/indice'
import { ANIMACAO_DO_CALDEIRAO_VERDE } from './versoes/caldeiraoVersoes'
import { TIPOS_DO_DIESELPUNK_COM_NUVEM, TIPOS_DO_DIESELPUNK_QUE_MEXEM, versaoDoDieselpunk } from './dieselpunk/indice'
import { TIPOS_DO_FROSTPUNK_COM_NUVEM, TIPOS_DO_FROSTPUNK_QUE_MEXEM, versaoDoFrostpunk } from './frostpunk/indice'
import { TIPOS_DA_MARINHA_DE_GUERRA_QUE_MEXEM, versaoDaMarinhaDeGuerra } from './marinhaDeGuerra/indice'
import { TIPOS_DAS_MEGAS_COM_NUVEM, TIPOS_DAS_MEGAS_QUE_MEXEM, versaoDaMega } from './megaestruturas/indice'
import { TIPOS_DO_VULCAO_COM_VAPOR, TIPOS_DO_VULCAO_QUE_MEXEM, versaoDoVulcao } from './vulcao/indice'

/** Uma peça que mexe: o desenho dela em repouso, o animador e o sentido (1 = o do `girar`, horário; -1 = o contrário). */
export interface PecaQueMexe {
  readonly montar: MontarMovel
  readonly animacao: AnimacaoDoMovel
  readonly sentido: 1 | -1
  readonly escala: EscalaDoPivo
  /** A chave da ficha que a liga, quando ela não é a do giro (os arcos da coluna de descarga, a bandeira do dirigível, o metal que corre do forno). A água e a nuvem têm a chave delas e andam na velocidade do giro. */
  readonly efeito?: 'faisca' | 'bandeira' | 'agua' | 'nuvem' | 'fornalha'
}

/** A parte parada e as peças por cima, na ordem de desenho (a última por cima). */
export interface MovelQueMexe {
  readonly parada: MontarMovel
  readonly pecas: readonly PecaQueMexe[]
}

/** O vapor de um móvel: a animação (pivô = a boca de onde sai) e o tom dos fios. */
export interface VaporDoMovel {
  readonly animacao: AnimacaoDoMovel
  readonly escala: EscalaDoPivo
  /** O tom claro do vapor (24 bits), tingindo a forma branca. */
  readonly cor: number
  /** Quantas vezes mais cheia que o vapor de sempre. Ausente = 1. */
  readonly densa?: number
  /** O que queima: uma coluna de fumaça escura no rumo do vento, no lugar dos dois fios (`pixi/maquinas/fumaca.ts`). */
  readonly coluna?: true
  /** A coluna é de vapor (o gerador central): sobe clara, na mesma largura da fumaça. */
  readonly clara?: true
  /** A chave da ficha que o liga (`lib/mobilia/efeitosDaPeca.ts`). Ausente = sem chave: sai sempre. */
  readonly efeito?: 'vapor' | 'fumaca'
}

/** A versão gravada, já normalizada (`undefined` = a 1ª). */
type PelaVersao<T> = (versao: string | undefined) => T | null

function giram(pecas: readonly { readonly montar: MontarMovel; readonly animacao: AnimacaoDoMovel; readonly sentido?: 1 | -1 }[], escala: EscalaDoPivo): PecaQueMexe[] {
  return pecas.map((p) => ({ montar: p.montar, animacao: p.animacao, sentido: p.sentido ?? 1, escala }))
}

function daTabela<K extends string>(parada: Readonly<Record<K, MontarMovel>>, pecas: Readonly<Record<K, readonly { readonly montar: MontarMovel; readonly animacao: AnimacaoDoMovel; readonly sentido?: 1 | -1 }[]>>, primeira: K, escala: EscalaDoPivo): PelaVersao<MovelQueMexe> {
  const temChave = (v: string): v is K => Object.hasOwn(parada, v) && Object.hasOwn(pecas, v)
  return (versao) => {
    const v = versao ?? primeira
    if (!temChave(v)) return null
    return { parada: parada[v], pecas: giram(pecas[v], escala) }
  }
}

/** Só a 1ª versão mexe (a outra é a quebrada, a apagada): `null` nas outras. */
function soNaPrimeira(movel: MovelQueMexe): PelaVersao<MovelQueMexe> {
  return (versao) => (versao === undefined ? movel : null)
}

/** Só a versão `id` mexe (a 1ª é a parada do catálogo). */
function soNaVersao(id: string, movel: MovelQueMexe): PelaVersao<MovelQueMexe> {
  return (versao) => (versao === id ? movel : null)
}

const MOVEIS_QUE_MEXEM: Readonly<Partial<Record<TipoMobilia, PelaVersao<MovelQueMexe>>>> = {
  // girar: as rodas de cada versão (no Par a pequena gira ao contrário).
  engrenagem: daTabela(PARTES_PARADAS_DA_ENGRENAGEM, PECAS_QUE_GIRAM_DA_ENGRENAGEM, 'simples', 'quadrada'),
  // girar: os ponteiros das horas e dos minutos; o Quebrado não anda.
  mostradorDeRelogio: soNaPrimeira({ parada: montarMostradorDeRelogio, pecas: giram(PECAS_QUE_GIRAM_DO_MOSTRADOR_DE_RELOGIO, 'quadrada') }),
  // girar: os anéis da Armilar e os braços do Planetário.
  esferaArmilar: daTabela(PARTES_PARADAS_DA_ESFERA_ARMILAR, PECAS_QUE_GIRAM_DA_ESFERA_ARMILAR, 'armilar', 'quadrada'),
  // girar: o redemoinho do Infernal, do Arcano e do de Gelo; o Apagado não tem.
  portalMagico: (versao) => {
    const v = versao ?? 'infernal'
    const parada = Object.hasOwn(PARTES_PARADAS_DO_PORTAL_MAGICO, v) ? PARTES_PARADAS_DO_PORTAL_MAGICO[v] : undefined
    const vortice = Object.hasOwn(VORTICE_DO_PORTAL_MAGICO, v) ? VORTICE_DO_PORTAL_MAGICO[v] : undefined
    if (parada === undefined || vortice === undefined) return null
    return { parada, pecas: [{ montar: vortice, animacao: ANIMACAO_DO_PORTAL_MAGICO, sentido: 1, escala: 'quadrada' }] }
  },
  // oscilar: o pêndulo do Clássico; o Quebrado tem o pêndulo caído.
  relogioDePe: soNaPrimeira({ parada: montarRelogioDePe, pecas: [{ montar: montarRelogioDePeQueMexe, animacao: ANIMACAO_DO_RELOGIO_DE_PE, sentido: 1, escala: 'quadrada' }] }),
  // oscilar: o braço e a lâmina só na Balançando (a Parada, a 1ª, é a lâmina a prumo, imóvel).
  laminaPendular: soNaVersao('balancando', { parada: montarLaminaPendular, pecas: [{ montar: montarLaminaPendularQueMexe, animacao: ANIMACAO_DO_LAMINA_PENDULAR, sentido: 1, escala: 'pegada' }] }),
  // piscar: a cabeça no vermelho tampa a do verde na 1ª metade do ciclo; só na versão Ciclo.
  semaforo: soNaVersao('ciclo', { parada: montarSemaforoCicloParado, pecas: [{ montar: montarSemaforoQueMexe, animacao: ANIMACAO_DO_SEMAFORO, sentido: 1, escala: 'pegada' }] }),
  // A leva de 15/12/2026. A bomba de pistão, o relógio de fachada, a roda de empurrar e o ventilador gigante ficam parados
  // por ora: com a peça separada, a sombra que a tela projeta dela não bate com a imagem inteira (o teste da sombra em
  // `pixi/pecasQueMexem.test.ts`). O desenho deles entra; a animação volta quando a sombra da peça bater.
  // girar: a agulha da bússola Girando (a 1ª).
  bussolaDePedestal: soNaPrimeira({ parada: montarBussolaDePedestal, pecas: giram(PECAS_QUE_GIRAM_DA_BUSSOLA_DE_PEDESTAL, 'quadrada') }),
  // piscar: os arcos da coluna Ativa (a 1ª); a Apagada não tem.
  colunaDeDescarga: soNaPrimeira({ parada: montarColunaDeDescargaSemArcos, pecas: [{ montar: montarColunaDeDescargaQueMexe, animacao: ANIMACAO_DA_COLUNA_DE_DESCARGA, sentido: 1, escala: 'pegada', efeito: 'faisca' }] }),
  // girar: o prato da antena, na grande e na pequena. A enferrujada emperrou: fica parada.
  antenaGiratoria: (versao) => {
    if (versao === 'enferrujada') return null
    const [parada, montar] = versao === 'pequena' ? [montarAntenaPequenaParada, montarAntenaPequenaQueMexe] : [montarAntenaGiratoriaParada, montarAntenaGiratoriaQueMexe]
    return { parada, pecas: giram([{ montar, animacao: ANIMACAO_DA_ANTENA_GIRATORIA }], 'quadrada') }
  },
  // girar: o tambor do guincho e o cone na cuba do britador, os dois na Girando (a 1ª).
  guinchoDeMina: soNaPrimeira({ parada: montarGuinchoDeMinaParado, pecas: giram([{ montar: montarGuinchoDeMinaQueMexe, animacao: ANIMACAO_DO_GUINCHO_DE_MINA }], 'quadrada') }),
  britador: soNaPrimeira({ parada: montarBritadorParado, pecas: giram([{ montar: montarBritadorQueMexe, animacao: ANIMACAO_DO_BRITADOR }], 'quadrada') }),
  // girar: o rotor do dínamo Girando (a 1ª).
  dinamoGigante: soNaPrimeira({ parada: montarDinamoGiganteFixo, pecas: [{ montar: montarDinamoGiganteQueMexe, animacao: ANIMACAO_DO_DINAMO_GIGANTE, sentido: 1, escala: 'quadrada' }] }),
}

/**
 * O vapor claro de água (as caldeiras), o cinza quente da terra (o respiradouro) e da fumaça (a chaminé), o verde da
 * poção (o caldeirão) e o roxo apagado do gás (o respiro blindado).
 */
const COR_DO_VAPOR_DA_CALDEIRA = 0xdcdad4
const COR_DO_VAPOR_DO_RESPIRADOURO = 0xa89c92
const COR_DO_VAPOR_DO_CALDEIRAO = 0xa9d3a0
const COR_DO_GAS_DO_RESPIRO = 0x84708f

const VAPORES: Readonly<Partial<Record<TipoMobilia, PelaVersao<VaporDoMovel>>>> = {
  // A Ligada (a 1ª); a Fria não solta vapor.
  caldeiraAVapor: (versao) => (versao === undefined ? { animacao: ANIMACAO_DO_CALDEIRA_A_VAPOR, escala: 'pegada', cor: COR_DO_VAPOR_DA_CALDEIRA, efeito: 'vapor' } : null),
  // O Ativo (o 1º) solta um fio, e o Só fumaça, uma coluna; o Adormecido não respira.
  respiradouroVulcanico: (versao) => {
    if (versao === 'adormecido') return null
    const vapor: VaporDoMovel = { animacao: ANIMACAO_DO_RESPIRADOURO_VULCANICO, escala: 'quadrada', cor: COR_DO_VAPOR_DO_RESPIRADOURO, efeito: 'vapor' }
    return versao === 'soFumaca' ? { ...vapor, coluna: true } : vapor
  },
  // Só o Verde borbulhando; o de hoje (o 1º) é o caldeirão parado.
  caldeirao: (versao) => (versao === 'verde' ? { animacao: ANIMACAO_DO_CALDEIRAO_VERDE, escala: 'quadrada', cor: COR_DO_VAPOR_DO_CALDEIRAO } : null),
  // A leva de 14/12/2026. A chaminé de aço e a de tijolo fumegam; a Apagada, não.
  chamineIndustrial: (versao) => (versao === 'apagada' ? null : { animacao: ANIMACAO_DA_CHAMINE_INDUSTRIAL, escala: 'quadrada', cor: COR_DO_VAPOR_DO_RESPIRADOURO, efeito: 'fumaca' }),
  // A Acesa (a 1ª); a Fria e a Rachada não soltam vapor.
  caldeiraColossal: (versao) => (versao === undefined ? { animacao: ANIMACAO_DA_CALDEIRA_COLOSSAL, escala: 'quadrada', cor: COR_DO_VAPOR_DA_CALDEIRA, efeito: 'vapor' } : null),
  // Só a Soltando gás; a Redonda (a 1ª) e a Persiana são a grade parada.
  respiroBlindado: (versao) => (versao === 'soltandoGas' ? { animacao: ANIMACAO_DO_RESPIRO_BLINDADO, escala: 'quadrada', cor: COR_DO_GAS_DO_RESPIRO, efeito: 'vapor' } : null),
  // A leva de 15/12/2026: o destilador Fervendo (o 1º), no vapor claro da caldeira; o Parado não solta vapor.
  destiladorIndustrial: (versao) => (versao === undefined ? { animacao: ANIMACAO_DO_DESTILADOR_INDUSTRIAL, escala: 'quadrada', cor: COR_DO_VAPOR_DA_CALDEIRA, efeito: 'vapor' } : null),
}

/** Os tipos com peça que mexe (girar, oscilar, piscar) em alguma versão. */
export const TIPOS_COM_PECA_QUE_MEXE: readonly TipoMobilia[] = TIPOS_MOBILIA.filter((tipo) => Object.hasOwn(MOVEIS_QUE_MEXEM, tipo) || TIPOS_DO_VAPOR_QUE_MEXEM.has(tipo) || TIPOS_DO_CEU_QUE_MEXEM.has(tipo) || TIPOS_DAS_BASES_QUE_MEXEM.has(tipo) || TIPOS_DA_BASE_POR_FORA_QUE_MEXEM.has(tipo) || TIPOS_DOS_PONTOS_QUE_MEXEM.has(tipo) || TIPOS_DO_VULCAO_QUE_MEXEM.has(tipo) || TIPOS_DO_DIESELPUNK_QUE_MEXEM.has(tipo) || TIPOS_DO_FROSTPUNK_QUE_MEXEM.has(tipo) || TIPOS_DA_MARINHA_DE_GUERRA_QUE_MEXEM.has(tipo) || TIPOS_DOS_PASSEIOS_QUE_MEXEM.has(tipo) || TIPOS_DAS_MEGAS_QUE_MEXEM.has(tipo))
/** Os tipos com vapor em alguma versão. */
export const TIPOS_COM_VAPOR: readonly TipoMobilia[] = TIPOS_MOBILIA.filter((tipo) => Object.hasOwn(VAPORES, tipo) || TIPOS_DO_VAPOR_COM_NUVEM.has(tipo) || TIPOS_DO_CEU_COM_NUVEM.has(tipo) || TIPOS_DA_BASE_POR_FORA_COM_NUVEM.has(tipo) || TIPOS_DO_VULCAO_COM_VAPOR.has(tipo) || TIPOS_DO_DIESELPUNK_COM_NUVEM.has(tipo) || TIPOS_DOS_PASSEIOS_COM_NUVEM.has(tipo) || TIPOS_DO_FROSTPUNK_COM_NUVEM.has(tipo) || TIPOS_DAS_MEGAS_COM_NUVEM.has(tipo))

function daVersao<T>(tabela: Readonly<Partial<Record<TipoMobilia, PelaVersao<T>>>>, tipo: TipoMobilia, versao: string | undefined): T | null {
  const pela = Object.hasOwn(tabela, tipo) ? tabela[tipo] : undefined
  return pela === undefined ? null : pela(versao)
}

/** A parte parada e as peças que mexem do tipo nesta versão (`versao` normalizada; `null` = não mexe). A `variante` só muda a do dirigível. */
export function movelQueMexe(tipo: TipoMobilia, versao: string | undefined, variante = 0): MovelQueMexe | null {
  const doVapor = versaoDoVapor(tipo, versao) ?? versaoDaBaseNoCeu(tipo, versao) ?? versaoDaBasePorFora(tipo, versao) ?? versaoDoPontoTuristico(tipo, versao) ?? versaoDoVulcao(tipo, versao) ?? versaoDoDieselpunk(tipo, versao) ?? versaoDoFrostpunk(tipo, versao) ?? versaoDaMarinhaDeGuerra(tipo, versao) ?? versaoDoPasseio(tipo, versao) ?? versaoDaMega(tipo, versao) ?? versaoDoCeu(tipo, versao, variante)
  return doVapor === null ? daVersao(MOVEIS_QUE_MEXEM, tipo, versao) : doVapor.mexe
}

/** O vapor do tipo nesta versão (`versao` normalizada; `null` = sem vapor). */
export function vaporDoMovel(tipo: TipoMobilia, versao: string | undefined, variante = 0): VaporDoMovel | null {
  const doVapor = versaoDoVapor(tipo, versao) ?? versaoDaBasePorFora(tipo, versao) ?? versaoDoVulcao(tipo, versao) ?? versaoDoDieselpunk(tipo, versao) ?? versaoDoPasseio(tipo, versao) ?? versaoDoFrostpunk(tipo, versao) ?? versaoDaMega(tipo, versao) ?? versaoDoCeu(tipo, versao, variante)
  return doVapor === null ? daVersao(VAPORES, tipo, versao) : doVapor.vapor
}

