/**
 * A CAPITAL DO IMPÉRIO num formato da cidade: o palácio no lugar do castelo, com a rua dele em volta e a avenida reta na frente, os
 * monumentos ao longo das ruas e os bairros por classe em vez de por cor. Os números são os do protótipo aprovado
 * (`docs/design/cidades/fonte/formatos/capitalNoFormato.js`). Puro.
 */
import type { MuralhaDoMapa } from '../../../types/mapa/cidade'
import type { EscolhasDoFormato } from '../../../types/mapa/formatoDaCidade'
import type { ClasseDoBairro } from '../../../types/mapa/imperio'
import { comprimento, curto, sorte, type Ponto } from '../contas'
import type { LugarDoMonumento } from '../imperio/capital'
import { CLASSES, JEITO_DA_CLASSE, paletaDaClasse, type EscolhasCompletas } from '../imperio/estilos'
import { DE_FORA, MONUMENTOS, REPETEM, filaDosMonumentos } from '../imperio/monumentos'
import { LARGURA_DA_AVENIDA } from '../imperio/planoDaCapital'
import { amostrar } from '../mar/curvas'
import { NADA_BARRADO, type CenaDaCidade } from '../terreno'
import { chaoDuro, encaixarMonumento } from './encaixe'
import type { CaraDoLote } from './arredores'
import type { Conta } from './contorno'
import type { Mancha } from './manchas'
import type { PlanoDoFormato } from './plano'
import type { JeitoDaRua, Risco } from './risco'
import type { Sorteios } from './sorteio'

const VOLTA = Math.PI * 2
/** Do palácio até a rua que dá a volta nele, e até onde as outras ruas chegam. */
const ATE_A_VOLTA = 2.6
export const ATE_O_FIM = 2.9
/** A quina da volta é cortada só um pouco: com mais que isto a rua encostaria na quina do palácio. */
const QUINA_CORTADA = 1.6
/** A que distância do palácio cada monumento quer ficar: 0 é na porta dele, 1 é no muro. */
const ONDE: Partial<Readonly<Record<LugarDoMonumento['tipo'], number>>> = { forum: 0.32, templo: 0.36, jardim: 0.42, biblioteca: 0.46, termas: 0.56, mercado: 0.62, arena: 0.68, circo: 0.7, quartel: 0.86 }
const NO_MEIO_DO_CAMINHO = 0.6
const [TENTATIVAS, LONGE_UM_DO_OUTRO] = [9, 74]
/** A fila inteira, para quem não couber dar a vez a outro. */
const TODA_A_FILA = 99
/** O castelo não é da capital: a conta é a dos monumentos dela. */
const DE_CATALOGO = Object.entries(MONUMENTOS).flatMap(([tipo, m]) => (tipo === 'castelo' ? [] : [m]))
/** Quantos quadrados de chão um monumento toma das casas. */
export const CHAO_DO_MONUMENTO = (DE_CATALOGO.reduce((s, m) => s + m.w * m.d, 0) / DE_CATALOGO.length) * 0.6

export interface CapitalNoFormato {
  readonly palacio: LugarDoMonumento
  /** Quanto falta do ponto até onde as ruas param, em volta do palácio. */
  readonly foraDele: Conta
  readonly volta: readonly Ponto[]
  readonly avenida: { readonly p: readonly Ponto[]; readonly rua: JeitoDaRua }
  readonly monumentos: (risco: Risco, muralhas: readonly MuralhaDoMapa[], lugar: { readonly dentro: Conta; readonly seco: Conta; readonly naBorda: Conta }) => LugarDoMonumento[]
  readonly classes: (manchas: readonly Mancha[], seco: Conta) => Mancha[]
  readonly lote: (mancha: Mancha, k: number) => CaraDoLote
  readonly deFora: (cara: CaraDoLote) => CaraDoLote
}

