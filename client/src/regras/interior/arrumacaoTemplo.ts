import type { TipoMobilia } from '../../types/map'
import type { Arranjo, QuantidadeDoInterior } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import type { Colocada } from './colocacao'
import { type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { idDaPeca } from './grupoDoQuarto'
import type { VarianteDoInterior } from './modelos'
import { type ArLivre, cenaDoArLivre, type CenaDoArLivre, type Montado, nosFundos, quebrarOVazio } from './pecasDoArLivre'
import { areaDePe, cabem, daEpoca, doFundo, emLinha, fundura, largura, meiaDo, naParedeDo, noEixo, par, parNasLaterais, parNosCantos, passadeira, sorteado, type Templo } from './pecasDoTemplo'
import { noChaoNaSala, soltoNaSala } from './pegadaNaSala'
import { pecasQueContam, pegadaLocal } from './salao'

/*
 * A ARRUMAÇÃO DO TEMPLO (no moderno, Capela) (22/12/2026, item 17), pelas regras TE-1 a TE-13 de
 * `docs/design/referencias-casas/templo.md`. Cada variante tem a sua:
 *   - a NAVE (a base, a R1 e a R6): o altar no fundo, no eixo da porta (TE-1); os bancos em dois blocos virados para ele
 *     (TE-3), uma fileira por casa (TE-4), com o corredor no meio (TE-5) e o tapete nele; as luzes e as estátuas em par
 *     (TE-8); a estante de leitura num canto da frente (TE-9); na nave larga, as colunas em par nos corredores do lado
 *     (TE-11). Na R6, o caixão no lugar do altar;
 *   - o SANTUÁRIO (a R2, a R3 e a sala estreita demais para a nave): a imagem no fundo com o altar na frente, os bancos
 *     de pedra só nas paredes do lado e o chão livre (TE-10), cortado pelo tapete; no salão, a colunata. Na R3, o
 *     caminho de lanternas do portal ao altar;
 *   - o CÍRCULO (a R5): o círculo no meio, os braseiros em volta, o ídolo no fundo e a laje entre os dois.
 * A enfermaria (R4) segue peça a peça: nenhuma referência mostra uma. `null` = o altar não cabe no eixo com fundo nenhum.
 */

type Quantidade = QuantidadeDoInterior

/** A sala menor que isto (lado, casas) é um oratório: o peça a peça já põe o altar e as velas. */
const LADO_MINIMO = 5
const CASAS_MINIMAS = 24
/** Os números das casas saem daqui, não da régua por peça: o teto é o da escolha do mestre. */
const CONTA = { fixas: 99, porCasa: { pobre: 0, medio: 0, rico: 0 }, folga: 0 }
/** Os móveis de pé tomam no máximo isto do chão. */
const AREA_MAXIMA = 0.46

/** TE-5: meio corredor do meio (as fileiras coladas nas paredes o deixam mais largo ou mais estreito). */
const MEIO_CORREDOR = 0.8
const MEIO_CORREDOR_MINIMO = 0.62
/** TE-6: até esta largura por dentro, sem corredor dos lados. */
const LARGURA_SEM_LATERAL = 6.5
/** O comprimento do banco de igreja do catálogo. */
const BANCO = 2
/**
 * Na capela estreita dois bancos de 2 casas não deixam uma casa inteira de corredor entre eles, e ninguém chega ao altar:
 * ali vão os bancos curtos.
 */
const BANCO_CURTO: TipoMobilia = 'bancoDeTronco'
const COMPRIMENTO_DO_CURTO = 1.5
const MEIO_CORREDOR_DA_ESTREITA = 1
/** TE-2: do altar à 1ª fileira; o mínimo da capela pequena, o da nave e o que passa do bom. */
const FRENTE_DO_ALTAR = { pequena: 1.45, nave: 2, maxima: 3 }
/** TE-7: da última fileira à parede da porta. */
const SAIDA = { pequena: 0.95, nave: 1.5 }
/** A nave funda (por dentro) a partir daqui usa os números da nave. */
const NAVE_FUNDA = 9.5
/** A sorte do banco de igreja, com encosto; o resto senta no banco corrido. */
const COM_ENCOSTO: Readonly<Record<'medieval' | 'moderno', Readonly<Record<'pobre' | 'medio' | 'rico', number>>>> = {
  medieval: { pobre: 0, medio: 0.7, rico: 1 },
  moderno: { pobre: 0, medio: 0.35, rico: 0.7 },
}
/** A sorte de a nave ter só o tapete diante do altar, e não a passadeira toda. */
const SO_DIANTE_DO_ALTAR = 0.3
/** Quantas das fileiras que cabem entram. */
const PARTE_DAS_FILEIRAS: Readonly<Record<Quantidade, number>> = { pouca: 0.62, media: 0.85, cheia: 1 }
/** TE-11: de uma coluna à outra. */
const ENTRE_COLUNAS = 3.4
/** Os pares de colunas da nave e da colunata. */
const PARES_DE_COLUNAS = 3
/** O banco da parede da porta e o da do altar deixam o canto para a peça dele. */
const DO_CANTO = 1.1
/** Quantos pares de colunas entram por peça que não é banco: mais que isto e elas passam da metade da sala. */
const COLUNAS_POR_PECA = 0.7
/** TE-9: a estante de leitura fora do eixo. */
const FORA_DO_EIXO = 1.6
/** A folga entre as peças coladas e a das contas de medida. */
const FOLGA = 0.03
/** TE-1: a porta até isto fora do meio da parede ainda é o eixo da nave; além disso, o altar fica no meio da sala. */
const PORTA_NO_MEIO = 1.1
/** Quanto do chão os móveis de pé tomam ao menos, pela quantidade (as referências vazias da §6 ficam perto do primeiro). */
const CHAO_TOMADO: Readonly<Record<Quantidade, number>> = { pouca: 0.155, media: 0.175, cheia: 0.2 }

/** O maior vazio que o templo aceita, em parte do chão, e o que `quebrarOVazio` aceita. */
const VAZIO_DO_TEMPLO = 0.33
const VAZIO_DO_GALPAO = 0.47

const ALTAR: TipoMobilia = 'altar'

/** A parede do altar: a oposta à porta primeiro (TE-1), depois as do lado; nunca a da porta. */
function fundosDo(cena: CenaDoArLivre): Lado[] {
  const { daPorta } = cena
  if (daPorta === undefined) return cena.altura >= cena.largura ? ['norte', 'sul'] : ['oeste', 'leste']
  const lados = LADOS.filter((l) => l !== daPorta && l !== OPOSTO[daPorta])
  return [OPOSTO[daPorta], ...(cena.sorte() < 0.5 ? lados : [...lados].reverse())]
}

/**
 * TE-1: o eixo é o da porta; quando a porta fica perto demais do canto para caber uma fileira de cada lado, o do meio da
 * sala (a capela de verdade com a porta fora do eixo também centra o altar na parede).
 */
function eixoDa(a: ArLivre, meia: number): number {
  const L = a.limite
  const meio = (L.x1 + L.x2) / 2
  const naParedeDaPorta = a.entrada.y >= L.y2 - 0.5
  if (!naParedeDaPorta || Math.abs(a.entrada.x - meio) > PORTA_NO_MEIO) return meio
  return Math.min(a.entrada.x - L.x1, L.x2 - a.entrada.x) >= meia - FOLGA ? a.entrada.x : meio
}

/** O corredor do meio, do altar à porta, que nenhum móvel pisa. */
function guardarOCorredor(t: Templo, de: number, meio: number): void {
  t.a.livres.push({ x1: t.eixo - meio, y1: doFundo(t, de), x2: t.eixo + meio, y2: t.a.limite.y2 })
}

const daRiqueza = <T>(t: Templo, por: Readonly<Record<'pobre' | 'medio' | 'rico', T>>): T => por[t.a.padrao]

/** O foco posto no eixo: a peça e onde ela acaba, a partir do fundo. */
interface Foco {
  readonly col: Colocada
  readonly meiaLargura: number
  readonly comeco: number
  readonly fim: number
}

function porFoco(t: Templo, tipo: TipoMobilia, d: number, costas: Lado = 'norte'): Foco | null {
  const antes = t.a.s.e.colocadas.length
  const ret = noEixo(t, tipo, d, { firme: true, costas, peca: t.a.cena.variante.principal })
  if (ret === null) return null
  return { col: t.a.s.e.colocadas[antes], meiaLargura: (ret.x2 - ret.x1) / 2, comeco: d, fim: ret.y2 - t.a.limite.y1 }
}

/** Do fundo ao altar: na sala rasa ele quase encosta; na nave, sobra a passagem por trás (TE-1: até 2 casas). */
const atrasDoAltar = (t: Templo): number => {
  const f = fundura(t)
  return f < 8 ? 0.15 : f < NAVE_FUNDA ? 0.5 : 0.7 + 0.6 * t.sorte()
}

/** TE-8: o par de luzes dos lados do altar, e atrás dele a cruz ou o par de estandartes, quando há espaço. */
function vestirOAltar(t: Templo, foco: Foco, luz: readonly TipoMobilia[]): TipoMobilia | null {
  if (!t.enfeites) return null
  const y = (foco.comeco + foco.fim) / 2
  const tipo = sorteado(t, luz)
  if (tipo !== null) {
    const { w } = pegadaLocal(t.a.s, tipo, 'norte')
    for (const folga of [0.35, 0.12]) if (par(t, tipo, { dx: foco.meiaLargura + folga + w / 2, y })) break
  }
  if (foco.comeco >= 0.65) noEixo(t, 'cruzDeMadeira', 0.02)
  return tipo
}

/** O que vai nos cantos do fundo, em par: nunca o mesmo dos lados do altar. */
function cantosDoFundo(t: Templo, tipos: readonly TipoMobilia[], luz: TipoMobilia | null): TipoMobilia | null {
  const tipo = t.enfeites ? sorteado(t, tipos.filter((x) => x !== luz)) : null
  if (tipo !== null) parNosCantos(t, tipo)
  return tipo
}

/** Uma peça solta a `dx` do eixo, com a beira da frente em `ate` (a partir do fundo), do lado `s` ou do outro. */
function deUmDosLados(t: Templo, tipo: TipoMobilia, dx: number, ate: number, s: number): boolean {
  if (!cabem(t, 1) || !daEpoca(t, tipo)) return false
  const { w, h } = pegadaLocal(t.a.s, tipo, 'norte')
  const longe = Math.min(dx, meiaDo(t) - w / 2 - 0.05)
  if (longe - w / 2 < FORA_DO_EIXO - 0.7) return false
  return soltoNaSala(t.a, { peca: idDaPeca(t.a.cena.variante, tipo), tipo, centro: { x: t.eixo + s * longe, y: doFundo(t, ate - h / 2) }, costas: 'norte', volta: 0 }) !== null
}

/** Da estante de leitura à primeira fileira: com menos que isto na nave, um banco fica sem chegada; na capela rasa ela encosta. */
const DA_ESTANTE_AO_BANCO = { nave: 1.6, pequena: 0.35 }
/** O tanto que a estante passa da frente do altar, no mínimo. */
const DO_ALTAR_A_ESTANTE = 0.7

/**
 * TE-9: na frente, a estante de leitura de um lado; do outro, o piano (a moderna que não é pobre), o fogão (a pobre, P02)
 * ou, na nave de dois bancos por lado, a outra estante (o ambão), para quem senta na ponta também ter o que olhar.
 */
function cantosDaFrente(t: Templo, foco: Foco, f: Fileiras): void {
  const s = t.sorte() < 0.5 ? -1 : 1
  const larga = f.dxs.length > 1
  const dx = larga ? f.dxs[1] - 0.7 : foco.meiaLargura + 1.1
  const ate = fundura(t) < NAVE_FUNDA ? f.primeira - DA_ESTANTE_AO_BANCO.pequena : Math.max(f.primeira - DA_ESTANTE_AO_BANCO.nave, foco.fim + DO_ALTAR_A_ESTANTE)
  if (!deUmDosLados(t, 'pedestalComLivro', dx, ate, s)) deUmDosLados(t, 'pedestalComLivro', dx, ate, -s)
  if (larga) {
    deUmDosLados(t, 'pedestalComLivro', dx, ate, -s)
    return
  }
  const parede: Lado = s < 0 ? 'leste' : 'oeste'
  const pobre = t.a.padrao === 'pobre'
  const outra: TipoMobilia = pobre ? 'salamandra' : 'piano'
  if (!t.enfeites || (!pobre && t.a.cena.epoca === 'medieval') || !daEpoca(t, outra) || fundura(t) < (pobre ? 7 : NAVE_FUNDA)) return
  const { w } = pegadaLocal(t.a.s, outra, 'norte')
  for (const p of [parede, OPOSTO[parede]]) for (const d of [0.3, 0.05]) if (naParedeDo(t, outra, p, doFundo(t, f.primeira - d - w / 2), 0.5)) return
}

interface Fileiras {
  readonly tipo: TipoMobilia
  /** Quantas peças por lado em cada fileira, e a distância do eixo ao meio de cada uma. */
  readonly dxs: readonly number[]
  readonly alto: number
  readonly passo: number
  readonly n: number
  readonly cabem: number
  /** O começo da 1ª, a partir do fundo. */
  readonly primeira: number
  readonly saida: number
}

/** As fileiras que a nave leva: quantas cabem entre o altar e a porta, e quantas entram pela quantidade. */
function fileirasDa(t: Templo, tipo: TipoMobilia, meio: number, fimDoAltar: number): Fileiras | null {
  const f = fundura(t)
  const { h: alto } = pegadaLocal(t.a.s, tipo, 'sul')
  // O banco de capela já são duas fileiras; o corrido, uma por casa (TE-4).
  const passo = alto > 1 ? alto + 0.02 : 1
  const pequena = f < NAVE_FUNDA
  const frente = pequena ? FRENTE_DO_ALTAR.pequena : FRENTE_DO_ALTAR.nave
  const saida = pequena ? SAIDA.pequena : SAIDA.nave
  const livre = f - fimDoAltar - frente - saida
  const quantasCabem = Math.floor((livre - alto) / passo + 1 + 1e-6)
  if (quantasCabem < 1) return null
  // Na média, às vezes uma a menos: duas capelas do mesmo tamanho não têm os mesmos bancos.
  const aMenos = t.a.cena.quantidade === 'media' && t.sorte() < 0.4 ? 1 : 0
  const inteiras = Math.round(quantasCabem * PARTE_DAS_FILEIRAS[t.a.cena.quantidade])
  const n = Math.max(1, inteiras > 2 ? inteiras - aMenos : inteiras)
  const sobra = livre - ((n - 1) * passo + alto)
  const lado = meiaDo(t) - meio
  const { w: largo } = pegadaLocal(t.a.s, tipo, 'sul')
  const porLado = lado >= 2 * BANCO + 1.5 ? 2 : 1
  const dxs: number[] = []
  for (let k = 0; k < porLado; k += 1) dxs.push(meio + largo / 2 + k * (largo + 0.04))
  return { tipo, dxs, alto, passo, n, cabem: quantasCabem, primeira: fimDoAltar + frente + Math.min(sobra * (0.15 + 0.5 * t.sorte()), FRENTE_DO_ALTAR.maxima - frente), saida }
}

/** TE-3 e TE-4: as fileiras, do altar para a porta, em dois blocos iguais; a que o caminho de outra porta corta anda. */
function porFileiras(t: Templo, f: Fileiras): number {
  const ate = fundura(t) - Math.min(f.saida, SAIDA.pequena)
  const dosDoisLados = [...f.dxs.map((d) => -d), ...f.dxs]
  let postas = 0
  for (let y = f.primeira; postas < f.n && y + f.alto <= ate + 1e-6; ) {
    const linha = { y: y + f.alto / 2, costas: 'sul' as const, peca: 'bancos' }
    const inteira = emLinha(t, f.tipo, dosDoisLados, linha)
    // O caminho de uma porta do lado corta um dos blocos: a fileira fica só do outro.
    const meia = inteira || [f.dxs.map((d) => -d), f.dxs].some((lado) => emLinha(t, f.tipo, lado, linha))
    if (inteira) postas += 1
    else if (meia) postas += 0.5
    y += meia ? f.passo : 0.5
  }
  return postas
}

/** O pilar trabalhado é mais de quem tem; a coluna lisa serve a todos. */
const aColuna = (t: Templo): TipoMobilia => (t.sorte() < daRiqueza(t, { pobre: 0, medio: 0.35, rico: 0.75 }) ? 'pilar' : 'colunaLisa')

/**
 * TE-11: as colunas em par, no corredor do lado, encostadas no bloco dos bancos. Com pouca coisa em volta elas ficam de
 * fora: a sala viraria um depósito de colunas.
 */
function colunas(t: Templo, tipo: TipoMobilia, dx: number, de: number, ate: number, maximo: number): void {
  const outras = pecasQueContam(t.a.s)
  const n = Math.min(maximo, Math.floor(outras * COLUNAS_POR_PECA), Math.max(2, Math.floor((ate - de) / ENTRE_COLUNAS) + 1))
  if (n < 2) return
  for (let k = 0; k < n; k += 1) par(t, tipo, { dx, y: de + ((ate - de) * k) / (n - 1), peca: 'coluna' })
}

/** O par que ocupa as paredes do lado, de casa em casa, até `n` pares. */
function nasLaterais(t: Templo, tipos: readonly TipoMobilia[], de: number, ate: number, n: number, frente: number): number {
  let postas = 0
  if (n <= 0) return 0
  const passo = Math.max(0.5, (ate - de) / Math.max(1, n))
  for (let k = 0; k < n; k += 1) {
    const tipo = tipos[k % tipos.length]
    if (daEpoca(t, tipo) && parNasLaterais(t, tipo, de + passo * (k + 0.5), frente)) postas += 1
  }
  return postas
}

/**
 * O que falta para a sala não ficar vazia: os bancos (ou as figuras) das paredes do lado, virados para o meio (TE-12), as
 * peças da parede da porta e dos cantos dela, até os móveis tomarem `CHAO_TOMADO` do chão.
 */
function completar(t: Templo, de: number, ate: number, daPorta: readonly TipoMobilia[], banco: TipoMobilia): void {
  const { a } = t
  const alvo = CHAO_TOMADO[a.cena.quantidade] * a.cena.casas
  const falta = (): boolean => areaDePe(t) < alvo
  const quantos = Math.max(1, Math.floor((ate - de) / 2.3))
  const passos: (() => void)[] = []
  for (let k = 0; k < quantos; k += 1) passos.push(() => void parNasLaterais(t, banco, de + ((ate - de) * (k + 0.5)) / quantos, 0.45))
  // Os cantos da porta e a parede dela, dos dois lados.
  for (const tipo of daPorta) if (daEpoca(t, tipo)) passos.splice(Math.floor(t.sorte() * (passos.length + 1)), 0, () => void (t.enfeites && parNosCantos(t, tipo, 'sul')))
  for (const lado of ['sul', 'norte'] as const) passos.push(() => void parNosCantos(t, banco, lado, DO_CANTO, 0.4))
  // A porta fora do meio só deixa um dos dois lugares: um banco só é melhor que o vazio.
  const { w } = pegadaLocal(a.s, banco, 'sul')
  for (const lado of ['sul', 'norte'] as const) for (const ao of [a.limite.x1 + w / 2 + DO_CANTO, a.limite.x2 - w / 2 - DO_CANTO]) passos.push(() => void naParedeDo(t, banco, lado, ao, 0.4))
  for (const passo of passos) if (falta()) passo()
  // O vazio de `quebrarOVazio` é o do galpão, 47% do chão: a sala entra na conta menor, para valer o do templo.
  const { casas } = a.cena
  quebrarOVazio({ ...a, alvo: a.s.e.colocadas.length, cena: { ...a.cena, casas: (casas * VAZIO_DO_TEMPLO) / VAZIO_DO_GALPAO } }, t.enfeites ? [banco, 'vaso'] : [banco])
}

/** TE-6: a capela sem corredor dos lados, onde só cabem os bancos curtos. */
const capelaEstreita = (a: ArLivre): boolean => a.limite.x2 - a.limite.x1 <= LARGURA_SEM_LATERAL

/**
 * Meio corredor do meio, em casas. Na nave ele abre até ter uma casa inteira livre: com o eixo na divisa de duas casas, os
 * bancos dos dois lados tocavam as duas, ninguém passava pelo meio e um dos blocos não entrava.
 */
function meioDoCorredor(a: ArLivre, eixo: number): number {
  if (capelaEstreita(a)) return Math.min(MEIO_CORREDOR_DA_ESTREITA, (a.limite.x2 - a.limite.x1) / 2 - COMPRIMENTO_DO_CURTO - FOLGA)
  return Math.max(MEIO_CORREDOR, 1 - Math.abs(eixo - Math.round(eixo)))
}

/** A nave com os bancos (templo.md §2 A e D). */
function nave(t: Templo, foco: Foco, bancosDepoisDe = foco.fim): number {
  const { a } = t
  const medieval = a.cena.epoca === 'medieval'
  const deEncosto = t.sorte() < COM_ENCOSTO[a.cena.epoca][a.padrao]
  const banco: TipoMobilia = capelaEstreita(a) ? BANCO_CURTO : deEncosto ? 'bancosDeCapela' : 'bancoCorrido'
  const meio = meioDoCorredor(a, t.eixo)
  const f = fileirasDa(t, banco, meio, bancosDepoisDe)
  if (f === null) return 0
  guardarOCorredor(t, foco.fim, Math.min(meio, MEIO_CORREDOR) - 0.12)
  const luz = vestirOAltar(t, foco, daRiqueza(t, { pobre: ['velasEOferendas'], medio: ['velasEOferendas', 'candelabroDeChao', 'vaso'], rico: ['candelabroDeChao', 'velasEOferendas', 'vaso'] }))
  cantosDaFrente(t, foco, f)
  const noFundo = a.padrao === 'pobre' ? null : cantosDoFundo(t, ['estatua', 'estatua', 'velasEOferendas', 'vaso'], luz)
  const bloco = f.dxs[f.dxs.length - 1] + pegadaLocal(a.s, banco, 'sul').w / 2
  const lateral = meiaDo(t) - bloco
  const fim = f.primeira + (f.n - 1) * f.passo + f.alto
  // As colunas antes dos bancos: elas dizem que a nave é grande, e o teto de peças conta tudo.
  if (medieval && a.padrao !== 'pobre' && lateral >= 1) colunas(t, aColuna(t), lateral >= 1.7 ? bloco + 0.52 : meiaDo(t) - 0.52, f.primeira - 0.6, fim - 0.3, PARES_DE_COLUNAS)
  const postas = porFileiras(t, f)
  if (a.padrao !== 'pobre' || !medieval) passadeira(t, foco.fim + 0.35, fundura(t) - 1.1, t.sorte() < SO_DIANTE_DO_ALTAR)
  completar(t, foco.fim, fundura(t) - 0.6, (['vaso', 'estatua'] as const).filter((x) => x !== luz && x !== noFundo), a.padrao === 'pobre' ? 'bancoCorrido' : 'bancoDePedra')
  return Math.min(1, postas / Math.max(1, Math.min(f.n, 3)))
}

/** O santuário sem bancos no meio (templo.md §2 B): a imagem, o altar, os bancos das paredes e o chão livre. */
function santuario(t: Templo, foco: Foco): number {
  const { a } = t
  const f = fundura(t)
  guardarOCorredor(t, foco.fim, 0.6)
  const luz = vestirOAltar(t, foco, ['velasEOferendas', 'candelabroDeChao', 'vaso'])
  const noFundo = cantosDoFundo(t, daRiqueza(t, { pobre: ['velasEOferendas', 'vaso'], medio: ['velasEOferendas', 'estatua', 'vaso'], rico: ['estatua', 'velasEOferendas'] }), luz)
  const de = foco.fim + 0.3
  const ate = f - 0.9
  const banco: TipoMobilia = 'bancoDePedra'
  const quantos = Math.max(1, Math.floor((ate - de) / 2.4))
  if (largura(t) >= 9) colunas(t, aColuna(t), Math.min(meiaDo(t) - 1.9, 3.1), foco.fim + 0.9, ate - 0.6, PARES_DE_COLUNAS)
  const pares = nasLaterais(t, [banco], de, ate, Math.max(1, Math.round(quantos * PARTE_DAS_FILEIRAS[a.cena.quantidade])), 0.6)
  passadeira(t, foco.fim + 0.35, f - 0.9, t.sorte() < SO_DIANTE_DO_ALTAR)
  completar(t, de, ate, (['estatua', 'vaso'] as const).filter((x) => x !== luz && x !== noFundo), banco)
  return pares > 0 ? 1 : 0.6
}

/** A sala que recebe o par de estátuas de besta, de 2x2 cada, guardando a entrada (casas). */
const CASAS_DAS_BESTAS = 80

/** O caminho de lanternas do santuário oriental: em pares, da entrada ao altar, com o incenso no eixo. */
function caminhoDeLanternas(t: Templo, foco: Foco): number {
  const f = fundura(t)
  const lanterna: TipoMobilia = 'lanternaDePedra'
  const de = foco.fim + 1
  const ate = f - 1.5
  const dx = Math.min(1.6 + 0.7 * t.sorte(), largura(t) / 2 - 1.2)
  const cabemPares = Math.max(1, Math.min(4, Math.floor((ate - de) / 2.2) + 1))
  const n = cabemPares > 2 && t.sorte() < 0.5 ? cabemPares - 1 : cabemPares
  let postas = 0
  for (let k = 0; k < n; k += 1) if (par(t, lanterna, { dx, y: n === 1 ? (de + ate) / 2 : de + ((ate - de) * k) / (n - 1), peca: 'lanternas' })) postas += 1
  nasLaterais(t, ['bancoDePedra'], foco.fim + 1.6, ate, Math.max(1, Math.floor((ate - foco.fim) / 3.4)), 0.5)
  // As luzes depois dos bancos: com poucas peças na conta, são eles que dizem que alguém vem aqui.
  const luz = vestirOAltar(t, foco, ['vaso', 'velasEOferendas'])
  const noFundo = cantosDoFundo(t, ['velasEOferendas', 'vaso', 'estatua'], luz)
  if (t.enfeites) {
    const sino = pegadaLocal(t.a.s, 'sinoNoSuporte', 'norte')
    const s = t.sorte() < 0.5 ? -1 : 1
    if (daEpoca(t, 'sinoNoSuporte') && cabem(t, 1)) soltoNaSala(t.a, { peca: 'sino', tipo: 'sinoNoSuporte', centro: { x: t.eixo + s * (largura(t) / 2 - sino.w / 2 - 0.15), y: doFundo(t, foco.fim + 0.6 + sino.h / 2) }, costas: 'norte', volta: 0 })
  }
  guardarOCorredor(t, foco.fim, 0.6)
  const daEntrada: readonly TipoMobilia[] = t.a.cena.casas >= CASAS_DAS_BESTAS ? ['estatuaDeBesta', 'estatua', 'vaso'] : ['estatua', 'vaso']
  completar(t, foco.fim + 1.6, ate, daEntrada.filter((x) => x !== luz && x !== noFundo), 'bancoDePedra')
  passadeira(t, foco.fim + 0.35, f - 0.9, t.sorte() < SO_DIANTE_DO_ALTAR)
  return postas > 0 ? 1 : 0.5
}

/** O círculo do culto: ele no meio, os braseiros em volta, o ídolo no fundo, a laje entre os dois. */
function ritual(t: Templo): Montado | null {
  const { a } = t
  const f = fundura(t)
  const idolo = sorteado(t, a.padrao === 'rico' ? ['idoloDourado', 'estatuaDeBesta', 'estatuaEncapuzada'] : ['estatuaEncapuzada', 'estatuaDeBesta'])
  const doIdolo = idolo === null ? 0 : pegadaLocal(a.s, idolo, 'norte').h
  const comLaje = f >= doIdolo + 5.2
  // O círculo no meio da sala; na rasa, desce até caber depois do ídolo e da laje.
  const centro = Math.max(f * 0.52, doIdolo + (comLaje ? 1.9 : 0.5) + 1)
  const circulo = noChaoNaSala(a, a.cena.variante.principal, 'circuloMagico', { x: t.eixo, y: doFundo(t, centro) }, 'norte')
  if (circulo === null) return null
  let feito = 1
  if (idolo !== null && noEixo(t, idolo, 0.03, { peca: 'idolo' }) === null) feito -= 0.4
  if (comLaje) noEixo(t, 'lajeDeSacrificio', centro - 1.45 - 1, { peca: 'laje' })
  const fogo = sorteado(t, ['braseiro', 'braseiroDeChamaFria', 'pilarComBraseiro']) ?? 'velasEOferendas'
  const canto = Math.min(1.75, meiaDo(t) - 0.55)
  let fogos = 0
  for (const dy of [-canto, canto]) if (par(t, fogo, { dx: canto, y: centro + dy, peca: 'braseiros' })) fogos += 1
  if (fogos === 0) feito -= 0.4
  if (meiaDo(t) >= 3.6 && f >= 7) colunas(t, aColuna(t), Math.min(meiaDo(t) - 0.55, 3.6), 1.4, f - 1.4, PARES_DE_COLUNAS)
  if (t.enfeites) {
    parNosCantos(t, fogo === 'velasEOferendas' ? 'vaso' : 'velasEOferendas')
    const s = t.sorte() < 0.5 ? -1 : 1
    if (!deUmDosLados(t, 'pedestalComLivro', 2.3, centro + 0.4, s)) deUmDosLados(t, 'pedestalComLivro', 2.3, centro + 0.4, -s)
    if (a.padrao === 'pobre' && cabem(t, 1)) noChaoNaSala(a, 'sangue', 'sangueNoChao', { x: t.eixo - s * 1.2, y: doFundo(t, centro + 1.9) }, 'norte')
  }
  // As figuras encapuzadas, em par, nas paredes do lado: olham o círculo.
  completar(t, 0.6, f - 0.6, ['estatuaEncapuzada', 'vaso'], 'estatuaEncapuzada')
  return { foco: [circulo.col], inteiro: feito }
}

/** O velório: o caixão no lugar do altar, a família no sofá da frente e os bancos atrás dela. */
function velorio(t: Templo, foco: Foco): number {
  const sofa: TipoMobilia = 'sofa'
  const { w, h } = pegadaLocal(t.a.s, sofa, 'sul')
  const familia = par(t, sofa, { dx: meioDoCorredor(t.a, t.eixo) + w / 2, y: foco.fim + 1.05 + h / 2, costas: 'sul', peca: 'familia' })
  return nave(t, foco, familia ? foco.fim + h : foco.fim)
}

/** Monta a tentativa da variante; `null` = o foco não cabe com este fundo. */
function montar(a: ArLivre, enfeites: boolean): Montado | null {
  const { variante, epoca, sorte } = a.cena
  const estreita = a.limite.x2 - a.limite.x1 < 2 * (COMPRIMENTO_DO_CURTO + MEIO_CORREDOR_MINIMO)
  const daNave = !estreita && variante.id !== 'capelaSemBancos' && variante.id !== 'santuarioOriental'
  const doMeioAoFim = capelaEstreita(a) ? MEIO_CORREDOR_DA_ESTREITA + COMPRIMENTO_DO_CURTO : MEIO_CORREDOR + BANCO
  const t: Templo = { a, eixo: eixoDa(a, daNave ? doMeioAoFim : 1.8), enfeites, sorte }
  if (variante.id === 'ritualDoCulto') return ritual(t)
  if (daNave) {
    const foco = variante.id === 'velorio' ? porFoco(t, 'caixao', atrasDoAltar(t), 'leste') : porFoco(t, ALTAR, atrasDoAltar(t))
    return foco === null ? null : { foco: [foco.col], inteiro: variante.id === 'velorio' ? velorio(t, foco) : nave(t, foco) }
  }
  // TE-D: a imagem no meio do fundo e o altar na frente dela; na sala rasa, só o altar.
  const comImagem = enfeites && fundura(t) >= 5.4
  const foco = porFoco(t, ALTAR, comImagem ? 1.35 : atrasDoAltar(t))
  if (foco === null) return null
  if (comImagem) noEixo(t, epoca === 'medieval' && a.padrao !== 'pobre' && sorte() < 0.7 ? 'estatua' : 'cruzDeMadeira', 0.03, { peca: 'imagem' })
  return { foco: [foco.col], inteiro: variante.id === 'santuarioOriental' ? caminhoDeLanternas(t, foco) : santuario(t, foco) }
}

/** As variantes sem referência: seguem peça a peça. */
const SEM_REFERENCIA: ReadonlySet<string> = new Set(['enfermaria'])

/** `null` = não vale nesta sala: o `arranjar` segue peça a peça, como sempre. */
export function arrumarTemplo(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  if (SEM_REFERENCIA.has(variante.id)) return null
  const conta = cenaDoArLivre(grade, variante, o, reservada, sorte, CONTA)
  if (conta === null || Math.min(conta.largura, conta.altura) < LADO_MINIMO || conta.casas < CASAS_MINIMAS) return null
  // A nota é toda da arrumação (`inteiro`): a conta de peças por casa é a das fileiras, não a de `pecasDoArLivre.ts`.
  const cena: CenaDoArLivre = { ...conta, alvo: 0, piso: 0, teto: o.teto }
  return nosFundos(cena, fundosDo(cena), AREA_MAXIMA * conta.casas, (a) => montar(a, o.enfeites))
}
