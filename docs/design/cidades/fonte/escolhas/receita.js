/**
 * A RECEITA: uma linha de texto que faz a mesma cidade em qualquer página, com o tipo, a semente e o que ele escolheu.
 * Exemplo: `arquipelago 123456 quantas=12 forma=atol estilo=branca estilo.parede=creme hora=tarde luz=0.7`.
 * O terreno em volta vai como `terreno=ferro terreno.dunas=0.8`; sem ele, é grama. O chão de dentro vai como `chao=areia`.
 * `cheia=5000` é a cidade do botão de encher. O que ele mudou à mão no mapa não cabe nela.
 */
import { AGUA_PADRAO, AREIAS, CORES_DA_AGUA, ROCHAS } from '../agua.js'
import { COM_ESTILO, ESCOLHAS_DO_ESTILO } from '../branca/escolhasDoEstilo.js'
import { entre } from '../contas.js'
import { LUZ_DE_FABRICA, TINTAS_DA_HORA } from '../hora.js'
import { ESCOLHAS_DO_CHAO, SEM_CHAO } from '../chao/escolhasDoChao.js'
import { ESCOLHAS_DAS_ARMAS } from '../grandes/armas.js'
import { COM_GRANDES, COM_NIVEL, GRANDES } from '../grandes/obrasGrandes.js'
import { ESCOLHAS_DO_TERRENO, terrenosDoTipo } from '../terreno/escolhasDoTerreno.js'
import { TIPOS, tipoDoEstado, tipoPeloId } from '../tipos.js'
import { ESCOLHAS, comValor, valorValido } from './escolhas.js'
import { cheiaDoTipo, prontaDoTipo, temHora } from './gestosDaCidade.js'

const MAIOR_SEMENTE = 1e9
/** O botão de encher começa em mil casas. */
const MENOR_CHEIA = 1000
/** A noite, a neve e a lava, que são do tipo da cidade e não do cartão das escolhas. */
const DO_LUGAR = {
  moderna: ['noite', 'luz'], scifi: ['noite', 'luz'], montanhosa: ['neve'], subterranea: ['noite', 'luz', 'fundo'],
}
const FUNDOS = ['agua', 'lava']
const deZeroAUm = (texto) => (texto !== '' && Number.isFinite(Number(texto)) ? entre(Number(texto), 0, 1) : undefined)
const LER = {
  noite: (texto) => ({ sim: true, nao: false })[texto], luz: deZeroAUm, neve: deZeroAUm, fundo: (texto) => FUNDOS.find((v) => v === texto),
}
/** A lista que ficou vazia (`quais`) se escreve `nenhum`: com nada depois do igual a receita não se lia de volta. */
const emTexto = (v) => (v === true ? 'sim' : v === false ? 'nao' : v === '' ? 'nenhum' : String(v))

export function receitaEmTexto(estado) {
  const { id: tipo } = tipoDoEstado(estado)
  const partes = [tipo, estado.semente]
  if (estado.cheia) partes.push(`cheia=${estado.cheia}`)
  for (const [id, v] of Object.entries(estado.jeito || {})) partes.push(`${id}=${emTexto(v)}`)
  if (estado.estilo) for (const [id, v] of Object.entries(estado.estilo)) partes.push(id === 'qual' ? `estilo=${v}` : `estilo.${id}=${emTexto(v)}`)
  if (estado.terreno) for (const [id, v] of Object.entries(estado.terreno)) partes.push(id === 'qual' ? `terreno=${v}` : `terreno.${id}=${emTexto(v)}`)
  if (estado.chao) for (const [id, v] of Object.entries(estado.chao)) partes.push(id === 'qual' ? `chao=${v}` : `chao.${id}=${emTexto(v)}`)
  if (estado.nivel) partes.push(`nivel=${estado.nivel}`)
  if (estado.armas) partes.push(...Object.entries(estado.armas).map(([id, v]) => `armas.${id.toLowerCase()}=${emTexto(v)}`))
  if (estado.grandes) for (const [qual, escolhas] of Object.entries(estado.grandes.quais)) partes.push(`${qual}=sim`, ...Object.entries(escolhas).map(([id, v]) => `${qual}.${id.toLowerCase()}=${emTexto(v)}`))
  if (estado.hora) partes.push(`hora=${estado.hora}`, `luz=${estado.luz}`)
  if (estado.agua) for (const id of ['cor', 'areia', 'rocha']) if (estado.agua[id]) partes.push(`agua.${id}=${estado.agua[id]}`)
  if (estado.agua && estado.agua.ondas !== AGUA_PADRAO.ondas) partes.push(`agua.ondas=${estado.agua.ondas}`)
  for (const id of DO_LUGAR[tipo] || []) if (estado[id] !== undefined) partes.push(`${id}=${emTexto(estado[id])}`)
  return partes.join(' ')
}