export function capitalNoFormato(E: EscolhasCompletas, plano: PlanoDoFormato, jeito: EscolhasDoFormato, { h, q }: Sorteios, semente: number, ate: number): CapitalNoFormato {
  const [x, y] = plano.nucleos[0].praca ?? [plano.L / 2, plano.A / 2]
  // A frente olha para onde a primeira avenida sai.
  const rumo = plano.rumoDoCastelo ?? plano.nucleos[0].traca.rumo ?? Math.floor(h(610) * 8) * (VOLTA / 8)
  const giro = Math.round((rumo - Math.PI / 2) * 1000) / 1000
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const { w, d } = MONUMENTOS.palacio
  const em = ([u, v]: Ponto): Ponto => [x + u * co - v * si, y + u * si + v * co]
  const longe: Conta = (px, py) => Math.max(Math.abs((px - x) * co + (py - y) * si) - w / 2, Math.abs((py - y) * co - (px - x) * si) - d / 2)
  const [a, b, c] = [w / 2 + ATE_A_VOLTA, d / 2 + ATE_A_VOLTA, QUINA_CORTADA]
  const quinas: readonly Ponto[] = [[-a + c, b], [a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c], [-a + c, b]]
  const largura = curto(LARGURA_DA_AVENIDA * 0.8)

  /** Põe cada monumento na rua que ele quer; o que não cabe em lugar nenhum dá a vez a um que se repete. */
  const monumentos: CapitalNoFormato['monumentos'] = (risco, muralhas, { dentro, seco, naBorda }) => {
    const { largura: L, altura: A, campo } = risco
    let cena: CenaDaCidade = {
      grade: 1, proximo: 2, bairros: [], casas: [], barrado: NADA_BARRADO, muralhas, terreno: { largura: L, altura: A, chao: [], barrado: NADA_BARRADO },
      ruas: risco.ruas.map((r) => ({ id: String(r.id), chave: r.id, linha: r.linha, largura: r.largura, intacta: false, beco: false })),
      monumentos: [{ id: 1, tipo: 'palacio', x, y, giro, w, d }],
    }
    const naRua = risco.ruas.flatMap((r) => amostrar(r.linha, 24)).filter(([px, py]) => seco(px, py) > 22 && naBorda(px, py) > 26)
    const daCidade = naRua.filter(([px, py]) => dentro(px, py) > 22 && longe(px, py) > 16)
    const doCampo = naRua.filter(([px, py]) => dentro(px, py) < -26)
    const chao = chaoDuro(cena, campo)
    const postos: Ponto[] = []
    const semLugar = new Set<LugarDoMonumento['tipo']>()
    let repetidos = 0
    for (const [k, tipo] of filaDosMonumentos({ ...E, monumentos: TODA_A_FILA, canal: false }).entries()) {
      if ((cena.monumentos?.length ?? 0) >= E.monumentos) break
      // O que já não achou lugar uma vez não acha depois, com a cidade mais cheia.
      if (tipo === 'palacio' || semLugar.has(tipo)) continue
      const onde = REPETEM.includes(tipo) && repetidos > REPETEM.length ? NO_MEIO_DO_CAMINHO : ONDE[tipo] ?? NO_MEIO_DO_CAMINHO
      const nota = ([px, py]: Ponto): number => {
        const perto = postos.reduce((m, o) => Math.min(m, comprimento(o[0] - px, o[1] - py)), LONGE_UM_DO_OUTRO) / LONGE_UM_DO_OUTRO
        return Math.abs(comprimento(px - x, py - y) / plano.raio - onde) + sorte(semente, 421, k, Math.round(px), Math.round(py)) * 0.35 + (1 - perto) * 1.4
      }
      const lugares = (DE_FORA.includes(tipo) ? doCampo : daCidade).map((p) => ({ p, n: nota(p) })).sort((um, outro) => um.n - outro.n)
      if (REPETEM.includes(tipo)) repetidos += 1
      const achado = lugares.slice(0, TENTATIVAS).find(({ p }) => {
        const novo = encaixarMonumento(chao, cena.monumentos ?? [], cena.proximo, tipo, p)
        if (novo !== null) cena = { ...cena, proximo: cena.proximo + 1, monumentos: [...(cena.monumentos ?? []), novo] }
        return novo !== null
      })
      if (achado === undefined) semLugar.add(tipo)
      else postos.push(achado.p)
    }
    return (cena.monumentos ?? []).slice(1).map(({ id: _id, ...m }) => m)
  }

  /** Os nobres moram perto do palácio, os comerciantes na beira da água, o povo longe; um bairro é dos estrangeiros. */
  const classes: CapitalNoFormato['classes'] = (manchas, seco) => {
    const ordem = [...manchas].sort((um, outro) => comprimento(um.onde[0] - x, um.onde[1] - y) - comprimento(outro.onde[0] - x, outro.onde[1] - y))
    const estrangeira = manchas.length > 3 ? ordem[ordem.length - 1 - Math.floor(h(860) * 2)] : null
    return manchas.map((m, k) => {
      const lugar = ordem.indexOf(m) / Math.max(1, ordem.length - 1)
      const sorteada: ClasseDoBairro = m === estrangeira ? 'estrangeiros' : lugar < 0.24 ? 'nobres' : seco(m.onde[0], m.onde[1]) < 60 && q(870 + k) > -0.2 ? 'comerciantes' : lugar < 0.66 ? 'artesaos' : 'povo'
      const classe = CLASSES.find((o) => o.id === jeito.caras[k]?.cor)?.id ?? sorteada
      return { ...m, classe, paleta: paletaDaClasse(E.estilo, classe) }
    })
  }

  return {
    palacio: { tipo: 'palacio', x, y, giro, w, d },
    foraDele: (px, py) => longe(px, py) - ATE_O_FIM,
    volta: quinas.map(em),
    // Da porta do palácio para fora, reta até a moldura.
    avenida: { p: [em([0, d / 2 + largura / 2 + 0.3]), em([0, ate])], rua: { largura, chao: 'lajotas', reta: true } },
    monumentos, classes,
    lote: ({ classe = 'povo', paleta, aperto, semCasas }, k) => ({ ...JEITO_DA_CLASSE[classe], paleta, classe, semCasas, ...((jeito.caras[k]?.aperto ?? null) === null ? {} : { aperto }) }),
    // As vilas e o bairro pobre: o povo, com o aperto de cada lugar.
    deFora: ({ aperto, torto }) => ({ ...JEITO_DA_CLASSE.povo, aperto, torto, classe: 'povo', paleta: paletaDaClasse(E.estilo, 'povo') }),
  }
}
