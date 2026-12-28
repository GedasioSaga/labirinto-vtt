/** O SOM DOS TRENS na tela do mestre (28/12/2026): ele ouve do meio da vista. De longe, a vista larga aproxima o ouvido. */
import { criarSomDoTrem, maquinaDoCarro, volumePelaDistancia } from '../../lib/sons/trem/somDoTrem'
import { forcaDoEfeito } from '../../regras/ferrovia/trem'
import type { PortasAbertas } from '../../regras/ferrovia/estacao'
import { portasDe, type TremVivo, useTrensStore } from '../../stores/trensStore'
import type { RegionPoint } from '../../types/map'

/** Com mais casas que isto do meio à beira da vista, a distância encolhe junto: o que se vê se ouve. */
const MEIA_VISTA_EM_CASAS = 14
/** O mestre sempre ouve o apito que ele mesmo deu. */
const APITO_AO_LONGE = 0.3

export interface Vista {
  readonly meio: RegionPoint
  /** Do meio à beira, em px do mapa. */
  readonly meia: number
}

const longeDe = ({ carros, grid }: TremVivo, { meio, meia }: Vista): number =>
  Math.min(...carros.map((c) => Math.max(0, Math.hypot(c.x - meio.x, c.y - meio.y) - c.comprimento / 2))) / Math.max(grid, meia / MEIA_VISTA_EM_CASAS)

export function ouvirOsTrens(trensAqui: () => readonly TremVivo[], vista: () => Vista): () => void {
  const som = criarSomDoTrem()

  /** O que soa mais alto: um de cada vez, para três trens não virarem um ronco só. */
  function escutar(): void {
    const v = vista()
    const ouvidos = trensAqui().map((vivo) => ({ longe: longeDe(vivo, v), v: Math.abs(vivo.estado.v), forca: forcaDoEfeito(vivo.trem.efeitos, 'som'), maquina: maquinaDoCarro(vivo.trem.vagoes[0].tipo) }))
    const andando = ouvidos.filter((o) => o.v > 0)
    som.atualizar((andando.length > 0 ? andando : ouvidos).sort((a, b) => a.longe - b.longe)[0] ?? null)
  }

  let portas = new Map<string, PortasAbertas>()
  /** Só a porta que mudou enquanto ele olhava: a do trem que entrou agora na vista já estava assim. */
  function ouvirAsPortas(): void {
    const agora = new Map(trensAqui().map((vivo) => [`${vivo.sceneId}|${vivo.trem.id}`, portasDe(vivo)]))
    for (const vivo of trensAqui()) {
      const chave = `${vivo.sceneId}|${vivo.trem.id}`
      const [de, para] = [portas.get(chave), agora.get(chave)]
      if (de !== undefined && (de === 0) !== (para === 0)) som.mexerNasPortas(para !== 0, volumePelaDistancia(longeDe(vivo, vista())) * (forcaDoEfeito(vivo.trem.efeitos, 'som') / 100))
    }
    portas = agora
  }

  let jaApitou = 0
  const apitar = (sceneId: string, tremId: string, aoMenos: number): void => {
    const vivo = trensAqui().find((v) => v.sceneId === sceneId && v.trem.id === tremId)
    if (vivo !== undefined) som.apitar(Math.max(aoMenos, volumePelaDistancia(longeDe(vivo, vista()))) * (forcaDoEfeito(vivo.trem.efeitos, 'apito') / 100))
  }

  const largar = useTrensStore.subscribe((agora, de) => {
    if (agora.trens !== de.trens) {
      escutar()
      ouvirAsPortas()
    }
    const { apito, aviso } = agora
    if (apito !== null && apito !== de.apito) apitar(apito.sceneId, apito.tremId, apito.doMestre ? APITO_AO_LONGE : 0)
    // O aviso a quem está no trilho: ele sai a cada tique, e o apito é um por chegada.
    const vez = aviso === null || aviso === de.aviso ? 0 : Math.max(...aviso.fichas.map((f) => f.vez))
    if (aviso === null || vez <= jaApitou) return
    jaApitou = vez
    apitar(aviso.sceneId, aviso.tremId, 0)
  })
  return () => {
    largar()
    som.destruir()
  }
}
