/** O CARTÃO DE UMA ILHA: tamanho, giro, forma, o que há nela, levar para outro lugar e apagar. */
import { FORMAS } from './formas.js'
import { RAIO_DA_ILHA, raioDaIlha } from './gestosDasIlhas.js'
import { oQueHaNaIlha, terrasDoEstado } from './terras.js'

const O_QUE_PODE_TER = [['murada', 'Cidade murada'], ['vila', 'Vila'], ['farol', 'Farol'], ['ruina', 'Ruína'], ['moinho', 'Moinho'], ['mata', 'Mata fechada'], ['nada', 'Só mato']]
const PASSO = 4
const RUMOS = [['Para a esquerda', -PASSO, 0, 'M19 12H5m6-6-6 6 6 6'], ['Para cima', 0, -PASSO, 'M12 19V5m-6 6 6-6 6 6'], ['Para baixo', 0, PASSO, 'M12 5v14m6-6-6 6-6-6'], ['Para a direita', PASSO, 0, 'M5 12h14m-6-6 6 6-6 6']]
const EM_GRAUS = 180 / Math.PI

export function criarCartaoDaIlha({ mesa, aoAcertar, el, icone, cabeca, corpo, opcoes, medida, fim, quantas }) {
  return function aIlha(id) {
    let doEstado = null
    let visto = { casas: 0, tem: 'nada', marcos: [], r: RAIO_DA_ILHA[0] }
    /** O que há nela. Logo depois de um gesto a página ainda não sabe onde a costa passa: vale o que ela viu por último. */
    const olhar = () => {
      if (doEstado !== mesa.estado && terrasDoEstado(mesa.estado)) {
        doEstado = mesa.estado
        visto = { ...oQueHaNaIlha(mesa.estado, id), r: raioDaIlha(mesa.estado, id) }
      }
      return visto
    }
    const dela = () => (mesa.estado.ilhas || {})[id] || {}
    const anda = (m) => mesa.experimentar('ilha', id, m)
    const para = (m) => mesa.firmar('ilha', id, m)
    const graus = () => {
      const g = Math.round((dela().giro || 0) * EM_GRAUS)
      return g > 180 ? g - 360 : g
    }
    const noBairro = el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: () => mesa.escolher({ tipo: 'bairro', id: mesa.escolhido.bairro }) }, 'Mexer no bairro daqui')
    aoAcertar(() => { noBairro.hidden = !mesa.escolhido || !mesa.escolhido.bairro || !mesa.estado.bairros.some((b) => b.id === mesa.escolhido.bairro) })
    return [
      cabeca('Ilha', () => (olhar().casas ? quantas(visto.casas, 'casa', 'casas') : 'Sem casa')),
      corpo(
        noBairro,
        medida('Tamanho', ...RAIO_DA_ILHA, 1, (v) => `${Math.round(v)} quadrados`, () => olhar().r, (v) => ({ r: v }), anda, para),
        medida('Giro', -180, 180, 5, (v) => `${v} graus`, graus, (v) => ({ rumo: v / EM_GRAUS }), anda, para),
        opcoes('Forma', FORMAS, () => dela().forma || 'natural', (forma) => mesa.mudar('ilha', id, { forma })),
        opcoes('O que há nela', O_QUE_PODE_TER, () => dela().tem || olhar().tem, (tem) => mesa.mudar('ilha', id, { tem })),
        el('p', { className: 'gr-nota' }, 'Mudar o tamanho, a forma ou o que há nela refaz só esta ilha.'),
        el('div', { className: 'gr-campo' },
          el('p', { className: 'gr-campo__rot' }, 'Levar para outro lugar'),
          el('div', { className: 'setas' }, RUMOS.map(([nome, dx, dy, d]) => el('button', { type: 'button', className: 'gr-bt', title: `${nome}, ${PASSO} quadrados`, 'aria-label': `${nome}, ${PASSO} quadrados`, onclick: () => mesa.mudar('ilha', id, { dx, dy }) }, icone(d)))),
          el('p', { className: 'gr-nota' }, 'Ou arraste a alça redonda no meio dela. Vai tudo junto, e as pontes se esticam.')),
        fim('Apagar a ilha', { tipo: 'ilha', id }),
      ),
    ]
  }
}
