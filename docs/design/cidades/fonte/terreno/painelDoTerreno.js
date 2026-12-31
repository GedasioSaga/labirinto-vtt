/** O TERRENO EM VOLTA no cartão "A cidade": a grama, as areias e os campos, as escolhas de cada um e as capitais prontas. */
import { CHAOS, ESCOLHAS_DO_CHAO, SEM_CHAO } from '../chao/escolhasDoChao.js'
import { LUZ_DE_FABRICA } from '../hora.js'
import { ESCOLHAS_DO_TERRENO, SEM_TERRENO, terrenosDoTipo } from './escolhasDoTerreno.js'

const NOMES = { deserto: 'Dunas e oásis', ferro: 'Ferro e espinhos', neve: 'A neve', mata: 'A mata', pantano: 'O pântano', seca: 'A terra seca', pedra: 'A pedra em volta', metal: 'O metal em volta' }
const NOMES_DO_CHAO = { grama: 'A grama da cidade', terra: 'A terra batida', areia: 'A areia da cidade', ferro: 'A areia de ferro da cidade', pedra: 'A pedra da cidade', laje: 'A laje', metal: 'O metal da cidade', neve: 'A neve da cidade', cinza: 'A cinza' }
/** As capitais prontas: cada uma é um conjunto das mesmas escolhas que estão nos controles. */
const PRONTAS = [
  { nome: 'Império no deserto', gosto: { jeito: { estilo: 'deserto' }, terreno: { qual: 'deserto' }, hora: 'tarde', luz: LUZ_DE_FABRICA } },
  { nome: 'Império na areia de ferro', gosto: { jeito: null, terreno: { qual: 'ferro', tempestade: true, forca: 0.7 }, hora: 'tarde', luz: LUZ_DE_FABRICA } },
]

export function criarPainelDoTerreno({ mesa, aoAcertar, el, opcoes, bloco }) {
  return { emVolta, doBairro, asProntas }

  function emVolta() {
    if (SEM_TERRENO.includes(mesa.tipo().id)) return []
    return [
      ...umChao({ campo: 'terreno', titulo: 'Terreno em volta', itens: terrenosDoTipo(mesa.tipo().id), escolhas: ESCOLHAS_DO_TERRENO, nomes: NOMES, semNada: 'grama' }),
      ...(SEM_CHAO.includes(mesa.tipo().id) ? [] : umChao({ campo: 'chao', titulo: 'Chão da cidade', itens: CHAOS, escolhas: ESCOLHAS_DO_CHAO, nomes: NOMES_DO_CHAO, semNada: 'igual', nota: 'Vale dentro da muralha, ou até onde há casas. Clique num bairro do mapa para dar a ele outro chão.' })),
    ]
  }

  /** Os botões de um dos dois chãos e, embaixo, as escolhas do que está ligado. `campo`: onde ele mora no estado. */
  function umChao({ campo, titulo, itens, escolhas, nomes, semNada, nota }) {
    const agora = () => mesa.estado[campo] || {}
    const qual = () => agora().qual || semNada
    const muda = (v) => ({ [campo]: v })
    const blocos = Object.entries(escolhas).map(([id, dele]) => {
      const caixa = bloco({
        id: `${campo}-${id}`, nome: nomes[id], itens: dele,
        gestos: (item) => {
          const valor = (v) => muda({ [item.id]: v })
          return {
            ler: () => agora()[item.id] ?? item.fabrica,
            clicar: (v) => mesa.mudar('cidade', 0, valor(v)),
            anda: (v) => mesa.experimentar('cidade', 0, valor(v)),
            para: (v) => mesa.firmar('cidade', 0, valor(v)),
          }
        },
        mudou: () => Object.keys(agora()).length > 1,
        deFabrica: () => mesa.mudar('cidade', 0, muda(Object.fromEntries(dele.map((i) => [i.id, i.fabrica])))),
      })
      aoAcertar(() => { caixa.hidden = qual() !== id })
      return caixa
    })
    return [el('section', { className: 'bloco', 'aria-label': titulo }, opcoes(titulo, itens, qual, (v) => mesa.mudar('cidade', 0, muda({ qual: v }))), ...(nota ? [el('p', { className: 'gr-nota' }, nota)] : [])), ...blocos]
  }

  /** O chão de um bairro só. `ids()`: os bairros do mapa que mudam juntos. */
  function doBairro(ids) {
    if (SEM_CHAO.includes(mesa.tipo().id)) return []
    const primeiro = () => mesa.estado.bairros.find((b) => ids().includes(b.id))
    return [opcoes('Chão deste bairro', [['igual', 'O da cidade'], ...CHAOS.slice(1)], () => primeiro()?.chao || 'igual', (chao) => mesa.mudar('bairro', ids(), { chao }))]
  }

  function asProntas() {
    if (mesa.tipo().id !== 'imperio') return []
    return PRONTAS.map(({ nome, gosto }) => el('button', { type: 'button', className: 'gr-bt gr-bt--primario gr-bt--largo', onclick: () => mesa.montarConjunto('imperio', gosto, `${nome}, com as escolhas dele nos controles. Ctrl+Z traz a cidade de antes.`) }, nome))
  }
}
