/**
 * OS GESTOS NA CIDADE INTEIRA: as escolhas de cada tipo, o estilo das casas, a hora do dia e a receita que guarda tudo
 * isso num texto. Fazer a cidade de novo nunca troca a semente nem o que ele escolheu de aparência.
 */
import { semMudar } from '../cidade.js'
import { COM_ESTILO, ESCOLHAS_DO_ESTILO } from '../branca/escolhasDoEstilo.js'
import { LUZ_DE_FABRICA, TINTAS_DA_HORA } from '../hora.js'
import { mudarLigacao } from '../ilhas/ligacao.js'
import { mudarMoinhos } from '../ilhas/moinhos.js'
import { tipoDoEstado, tipoPeloId } from '../tipos.js'
import { ESCOLHAS, comValor, mudarJeito } from './escolhas.js'

/** O que a cidade nova recebe mesmo que ela não nasça com o campo. */
const NOVAS = ['jeito', 'estilo', 'hora']
/** Cidade com mais casas que isto só pode ter vindo do botão de encher. */
const CHEIA = 900

/** `gosto`: o que o mestre deixou escolhido para a cidade inteira. A nova leva só o que ela também tem. */
export function comOGosto(estado, gosto) {
  if (!gosto) return estado
  const novo = { ...estado }
  for (const [qual, v] of Object.entries(gosto)) {
    if (qual === 'agua') {
      if (estado.agua && v) novo.agua = { ...estado.agua, ...v }
    } else if (qual in estado || (v !== undefined && v !== null && (NOVAS.includes(qual) || (qual === 'luz' && gosto.hora)))) novo[qual] = v
  }
  return novo
}

/** Aparência da água: o que ele escolhe nela, sem o desenho da costa. */
export const aparenciaDaAgua = ({ agua }) => {
  if (!agua) return undefined
  const { base: _base, formas: _formas, ...resto } = agua
  return resto
}

/** A cidade do tipo, com o que ele escolheu. O que se muda no lugar entra por último, com a cidade já de pé. */
export function prontaDoTipo(tipo, semente, gosto) {
  const jeito = gosto?.jeito || null
  let estado = tipo.pronta(semente, jeito)
  if (jeito?.moinhos) estado = mudarMoinhos(estado, jeito.moinhos).estado
  return comOGosto(estado, gosto)
}
export function* grandeDoTipo(tipo, semente, casas, gosto) {
  const jeito = gosto?.jeito || null
  let ultimo = null
  for (const passo of tipo.grande(semente, casas, jeito)) {
    ultimo = { ...passo, estado: comOGosto(passo.estado, gosto) }
    yield ultimo
  }
  // O que se muda no lugar só entra com a última casa posta.
  let { estado } = ultimo
  if (jeito?.ligacao) estado = mudarLigacao(estado, jeito.ligacao).estado
  if (jeito?.moinhos) estado = mudarMoinhos(estado, jeito.moinhos).estado
  if (estado !== ultimo.estado) yield { ...ultimo, estado }
}

/** O que passa da cidade de agora para a que nasce no lugar dela. */
const gostoDeAgora = (estado, jeito) => ({ jeito, ...Object.fromEntries(['estilo', 'hora', 'luz', 'noite', 'neve', 'fundo'].filter((k) => k in estado).map((k) => [k, estado[k]])), agua: aparenciaDaAgua(estado) })

function deNovo(estado, jeito) {
  const novo = prontaDoTipo(tipoDoEstado(estado), estado.semente, gostoDeAgora(estado, jeito))
  const encolheu = estado.casas.length > CHEIA && novo.casas.length < estado.casas.length * 0.6
  return { ...semMudar(novo), nota: encolheu ? 'A cidade voltou ao tamanho comum com a escolha nova. Use Encher para enchê-la assim, ou Ctrl+Z para voltar.' : 'Cidade feita de novo com a mesma semente. O que você tinha mudado à mão saiu: Ctrl+Z traz de volta.' }
}

/** A noite da moderna, a neve e o fundo da caverna continuam com quem já cuidava deles. */
export const ehDasEscolhas = (estado, muda) => ['jeito', 'fabrica', 'estilo', 'hora'].some((k) => k in muda) || ('luz' in muda && Boolean(estado.hora))

/** `muda`: `{ jeito }`, `{ fabrica: true }`, `{ estilo }`, `{ hora }` ou `{ luz }`. */
export function mudarACidade(estado, muda) {
  const tipo = tipoDoEstado(estado)
  if (muda.fabrica) return estado.jeito ? deNovo(estado, null) : semMudar(estado, 'Ela já está como de fábrica.')
  if (muda.jeito) return mudarJeito(estado, ESCOLHAS[tipo.id], muda.jeito, (jeito) => deNovo(estado, jeito))
  if (muda.estilo) return mudarEstilo(estado, tipo, muda.estilo)
  if ('hora' in muda) return mudarHora(estado, tipo, muda.hora)
  if ('luz' in muda && estado.hora && estado.luz !== muda.luz) return { ...semMudar(estado), estado: { ...estado, luz: muda.luz } }
  return semMudar(estado)
}

function mudarEstilo(estado, tipo, muda) {
  if (!COM_ESTILO.includes(tipo.id)) return semMudar(estado)
  const { estilo: antes, ...sem } = estado
  if (muda.qual === 'telhas') return antes ? { ...semMudar(sem), nota: null } : semMudar(estado)
  if (!antes && !muda.qual) return semMudar(estado)
  const { qual: _qual, ...valores } = { ...antes, ...muda }
  const estilo = { qual: 'branca', ...comValor(ESCOLHAS_DO_ESTILO, estado, null, valores) }
  if (JSON.stringify(estilo) === JSON.stringify(antes)) return semMudar(estado)
  return { ...semMudar(estado), estado: { ...sem, estilo }, nota: null }
}

function mudarHora(estado, tipo, hora) {
  if (!tipo.temAgua || (estado.hora || 'dia') === hora) return semMudar(estado)
  const { hora: _hora, luz, ...sem } = estado
  return { ...semMudar(estado), estado: TINTAS_DA_HORA[hora] ? { ...sem, hora, luz: luz ?? LUZ_DE_FABRICA } : sem, nota: null }
}

export const montarDoTipo = (id, semente, gosto) => prontaDoTipo(tipoPeloId(id), semente, gosto)
