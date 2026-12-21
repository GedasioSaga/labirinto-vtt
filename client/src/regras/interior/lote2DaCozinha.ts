import type { TipoMobilia } from '../../types/map'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { QuantidadeDoInterior } from './arranjo'
import { medidaNaParede, naFaceDa, porExato, type Ret, temParede } from './baseDaSala'
import type { Colocada } from './colocacao'
import { FOGO_DA_PORTA } from './ganchosDaCozinha'
import { type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { naFaixaDa, passagemLivre } from './grupoDoQuarto'
import {
  type Cozinha, juntoDoFogoNoLado, type Modulo, naPontaDaLinhaNoLado, naFrenteDaPorta, paredesDasPortas, pertoDaPorta, type PlanoDaFila,
} from './linhaDaCozinha'
import type { ArrumacaoDaCozinha } from './modelos'

/*
 * OS OBJETOS DE IMAGEM DA COZINHA (3ª volta, 20/12/2026; as regras L-1 a L-16, com os números, em
 * `docs/design/referencias-casas/cozinha.md`, "Lote 1 e 2: onde cada objeto vai"). Tudo desliga junto pela opção
 * `OpcoesDaCozinha.objetosDeImagem` (ausente = ligado; `false` = a cozinha de antes, igual byte a byte: nada daqui gasta
 * a sorte com ela desligada):
 *   L-1, L-2: as bancadas A e B no lugar do armário da fila, alternadas (`planosComImagem`, só os planos retos: a
 *     bancada de canto, L-3, ficou fora);
 *   L-4, L-6, L-7: o fogão a lenha (D pobre), o a gás (D média) e o vitoriano (D rica, senão o a gás) no lugar do
 *     `fogao` (`fogoesDaD`);
 *   L-5: a caixa de lenha colada no fogão a lenha, do lado da fornalha (`caixaDeLenha`);
 *   L-8: a ilha no lugar do balcão com as 2 banquetas (`ILHA`);
 *   L-9, L-10: a prateleira de pratos (C) e a barra de panelas (B, D média e rica) pendurados perto do fogo, fora da
 *     régua, e que só ficam se não tiram a chegada a pé de ninguém (`penduradosDaCozinha`);
 *   L-11, L-12: a trempe e o cepo na lista de completar (`extrasComImagem`);
 *   L-13: o forno de pão de parede na parede do lado da lareira, na C grande (`fornoDePao`);
 *   L-14: a cadeira de bebê no lugar da última cadeira da mesa (`cadeirasComBebe`).
 * Fora (L-15, L-16): o espeto da lareira e o aro de caça do teto.
 */

/** Uma peça de completar: o tipo, a frente livre, no canto, colada no fogo, emendada na linha e se pode repetir. */
export interface ExtraDaCozinha {
  readonly tipo: TipoMobilia
  readonly frente: number
  readonly canto?: boolean
  readonly junto?: boolean
  /** Emendada na ponta da linha do fogo (o armário do pobre moderno: a bancada não fica solta noutra parede). */
  readonly naLinha?: boolean
  readonly repete?: boolean
  /** Fora da parede de uma porta que já tem 2 peças (a 3ª volta (d)), também na C, que completa sem essa regra. */
  readonly longeDaPortaCheia?: boolean
}

/** L-12: a frente livre do cepo (a da peça solta de parede). */
const FRENTE_DO_CEPO = 0.5
const TREMPE: ExtraDaCozinha = { tipo: 'trempeComPanela', frente: 0, junto: true, longeDaPortaCheia: true }
const CEPO: ExtraDaCozinha = { tipo: 'cepoDeCortar', frente: FRENTE_DO_CEPO, longeDaPortaCheia: true }

/** Põe `novas` logo depois da primeira peça do tipo `depois` (sem ela, no fim). */
function depoisDe(extras: readonly ExtraDaCozinha[], depois: TipoMobilia, novas: readonly ExtraDaCozinha[]): ExtraDaCozinha[] {
  const i = extras.findIndex((e) => e.tipo === depois)
  return i < 0 ? [...extras, ...novas] : [...extras.slice(0, i + 1), ...novas, ...extras.slice(i + 1)]
}

/**
 * L-11, L-12: a lista de completar com a trempe e o cepo. Na A a trempe fica no lugar do caldeirão e o cepo depois da
 * prateleira; na B os dois depois da prateleira; na C o cepo depois das panelas; na D, nada.
 */
export function extrasComImagem(arrumacao: ArrumacaoDaCozinha, extras: readonly ExtraDaCozinha[]): readonly ExtraDaCozinha[] {
  if (arrumacao === 'fogoDeCanto') return depoisDe(extras.map((e) => (e.tipo === 'caldeirao' ? TREMPE : e)), 'prateleiraDePotes', [CEPO])
  // Na B a trempe vem primeiro: os 2 lados do fogo ficam logo com o balde e a lenha (C-3, C-6).
  if (arrumacao === 'lareiraEMesa') return [TREMPE, ...depoisDe(extras, 'prateleiraDePotes', [CEPO])]
  if (arrumacao === 'fogoLargo') return depoisDe(extras, 'panelasEBacias', [CEPO])
  return extras
}

/** L-4, L-6, L-7: os fogões da D pela riqueza, o primeiro que cabe; desligado, o `fogao` de sempre. */
export function fogoesDaD(padrao: PadraoDaZona, comImagem: boolean): readonly TipoMobilia[] {
  if (!comImagem) return ['fogao']
  if (padrao === 'pobre') return ['fogaoALenhaDeFerro']
  return padrao === 'rico' ? ['fogaoVitoriano', 'fogaoAGas'] : ['fogaoAGas']
}

const BANCADAS: readonly TipoMobilia[] = ['bancadaModular', 'bancadaModularB']

/** L-1, L-2: os módulos de uma perna com as bancadas alternadas no lugar do armário e o fogão `fogo` no do `fogao`. */
function trocarModulos(mods: readonly Modulo[], fogo: TipoMobilia): Modulo[] {
  let n = 0
  return mods.map((m): Modulo => {
    if (m.tipo === 'fogao') return { peca: m.peca, tipo: fogo }
    if (m.tipo !== 'armario') return m
    const tipo = BANCADAS[n % BANCADAS.length]
    n += 1
    return { peca: m.peca, tipo }
  })
}

/**
 * L-1, L-2, L-6, L-7: os planos da fila com as peças de imagem, cada fogão na ordem (o vitoriano antes do a gás na
 * rica). A bancada de canto (L-3) ficou fora: no canto do L ela só se alcança pela quina, em diagonal, e a chegada a pé
 * do arranjo e dos aceites é por casa vizinha (medido em 20/12/2026: todo plano em L com ela caía no `chegaNoMundo`).
 */
export function planosComImagem(planos: readonly PlanoDaFila[], fogoes: readonly TipoMobilia[]): PlanoDaFila[] {
  return fogoes.flatMap((fogo) => planos.map((p): PlanoDaFila => ({ ...p, a: trocarModulos(p.a, fogo), b: trocarModulos(p.b, fogo) })))
}

/**
 * L-5: o lado da fornalha (o oeste do desenho do fogão, estúdio) ao longo da parede `lado`, no quadro local: com o norte
 * do desenho na parede, o oeste dele cai no `ao` menor nas paredes norte e leste, e no maior nas paredes sul e oeste.
 */
const LADO_DA_FORNALHA: Readonly<Record<Lado, number>> = { norte: -1, leste: -1, sul: 1, oeste: 1 }
const CAIXA: TipoMobilia = 'caixaDeLenha'

/** A folga de cada peça colada na linha (a `COLA` de `linhaDaCozinha.ts`). */
const COLA_NA_LINHA = 0.03

/**
 * L-5: o lugar do fogão a lenha da D pobre onde cabem a caixa do lado da fornalha e, do outro, a pia e o armário
 * (`linhaComCaixa` os põe assim): o 5º parâmetro de `porFogo`. Sem lugar assim, o fogão vai como antes, sem a caixa.
 */
export function cabeComCaixa(k: Cozinha): (lado: Lado, ao: number, comprido: number) => boolean {
  return (lado, ao, comprido) => {
    const s = LADO_DA_FORNALHA[lado]
    // Cada peça, a partir da beira do fogão, para o lado `para`: o trecho tem parede e fica fora do arco das portas.
    const serve = (tipos: readonly TipoMobilia[], para: number): boolean => {
      let beira = ao + (para * comprido) / 2
      return tipos.every((t) => {
        const m = medidaNaParede(k, t, lado)
        const de = beira + para * COLA_NA_LINHA
        const ate = de + para * m.comprido
        beira = ate
        const [a, b] = [Math.min(de, ate), Math.max(de, ate)]
        return temParede(k, lado, a, b) && !naFrenteDaPorta(k, naFaixaDa(k, lado, a, b, 0, m.fundo))
      })
    }
    return serve([CAIXA], s) && serve(['pia', 'armario'], -s)
  }
}

/**
 * L-5 na D pobre: a pia colada no fogão do lado oposto ao da fornalha, o armário emendado nela e a caixa de lenha do
 * lado da fornalha (C-3, C-4, C-5). A pia e o armário que não cabem assim vão como antes (`pia` e `armario` da linha);
 * a caixa só entra se a pia e o armário entraram (o armário da linha vale mais que ela: a 3ª volta (e)).
 */
export function linhaComCaixa(
  k: Cozinha,
  ids: { readonly pia: string; readonly armario: string; readonly caixa: string },
  deAntes: { readonly pia: () => Colocada | null; readonly armario: () => Colocada | null },
): void {
  const f = k.fogo
  if (f === null || f.col.tipo !== 'fogaoALenhaDeFerro') return
  const outro = -LADO_DA_FORNALHA[f.lado]
  k.agua = juntoDoFogoNoLado(k, ids.pia, 'pia', k.frente, outro) ?? deAntes.pia()
  if (k.agua === null) return
  const armario = naPontaDaLinhaNoLado(k, ids.armario, 'armario', k.frente, outro) ?? deAntes.armario()
  if (armario !== null) juntoDoFogoNoLado(k, ids.caixa, CAIXA, k.frente, LADO_DA_FORNALHA[f.lado])
}

/** L-8: a ilha de imagem, com as 2 banquetas no desenho (no lugar do balcão e das banquetas soltas). */
export const ILHA: TipoMobilia = 'ilhaDeCozinha'

/** L-14: a chance da cadeira de bebê na mesa (a do berço do quarto, PALPITE) e o mínimo de cadeiras da mesa. */
const CHANCE_DA_CADEIRA_DE_BEBE = 0.35
const CADEIRAS_COM_BEBE = 2
const CADEIRA_DE_BEBE: TipoMobilia = 'cadeiraDeBebe'

/**
 * L-14: as cadeiras da mesa de refeição da D pobre e média, com a última trocada pela cadeira de bebê na chance (só com
 * 2 cadeiras ou mais; na Pouca, nunca). A sorte só corre com a imagem ligada e a mesa de 2 cadeiras.
 */
export function cadeirasComBebe(k: Cozinha, cadeiras: readonly TipoMobilia[], o: { readonly comImagem: boolean; readonly padrao: PadraoDaZona; readonly quantidade?: QuantidadeDoInterior }): readonly TipoMobilia[] {
  if (!o.comImagem || o.padrao === 'rico' || o.quantidade === 'pouca' || cadeiras.length < CADEIRAS_COM_BEBE) return cadeiras
  return k.s.sorte() < CHANCE_DA_CADEIRA_DE_BEBE ? [...cadeiras.slice(0, -1), CADEIRA_DE_BEBE] : cadeiras
}

/** L-13: o forno de pão de parede, a cozinha mínima dele (o número é PALPITE: nenhuma das 41 imagens o mostra). */
export const CASAS_DO_FORNO = 40
const FORNO: TipoMobilia = 'fornoDePaoDeParede'

/**
 * L-13: o forno de costas numa parede que não é a do fogo (C-15), o lugar mais perto do fogo primeiro, a
 * `FOGO_DA_PORTA` ou mais da porta (C-1) e com a boca livre (`k.boca` casas na frente, C-2), guardada.
 */
export function fornoDePao(k: Cozinha, peca: string): Colocada | null {
  const f = k.fogo
  const doFogo = pegadaDoFogo(k)
  if (f === null || doFogo === null) return null
  const dasPortas = paredesDasPortas(k)
  for (const { lado, ao } of lugaresDoPendurado(k, FORNO, doFogo, Number.POSITIVE_INFINITY)) {
    // Nunca na parede de uma porta: a lista de completar da C a enche sem o teto de 2 peças da 3ª volta (d).
    if (lado === f.lado || dasPortas.includes(lado)) continue
    const { comprido, fundo } = medidaNaParede(k, FORNO, lado)
    const corpo = naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo)
    if (pertoDaPorta(k, corpo, FOGO_DA_PORTA) || naFrenteDaPorta(k, corpo)) continue
    const boca = naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, fundo, fundo + k.boca)
    if (!passagemLivre(k, boca)) continue
    const col = porExato(k, peca, FORNO, naFaceDa(k, lado, ao, fundo / 2), lado, { encosta: true, chegada: [OPOSTO[lado]] })
    if (col === null) continue
    k.livres.push(boca)
    return col
  }
  return null
}

