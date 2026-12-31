/**
 * A OBRA DE UM LUGAR DO FROSTPUNK: a da indústria (`dieselpunk/obra.ts`) com o que o frio pede a mais, a neve que cresce do calor para a beira, a casa
 * de lata virada para o gerador, já mobiliada, as placas de neve nos cantos e o gelo pendurado nas paredes. Pura.
 *
 * A PLANTA É UMA SÓ por semente: o que depende do estado ou da neve é sorteado e guarda o lugar dele em todas as escolhas (`soSe`), e só sai no fim.
 * Assim o mestre troca o estado, a neve ou a luz de um lugar já posto e nenhuma parede anda.
 */
import { buildFormaLivre } from '../../lib/floorTool'
import type { TipoMobilia } from '../../types/map'
import type { EscolhasDoLugar, NeveDoLugar, TipoDoFrostpunk } from '../../types/mapa/lugares'
import { dentroDoContorno, type Ponto } from '../cidade/contas'
import { comodo, obraDaIndustria, type Comodo } from '../dieselpunk/obra'
import type { ChaoDaPlanta, JeitoDaPeca, PlantaDoLugar, SalaDaPlanta } from '../lugares/planta'
import { BARRACAO, LATA, LATA_ENFERRUJADA, type Cara } from './cara'

export { comodo, type Comodo }

export interface PedidoDoFrio extends Pick<EscolhasDoLugar, 'tamanho' | 'semente' | 'estado' | 'hora' | 'neve' | 'calor'> {
  readonly tipo: TipoDoFrostpunk
}

const QUANTO: Readonly<Record<NeveDoLugar, number>> = { nenhuma: 0, pouca: 0.34, media: 0.68, muita: 1 }
/** Sem o gerador, a neve não derrete mais e junta. */
const A_MAIS_CONGELADO = 0.25
export const quantaNeve = ({ neve = 'media', estado }: Pick<EscolhasDoLugar, 'neve' | 'estado'>): number => (neve === 'nenhuma' ? 0 : Math.min(1, QUANTO[neve] + (estado === 'parada' ? A_MAIS_CONGELADO : 0)))

const PLACAS = ['placa-de-neve', 'placa-de-neve-redonda', 'placa-de-neve-comprida', 'placa-de-neve-furada', 'placa-de-neve-angulosa', 'monte-de-neve'] as const // as const: a lista é fixa
const LADOS_DA_MANCHA = 20
const TRALHA: readonly (readonly [tipo: TipoMobilia, versao: string | undefined, vezes: number])[] = [
  ['caixoteNevado', 'caixote', 1.3], ['caixoteNevado', 'trio', 1.3], ['caixoteNevado', 'barril', 1.2], ['pilhaDeMinerio', 'carvaoComNeve', 2], ['treno', 'deCarga', 1], ['arvoreSeca', 'comGelo', 1.2], ['cerca', 'comNeve', 1.2], ['pedraDesabada', 'neve', 1],
  ['pilhaTortaDeCaixotes', undefined, 1],
]

/** O que cresce na beira, com neve e sem ela, do mesmo tamanho. */
const DA_BEIRA: readonly (readonly [nevado: string, limpo: string])[] = [
  ['rochedo-nevado', 'rochedo-facetado'], ['rochedo-nevado-comprido', 'rochedo-facetado-ardosia'], ['galhos-nus-nevados', 'galhos-nus'], ['pinheiro-de-cima-nevado', 'pinheiro-de-cima'], ['capim-em-estrela-nevado', 'capim-em-estrela'], ['pedra-nevada-trio', 'pedra-grande'],
]

/** Um móvel da casa: `[x, y]` a partir do meio dela, com a porta embaixo; o giro é o dela mais este. */
type MovelDaCasa = readonly [tipo: TipoMobilia, x: number, y: number, giro?: number, versao?: string]
export type UsoDaCasa = 'dormitorio' | 'familia' | 'oficina' | 'despensa' | 'alojamento'

/** A parede torta come o vão: a porta reta de uma casa apertaria a ficha. */
const VAO_DA_CASA = 1.3
const LARGURA_DE_FABRICA = 4.8
const FUNDO_DE_FABRICA = 4

