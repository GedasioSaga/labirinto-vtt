/**
 * AS PLANTAS E AS PEDRAS QUE O MESTRE TIROU OU PÔS, PARA A JOGADORA. A marca de um lugar só vai com o chão que ela conhece ali, e só muda
 * quando ela vê o lugar de novo: arrancar o mato longe dela não chega. Pura.
 */
import { DO_SORTEIO, ENFEITES } from '../../regras/caverna/enfeites'
import { DESCONHECIDA, comAJanela, comCelulas, ehAberta, gravarBloco, lerBloco, lerBlocos, malhaDaJanela, malhaInteira, type JanelaDaMalha, type MedidaDaMalha } from '../../regras/caverna/malha'
import type { BlocoDaCaverna, EnfeiteDaCaverna, EnfeitesDaCaverna } from '../../types/mapa/caverna'

type Blocos = readonly BlocoDaCaverna[]
type Enfeites = EnfeitesDaCaverna | undefined

/** Troca a lista de cada tipo. Nenhuma mudou: o mesmo objeto; nenhuma sobrou: `undefined`. */
function trocarCada(antes: Enfeites, trocar: (que: EnfeiteDaCaverna, lista: Blocos) => Blocos): Enfeites {
  const listas = ENFEITES.map((que) => [que, antes?.[que], trocar(que, antes?.[que] ?? [])] as const) // as const: o trio, e não uma lista
  if (listas.every(([, velha, nova]) => velha === nova || (velha === undefined && nova.length === 0))) return antes
  const ficam = listas.filter(([, , nova]) => nova.length > 0)
  return ficam.length === 0 ? undefined : Object.fromEntries(ficam.map(([que, , nova]) => [que, nova]))
}

/** O bloco de marcas já conferido com estas células: a visão roda a cada passo, e quase nenhum bloco muda. */
const conferidos = new WeakMap<BlocoDaCaverna, Uint8Array | null>()

/** Só as marcas dos lugares abertos que estes blocos conhecem. */
export function soDoQueConhece(enfeites: Enfeites, blocos: Blocos): Enfeites {
  if (enfeites === undefined) return undefined
  const conhecidos = new Map(blocos.map((b) => [b.id, b]))
  return trocarCada(enfeites, (_que, lista) => {
    const ficam = lista.flatMap((bloco): Blocos => {
      const conhecido = conhecidos.get(bloco.id)
      const celulas = conhecido === undefined ? null : lerBloco(conhecido)
      if (conferidos.get(bloco) === celulas && celulas !== null) return [bloco]
      const marcas = lerBloco(bloco)
      if (marcas === null || celulas === null) return []
      const dela = marcas.map((m, q) => (ehAberta(celulas[q]) ? m : DO_SORTEIO))
      if (dela.every((m) => m === DO_SORTEIO)) return []
      const fica = dela.every((m, q) => m === marcas[q]) ? bloco : gravarBloco(bloco.id, dela)
      conferidos.set(fica, celulas)
      return [fica]
    })
    return ficam.length === lista.length && ficam.every((b, k) => b === lista[k]) ? lista : ficam
  })
}

/** O que ela passa a saber com as células que vê agora no pedaço. */
export function enfeitesQueVe(doMestre: Enfeites, lembrados: Enfeites, pedaco: JanelaDaMalha, vistas: Uint8Array): Enfeites {
  if (doMestre === undefined && lembrados === undefined) return undefined
  return trocarCada(lembrados, (que, lista) => {
    const dele = doMestre?.[que] ?? []
    if (dele.length === 0 && lista.length === 0) return lista
    const [agora, malha] = [malhaDaJanela(lerBlocos(dele, DO_SORTEIO), pedaco), malhaDaJanela(lerBlocos(lista, DO_SORTEIO), pedaco)]
    for (let q = 0; q < malha.length; q += 1) if (vistas[q] === 1) malha[q] = agora[q]
    return comAJanela(lista, malha, pedaco, DO_SORTEIO)
  })
}

/** As marcas de `antes` de volta nestas células: as que uma zona só tapou enquanto o recorte era feito. */
export function enfeitesDeVolta(agora: Enfeites, antes: Enfeites, medida: MedidaDaMalha, voltaram: Uint8Array): Enfeites {
  if (antes === undefined) return agora
  return trocarCada(agora, (que, lista) => {
    const velha = antes[que]
    if (velha === undefined) return lista
    const [malha, deAntes] = [malhaInteira(lista, medida, DO_SORTEIO), malhaInteira(velha, medida, DO_SORTEIO)]
    for (let q = 0; q < malha.length; q += 1) if (voltaram[q] === 1) malha[q] = deAntes[q]
    return comCelulas(lista, malha, medida, undefined, DO_SORTEIO)
  })
}

/** Duas lembranças numa: onde `antiga` não conhecia o lugar, vale a marca de `nova`. */
export function enfeitesSomados(antiga: { readonly enfeites: Enfeites; readonly blocos: Blocos }, nova: Enfeites): Enfeites {
  if (nova === undefined) return antiga.enfeites
  const conhecidos = new Map(antiga.blocos.map((b) => [b.id, lerBloco(b)]))
  return trocarCada(antiga.enfeites, (que, lista) => {
    const daNova = new Map((nova[que] ?? []).map((b) => [b.id, lerBloco(b)]))
    if (daNova.size === 0) return lista
    const daAntiga = new Map(lista.map((b) => [b.id, b]))
    return [...new Set([...daAntiga.keys(), ...daNova.keys()])].flatMap((id): Blocos => {
      const [velho, outra, sabe] = [daAntiga.get(id), daNova.get(id), conhecidos.get(id)]
      if (outra === undefined || outra === null) return velho === undefined ? [] : [velho]
      const marcas = velho === undefined ? null : lerBloco(velho)
      const juntas = outra.map((m, q) => ((sabe?.[q] ?? DESCONHECIDA) === DESCONHECIDA ? m : (marcas?.[q] ?? DO_SORTEIO)))
      return juntas.every((m) => m === DO_SORTEIO) ? [] : [gravarBloco(id, juntas)]
    })
  })
}
