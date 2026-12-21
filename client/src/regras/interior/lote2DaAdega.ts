import type { TipoMobilia } from '../../types/map'
import { ehMovelDeCimaDaMesa, ehMovelDoChao, tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import { FOLGA_DO_CANTO, porExato, type Ret, sobrepoe } from './baseDaSala'
import type { Colocada, PecaPosta } from './colocacao'
import { type GradeDaSala, type Lado, LADOS } from './gradeDaSala'
import { conferirNoMundo } from './naFace'
import { passagemLivre } from './grupoDoQuarto'
import { type Adega, desfazerTodas, fileira, medidaDe, naParedeEm, pontasDaParede } from './pecasDaAdega'
import { COLA, colarAoLado, distanciaEntreRets, encostar, type Posta } from './pecasDoBanheiro'
import { pegadaLocal, type PontoLocal } from './salao'

/*
 * OS OBJETOS DE IMAGEM DA ADEGA (3ª volta, 21/12/2026; as regras L-1 a L-12, com os números, em
 * `docs/design/referencias-casas/adega.md`, "Lote 1 e 2: onde cada objeto vai"). Quem chama: `arrumacaoAdega.ts`, só com
 * `OpcoesDaAdega.objetosDeImagem` ligada (ausente = ligada); desligada, nada daqui corre e a adega sai a de antes.
 *   L-1  o barril no cavalete de frente no lugar do de lado (`CAVALETE_DE_FRENTE`: o eixo já é norte-sul no desenho);
 *   L-2  as garrafeiras A, B e C da D, até 2 emendadas por parede do foco, sem 2 vizinhas iguais (`garrafeirasDoFoco`,
 *        `moduloNoCompletar`), cada uma MEIA peça na régua (`pesoNaRegua`);
 *   L-3  as 2 camadas na ponta do fundo da fileira (`camadasNaPonta`, pelo `tipoDa` de `fileira`);
 *   L-4  o barril-mesa à frente das mesas de provar da C e da mesa da fileira da B (`BARRIL_MESA`);
 *   L-5  a cadeira de barril no lugar da cadeira da D (`CADEIRA_DE_BARRIL`);
 *   L-6, L-7 o cesto de garrafas e o nicho de copos colados ao lado de um barril deitado (`juntoDeUmBarril`); o nicho é
 *        peça de parede e não conta na régua;
 *   L-8  a escada de pedra numa lateral da C, com o alto no canto e o pé livre (`escadaDePedra`); não conta na régua;
 *   L-9  o moinho de malte solto perto da tina da C, com a volta livre (`moinhoPertoDaTina`).
 * FORA (L-10 a L-12): a garrafeira dupla e a prensa de vara (não cabem com a mesa e o tonel, a conta no `adega.md`) e o
 * suporte de funis (o catálogo o marca de chão, sem ser de cima da mesa nem rente).
 */

/** L-1: o cavalete do porão de frente (0,8 de largura na parede, 1,2 de fundo, a torneira ao sul do desenho). */
export const CAVALETE_DE_FRENTE: TipoMobilia = 'barrilNoCavaleteNS'
/** L-2: os módulos da garrafeira, na ordem da fila A-B-C-A. */
export const MODULOS_DA_GARRAFEIRA: readonly TipoMobilia[] = ['garrafeira', 'garrafeiraB', 'garrafeiraC']
/** L-2: até tantos módulos emendados por parede do foco. */
export const MODULOS_POR_PAREDE = 2
/** L-3, L-4, L-5. */
export const DUAS_CAMADAS: TipoMobilia = 'barrisEmDuasCamadas'
export const BARRIL_MESA: TipoMobilia = 'barrilMesa'
export const CADEIRA_DE_BARRIL: TipoMobilia = 'cadeiraDeBarril'
/** L-6, L-7. */
export const CESTO_DE_GARRAFAS: TipoMobilia = 'cestoDeGarrafas'
export const NICHO_DE_COPOS: TipoMobilia = 'nichoDeCopos'
/** L-8, L-9 e a adega em que entram (casas). */
export const ESCADA_DE_PEDRA: TipoMobilia = 'escadaDePedra'
export const MOINHO_DE_MALTE: TipoMobilia = 'moinhoDeMalte'
export const CASAS_DA_ESCADA_E_DO_MOINHO = 40
/** L-9: o moinho a até 1,5 da tina (a margem das contas fica dentro), com 0,5 livre dos 4 lados, de quarto em quarto de casa. */
const MOINHO_DA_TINA = 1.45
const VOLTA_DO_MOINHO = 0.5
const PASSO_DO_MOINHO = 0.25
/** L-2: emendado = a até isto do vizinho (a cola é 0,03). */
const EMENDA = 0.05
/** L-6, L-7: a frente livre do cesto e do nicho. */
const FRENTE_DO_MIUDO = 0.5
/** A régua (§6): o módulo de 1,5 é meia garrafeira de 3 casas; o nicho (peça de parede) e a escada de pedra não contam. */
const PESO_DO_MODULO = 0.5
const MEIO_MODULO: ReadonlySet<TipoMobilia> = new Set(MODULOS_DA_GARRAFEIRA)
const FORA_DA_REGUA: ReadonlySet<TipoMobilia> = new Set([NICHO_DE_COPOS, ESCADA_DE_PEDRA])

/** O peso da peça na régua; com os tipos de antes, 1 se barra o passo e 0 se não (a conta de antes). */
export function pesoNaRegua(tipo: TipoMobilia): number {
  if (ehMovelDoChao(tipo) || ehMovelDeCimaDaMesa(tipo) || FORA_DA_REGUA.has(tipo)) return 0
  return MEIO_MODULO.has(tipo) ? PESO_DO_MODULO : 1
}

/** As peças postas desta tentativa que o lote usa de referência (os barris deitados e os módulos da garrafeira). */
export interface LoteDaAdega {
  readonly barris: Posta[]
  readonly modulos: Posta[]
}
export const novoLote = (): LoteDaAdega => ({ barris: [], modulos: [] })

const aindaPosta = (a: Adega, p: Posta): boolean => a.s.e.colocadas.includes(p.col)

/**
 * L-3: a fileira com as 2 camadas no 1º módulo (o da ponta do fundo; onde ela não fica de pé, o barril deitado, como antes)
 * e os barris deitados depois. Medido (21/12/2026): sem o barril deitado de reserva, a lateral em que as 2 camadas não
 * entravam ficava sem fileira (a 8x7 de 2 portas, s78, s156 e s180 médias, só com a fileira do outro lado).
 */
export const camadasNaPonta =
  (fileiraDeBarris: TipoMobilia) =>
  (k: number): readonly TipoMobilia[] =>
    k === 0 ? [DUAS_CAMADAS, fileiraDeBarris] : [fileiraDeBarris]

/**
 * L-2: as garrafeiras do foco, em `lados` na ordem, até 2 paredes com módulo: em cada uma, até `MODULOS_POR_PAREDE`
 * emendados a partir de uma ponta sorteada, na fila A-B-C-A (2 vizinhos nunca iguais). Devolve os módulos postos.
 */
export function garrafeirasDoFoco(a: Adega, peca: string, lados: readonly Lado[], paredes: number, boca: number): Posta[] {
  const postos: Posta[] = []
  let feitas = 0
  for (const lado of lados) {
    if (feitas >= paredes) break
    const de = a.s.sorte() < 0.5 ? -1 : 1
    const inicio = postos.length
    const linha = fileira(a, peca, MODULOS_DA_GARRAFEIRA[0], lado, { de, quantas: MODULOS_POR_PAREDE, frente: boca, cabe: () => true, tipoDa: (k) => [MODULOS_DA_GARRAFEIRA[(inicio + k) % MODULOS_DA_GARRAFEIRA.length]] })
    // A fileira pula o lugar que não serve (o arco de uma porta): o módulo depois do pulo não fica emendado e sai.
    const [primeiro, segundo] = linha
    if (primeiro !== undefined && segundo !== undefined && distanciaEntreRets(primeiro.ret, segundo.ret) > EMENDA) {
      desfazerTodas(a, [segundo.col])
      linha.length = 1
    }
    postos.push(...linha)
    if (linha.length > 0) feitas += 1
  }
  return postos
}

/**
 * L-2 no completar: o módulo emendado (0,03) a um já posto, na mesma parede, de tipo diferente dos vizinhos; sem lugar, numa
 * parede ainda sem módulo (assim nenhuma fila fica partida). Devolve o posto.
 */
export function moduloNoCompletar(a: Adega, peca: string, modulos: Posta[], boca: number, nota: (lado: Lado, ao: number) => number): Posta | null {
  const vivos = modulos.filter((m) => aindaPosta(a, m))
  for (const ref of [...vivos].reverse()) {
    for (const tipo of MODULOS_DA_GARRAFEIRA) {
      if (tipo === ref.col.tipo) continue
      const igualAoLado = (lado: Lado, corpo: Ret): boolean => vivos.some((m) => m.lado === lado && m.col.tipo === tipo && distanciaEntreRets(m.ret, corpo) <= EMENDA)
      const posta = colarAoLado(a, peca, tipo, ref, COLA, boca, (lado, _ao, corpo) => lado === ref.lado && !igualAoLado(lado, corpo))
      if (posta === null) continue
      modulos.push(posta)
      return posta
    }
  }
  const lados = LADOS.filter((l) => !vivos.some((m) => m.lado === l))
  const posta = lados.length === 0 ? null : encostar(a, peca, MODULOS_DA_GARRAFEIRA[modulos.length % MODULOS_DA_GARRAFEIRA.length], { frente: boca, lados, nota })
  if (posta !== null) modulos.push(posta)
  return posta
}

/** L-6 e L-7: a peça colada (0,03) ao lado de um barril deitado ainda posto, na mesma parede ou dobrando o canto. */
export function juntoDeUmBarril(a: Adega, peca: string, tipo: TipoMobilia, barris: readonly Posta[]): Posta | null {
  for (const ref of barris) {
    if (!aindaPosta(a, ref)) continue
    const posta = colarAoLado(a, peca, tipo, ref, COLA, FRENTE_DO_MIUDO)
    if (posta !== null) return posta
  }
  return null
}

/**
 * L-8: a escada de pedra com o lado comprido (o oeste do desenho) de costas numa lateral e o alto (o norte) no canto; a
 * oeste, o alto no canto do fundo (A13); a leste, girada, o alto no canto da parede da porta. O pé (o sul do desenho) com
 * `pe` livre fica guardado. Devolve a escada, ou `null` sem lugar.
 */
export function escadaDePedra(a: Adega, peca: string, pe: number): Colocada | null {
  for (const lado of ['oeste', 'leste'] satisfies Lado[]) {
    // O desenho com o oeste na parede: o norte dele um quarto de volta adiante da parede, no sentido de `LADOS`.
    const costas = LADOS[(LADOS.indexOf(lado) + 1) % LADOS.length]
    const { comprido } = medidaDe(a, ESCADA_DE_PEDRA, lado, costas)
    const [f0, f1] = pontasDaParede(a, lado)
    const altoNoFundo = lado === 'oeste'
    const ao = altoNoFundo ? f0 + FOLGA_DO_CANTO + comprido / 2 : f1 - FOLGA_DO_CANTO - comprido / 2
    const posta = naParedeEm(a, peca, ESCADA_DE_PEDRA, lado, ao, { frente: 0, costas })
    if (posta === null) continue
    const r = posta.ret
    const pe0: Ret = altoNoFundo ? { x1: r.x1, y1: r.y2, x2: r.x2, y2: r.y2 + pe } : { x1: r.x1, y1: r.y1 - pe, x2: r.x2, y2: r.y1 }
    if (!passagemLivre(a, pe0) || a.portas.some((d) => sobrepoe(pe0, d.frente))) {
      desfazerTodas(a, [posta.col])
      continue
    }
    a.livres.push(pe0)
    return posta.col
  }
  return null
}

/** As 4 faixas de `volta` em volta do retângulo, sem cortar nas paredes (o moinho fica solto, A-12). */
function emVolta(r: Ret, volta: number): Ret[] {
  return [
    { x1: r.x1, y1: r.y1 - volta, x2: r.x2, y2: r.y1 },
    { x1: r.x1, y1: r.y2, x2: r.x2, y2: r.y2 + volta },
    { x1: r.x1 - volta, y1: r.y1, x2: r.x1, y2: r.y2 },
    { x1: r.x2, y1: r.y1, x2: r.x2 + volta, y2: r.y2 },
  ]
}

/**
 * L-9: o moinho solto no primeiro lugar, do mais perto da tina para longe, a até `MOINHO_DA_TINA` dela, fora da frente das
 * portas e com `VOLTA_DO_MOINHO` livre dos 4 lados (guardada depois); o volante (o sul do desenho) para o lado da porta.
 */
export function moinhoPertoDaTina(a: Adega, peca: string, tina: TipoMobilia): Colocada | null {
  let ref: Ret | null = null
  for (const [c, r] of a.pegadas) if (c.tipo === tina && a.s.e.colocadas.includes(c)) ref = r
  if (ref === null) return null
  const t = ref
  const { w, h } = pegadaLocal(a.s, MOINHO_DE_MALTE, 'norte')
  const meio = { x: (t.x1 + t.x2) / 2, y: (t.y1 + t.y2) / 2 }
  const L = a.limite
  const centros: { p: PontoLocal; d: number }[] = []
  for (let x = L.x1 + w / 2; x <= L.x2 - w / 2; x += PASSO_DO_MOINHO) for (let y = L.y1 + h / 2; y <= L.y2 - h / 2; y += PASSO_DO_MOINHO) centros.push({ p: { x, y }, d: Math.hypot(x - meio.x, y - meio.y) })
  centros.sort((p, q) => p.d - q.d)
  for (const { p } of centros) {
    const r: Ret = { x1: p.x - w / 2, y1: p.y - h / 2, x2: p.x + w / 2, y2: p.y + h / 2 }
    if (distanciaEntreRets(r, t) > MOINHO_DA_TINA || a.portas.some((d) => sobrepoe(r, d.frente))) continue
    const volta = emVolta(r, VOLTA_DO_MOINHO)
    if (!volta.every((f) => passagemLivre(a, f))) continue
    const col = porExato(a, peca, MOINHO_DE_MALTE, p, 'norte')
    if (col === null) continue
    if (!a.deEmPe()) {
      desfazerTodas(a, [col])
      continue
    }
    a.livres.push(...volta)
    return col
  }
  return null
}

/**
 * A sorte que se repete (a da adega refeita como antes da imagem, como no banheiro): `gravar` sorteia e guarda; `repetir`
 * devolve os guardados do começo, na ordem, e depois sorteia (e guarda) os que faltam.
 */
export function sorteQueSeRepete(sorte: () => number): { readonly gravar: () => number; readonly repetir: () => number } {
  const gravados: number[] = []
  let lidos = 0
  const gravar = (): number => {
    const v = sorte()
    gravados.push(v)
    return v
  }
  const repetir = (): number => {
    const v = gravados[lidos]
    lidos += 1
    return v ?? gravar()
  }
  return { gravar, repetir }
}

/** L-13 (polimento B): o suporte de funis do teto e as mesas de provar da cave que o levam. */
const SUPORTE_DE_FUNIS: TipoMobilia = 'suporteDeFunis'
const MESAS_DO_SUPORTE: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['barrilMesa', 'mesa', 'mesaRedonda', 'mesaRedondaDeSeis'])

