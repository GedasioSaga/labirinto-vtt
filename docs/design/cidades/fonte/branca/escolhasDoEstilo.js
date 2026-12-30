/** AS ESCOLHAS DO ESTILO das casas. O estilo é só pintura e enfeite: trocar de um para o outro não tira casa do lugar. */
export const ESTILOS = [['telhas', 'Telhas'], ['branca', 'Branca e azul']]
/** As cidades que passam pelo pintor das casas de telha. */
export const COM_ESTILO = ['murada', 'costeira', 'arquipelago']

const faixa = (id, nome, [menos, mais], fabrica, resto = {}) => ({ id, nome, controle: 'faixa', menos, mais, min: 0, max: 1, fabrica, quando: 'naHora', ...resto })
const opcoes = (id, nome, itens, fabrica, resto = {}) => ({ id, nome, controle: 'opcoes', itens, fabrica, quando: 'naHora', ...resto })

export const PAREDES = { branca: [237, 232, 221], creme: [236, 222, 192], areia: [224, 199, 158] }
export const CORES_DO_DETALHE = { azul: '#4270b0', agua: '#3f9a94', terracota: '#b8613f' }

export const ESCOLHAS_DO_ESTILO = [
  opcoes('parede', 'Cor da parede', [['branca', 'Branca'], ['creme', 'Creme'], ['areia', 'Areia']], 'branca', { aVista: true }),
  { id: 'cor', nome: 'Cor dos detalhes', controle: 'cor', itens: [['azul', 'Azul', CORES_DO_DETALHE.azul], ['agua', 'Verde-água', CORES_DO_DETALHE.agua], ['terracota', 'Terracota', CORES_DO_DETALHE.terracota]], fabrica: 'azul', quando: 'naHora', aVista: true },
  faixa('cupulas', 'Cúpulas', ['Nenhuma', 'Muitas'], 0.35, { aVista: true }),
  faixa('cones', 'Telhados em cone', ['Nenhum', 'Muitos'], 0.35),
  faixa('abobadas', 'Abóbadas', ['Nenhuma', 'Muitas'], 0.35),
  faixa('terracos', 'Terraços com piscina e guarda-sol', ['Nenhum', 'Muitos'], 0.5),
  faixa('flores', 'Flores nos muros', ['Nenhuma', 'Muitas'], 0.5),
  faixa('palmeiras', 'Palmeiras, oliveiras e pinheiros', ['Nenhum', 'Muitos'], 0.5),
  { id: 'sino', nome: 'Torre do sino', controle: 'liga', ajuda: 'Branca, com cúpula, num canto da praça', fabrica: true, quando: 'naHora' },
  opcoes('pier', 'Píer e cais', [['pedra', 'Pedra clara'], ['madeira', 'Madeira']], 'pedra'),
]
const DE_FABRICA = Object.fromEntries(ESCOLHAS_DO_ESTILO.map((i) => [i.id, i.fabrica]))

const emNumeros = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16))
/** O estilo do estado com todos os valores, ou `null` nas telhas. */
export function estiloCompleto(estado) {
  if (estado.estilo?.qual !== 'branca') return null
  const v = { ...DE_FABRICA, ...estado.estilo }
  return { ...v, parede: PAREDES[v.parede], tinta: emNumeros(CORES_DO_DETALHE[v.cor] || v.cor) }
}
