/** AS OBRAS GRANDES na vista da jogadora: só as peças que ela já viu, e a altura delas segura o olho e o passo. */
import { cantosDoRetangulo, varrerContorno, varrerLinha } from '../contas.js'
import { caixaDoSolido, medir } from './solidos.js'
import { nivelDoEstado, solidosDoEstado } from './obrasGrandes.js'

/** Peça mais alta que isto, em quadrados de sombra, segura o olho; a que cobre isto de chão também segura o passo. */
const SEGURA = 1.5
/** Quanto do rio baixo ela fica sabendo: só o que está a esta distância de um quadrado visto. */
const PERTO_DO_VISTO = 2

/** Marca na malha de meio quadrado o que é alto. */
export const marcarAsGrandes = (estado, M, parede) => marcarSolidos(solidosDoEstado(estado).filter((o) => o.z1 - (o.z0 || 0) >= SEGURA && !o.passa), M, parede)
/** O chão das obras não ganha árvore, horta nem pátio do quintal; o gramado entre as muralhas, sim. */
export const marcarNoQuintal = (estado, M, codigo) => marcarSolidos(solidosDoEstado(estado).filter((o) => (o.chao ? o.m !== 'grama' : o.z1 > 0.8 || o.f === 'mancha')), M, codigo)

function marcarSolidos(solidos, M, codigo) {
  const marca = (q) => { M.m[q] = codigo }
  for (const o of solidos) {
    if (o.f === 'faixa') varrerLinha(M, o.p, o.ate === undefined ? o.a / 2 : Math.max(0.6, Math.min(Math.abs(o.de), Math.abs(o.ate))), marca)
    else if (o.f === 'mancha') varrerContorno(M, o.p, marca)
    else varrerContorno(M, cantosDoRetangulo(o.x, o.y, o.g || 0, o.f === 'caixa' ? o.a : o.a * 1.7, o.f === 'caixa' ? o.b : (o.b || o.a) * 1.7), marca)
  }
}

/** `{ solidos, nivel }` do pacote. */
export function grandesConhecidas(estado, lembra, ve) {
  const vistas = solidosDoEstado(estado).filter((o) => {
    const chave = `solido|${o.f}|${o.x ?? o.p[0]}|${o.y ?? o.p.length}|${o.z1}|${o.m}`
    if (lembra.vistos.has(chave)) return true
    const [x0, y0, x1, y1] = caixaDoSolido(o)
    // Peça comprida aparece quando ela vê o meio de algum pedaço que é mesmo da peça.
    for (let j = 0; j <= 4; j += 1) for (let i = 0; i <= 4; i += 1) {
      const [x, y] = [x0 + ((x1 - x0) * (i + 0.5)) / 5, y0 + ((y1 - y0) * (j + 0.5)) / 5]
      if (medir(o, x, y).d < 0.3 && ve(x, y, 1.2)) {
        lembra.vistos.add(chave)
        return true
      }
    }
    return false
  })
  const nivel = nivelDoEstado(estado)
  if (!nivel) return vistas.length ? { solidos: vistas } : {}
  const visto = ([x, y]) => {
    for (let j = -PERTO_DO_VISTO; j <= PERTO_DO_VISTO; j += 1) for (let i = -PERTO_DO_VISTO; i <= PERTO_DO_VISTO; i += 1) if (lembra.pisado.has((Math.floor(y) + j) * estado.largura + Math.floor(x) + i)) return true
    return false
  }
  const { baixos, muro, morros, ...resto } = nivel
  return { ...(vistas.length ? { solidos: vistas } : null), nivel: { ...resto, ...(baixos && baixos.some(visto) ? { baixos: baixos.filter(visto), muro } : null), ...(morros ? { morros: morros.filter(visto) } : null) } }
}
