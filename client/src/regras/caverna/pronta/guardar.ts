/**
 * TROCAR A CAVERNA SEM PERDER A MÃO DO MESTRE. A do botão é refeita pela semente dela e comparada célula a célula com a que está no mapa: o que
 * difere é o que ele mexeu, e vai por cima da nova, com as partes, as plantas e pedras e as pontes que ele pôs. A cavada à mão é toda dele: fica o
 * que está aberto. O que está trancado fica de qualquer jeito. Pura.
 */
import type { MapData } from '../../../types/map'
import type { AparenciaDaCaverna, CavernaDoMapa, LigacaoDaCaverna, ParteDaCaverna } from '../../../types/mapa/caverna'
import { naoEscreve, type GestoFeito } from '../gestos'
import { CELULAS, SEM, caixaDasMudancas, ehAberta, malhaInteira } from '../malha'
import { CAMPOS_DA_APARENCIA, cavernaDoPiso, cenaDaCaverna, comAsPartes, comOGesto, comTudoNoLugar, gestoNoMapa, larguraDaRocha } from '../noMapa'
import { trocarPartes } from '../partes/compor'

export interface OQueFica {
  /** A que sai. */
  readonly antes: CavernaDoMapa
  /** A que sai, como o botão a fez; `null` = ela foi cavada à mão, ou a semente não a refaz mais igual. */
  readonly original: CavernaDoMapa | null
  /** `false` = só o que está trancado. */
  readonly tudo: boolean
}

const mesmaLigacao = (a: LigacaoDaCaverna, b: LigacaoDaCaverna): boolean => a.que === b.que && a.largura === b.largura && a.cor === b.cor && a.a.join() === b.a.join() && a.b.join() === b.b.join()

/** As células que o mestre mudou na que sai, por cima da nova. */
function comAsCelulas(map: MapData, piso: number, { antes, original }: OQueFica): MapData {
  const nova = cavernaDoPiso(map, piso)
  if (nova === undefined) return map
  const cena = cenaDaCaverna(map, piso, { casca: 0, irregular: 0 })
  const [velhas, deFabrica] = [malhaInteira(antes.blocos, cena), original === null ? null : malhaInteira(original.blocos, cena)]
  const celulas = cena.celulas.slice()
  for (let q = 0; q < celulas.length; q += 1) {
    const aqui = velhas[q]
    const dele = deFabrica === null ? ehAberta(aqui) : aqui !== deFabrica[q]
    if (dele && aqui !== SEM && !naoEscreve(cena.reservas[q])) celulas[q] = aqui
  }
  const caixa = caixaDasMudancas(cena, cena.celulas, celulas, [0, 0, cena.L / CELULAS, cena.A / CELULAS])
  const feito: GestoFeito = { cena: { ...cena, celulas }, caixa }
  return gestoNoMapa(map, piso, feito, nova).map
}

function comEstasPartes(map: MapData, piso: number, partes: readonly ParteDaCaverna[]): MapData {
  const nova = cavernaDoPiso(map, piso)
  if (nova === undefined || partes.length === 0) return map
  const largura = larguraDaRocha(map, piso)
  const cena = cenaDaCaverna(map, piso, { casca: typeof largura === 'number' ? largura : 0, irregular: 0 })
  const { feito, ...doAndar } = trocarPartes({ cena, partes: [], embaixo: [], fina: largura !== null }, [], partes)
  return comAsPartes(comOGesto(map, piso, feito, nova), piso, doAndar)
}

/** A da nova, com as escolhas de aparência que ele mudou depois de a outra nascer. */
function comAAparenciaDele(nova: AparenciaDaCaverna, antes: AparenciaDaCaverna, original: AparenciaDaCaverna): AparenciaDaCaverna {
  const feita = { ...nova }
  const levar = <K extends keyof AparenciaDaCaverna>(campo: K): void => {
    if (antes[campo] !== original[campo]) feita[campo] = antes[campo]
  }
  CAMPOS_DA_APARENCIA.forEach((campo) => levar(campo))
  return feita
}

export function comOQueEraMeu(map: MapData, piso: number, fica: OQueFica): { readonly map: MapData; readonly avisos: readonly string[] } {
  const { antes, original, tudo } = fica
  const partes = (antes.partes ?? []).filter((p) => tudo || p.trancada === true)
  const com = comEstasPartes(tudo ? comAsCelulas(map, piso, fica) : map, piso, partes)
  const nova = cavernaDoPiso(com, piso)
  if (!tudo || nova === undefined) return comTudoNoLugar(com, piso)
  let ultimo = Math.max(0, ...(nova.ligacoes ?? []).map((l) => Number(l.id.slice(1))))
  const dele = (antes.ligacoes ?? []).filter((l) => original?.ligacoes?.some((outra) => mesmaLigacao(l, outra)) !== true).map((l) => {
    ultimo += 1
    return { ...l, id: `c${ultimo}` }
  })
  const inteira: CavernaDoMapa = {
    ...nova,
    ...(antes.enfeites === undefined ? {} : { enfeites: antes.enfeites }),
    ...(original === null ? {} : { aparencia: comAAparenciaDele(nova.aparencia, antes.aparencia, original.aparencia) }),
    ...(dele.length === 0 ? {} : { ligacoes: [...(nova.ligacoes ?? []), ...dele] }),
  }
  return comTudoNoLugar({ ...com, cavernas: (com.cavernas ?? []).map((c) => (c === nova ? inteira : c)) }, piso)
}
