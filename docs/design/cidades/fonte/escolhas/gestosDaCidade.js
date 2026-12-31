/**
 * OS GESTOS NA CIDADE INTEIRA: as escolhas de cada tipo, o estilo das casas, a hora do dia e a receita que guarda tudo
 * isso num texto. Fazer a cidade de novo nunca troca a semente nem o que ele escolheu de aparência.
 */
import { semMudar } from '../cidade.js'
import { COM_ESTILO, ESCOLHAS_DO_ESTILO } from '../branca/escolhasDoEstilo.js'
import { LUZ_DE_FABRICA, TINTAS_DA_HORA } from '../hora.js'
import { avisoDosMonumentos } from '../imperio/capital.js'
import { mudarLigacao } from '../ilhas/ligacao.js'
import { mudarMoinhos } from '../ilhas/moinhos.js'
import { CHAOS, ESCOLHAS_DO_CHAO, SEM_CHAO } from '../chao/escolhasDoChao.js'
import { comGrandes } from '../grandes/obrasGrandes.js'
import { ESCOLHAS_DO_TERRENO, SEM_TERRENO, terrenosDoTipo } from '../terreno/escolhasDoTerreno.js'
import { tipoDoEstado } from '../tipos.js'
import { ESCOLHAS, comValor, contarArmazens, mudarJeito, valorDaEscolha } from './escolhas.js'

/** O que a cidade nova recebe mesmo que ela não nasça com o campo. */
const NOVAS = ['jeito', 'estilo', 'hora', 'terreno', 'chao', 'nivel', 'armas']