/**
 * L-13 (polimento B): na C, o suporte de funis pendurado sobre a mesa de provar (o meio no meio dela, o mesmo giro), logo
 * depois dela na lista, se a conferência no mundo (paredes, arco, contorno; nada por baixo conta) o deixa onde está.
 * Quem chama põe isto na adega escolhida: não muda a arrumação nem a régua.
 */
export function comSuporteDeFunis(g: GradeDaSala, pecas: readonly PecaPosta[], arrumacao: string | undefined): PecaPosta[] {
  const mesa = arrumacao === 'caveRica' ? pecas.find((p) => MESAS_DO_SUPORTE.has(p.tipo)) : undefined
  if (mesa === undefined) return [...pecas]
  const t = tamanhoPadrao(SUPORTE_DE_FUNIS, 'frente', g.lado)
  const suporte: PecaPosta = { peca: 'funis', tipo: SUPORTE_DE_FUNIS, x: mesa.x, y: mesa.y, giro: mesa.giro, largura: t.width, altura: t.height }
  const conferido = conferirNoMundo(g, [suporte], [false], []).pecas[0]
  if (conferido === undefined || conferido.x !== suporte.x || conferido.y !== suporte.y) return [...pecas]
  return pecas.flatMap((p) => (p === mesa ? [p, suporte] : [p]))
}