/** `{ tipo, semente, gosto, cheia }`, ou `{ erro }` com o que está errado. Sem tipo no texto vale o `tipoDaMesa`. */
export function lerReceita(texto, tipoDaMesa = 'murada') {
  const partes = texto.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const comTipo = TIPOS.some((t) => t.id === partes[0])
  const tipo = comTipo ? partes.shift() : tipoDaMesa
  const semente = Number(partes.shift())
  if (!Number.isInteger(semente) || semente < 0 || semente > MAIOR_SEMENTE) return { erro: 'A semente é um número inteiro, como 123456. Você também pode colar aqui uma receita copiada.' }
  if (!comTipo && !partes.length) return { tipo, semente, gosto: null, soSemente: true }
  const jeito = {}
  const estilo = {}
  const terreno = {}
  const chao = {}
  const agua = {}
  const grandes = {}
  const gosto = { jeito: null }
  const { teto } = tipoPeloId(tipo)
  let cheia = 0
  for (const parte of partes) {
    const [nome, valor = ''] = parte.split('=')
    const daGrande = lerGrande(nome, valor, grandes)
    if (daGrande) continue
    if (daGrande === false) return { erro: `Não entendi "${parte}". Confira se a receita foi colada inteira.` }
    const [grupo, chave, guarda] = nome.startsWith('estilo.') ? ['estilo.', ESCOLHAS_DO_ESTILO, estilo] : nome.startsWith('terreno.') ? ['terreno.', ESCOLHAS_DO_TERRENO[terreno.qual] || [], terreno] : nome.startsWith('chao.') ? ['chao.', ESCOLHAS_DO_CHAO[chao.qual] || [], chao] : ['', ESCOLHAS[tipo], jeito]
    const item = chave.find((i) => i.id.toLowerCase() === nome.slice(grupo.length))
    if (nome === 'cheia' && Number(valor) > 0) cheia = Math.round(entre(Number(valor), MENOR_CHEIA, teto))
    else if ((DO_LUGAR[tipo] || []).includes(nome) && LER[nome](valor) !== undefined) gosto[nome] = LER[nome](valor)
    else if (nome === 'agua.ondas' && deZeroAUm(valor) !== undefined) agua.ondas = deZeroAUm(valor)
    else if (nome === 'nivel' && valor !== '' && Number.isFinite(Number(valor))) gosto.nivel = entre(Number(valor), -1, 1)
    else if (nome === 'hora' && TINTAS_DA_HORA[valor]) gosto.hora = valor
    else if (nome === 'luz' && Number.isFinite(Number(valor))) gosto.luz = entre(Number(valor), 0, 1)
    else if (nome === 'estilo' && valor === 'branca') estilo.qual = 'branca'
    else if (nome === 'terreno' && ESCOLHAS_DO_TERRENO[valor]) terreno.qual = valor
    else if (nome === 'chao' && ESCOLHAS_DO_CHAO[valor]) chao.qual = valor
    else if (nome === 'agua.cor' && CORES_DA_AGUA.some((c) => c.id === valor)) agua.cor = valor
    else if (nome === 'agua.areia' && AREIAS.some(([v]) => v === valor)) agua.areia = valor
    else if (nome === 'agua.rocha' && ROCHAS.some(([v]) => v === valor)) agua.rocha = valor
    else if (item && valorValido(item, valor) !== undefined) guarda[item.id] = valorValido(item, valor)
    else return { erro: `Não entendi "${parte}". Confira se a receita foi colada inteira.` }
  }
  gosto.jeito = comValor(ESCOLHAS[tipo], { semente, cheia }, null, jeito)
  if (estilo.qual && COM_ESTILO.includes(tipo)) gosto.estilo = estilo
  if (terreno.qual && tipo !== 'subterranea' && terrenosDoTipo(tipo).some(([v]) => v === terreno.qual)) gosto.terreno = terreno
  if (chao.qual && !SEM_CHAO.includes(tipo)) gosto.chao = chao
  const { armas, ...obras } = grandes
  if (armas && COM_GRANDES.includes(tipo)) gosto.armas = armas
  if (Object.keys(obras).length && COM_GRANDES.includes(tipo)) gosto.grandes = obras
  if (!gosto.nivel || !COM_NIVEL.includes(tipo)) delete gosto.nivel
  if (gosto.hora && !temHora(tipoPeloId(tipo), gosto)) delete gosto.hora
  if (gosto.hora) gosto.luz ??= LUZ_DE_FABRICA
  else if (tipoPeloId(tipo).temAgua || ['murada', 'montanhosa'].includes(tipo)) delete gosto.luz
  if (Object.keys(agua).length) gosto.agua = agua
  return { tipo, semente, gosto, cheia }
}

/** `barragem=sim barragem.comportas=4`: devolve `true` se era de uma obra grande, `false` se era e está errado. */
function lerGrande(nome, valor, grandes) {
  const [qual, id] = nome.split('.')
  if (qual === 'armas' && id) {
    const item = ESCOLHAS_DAS_ARMAS.find((i) => i.id.toLowerCase() === id)
    const v = item && valorValido(item, valor)
    if (v === undefined || v === null) return false
    grandes.armas = { ...grandes.armas, [item.id]: v }
    return true
  }
  if (!GRANDES[qual]) return undefined
  if (!id) {
    if (valor !== 'sim') return false
    grandes[qual] ??= {}
    return true
  }
  if (id === 'rota') return Boolean(grandes[qual] && (grandes[qual].rota = valor === 'sim'))
  const item = GRANDES[qual].escolhas.find((i) => i.id.toLowerCase() === id)
  const v = item && grandes[qual] && valorValido(item, valor)
  if (v === undefined || v === null) return false
  grandes[qual][item.id] = v
  return true
}

export const prontaDaReceita = ({ tipo, semente, gosto, cheia }) => (cheia ? cheiaDoTipo(tipoPeloId(tipo), semente, cheia, gosto) : prontaDoTipo(tipoPeloId(tipo), semente, gosto))