/** Cada móvel no canto dele: `w` e `d` são a meia largura e o meio fundo por dentro. */
const MOVEIS: Readonly<Record<UsoDaCasa, (w: number, d: number) => readonly MovelDaCasa[]>> = {
  dormitorio: (w, d) => [['beliche', -w + 0.62, -d + 1.14], ['beliche', w - 0.62, -d + 1.14], ['fogaoALenhaDeFerro', -0.2, -d + 0.5], ['bauDeViagem', -w + 0.5, d - 0.9, 270], ['mesaQuadrada', w - 0.7, d - 0.75, 0], ['cadeira', w - 1.5, d - 0.7, 90]],
  familia: (w, d) => [['camaDeCasal', -w + 1.14, -d + 1.14], ['fogaoALenhaDeFerro', w - 0.62, -d + 0.5], ['prateleiraDePotes', 0.7, -d + 0.34], ['mesaRedonda', w - 0.86, d - 1.1], ['cadeira', w - 1.8, d - 1.3, 80], ['caixoteAberto', -w + 0.56, d - 0.6, 0, 'pano']],
  oficina: (w, d) => [['bancadaDeFerramentas', -w + 1.14, -d + 0.62], ['fogaoALenhaDeFerro', w - 0.62, -d + 0.5], ['pilhaTortaDeCaixotes', w - 1.04, d - 1.4], ['caixoteDeFerramentas', -w + 0.5, 0.2, 270, 'cheio'], ['barril', -w + 0.5, d - 0.6]],
  despensa: (w, d) => [['prateleiraDeDeposito', -w + 1.14, -d + 0.44], ['prateleiraDeDeposito', w - 1.14, -d + 0.44], ['sacosEmPilha', -w + 0.5, 0.3, 270], ['barril', w - 0.5, -0.2], ['barril', w - 0.6, 0.64], ['caixoteAberto', -w + 0.6, d - 0.6, 0, 'verdura']],
  alojamento: (w, d) => [['beliche', -w + 0.62, -d + 1.14], ['beliche', -w + 1.86, -d + 1.14], ['beliche', w - 0.62, -d + 1.14], ['fogaoALenhaDeFerro', w - 1.8, -d + 0.5], ['armarioDeFerro', w - 0.38, d - 0.9, 90], ['mesaDeCaixote', -w + 0.7, d - 0.7]],
}
const CARAS: readonly Cara[] = [LATA, LATA, LATA_ENFERRUJADA, BARRACAO]

export interface CasaPosta {
  readonly sala: number
  /** Por dentro, a um passo da porta. */
  readonly dentro: Ponto
  /** Por fora, a um passo da porta. */
  readonly fora: Ponto
}

