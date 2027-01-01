/**
 * MEXER NA FORMA ESCOLHIDA pelas alças, em qualquer modo do Relevo. O gesto é o de todas as formas (`pixi/formaDoTraco/alcasNaMao.ts`): aqui se diz
 * o que a mão segura, um andar da montanha, o rio, o lago, e o que cada puxão muda nele. Enquanto a mão puxa só os riscos andam; o relevo muda uma
 * vez, ao soltar, e é um passo só do Ctrl+Z.
 */
import { mapearVoltas, type Volta } from '../../../regras/formaDoTraco/voltas'
import { parteQueVale, voltasDaForma, type ParteDaForma } from '../../../regras/relevo/aMao/contorno'
import { comLinha, comVoltas, meioDaForma, moverAParte, transformar } from '../../../regras/relevo/aMao/editar'
import type { CenaDoRelevo } from '../../../regras/relevo/gestos'
import { estaTrancada } from '../../../regras/relevo/partesDoVulcao'
import { useFerramentaDoRelevo } from '../../../stores/ferramentaDoRelevo'
import { mudarEscolhida } from '../../../stores/formaEscolhida'
import { useMapStore } from '../../../stores/mapStore'
import type { FormaDoRelevo } from '../../../types/mapa/relevo'
import { criarGestoDasAlcas, type ComAlcas, type GestoDasAlcas } from '../../formaDoTraco/alcasNaMao'
import { alcasDaForma, lugaresDasAlcas } from './alcasDaForma'

const POUCOS_PONTOS = 'O contorno precisa de pelo menos 3 pontos.'
const POUCOS_NO_RIO = 'O rio precisa de pelo menos 2 pontos.'

interface Dono {
  readonly forma: FormaDoRelevo
  readonly parte: ParteDaForma
}

export function criarGestoDaEdicao({ cena, pxPorQuadrado }: { readonly cena: () => CenaDoRelevo; readonly pxPorQuadrado: () => number }): GestoDasAlcas {
  const ferramenta = () => useFerramentaDoRelevo.getState()
  /** As alças de agora, guardadas até a forma, o andar na mão ou o zoom mudarem. */
  let prontas: (ComAlcas<Dono> & { readonly escala: number }) | null = null

  /** As alças da escolhida. Com mais de uma forma, trancada, ou com o pincel na mão, não há o que puxar. */
  function daMao(): ComAlcas<Dono> | null {
    const { escolhido, junto, parte: pedida, mexer, modo } = ferramenta()
    // O Apagar é da ferramenta: com a seta na mão ele não vale, mesmo que tenha ficado ligado lá.
    if (escolhido === null || junto.length > 0 || mexer !== 'pontos' || (modo === 'apagar' && useMapStore.getState().activeTool !== 'select')) return null
    const { piso } = cena()
    const forma = piso.formas.find((f) => f.id === escolhido)
    if (forma === undefined || estaTrancada(piso, escolhido)) return null
    const [parte, escala] = [parteQueVale(forma, pedida), pxPorQuadrado()]
    if (prontas?.dono.forma !== forma || prontas.dono.parte !== parte || prontas.escala !== escala) {
      const alcas = alcasDaForma(forma, parte, escala)
      prontas = { dono: { forma, parte }, id: forma.id, escala, alcas, lugares: lugaresDasAlcas(alcas, escala) }
    }
    return prontas
  }

  return criarGestoDasAlcas<Dono>({
    pxPorQuadrado,
    daMao,
    meio: ({ forma }) => meioDaForma(forma),
    comFio({ forma, parte }, qual, pontos) {
      const { setNaMao } = ferramenta()
      if (forma.tipo === 'rio' || forma.tipo === 'passagem' || forma.tipo === 'ponte') {
        setNaMao({ tipo: 'linha', linha: pontos })
        return () => mudarEscolhida((c) => comLinha(c, forma.id, pontos))
      }
      const voltas: readonly Volta[] = (voltasDaForma(forma, parte) ?? []).map((volta, n) => (n === qual ? pontos : volta))
      setNaMao({ tipo: 'voltas', voltas })
      return () => mudarEscolhida((c) => comVoltas(c, forma.id, parte, voltas))
    },
    comLeva({ forma: { id } }, leva) {
      ferramenta().setNaMao({ tipo: 'leva', leva })
      return () => mudarEscolhida((c) => transformar(c, id, leva))
    },
    comCruz({ forma, parte }, dx, dy) {
      ferramenta().setNaMao({ tipo: 'voltas', voltas: mapearVoltas(voltasDaForma(forma, parte) ?? [], ([px, py]) => [px + dx, py + dy]) })
      return () => mudarEscolhida((c) => moverAParte(c, forma.id, parte, dx, dy))
    },
    faltamPontos: (fechado) => ferramenta().dizer(fechado ? POUCOS_PONTOS : POUCOS_NO_RIO),
    largar: () => ferramenta().setNaMao(null),
  })
}