/** L-9, L-10: os pendurados, quantos pela quantidade (ausente = a Média), e o meio a até isto do meio do fogo (C-11). */
const PRATOS_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 1, media: 1, cheia: 2 }
const PANELAS_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 0, media: 1, cheia: 1 }
const PENDURADO_DO_FOGO = 3
const PRATOS: TipoMobilia = 'prateleiraDePratos'
const PANELAS: TipoMobilia = 'barraDePanelas'
/** Os pendurados não contam na régua nem no teto (C-12: coisa de parede). */
export const PENDURADOS_DA_COZINHA: ReadonlySet<TipoMobilia> = new Set([PRATOS, PANELAS])
/** A passagem livre na frente do pendurado (a da peça solta de parede). */
const FRENTE_DO_PENDURADO = 0.5

/** O passo dos lugares ao longo da parede (mais fino que a casa) e a folga do canto. */
const PASSO_DO_PENDURADO = 0.25
const FOLGA_DO_CANTO = 0.03

/** A distância de beira a beira entre dois retângulos (0 = se tocam). */
function entreBeiras(a: Ret, b: Ret): number {
  return Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2))
}

/**
 * Os lugares de costas nas 4 paredes, a cada `PASSO_DO_PENDURADO`, com a beira a até `ate` da beira do `perto` (o
 * fogo), o mais perto primeiro.
 */
