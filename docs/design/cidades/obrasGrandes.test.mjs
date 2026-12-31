/**
 * As obras grandes e o nível da água: cada obra cabe na cidade, tira só as casas do chão dela, some sem deixar rastro, vai
 * inteira na receita e só mostra à jogadora o que ela viu.
 * Rodar: node --test docs/design/cidades/obrasGrandes.test.mjs   (SEMENTES=10 encurta)
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { conferir, cantosDaCasa } from './fonte/cidade.js'
import { cenaDoMestre, caixasMudadas } from './fonte/cena.js'
import { fazerGesto } from './fonte/conta.js'
import { sorte } from './fonte/contas.js'
import { aguaEm, campoDoEstado } from './fonte/agua.js'
import { prontaDoTipo } from './fonte/escolhas/gestosDaCidade.js'
import { lerReceita, prontaDaReceita, receitaEmTexto } from './fonte/escolhas/receita.js'
import { GRANDES, solidosDoEstado } from './fonte/grandes/obrasGrandes.js'
import { contasDoNivel } from './fonte/grandes/nivelDaAgua.js'
import { medir } from './fonte/grandes/solidos.js'
import { tipoPeloId } from './fonte/tipos.js'
import { lugarLivre, ondeElaNasce, semMemoria, vistaDaJogadora } from './fonte/vista.js'

const CASOS = [
  ['murada', { formato: 'rio' }], ['murada', null], ['imperio', { formato: 'centro' }], ['murada', { formato: 'volta' }], ['costeira', { costa: 'foz' }],
  ['imperio', { formato: 'rio' }], ['murada', { formato: 'degraus' }], ['costeira', null], ['murada', { formato: 'circulos', rios: 2 }], ['imperio', null],
]
const QUANTAS = Number(process.env.SEMENTES) || 100
/** Um valor qualquer de cada escolha, pela semente. */
const sortear = (itens, semente) => Object.fromEntries(itens.map((i, k) => {
  const h = sorte(semente, 700 + k)
  if (i.controle === 'liga') return [i.id, h < 0.5]
  if (i.controle === 'opcoes') return [i.id, i.itens[Math.floor(h * i.itens.length)][0]]
  if (i.controle === 'faixa') return [i.id, Math.round(h * 20) / 20]
  return [i.id, i.min + Math.round((h * (i.max - i.min)) / i.passo) * i.passo]
}))