/** `calorEm` é de onde a neve foge: o gerador, a torre de calor. Ausente = o frio é igual em todo canto. */
export function obraDoFrio(pedido: PedidoDoFrio, largura: number, altura: number, { calorEm, semente = pedido.semente }: { readonly calorEm?: Ponto; readonly semente?: number } = {}) {
  const o = obraDaIndustria(semente, largura, altura)
  const frio = quantaNeve(pedido)
  /** As peças que esta escolha não tem, pela ordem em que entraram. */
  const semElas = new Set<number>()
  const quantas = (): number => o.pronta([], [0, 0], []).objetos.length
  /** O que só existe quando `vale`: nas outras escolhas o lugar dele fica guardado, e o resto não anda. */
  const soSe = (vale: boolean, por: () => void): void => {
    const de = quantas()
    por()
    if (!vale) for (let i = de; i < quantas(); i += 1) semElas.add(i)
  }
  const emRuina = pedido.estado === 'emRuina'
  const funcionando = pedido.estado === undefined || pedido.estado === 'funcionando'
  /** De 0 (junto do calor) a 1 (na beira). */
  const longe = ([x, y]: Ponto): number => (calorEm === undefined ? 0.8 : Math.min(1, Math.hypot(x - calorEm[0], y - calorEm[1]) / (Math.max(largura, altura) * 0.46)))

  /** A cara com a neve do telhado no ponto certo. Sem neve, o barracão troca a madeira nevada pela chapa. */
  const nevado = (cara: Cara, em: Ponto): Cara => {
    const mais = o.entre(0.86, 1.1)
    if (frio === 0) return cara.parede === 'madeira-com-neve' ? { ...cara, parede: 'ferro-com-gelo' } : cara
    const neve = Math.min(100, Math.max(5, Math.round((100 * frio * (0.6 + 0.4 * longe(em)) * mais) / 5) * 5))
    return { ...cara, vestir: { ...cara.vestir, telhado: { ...cara.vestir.telhado, neve } } }
  }
  let comManchas = false
  const terreno = (): void => {
    comManchas = frio > 0
    o.terreno(frio === 0 ? 'terra-congelada' : frio < 0.5 ? 'terra-congelada-com-geada' : 'neve', 0.8)
  }
  /** O contorno torto de uma mancha; a que passaria da beira do terreno encolhe. */
  const contornoTorto = ([x, y]: Ponto, raio: number): Ponto[] => {
    const [f1, f2] = [o.entre(0, 6), o.entre(0, 6)]
    return Array.from({ length: LADOS_DA_MANCHA }, (_nada, i): Ponto => {
      const a = (i / LADOS_DA_MANCHA) * Math.PI * 2
      const r = raio * (1 + 0.2 * Math.sin(2 * a + f1) + 0.12 * Math.sin(3 * a + f2))
      return [Math.min(largura - 0.8, Math.max(0.8, x + Math.cos(a) * r)), Math.min(altura - 0.8, Math.max(0.8, y + Math.sin(a) * r * 0.8))]
    })
  }
  /** Os chãos que o lugar pediu à mão: o que o vento espalha não entra debaixo deles, onde ninguém veria. */
  const pedidas: Ponto[][] = []
  const mancha = (em: Ponto, raio: number, material: string, dentro = false): void => {
    const contorno = contornoTorto(em, raio)
    pedidas.push(contorno)
    o.canteiro(contorno, material, 0.9, dentro)
  }
  /**
   * Um chão de uma cor só fica chapado: a terra que o vento limpou, ou a neve que começou a juntar. Entram por baixo das ruas, com o meio num chão
   * que ninguém ocupou, e por isso só depois de tudo pronto.
   */
  const pronta: typeof o.pronta = (...tudo) => {
    const inteira = o.pronta(...tudo)
    const planta = semElas.size === 0 ? inteira : { ...inteira, objetos: inteira.objetos.filter((_objeto, i) => !semElas.has(i)) }
    if (!comManchas) return planta
    const manchas = Array.from({ length: 3 + Math.round((largura * altura) / 380) }, (_nada, i) => {
      const em: Ponto = [o.entre(2.4, largura - 2.4), o.entre(2.4, altura - 2.4)]
      const contorno = contornoTorto(em, o.entre(1.5, 3.2))
      if (!o.cabe('barril', em) || [...planta.salas.map((s) => s.pontos), ...pedidas].some((pontos) => dentroDoContorno(pontos, em[0], em[1]))) return []
      return [{ em, contorno, terra: frio >= 0.5 && i % 3 === 0 }]
    }).flat()
    const deNeve = manchas.filter((m) => !m.terra)
    // Sempre a terra por baixo da neve: dois lugares lado a lado têm de pedir a mesma ordem de chãos (`lugares/ordemDoChao.ts`). A terra que a neve
    // cobriria inteira não entra.
    const aVista = manchas.filter((m) => m.terra && !deNeve.some((n) => dentroDoContorno(n.contorno, m.em[0], m.em[1])))
    const chaos = [...aVista, ...deNeve].flatMap(({ contorno, terra }): ChaoDaPlanta[] => {
      const forma = buildFormaLivre(contorno.map(([x, y]) => ({ x, y })))
      return forma === null ? [] : [{ forma, material: terra ? 'terra-congelada-com-geada' : 'neve-de-cacos', borda: 0.9 }]
    })
    return { ...planta, chaos: [...planta.chaos.slice(0, 1), ...chaos, ...planta.chaos.slice(1)] }
  }
  /** A rua batida, com a faixa livre. */
  const rua = (meia: number, pontos: readonly Ponto[], material = 'neve-de-rua'): void => o.alameda(meia, frio === 0 ? 'terra-batida-fria' : material, pontos, 0.7)
  const passarela = (meia: number, pontos: readonly Ponto[]): void => o.alameda(meia, frio === 0 ? 'madeira-gasta' : 'passarela-com-neve', pontos, 0.2)

  /** O cômodo reto com a neve do telhado dele. */
  const quarto = (c: Comodo, cara: Cara, jeito: Omit<SalaDaPlanta, 'pontos' | 'redonda' | 'teto' | 'parede' | 'espessura' | 'vestir' | 'pintada'>): number => o.quarto(c, { ...nevado(cara, [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2]), ...jeito })

  /** A casa pequena, virada para `alvo`, com a porta e os móveis no lugar. `aberta` = a que perdeu o teto na ruína. */
  const casa = (em: Ponto, alvo: Ponto, uso: UsoDaCasa, { larg = LARGURA_DE_FABRICA, fundo = FUNDO_DE_FABRICA, aberta = false }: { readonly larg?: number; readonly fundo?: number; readonly aberta?: boolean } = {}): CasaPosta => {
    const a = Math.atan2(alvo[1] - em[1], alvo[0] - em[0]) - Math.PI / 2
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const giro = (a * 180) / Math.PI
    const no = (x: number, y: number): Ponto => [em[0] + x * c - y * s, em[1] + x * s + y * c]
    const [w, d] = [larg / 2, fundo / 2]
    const pontos = [no(-w, -d), no(w, -d), no(w, d), no(-w, d)]
    pontos.forEach((p, i) => reservarParede(p, pontos[(i + 1) % pontos.length]))
    const cara = nevado(o.escolhe(CARAS), em)
    // O polígono, e não o retângulo: a sala de quatro cantos retos só nasce deitada ou em pé.
    const sala = o.sala({ ...cara, pontos, redonda: true, teto: 'telhas', chao: 'madeira-gasta', ...(aberta ? { semTeto: true } : {}) })
    o.porta(no(0, d), VAO_DA_CASA, 'normal', [-s, c])
    for (const [tipo, x, y, mais = 0, versao] of MOVEIS[uso](w - 0.14, d - 0.14)) {
      const jeito: JeitoDaPeca = { giro: giro + mais, folga: 0.02, ...(versao === undefined ? {} : { versao }) }
      if (o.cabe(tipo, no(x, y), jeito)) o.peca(tipo, no(x, y), jeito)
    }
    return { sala, dentro: no(0, d - 1.1), fora: no(0, d + 1.2) }
  }
  const reservarParede = ([ax, ay]: Ponto, [bx, by]: Ponto): void => o.reservarCaixa([(ax + bx) / 2, (ay + by) / 2], Math.hypot(bx - ax, by - ay) + 0.4, 0.4, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI)

  /** As placas de neve: metade na beira do terreno, metade encostada no que já está de pé. */
  const neveNosCantos = (noMaximo: number, comodos: readonly Comodo[] = []): void => {
    for (let i = 0; i < Math.round(noMaximo * frio); i += 1) {
      const c = comodos.length > 0 && i % 2 === 0 ? o.escolhe(comodos) : null
      const em: Ponto = c === null ? [o.entre(1.6, largura - 1.6), o.entre(1.6, altura - 1.6)] : o.escolhe<Ponto>([[o.entre(c.x0, c.x1), c.y0 - 0.7], [o.entre(c.x0, c.x1), c.y1 + 0.7], [c.x0 - 0.7, o.entre(c.y0, c.y1)], [c.x1 + 0.7, o.entre(c.y0, c.y1)]])
      if (longe(em) > 0.45) o.arvore(em, o.entre(1.4, 2.8), o.escolhe(PLACAS))
    }
  }
  /** O gelo pendurado na beira de baixo de um cômodo, onde não há porta nem móvel. */
  const geloNasParedes = (c: Comodo, quantos: number): void => {
    for (let i = 0; i < quantos; i += 1) geloEm([o.entre(c.x0 + 1.6, c.x1 - 1.6), c.y1 + 0.5], o.escolhe(['naBeirada', 'grosso', 'naBeirada']))
  }
  const geloEm = (em: Ponto, versao: string): void => {
    const jeito: JeitoDaPeca = { folga: 0.02, versao }
    if (o.cabe('geloPendurado', em, jeito)) soSe(frio > 0, () => o.peca('geloPendurado', em, jeito))
  }
  /** O mato e a pedra da beira. Vêm antes das placas de neve, que são mais ou menos conforme a escolha e tirariam o lugar deles. */
  const beiraBrava = (quantos: number): void => {
    for (let i = 0; i < quantos * 6 && quantos > 0; i += 1) {
      const a = o.entre(0, Math.PI * 2)
      const em: Ponto = [largura / 2 + Math.cos(a) * largura * o.entre(0.44, 0.66), altura / 2 + Math.sin(a) * altura * o.entre(0.44, 0.66)]
      const tipo = o.escolhe(DA_BEIRA)[frio === 0 ? 1 : 0]
      if (o.arvore(em, tipo.startsWith('pinheiro') ? o.entre(2.4, 3.6) : tipo.startsWith('capim') ? o.entre(1, 1.5) : o.entre(1.5, 2.6), tipo)) quantos -= 1
    }
  }
  /** O poste a gás, maior que o de fábrica para se ler de longe, no livre mais perto. */
  const poste = (em: Ponto): void => void o.perto('lampiao', em, { versao: 'gasComNeve', vezes: 1.5, folga: 0.12 }, 2.6)
  /** O que se amontoa em volta de um acampamento, cada um no seu canto. */
  const tralha = (c: Comodo, quantas: number): void => {
    for (let i = 0; i < quantas; i += 1) {
      const [tipo, versao, vezes] = o.escolhe(TRALHA)
      o.solto(c, tipo, [o.entre(c.x0 + 1, c.x1 - 1), o.entre(c.y0 + 1, c.y1 - 1)], { versao, vezes: vezes * o.entre(0.9, 1.15), giro: o.entre(0, 360), folga: 0.25 }, 3)
    }
  }
  return { ...o, pronta, poste, tralha, frio, emRuina, funcionando, soSe, terreno, mancha, rua, passarela, quarto, casa, nevado, reservarParede, neveNosCantos, geloNasParedes, geloEm, beiraBrava }
}

export type ObraDoFrio = ReturnType<typeof obraDoFrio>
export type Frio = (pedido: PedidoDoFrio) => PlantaDoLugar
