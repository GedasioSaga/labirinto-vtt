/**
 * OS TRÊS ESTILOS DE IMPÉRIO: o que cada um tem de seu (pedra do muro, telhado, cor das casas) e o que o mestre escolhe
 * para a capital inteira. O estado só guarda o que ele mudou (`estado.jeito`); daqui sai o valor completo.
 */
export const ESTILOS_DO_IMPERIO = [['classico', 'Clássico'], ['oriental', 'Oriental'], ['deserto', 'Do Deserto']]
export const CLASSES = [['nobres', 'Nobres'], ['comerciantes', 'Comerciantes'], ['artesaos', 'Artesãos'], ['povo', 'Povo'], ['estrangeiros', 'Estrangeiros']]
export const AVENIDAS = [['uma', 'Uma'], ['cruz', 'Em cruz'], ['estrela', 'Em estrela']]
export const CORES_DA_BANDEIRA = [['vermelha', 'Vermelha', '#a8443c'], ['azul', 'Azul', '#3f638c'], ['verde', 'Verde', '#4f7a58'], ['ouro', 'Ouro', '#c0943f'], ['roxa', 'Roxa', '#6d4f80'], ['branca', 'Branca', '#e6dfcf']]
/** Os que ele liga e desliga. O palácio não entra na lista: sem ele não há capital. */
export const QUAIS_MONUMENTOS = [['forum', 'Fórum'], ['templo', 'Templo'], ['termas', 'Termas'], ['arena', 'Arena'], ['circo', 'Circo'], ['mercado', 'Mercado'], ['quartel', 'Quartel'], ['biblioteca', 'Biblioteca'], ['jardim', 'Jardim'], ['porto', 'Porto de rio'], ['cemiterio', 'Cemitério'], ['acampamento', 'Acampamento']]

export const FABRICA_DO_IMPERIO = {
  estilo: 'classico', muralhas: 3, avenida: 'uma', monumentos: 13, quais: QUAIS_MONUMENTOS.map(([id]) => id).join('+'), tamanho: 100,
  aqueduto: true, canal: true, mata: 0.5, riqueza: 0.8, bandeiras: 0.5, bandeira: 'vermelha',
}

/** Até onde a cidade cresce, em por cento. */
export const MAIOR_TAMANHO = 150

const completos = new WeakMap()
/** O que vale nesta capital, com o de fábrica no que ele não mexeu; `null` em qualquer outra cidade. */
export function imperioDe(estado) {
  if (!estado.monumentos) return null
  if (!estado.jeito) return FABRICA_DO_IMPERIO
  let feito = completos.get(estado.jeito)
  if (!feito) completos.set(estado.jeito, (feito = jeitoCompleto(estado.jeito)))
  return feito
}
export const jeitoCompleto = (jeito) => ({ ...FABRICA_DO_IMPERIO, ...jeito })
export const corDaBandeira = ({ bandeira }) => (bandeira.startsWith('#') ? bandeira : CORES_DA_BANDEIRA.find(([id]) => id === bandeira)[2])

/** O que o desenho usa em cada estilo. `cumeeira` é a linha clara do telhado; `chao`, o piso nobre dos pátios. */
export const TINTAS = {
  classico: { muro: [196, 184, 160], parede: [226, 216, 196], telhado: [176, 112, 86], cumeeira: [206, 154, 124], nobre: [186, 122, 94], chao: [214, 204, 184], coluna: [240, 234, 220], ouro: [204, 164, 88], detalhe: [150, 66, 54], cais: [214, 206, 188] },
  oriental: { muro: [158, 78, 62], parede: [166, 74, 58], telhado: [190, 150, 78], cumeeira: [224, 196, 132], nobre: [92, 122, 112], chao: [206, 200, 188], coluna: [150, 58, 48], ouro: [206, 164, 78], detalhe: [70, 104, 128], cais: [212, 208, 196] },
  deserto: { muro: [206, 176, 130], parede: [214, 188, 144], telhado: [220, 198, 158], cumeeira: [238, 222, 190], nobre: [212, 184, 138], chao: [224, 206, 170], coluna: [236, 220, 188], ouro: [208, 160, 70], detalhe: [72, 142, 146], cais: [226, 206, 168] },
}
export const CHAO_DAS_RUAS = { classico: ['paralelepipedo', 'lajotas'], oriental: ['cascalho', 'lajotas'], deserto: ['terra-batida', 'lajotas'] }

