/**
 * AS PLANTAS E AS PEDRAS QUE O MESTRE TIROU OU PÔS, PARA A JOGADORA. A marca de um lugar só vai com o chão que ela conhece ali, e só muda
 * quando ela vê o lugar de novo: arrancar o mato longe dela não chega. Pura.
 */
import { DO_SORTEIO, ENFEITES } from '../../regras/caverna/enfeites'
import { CELULAS, DESCONHECIDA, LADO_DO_BLOCO, chaveDoBloco, comAJanela, comCelulas, ehAberta, gravarBloco, lerBloco, lerBlocos, lugarDoBloco, malhaDaJanela, malhaInteira, type JanelaDaMalha, type MedidaDaMalha } from '../../regras/caverna/malha'
import type { RegionPoint } from '../../types/map'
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

const MAX_LUGARES = 8
const semOLugarDe = new WeakMap<EnfeitesDaCaverna, Map<string, Enfeites>>()

/** As marcas fora de um lugar escondido: nele vale a régua, como em qualquer chão. `chave` diz qual é ele; nada mudou: as mesmas. */
export function enfeitesForaDe(enfeites: Enfeites, grade: number, chave: string, escondido: (p: RegionPoint) => boolean): Enfeites {
  if (enfeites === undefined) return undefined
  const prontos = semOLugarDe.get(enfeites) ?? new Map<string, Enfeites>()
  semOLugarDe.set(enfeites, prontos)
  const qual = `${chave}|${grade}`
  if (prontos.has(qual)) return prontos.get(qual)
  const lado = grade / CELULAS
  const feitos = trocarCada(enfeites, (_que, lista) => {
    const ficam = lista.flatMap((bloco): Blocos => {
      const marcas = lerBloco(bloco)
      if (marcas === null) return []
      const [i0, j0] = (lugarDoBloco(bloco.id) ?? [0, 0]).map((v) => v * LADO_DO_BLOCO)
      const deFora = marcas.map((m, q) => (m !== DO_SORTEIO && escondido({ x: (i0 + (q % LADO_DO_BLOCO) + 0.5) * lado, y: (j0 + Math.floor(q / LADO_DO_BLOCO) + 0.5) * lado }) ? DO_SORTEIO : m))
      if (deFora.every((m, q) => m === marcas[q])) return [bloco]
      return deFora.every((m) => m === DO_SORTEIO) ? [] : [gravarBloco(bloco.id, deFora)]
    })
    return ficam.length === lista.length && ficam.every((b, k) => b === lista[k]) ? lista : ficam
  })
  if (prontos.size >= MAX_LUGARES) prontos.clear()
  prontos.set(qual, feitos)
  return feitos
}

/** O que um lugar escondido só tapou na lembrança, de volta: `tapados` são os de `antes` sem ele. */
export function enfeitesTapadosDeVolta(agora: Enfeites, antes: Enfeites, tapados: Enfeites): Enfeites {
  if (antes === tapados || antes === undefined) return agora
  return trocarCada(agora, (que, lista) => {
    const [velhas, semEle] = [antes[que] ?? [], lerBlocos(tapados?.[que] ?? [], DO_SORTEIO)]
    const daqui = new Map(lista.map((b) => [b.id, b]))
    let mudou = false
    for (const velha of velhas) {
      const marcas = lerBloco(velha)
      if (marcas === null) continue
      const [coluna, linha] = lugarDoBloco(velha.id) ?? [0, 0]
      const tapadas = semEle.blocos.get(chaveDoBloco(coluna, linha))?.celulas
      const atual = daqui.get(velha.id)
      const dela = atual === undefined ? null : lerBloco(atual)
      const juntas = marcas.map((m, q) => {
        const [tapada, agoraAli] = [tapadas?.[q] ?? DO_SORTEIO, dela?.[q] ?? DO_SORTEIO]
        return m !== tapada && agoraAli === tapada ? m : agoraAli
      })
      if (juntas.every((m, q) => m === (dela?.[q] ?? DO_SORTEIO))) continue
      mudou = true
      daqui.set(velha.id, gravarBloco(velha.id, juntas))
    }
    return mudou ? [...daqui.values()] : lista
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
