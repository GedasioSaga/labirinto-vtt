/** O TERRENO EM VOLTA no cartão "A cidade": a grama, as areias e os campos, as escolhas de cada um e as capitais prontas. */
import { LUZ_DE_FABRICA } from '../hora.js'
import { ESCOLHAS_DO_TERRENO, SEM_TERRENO, terrenosDoTipo } from './escolhasDoTerreno.js'

const NOMES = { deserto: 'Dunas e oásis', ferro: 'Ferro e espinhos', neve: 'A neve', mata: 'A mata', pantano: 'O pântano', seca: 'A terra seca' }
/** As capitais prontas: cada uma é um conjunto das mesmas escolhas que estão nos controles. */
const PRONTAS = [
  { nome: 'Império no deserto', gosto: { jeito: { estilo: 'deserto' }, terreno: { qual: 'deserto' }, hora: 'tarde', luz: LUZ_DE_FABRICA } },
  { nome: 'Império na areia de ferro', gosto: { jeito: null, terreno: { qual: 'ferro', tempestade: true, forca: 0.7 }, hora: 'tarde', luz: LUZ_DE_FABRICA } },
]

export function criarPainelDoTerreno({ mesa, aoAcertar, el, opcoes, bloco }) {
  return { emVolta, asProntas }

  function emVolta() {
    if (SEM_TERRENO.includes(mesa.tipo().id)) return []
    const qual = () => mesa.estado.terreno?.qual || 'grama'
    const muda = (terreno) => ({ terreno })
    const doTerreno = Object.entries(ESCOLHAS_DO_TERRENO).map(([id, itens]) => {
      const caixa = bloco({
        id: `terreno-${id}`, nome: NOMES[id], itens,
        gestos: (item) => {
          const valor = (v) => muda({ [item.id]: v })
          return {
            ler: () => (mesa.estado.terreno || {})[item.id] ?? item.fabrica,
            clicar: (v) => mesa.mudar('cidade', 0, valor(v)),
            anda: (v) => mesa.experimentar('cidade', 0, valor(v)),
            para: (v) => mesa.firmar('cidade', 0, valor(v)),
          }
        },
        mudou: () => Object.keys(mesa.estado.terreno || {}).length > 1,
        deFabrica: () => mesa.mudar('cidade', 0, muda(Object.fromEntries(itens.map((i) => [i.id, i.fabrica])))),
      })
      aoAcertar(() => { caixa.hidden = qual() !== id })
      return caixa
    })
    return [el('section', { className: 'bloco', 'aria-label': 'Terreno em volta' }, opcoes('Terreno em volta', terrenosDoTipo(mesa.tipo().id), qual, (v) => mesa.mudar('cidade', 0, muda({ qual: v })))), ...doTerreno]
  }

  function asProntas() {
    if (mesa.tipo().id !== 'imperio') return []
    return PRONTAS.map(({ nome, gosto }) => el('button', { type: 'button', className: 'gr-bt gr-bt--primario gr-bt--largo', onclick: () => mesa.montarConjunto('imperio', gosto, `${nome}, com as escolhas dele nos controles. Ctrl+Z traz a cidade de antes.`) }, nome))
  }
}
