/**
 * MEXER NA FORMA ESCOLHIDA pelas alças, em qualquer modo do Relevo: puxar um ponto, pôr um no meio da linha, tirar com dois cliques ou Alt, esticar
 * pelo canto, girar pela bolinha e levar só um andar pela cruz. Enquanto a mão puxa só os riscos andam; o relevo muda uma vez, ao soltar, e é um
 * passo só do Ctrl+Z.
 */
import { arrastarBolinha, tirarBolinha } from '../../../lib/agua/bolinhas'
import { comprimento, type Ponto } from '../../../regras/cidade/contas'
import { mapearVoltas, type Volta } from '../../../regras/formaDoTraco/voltas'
import { parteQueVale, voltasDaForma, type ParteDaForma } from '../../../regras/relevo/aMao/contorno'
import { comLinha, comVoltas, esticadaDe, giroEmVolta, meioDaForma, moverAParte, transformar } from '../../../regras/relevo/aMao/editar'
import type { CenaDoRelevo } from '../../../regras/relevo/gestos'
import { estaTrancada } from '../../../regras/relevo/partesDoVulcao'
import { useFerramentaDoRelevo } from '../../../stores/ferramentaDoRelevo'
import { mudarEscolhida } from '../../../stores/formaEscolhida'
import type { FormaDoRelevo } from '../../../types/mapa/relevo'
import type { PenaDoRelevo } from '../penaDoRelevo'
import type { Placa } from '../placasDoRelevo'
import { alcaNoPonto, alcasDaForma, alvoNoFio, cantoDaCaixa, cantoOposto, comPontoNoMeio, lugaresDasAlcas, paraPontos, pontoDoFio, type Alca, type AlcasDaForma, type FioDaForma } from './alcasDaForma'
import { dizerTamanho, riscarAlcas } from './riscosDaEdicao'

/** Quanto a mão pode tremer e ainda ser um clique, em px da tela. */
const TREMOR_PX = 4
/** Dois cliques no mesmo ponto dentro deste tempo o tiram. */
const DOIS_CLIQUES_MS = 380
/** Com Shift, o giro para de 15 em 15 graus. */
const PASSO_DO_GIRO = Math.PI / 12
/** Esticada até isto do que era; menos que isto a forma viraria um risco. */
const MENOR_ESTICADA = 0.08
const ACIMA_DO_DEDO_PX = 26
const MINIMO = { fechado: 3, aberto: 2 } as const
const POUCOS_PONTOS = 'O contorno precisa de pelo menos 3 pontos.'
const POUCOS_NO_RIO = 'O rio precisa de pelo menos 2 pontos.'

interface Arrasto {
  readonly alca: Alca
  readonly forma: FormaDoRelevo
  readonly parte: ParteDaForma
  readonly alcas: AlcasDaForma
  readonly de: Ponto
  readonly tira: boolean
  readonly fio: FioDaForma | null
  readonly k: number
  andou: boolean
  /** O que gravar se ele soltar agora. */
  gravar: (() => void) | null
  placa: { readonly onde: Ponto; readonly texto: string } | null
}

/** As alças de agora, guardadas até a forma, o andar na mão ou o zoom mudarem. */
interface Prontas {
  readonly forma: FormaDoRelevo
  readonly parte: ParteDaForma
  readonly escala: number
  readonly alcas: AlcasDaForma
  readonly lugares: ReturnType<typeof lugaresDasAlcas>
}

export interface GestoDaEdicao {
  emGesto: () => boolean
  /** O cursor da alça debaixo do dedo; `null` = não há alça aqui. */
  cursorEm: (p: Ponto) => string | null
  /** `true` = pegou uma alça: o gesto é dela. */
  apertar: (p: Ponto, alt: boolean) => boolean
  /** `igual`: o Shift. Estica igual para os lados e gira de 15 em 15 graus. */
  mover: (p: Ponto, igual: boolean) => void
  soltar: () => void
  cancelar: () => void
  riscar: (pena: PenaDoRelevo) => readonly Placa[]
}

function cursorDa(alca: Alca, puxando: boolean): string {
  if (alca.tipo === 'canto') return alca.canto[0] === alca.canto[1] ? 'nwse-resize' : 'nesw-resize'
  if (alca.tipo === 'cruz') return 'move'
  return puxando ? 'grabbing' : 'grab'
}