/** `gosto`: o que o mestre deixou escolhido para a cidade inteira. A nova leva só o que ela também tem. */
export function comOGosto(estado, gosto) {
  if (!gosto) return estado
  const novo = { ...estado }
  for (const [qual, v] of Object.entries(gosto)) {
    if (qual === 'grandes') continue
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
  return comAsGrandes(comOGosto(estado, gosto), gosto)
}
/** As obras grandes entram por último: elas procuram o lugar delas na cidade pronta. */
const comAsGrandes = (estado, gosto) => (gosto?.grandes ? comGrandes(estado, gosto.grandes).estado : estado)

/** O chão de um moinho gigante leva umas tantas casas: a cidade cheia nasce com elas a mais. */
const CASAS_POR_MOINHO = 6
/** A cidade do botão de encher. `cheia` guarda quantas casas ele pediu: é o que a receita precisa para fazer outra igual. */
export function* grandeDoTipo(tipo, semente, casas, gosto) {
  const jeito = gosto?.jeito || null
  let ultimo = null
  for (const passo of tipo.grande(semente, casas + (jeito?.moinhos || 0) * CASAS_POR_MOINHO, jeito)) {
    ultimo = { ...passo, estado: { ...comOGosto(passo.estado, gosto), cheia: casas } }
    yield ultimo
  }
  // O que se muda no lugar só entra com a última casa posta.
  let { estado } = ultimo
  if (jeito?.ligacao) estado = mudarLigacao(estado, jeito.ligacao).estado
  if (jeito?.moinhos) estado = mudarMoinhos(estado, jeito.moinhos).estado
  estado = comAsGrandes(estado, gosto)
  if (estado !== ultimo.estado) yield { ...ultimo, estado }
}

/** A mesma cidade cheia de uma vez só, sem mostrar cada bairro. */
export function cheiaDoTipo(tipo, semente, casas, gosto) {
  let pronta = null
  for (const { estado } of grandeDoTipo(tipo, semente, casas, gosto)) pronta = estado
  return pronta
}

/** É a mesma cidade com outra aparência? Outra semente ou outra escolha que a faz de novo já é outro lugar. */
export function mesmaMontagem(a, b) {
  const tipo = tipoDoEstado(a)
  const doChao = (e) => JSON.stringify(ESCOLHAS[tipo.id].filter((i) => i.quando === 'monta').map((i) => e.jeito?.[i.id]))
  return tipo === tipoDoEstado(b) && ['semente', 'largura', 'altura', 'cheia'].every((k) => a[k] === b[k]) && doChao(a) === doChao(b)
}

/** O que passa da cidade de agora para a que nasce no lugar dela. */
const gostoDeAgora = (estado, jeito) => ({ jeito, ...Object.fromEntries(['estilo', 'terreno', 'chao', 'hora', 'luz', 'noite', 'neve', 'fundo', 'nivel', 'armas'].filter((k) => k in estado).map((k) => [k, estado[k]])), ...(estado.grandes ? { grandes: estado.grandes.quais } : null), agua: aparenciaDaAgua(estado) })

/**
 * O controle que conta no mapa (pontes, praças) mostra quantas a cidade fez sozinha. Voltar para esse número é não pedir
 * nada: guardado como pedido, ele faria outra cidade com a mesma conta.
 */
function semOQueJaTeria(estado, tipo, jeito, muda) {
  let fica = jeito
  for (const item of ESCOLHAS[tipo.id]) {
    if (!item.contado || muda[item.id] === undefined || estado.jeito?.[item.id] === undefined || fica?.[item.id] === undefined) continue
    const { [item.id]: pedido, ...resto } = fica
    const sem = Object.keys(resto).length ? resto : null
    if (valorDaEscolha(item, prontaDoTipo(tipo, estado.semente, gostoDeAgora(estado, sem))) === pedido) fica = sem
  }
  return fica
}

function deNovo(estado, jeito) {
  const novo = prontaDoTipo(tipoDoEstado(estado), estado.semente, gostoDeAgora(estado, jeito))
  const pedidos = jeito?.armazens
  const armazens = contarArmazens(novo)
  return {
    ...semMudar(novo),
    avisos: pedidos > armazens ? [`Só há lugar para ${armazens === 1 ? '1 armazém' : `${armazens} armazéns`} atrás deste cais.`] : novo.monumentos ? avisoDosMonumentos(novo, estado) : [],
    nota: estado.cheia ? 'A cidade voltou ao tamanho comum com a escolha nova. Use Encher para enchê-la assim, ou Ctrl+Z para voltar.' : 'Cidade feita de novo com a mesma semente. O que você tinha mudado à mão saiu: Ctrl+Z traz de volta.',
  }
}

/** Tira o que ele escolheu e o que mudou à mão. Só diz que já está de fábrica quando a cidade sai mesmo igual. */
function voltarAoDeFabrica(estado) {
  if (estado.cheia && !estado.jeito) return semMudar(estado, 'A cidade cheia já está como de fábrica.')
  const r = deNovo(estado, null)
  return JSON.stringify(r.estado) === JSON.stringify(estado) ? semMudar(estado, 'Ela já está como de fábrica.') : r
}

/** A noite da moderna, a neve e o fundo da caverna continuam com quem já cuidava deles. */
export const ehDasEscolhas = (estado, muda) => ['jeito', 'fabrica', 'estilo', 'hora', 'terreno', 'chao'].some((k) => k in muda) || ('luz' in muda && Boolean(estado.hora))

/** Toda cidade tem hora do dia. A moderna e a sci-fi têm a noite própria delas, e na caverna não há sol. */
export const temHora = (tipo) => !tipo.deHoje && tipo.id !== 'subterranea'

/** `muda`: `{ jeito }`, `{ fabrica: true }`, `{ estilo }`, `{ terreno }`, `{ chao }`, `{ hora }` ou `{ luz }`. */
export function mudarACidade(estado, muda) {
  const tipo = tipoDoEstado(estado)
  if (muda.fabrica) return voltarAoDeFabrica(estado)
  if (muda.jeito) return mudarJeito(estado, ESCOLHAS[tipo.id], muda.jeito, (jeito) => deNovo(estado, semOQueJaTeria(estado, tipo, jeito, muda.jeito)))
  if (muda.estilo) return mudarEstilo(estado, tipo, muda.estilo)
  if (muda.terreno) return mudarTerreno(estado, tipo, muda.terreno)
  if (muda.chao) return mudarChao(estado, tipo, muda.chao)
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

/** Troca o que há em volta da cidade, ou uma escolha do terreno que já está lá. Nenhuma casa sai do lugar. */
function mudarTerreno(estado, tipo, muda) {
  if (SEM_TERRENO.includes(tipo.id) || (muda.qual && !terrenosDoTipo(tipo.id).some(([v]) => v === muda.qual))) return semMudar(estado)
  const { terreno: antes, ...sem } = estado
  const qual = muda.qual || antes?.qual
  if (!ESCOLHAS_DO_TERRENO[qual]) {
    if (!antes) return semMudar(estado)
    const { hora: _hora, luz: _luz, ...semHora } = sem
    return { ...semMudar(estado), estado: temHora(tipo, sem) || !sem.hora ? sem : semHora, nota: null }
  }
  const { qual: _qual, ...valores } = { ...antes, ...muda }
  const terreno = { qual, ...comValor(ESCOLHAS_DO_TERRENO[qual], estado, null, valores) }
  if (JSON.stringify(terreno) === JSON.stringify(antes)) return semMudar(estado)
  return { ...semMudar(estado), estado: { ...sem, terreno }, nota: null }
}

/** O chão de dentro da cidade, ou uma escolha dele. `igual` é não ter chão próprio. */
function mudarChao(estado, tipo, muda) {
  const { chao: antes, ...sem } = estado
  const qual = muda.qual || antes?.qual
  if (SEM_CHAO.includes(tipo.id) || !ESCOLHAS_DO_CHAO[qual]) return antes && qual === 'igual' ? { ...semMudar(estado), estado: sem, nota: null } : semMudar(estado)
  const { qual: _qual, ...valores } = { ...antes, ...muda }
  const chao = { qual, ...comValor(ESCOLHAS_DO_CHAO[qual], estado, null, valores) }
  if (JSON.stringify(chao) === JSON.stringify(antes)) return semMudar(estado)
  return { ...semMudar(estado), estado: { ...sem, chao }, nota: null }
}

/** O chão só destes bairros. `ids`: um, ou todos os de um quarteirão do quadro dos bairros. */
export function mudarChaoDoBairro(estado, ids, qual) {
  if (SEM_CHAO.includes(estado.tipo) || !CHAOS.some(([v]) => v === qual)) return semMudar(estado)
  const quais = new Set([ids].flat())
  const bairros = estado.bairros.map((b) => {
    if (!quais.has(b.id) || (b.chao || 'igual') === qual) return b
    const { chao: _chao, ...sem } = b
    return qual === 'igual' ? sem : { ...sem, chao: qual }
  })
  return bairros.every((b, i) => b === estado.bairros[i]) ? semMudar(estado) : { ...semMudar(estado), estado: { ...estado, bairros }, nota: null }
}

function mudarHora(estado, tipo, hora) {
  if (!temHora(tipo, estado) || (estado.hora || 'dia') === hora) return semMudar(estado)
  const { hora: _hora, luz, ...sem } = estado
  return { ...semMudar(estado), estado: TINTAS_DA_HORA[hora] ? { ...sem, hora, luz: luz ?? LUZ_DE_FABRICA } : sem, nota: null }
}