function lugaresDoPendurado(k: Cozinha, tipo: TipoMobilia, perto: Ret, ate: number): { lado: Lado; ao: number }[] {
  const out: { lado: Lado; ao: number; d: number }[] = []
  for (const lado of LADOS) {
    const { comprido, fundo } = medidaNaParede(k, tipo, lado)
    const [ini, fim] = lado === 'norte' || lado === 'sul' ? [k.limite.x1, k.limite.x2] : [k.limite.y1, k.limite.y2]
    for (let ao = ini + FOLGA_DO_CANTO + comprido / 2; ao <= fim - FOLGA_DO_CANTO - comprido / 2 + 1e-9; ao += PASSO_DO_PENDURADO) {
      const d = entreBeiras(naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo), perto)
      if (d <= ate && temParede(k, lado, ao - comprido / 2, ao + comprido / 2)) out.push({ lado, ao, d })
    }
  }
  return out.sort((a, b) => a.d - b.d)
}

/** A pegada do fogo posto (`null` sem fogo). */
function pegadaDoFogo(k: Cozinha): Ret | null {
  return k.fogo === null ? null : (k.pegadas.get(k.fogo.col) ?? null)
}

/** Um pendurado de costas na parede, perto do fogo, fora do arco da porta, com a frente livre, sem encher a parede da porta. */
function pendurar(k: Cozinha, tipo: TipoMobilia): Colocada | null {
  const doFogo = pegadaDoFogo(k)
  if (doFogo === null) return null
  const dasPortas = paredesDasPortas(k)
  for (const { lado, ao } of lugaresDoPendurado(k, tipo, doFogo, PENDURADO_DO_FOGO)) {
    // Nunca na parede de uma porta: ele vem antes da lista de completar, que a enche até 2 peças (na C, sem esse teto).
    if (dasPortas.includes(lado)) continue
    const { comprido, fundo } = medidaNaParede(k, tipo, lado)
    if (naFrenteDaPorta(k, naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo))) continue
    const frente = naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, fundo, fundo + FRENTE_DO_PENDURADO)
    if (!passagemLivre(k, frente)) continue
    const col = porExato(k, tipo, tipo, naFaceDa(k, lado, ao, fundo / 2), lado, { encosta: true, chegada: [OPOSTO[lado]] })
    if (col === null) continue
    k.livres.push(frente)
    return col
  }
  return null
}

/** Repete `por` até `vezes` (o que não acha lugar para na primeira falta). */
function ate(vezes: number, por: () => Colocada | null): Colocada[] {
  const out: Colocada[] = []
  for (let n = 0; n < vezes; n += 1) {
    const col = por()
    if (col === null) break
    out.push(col)
  }
  return out
}

/**
 * L-9, L-10: os pendurados da arrumação, depois do completar (fora da régua): a prateleira de pratos na C e a barra de
 * panelas na B e na D média e rica. Quem chama os separa no mundo (`comMiudosQueChegam` de `lote2DoQuarto.ts`).
 */
export function penduradosDaCozinha(k: Cozinha, quantidade: QuantidadeDoInterior | undefined): Colocada[] {
  const q = quantidade ?? 'media'
  if (k.arrumacao === 'fogoLargo') return ate(PRATOS_DA_QUANTIDADE[q], () => pendurar(k, PRATOS))
  const comPanelas = k.arrumacao === 'lareiraEMesa' || (k.arrumacao === 'bancadaEmLinha' && k.padrao !== 'pobre')
  return comPanelas ? ate(PANELAS_DA_QUANTIDADE[q], () => pendurar(k, PANELAS)) : []
}