export function criarGestoDaEdicao({ cena, pxPorQuadrado }: { readonly cena: () => CenaDoRelevo; readonly pxPorQuadrado: () => number }): GestoDaEdicao {
  const ferramenta = () => useFerramentaDoRelevo.getState()
  let arrasto: Arrasto | null = null
  let comDedo: Alca | null = null
  let ultimo: { readonly chave: string; readonly quando: number } | null = null
  let prontas: Prontas | null = null

  /** As alças da escolhida. Com mais de uma forma, trancada, ou com o pincel na mão, não há o que puxar. */
  function daEscolhida(): Prontas | null {
    const { escolhido, junto, parte: pedida, mexer, modo } = ferramenta()
    if (escolhido === null || junto.length > 0 || mexer !== 'pontos' || modo === 'apagar') return null
    const { piso } = cena()
    const forma = piso.formas.find((f) => f.id === escolhido)
    if (forma === undefined || estaTrancada(piso, escolhido)) return null
    const [parte, escala] = [parteQueVale(forma, pedida), pxPorQuadrado()]
    if (prontas?.forma !== forma || prontas.parte !== parte || prontas.escala !== escala) {
      const alcas = alcasDaForma(forma, parte, escala)
      prontas = { forma, parte, escala, alcas, lugares: lugaresDasAlcas(alcas, escala) }
    }
    return prontas
  }

  const alcaEm = (p: Ponto): Alca | null => {
    const dela = daEscolhida()
    return dela === null ? null : alcaNoPonto(dela.lugares, p, pxPorQuadrado())
  }

  function comFio({ forma, parte }: Arrasto, qual: number, pontos: readonly Ponto[]): void {
    const { setNaMao } = ferramenta()
    if (arrasto === null) return
    if (forma.tipo === 'rio' || forma.tipo === 'passagem' || forma.tipo === 'ponte') {
      setNaMao({ tipo: 'linha', linha: pontos })
      arrasto.gravar = () => mudarEscolhida((c) => comLinha(c, forma.id, pontos))
      return
    }
    const voltas: readonly Volta[] = (voltasDaForma(forma, parte) ?? []).map((volta, n) => (n === qual ? pontos : volta))
    setNaMao({ tipo: 'voltas', voltas })
    arrasto.gravar = () => mudarEscolhida((c) => comVoltas(c, forma.id, parte, voltas))
  }

  function tirarPonto(a: Arrasto): void {
    if (a.alca.tipo !== 'ponto' || a.fio === null || a.fio.soAsPontas) return
    const { pontos, marcadas, fechado } = a.fio
    const resto = tirarBolinha(pontos, marcadas, a.k, fechado, fechado ? MINIMO.fechado : MINIMO.aberto)
    if (resto === null) {
      ferramenta().dizer(fechado ? POUCOS_PONTOS : POUCOS_NO_RIO)
      return
    }
    arrasto = a
    comFio(a, a.alca.fio, paraPontos(resto.pontos))
    a.gravar?.()
  }

  function puxarFio(a: Arrasto, [x, y]: Ponto): void {
    if (a.fio === null || (a.alca.tipo !== 'ponto' && a.alca.tipo !== 'meio')) return
    const { pontos, marcadas, fechado } = a.fio
    const [ox, oy] = pontoDoFio(pontos[marcadas[a.k]])
    comFio(a, a.alca.fio, paraPontos(arrastarBolinha(pontos, marcadas, a.k, alvoNoFio([ox + x - a.de[0], oy + y - a.de[1]]), fechado)))
  }

  function puxarCanto(a: Arrasto, [x, y]: Ponto, igual: boolean): void {
    if (a.alca.tipo !== 'canto' || a.alcas.caixa === null) return
    const { id } = a.forma
    const [canto, parado] = [cantoDaCaixa(a.alcas.caixa, a.alca.canto), cantoDaCaixa(a.alcas.caixa, cantoOposto(a.alca.canto))]
    const [largo, alto] = [canto[0] - parado[0], canto[1] - parado[1]]
    let [ex, ey] = [Math.max(MENOR_ESTICADA, (largo + x - a.de[0]) / largo), Math.max(MENOR_ESTICADA, (alto + y - a.de[1]) / alto)]
    if (igual) ex = ey = Math.max(ex, ey)
    const leva = esticadaDe(parado, ex, ey)
    ferramenta().setNaMao({ tipo: 'leva', leva })
    a.gravar = () => mudarEscolhida((c) => transformar(c, id, leva))
    a.placa = { onde: leva(canto), texto: dizerTamanho(largo * ex, alto * ey) }
  }

  function girar(a: Arrasto, [x, y]: Ponto, igual: boolean): void {
    const meio = meioDaForma(a.forma)
    const { id } = a.forma
    const livre = Math.atan2(y - meio[1], x - meio[0]) - Math.atan2(a.de[1] - meio[1], a.de[0] - meio[0])
    const angulo = igual ? Math.round(livre / PASSO_DO_GIRO) * PASSO_DO_GIRO : livre
    const leva = giroEmVolta(meio, angulo)
    ferramenta().setNaMao({ tipo: 'leva', leva })
    a.gravar = () => mudarEscolhida((c) => transformar(c, id, leva))
    a.placa = { onde: meio, texto: `${Math.round((Math.atan2(Math.sin(angulo), Math.cos(angulo)) * 180) / Math.PI)} graus` }
  }

  function levarAParte(a: Arrasto, [x, y]: Ponto): void {
    const [{ forma: { id }, parte }, dx, dy] = [a, x - a.de[0], y - a.de[1]]
    ferramenta().setNaMao({ tipo: 'voltas', voltas: mapearVoltas(voltasDaForma(a.forma, parte) ?? [], ([px, py]) => [px + dx, py + dy]) })
    a.gravar = () => mudarEscolhida((c) => moverAParte(c, id, parte, dx, dy))
  }

  function largar(): void {
    arrasto = null
    ferramenta().setNaMao(null)
  }

  return {
    emGesto: () => arrasto !== null,
    cursorEm(p) {
      comDedo = arrasto?.alca ?? alcaEm(p)
      return comDedo === null ? null : cursorDa(comDedo, arrasto !== null)
    },
    apertar(p, alt) {
      const dela = daEscolhida()
      const alca = alcaEm(p)
      if (dela === null || alca === null) return false
      const doFio = alca.tipo === 'ponto' || alca.tipo === 'meio' ? dela.alcas.fios[alca.fio] : null
      const com = doFio !== null && alca.tipo === 'meio' ? comPontoNoMeio(doFio, alca.k) : { fio: doFio, k: 'k' in alca ? alca.k : 0 }
      arrasto = { alca, forma: dela.forma, parte: dela.parte, alcas: dela.alcas, de: p, tira: alt, ...com, andou: false, gravar: null, placa: null }
      comDedo = alca
      return true
    },
    mover(p, igual) {
      const a = arrasto
      if (a === null) return
      if (!a.andou && comprimento(p[0] - a.de[0], p[1] - a.de[1]) * pxPorQuadrado() <= TREMOR_PX) return
      a.andou = true
      if (a.alca.tipo === 'canto') puxarCanto(a, p, igual)
      else if (a.alca.tipo === 'giro') girar(a, p, igual)
      else if (a.alca.tipo === 'cruz') levarAParte(a, p)
      else puxarFio(a, p)
    },
    soltar() {
      const a = arrasto
      if (a === null) return
      largar()
      const chave = `${a.forma.id}|${JSON.stringify(a.alca)}`
      const agora = performance.now()
      const deNovo = !a.andou && ultimo?.chave === chave && agora - ultimo.quando <= DOIS_CLIQUES_MS
      ultimo = a.andou || deNovo ? null : { chave, quando: agora }
      if (a.andou) a.gravar?.()
      else if (a.tira || deNovo) tirarPonto(a)
      largar()
    },
    cancelar: largar,
    riscar(pena) {
      const placa = arrasto?.placa ?? null
      // No meio do arrasto as alças somem: elas ainda estão no lugar de antes, e cobririam o que ele está vendo mudar.
      if (arrasto?.andou !== true) riscarAlcas(pena, daEscolhida()?.lugares ?? [], comDedo)
      return placa === null ? [] : [{ x: placa.onde[0] * pena.grade, y: placa.onde[1] * pena.grade, texto: placa.texto, acima: ACIMA_DO_DEDO_PX }]
    },
  }
}
