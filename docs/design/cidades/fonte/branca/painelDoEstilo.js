/** O ESTILO DAS CASAS e A HORA DO DIA no cartão "A cidade", e o botão que põe a cidade branca e azul inteira de uma vez. */
import { HORAS } from '../hora.js'
import { temHora } from '../escolhas/gestosDaCidade.js'
import { COM_ESTILO, ESCOLHAS_DO_ESTILO, ESTILOS } from './escolhasDoEstilo.js'

/** As cidades prontas do estilo: cada uma é um conjunto das mesmas escolhas que estão nos controles. */
const PRONTAS = {
  costeira: {
    nome: 'Costeira branca e azul',
    gosto: { jeito: { muralha: false, armazens: 6, pierL: true, navio: true, moinhos: 3 }, estilo: { qual: 'branca' }, agua: { cor: 'turquesa', areia: 'dourada', rocha: 'rosada' } },
  },
  arquipelago: {
    nome: 'Arquipélago branco e azul',
    gosto: { jeito: { moinhos: 6 }, estilo: { qual: 'branca' }, agua: { cor: 'turquesa', areia: 'rosada', rocha: 'rosada' } },
  },
}

export function criarPainelDoEstilo({ mesa, aoAcertar, el, opcoes, faixa, bloco, comNome }) {
  return { asCasas, aHora, aPronta }

  function asCasas() {
    if (!COM_ESTILO.includes(mesa.tipo().id)) return []
    const muda = (estilo) => ({ estilo })
    const daAgua = mesa.estado.agua ? [el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: () => mesa.escolher({ tipo: 'agua', id: 0 }) }, 'Cor do mar, da areia e da rocha')] : []
    return [bloco({
      id: 'estilo', nome: 'Casas', itens: ESCOLHAS_DO_ESTILO,
      antes: [opcoes('Estilo', ESTILOS, () => (mesa.estado.estilo ? 'branca' : 'telhas'), (qual) => mesa.mudar('cidade', 0, muda({ qual })))],
      vale: () => Boolean(mesa.estado.estilo),
      gestos: (item) => {
        const valor = (v) => muda({ [item.id]: v })
        return {
          ler: () => (mesa.estado.estilo || {})[item.id] ?? item.fabrica,
          clicar: (v) => mesa.mudar('cidade', 0, valor(v)),
          anda: (v) => mesa.experimentar('cidade', 0, valor(v)),
          para: (v) => mesa.firmar('cidade', 0, valor(v)),
        }
      },
      mudou: () => Object.keys(mesa.estado.estilo || {}).length > 1,
      deFabrica: () => mesa.mudar('cidade', 0, muda(Object.fromEntries(ESCOLHAS_DO_ESTILO.map((i) => [i.id, i.fabrica])))),
      depois: daAgua,
    })]
  }

  function aHora() {
    // Na murada e na montanhosa a hora vem com o deserto: o bloco fica pronto e some na grama.
    if (mesa.estado.tema || mesa.tipo().id === 'subterranea') return []
    const muda = (luz) => ({ luz })
    const forca = comNome('Força da luz', faixa('Força da luz', 'Fraca', 'Forte', () => mesa.estado.luz ?? 0, muda, (m) => mesa.experimentar('cidade', 0, m), (m) => mesa.firmar('cidade', 0, m)))
    aoAcertar(() => { forca.hidden = !mesa.estado.hora })
    const caixa = el('section', { className: 'bloco', 'aria-label': 'Hora do dia' }, opcoes('Hora do dia', HORAS, () => mesa.estado.hora || 'dia', (hora) => mesa.mudar('cidade', 0, { hora })), forca)
    aoAcertar(() => { caixa.hidden = !temHora(mesa.tipo(), mesa.estado) })
    return [caixa]
  }

  function aPronta() {
    const { id } = mesa.tipo()
    const pronta = PRONTAS[id]
    if (!pronta) return []
    return [el('button', { type: 'button', className: 'gr-bt gr-bt--primario gr-bt--largo', onclick: () => mesa.montarConjunto(id, pronta.gosto, `${pronta.nome}, com as escolhas dela nos controles. Ctrl+Z traz a de antes.`) }, pronta.nome)]
  }
}