test('cem sementes: toda obra grande cabe, some sem rastro, vai na receita, e a água sobe e desce sem mexer na cidade', () => {
  const erros = []
  const postas = Object.fromEntries(Object.keys(GRANDES).map((k) => [k, 0]))
  const nomes = Object.keys(GRANDES)
  for (let semente = 1; semente <= QUANTAS; semente += 1) {
    const [tipo, jeito] = CASOS[semente % CASOS.length]
    const antes = prontaDoTipo(tipoPeloId(tipo), semente, { jeito })
    const cenaDeAntes = JSON.stringify(cenaDoMestre(antes))
    if (antes.grandes || JSON.parse(cenaDeAntes).solidos || JSON.parse(cenaDeAntes).nivel) erros.push(`${tipo} ${semente}: cidade sem obra saiu com campo de obra`)
    // Duas obras por semente, girando a lista; de fábrica nas ímpares, sorteada nas pares.
    for (const qual of new Set([nomes[semente % nomes.length], nomes[(semente * 7 + 3) % nomes.length]])) {
      const errar = (oQue) => erros.push(`${tipo} ${semente} ${qual}: ${oQue}`)
      const escolhas = semente % 2 ? {} : sortear(GRANDES[qual].escolhas, semente)
      const r = fazerGesto(antes, 'mudar', ['cidade', 0, { grandes: { [qual]: { ligada: true, ...escolhas } } }])
      const { estado } = r
      if (!estado.grandes) {
        if (!r.avisos.length) errar('não coube e não disse nada')
        continue
      }
      postas[qual] += 1
      const faltas = Object.entries(conferir(estado)).filter(([k, v]) => v && k !== 'casas' && v > (conferir(antes)[k] || 0))
      if (faltas.length) errar(`ficou com ${faltas.map(String)}`)
      const solidos = solidosDoEstado(estado)
      if (!solidos.length && (estado.agua?.formas.length || 0) === (antes.agua?.formas.length || 0) && estado.muralhas.length === antes.muralhas.length) errar('sem peça, muro nem água nova')
      if (solidos.some((o) => [o.x, o.y, o.a, o.b, o.z0, o.z1].some((v) => v !== undefined && !Number.isFinite(v)) || (o.p && o.p.flat().some((v) => !Number.isFinite(v))))) errar('peça com número quebrado')
      const altas = solidos.filter((o) => o.z1 > 2 && !o.chao && o.f !== 'mancha')
      const embaixo = estado.casas.filter((c) => { const P = cantosDaCasa(c); const m = [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2]; return altas.some((o) => medir(o, ...m).d < -0.5) })
      if (embaixo.length) errar(`${embaixo.length} casas embaixo da obra`)
      const volta = fazerGesto(estado, 'mudar', ['cidade', 0, { grandes: { [qual]: { ligada: false } } }]).estado
      if (volta.casas.length !== antes.casas.length) errar(`tirar a obra devolveu ${volta.casas.length} de ${antes.casas.length} casas`)
      else if (JSON.stringify(cenaDoMestre(volta)) !== cenaDeAntes) errar('tirar a obra não devolveu a mesma cidade')
      const refeita = prontaDaReceita(lerReceita(receitaEmTexto(estado)))
      if (JSON.stringify(refeita.grandes) !== JSON.stringify(estado.grandes)) errar('a receita fez outra obra')
      const caixas = caixasMudadas(cenaDoMestre(estado), cenaDoMestre({ ...estado }))
      if (!caixas || caixas.length) errar('a mesma cidade pediu para repintar')
      const { pacote } = vistaDaJogadora(estado, lugarLivre(estado, ...ondeElaNasce(estado)), semMemoria())
      if ((pacote.solidos || []).length > solidos.length * 0.6 && solidos.length > 40) errar('a jogadora recebeu quase a obra inteira de uma vez')

      if (qual !== 'barragem') continue
      const roto = fazerGesto(estado, 'mudar', ['cidade', 0, { romper: true }])
      if (!roto.onda || roto.onda.horas.some((h) => h > 250) || Math.min(...roto.onda.horas) !== 0) errar('a onda não chega a todo lugar')
      if (JSON.stringify(roto.estado.casas) !== JSON.stringify(estado.casas)) errar('romper mexeu nas casas')
      if (fazerGesto(roto.estado, 'mudar', ['cidade', 0, { romper: true }]).estado !== roto.estado) errar('rompeu duas vezes')
    }

    // O nível: a costa é a mesma, seca encolhe a água, inundada cobre quase toda a cidade e deixa morro de fora.
    const nivelar = (nivel) => fazerGesto(antes, 'mudar', ['cidade', 0, { nivel }]).estado
    if (JSON.stringify(cenaDoMestre(fazerGesto(nivelar(0.6), 'mudar', ['cidade', 0, { nivel: 0 }]).estado)) !== cenaDeAntes) erros.push(`${tipo} ${semente}: a água normal não voltou igual`)
    const campo = antes.agua ? campoDoEstado(antes) : null
    const cobertas = [0.45, 1].map((n) => {
      const contas = contasDoNivel(cenaDoMestre(nivelar(n)).nivel, Boolean(campo))
      let [todos, molhados] = [0, 0]
      for (let y = 3; y < antes.altura; y += 9) for (let x = 3; x < antes.largura; x += 9) {
        const d = campo ? aguaEm(campo, x, y) : -20
        if (d > 0) continue
        todos += 1
        if (contas.fundura(x, y, d) > 0) molhados += 1
      }
      return molhados / todos
    })
    if (!(cobertas[0] < cobertas[1]) || cobertas[1] < 0.7 || cobertas[1] > 0.999) erros.push(`${tipo} ${semente}: cheia cobre ${cobertas[0].toFixed(2)} e inundada ${cobertas[1].toFixed(2)}`)
  }
  for (const [k, n] of Object.entries(postas)) if (!n) erros.push(`${k} nunca coube em cidade nenhuma`)
  assert.deepEqual(erros.slice(0, 40), [], `${erros.length} erros; postas: ${JSON.stringify(postas)}`)
})