/** Como cada classe mora: o aperto, o tamanho e a desordem das casas dela. */
export const JEITO_DA_CLASSE = {
  nobres: { aperto: 0.4, torto: 0, tamanho: 0.95, becos: true, patio: true },
  comerciantes: { aperto: 0.9, torto: 0.06, tamanho: 0.7, becos: true, patio: true },
  artesaos: { aperto: 0.82, torto: 0.14, tamanho: 0.4, becos: true, patio: true },
  povo: { aperto: 1, torto: 0.3, tamanho: 0, becos: true, patio: false },
  estrangeiros: { aperto: 0.7, torto: 0.42, tamanho: 0.5, becos: true, patio: true },
}

const tons = (telha, cores) => cores.map((c) => [telha, c])
const paleta = (estilo, classe, telha, cores) => ({ id: `imperio-${estilo}-${classe}`, nome: CLASSES.find(([id]) => id === classe)[1], tipo: 'imperio', estilo, classe, tons: tons(telha, cores) })
/** Os estrangeiros moram como na terra deles: o telhado é o de outro estilo. */
export const PALETAS_DO_IMPERIO = [
  paleta('classico', 'nobres', 'telhas', ['#b9805f', '#c08c6a', '#ad7353', '#b78463', '#a86f52', '#c29373']),
  paleta('classico', 'comerciantes', 'telhas', ['#b0694b', '#a35f45', '#bd7a58', '#985840', '#b37256', '#a86a4e']),
  paleta('classico', 'artesaos', 'telhas', ['#a5694f', '#93604a', '#b17e60', '#8a5845', '#9c6b55', '#a9745a']),
  paleta('classico', 'povo', 'telhas', ['#8f6552', '#7f5a49', '#9d735c', '#86604f', '#94705f', '#7a5647']),
  paleta('classico', 'estrangeiros', 'terraco', ['#d8c39a', '#cdb68c', '#e0cda8', '#c6ad82', '#d3bd96', '#dcc7a0']),
  paleta('oriental', 'nobres', 'curva', ['#587a70', '#64867a', '#4f6f68', '#5d7f77', '#6b8a80', '#547468']),
  paleta('oriental', 'comerciantes', 'curva', ['#6c747c', '#5f6870', '#788087', '#666e74', '#727a80', '#5a636b']),
  paleta('oriental', 'artesaos', 'curva', ['#7b7a76', '#6d6c69', '#878580', '#73716c', '#807d76', '#67665f']),
  paleta('oriental', 'povo', 'curva', ['#877b6b', '#796e60', '#938775', '#80745f', '#8b8070', '#71675a']),
  paleta('oriental', 'estrangeiros', 'terraco', ['#d2bd96', '#c6b088', '#dac7a2', '#bfa77f', '#cdb78f', '#d6c19a']),
  paleta('deserto', 'nobres', 'terraco', ['#e6d6b4', '#ddcaa3', '#ecdec0', '#d8c49a', '#e2d0ab', '#d3bd92']),
  paleta('deserto', 'comerciantes', 'terraco', ['#d9c094', '#ceb385', '#e1cba2', '#c8ab7c', '#d5ba8d', '#dcc59b']),
  paleta('deserto', 'artesaos', 'terraco', ['#cbae80', '#bfa074', '#d3b98d', '#b8986b', '#c6a87a', '#cfb488']),
  paleta('deserto', 'povo', 'terraco', ['#bd9d72', '#b08f66', '#c5a77d', '#a9875f', '#b8976c', '#c0a176']),
  paleta('deserto', 'estrangeiros', 'telhas', ['#a8664b', '#985b44', '#b57557', '#8d543f', '#a56e54', '#b07a5d']),
]
export const paletaDaClasse = (estilo, classe) => `imperio-${estilo}-${classe}`
/** As do estilo de agora primeiro: são as que combinam com o resto da capital. */
export const paletasDoImperio = (estado) => PALETAS_DO_IMPERIO.filter((p) => p.estilo === imperioDe(estado).estilo)
/** As vilas dos nobres, com pátio no meio: frente x fundo. Entram no fim da lista de modelos, e só este bairro as sorteia. */
export const VILAS = [[12, 11], [14, 12], [16, 14]]
/** O número da pintura guarda também chaminé e mansarda (de 6 e de 12 para cima): aqui nenhuma casa as tem. */
export const telhadoDoImperio = (pintura, ehVila) => ({ pintura: pintura % 6, ...(ehVila ? { patio: true } : null) })
/** Telhas que o pintor do império desenha: nelas não nasce chaminé nem mansarda. */
export const TELHAS_DO_IMPERIO = ['curva', 'terraco']
