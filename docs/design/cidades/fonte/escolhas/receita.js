/**
 * A RECEITA: uma linha de texto que faz a mesma cidade em qualquer página, com o tipo, a semente e o que ele escolheu.
 * Exemplo: `arquipelago 123456 quantas=12 forma=atol estilo=branca estilo.parede=creme hora=tarde luz=0.7`.
 * O que ele mudou à mão no mapa não cabe nela.
 */
import { CORES_DA_AGUA, AREIAS, ROCHAS } from '../agua.js'
import { COM_ESTILO, ESCOLHAS_DO_ESTILO } from '../branca/escolhasDoEstilo.js'
import { entre } from '../contas.js'
import { LUZ_DE_FABRICA, TINTAS_DA_HORA } from '../hora.js'
import { TIPOS, tipoDoEstado, tipoPeloId } from '../tipos.js'
import { ESCOLHAS, comValor, valorValido } from './escolhas.js'
import { prontaDoTipo } from './gestosDaCidade.js'

const MAIOR_SEMENTE = 1e9
const emTexto = (v) => (v === true ? 'sim' : v === false ? 'nao' : String(v))

export function receitaEmTexto(estado) {
  const partes = [tipoDoEstado(estado).id, estado.semente]
  for (const [id, v] of Object.entries(estado.jeito || {})) partes.push(`${id}=${emTexto(v)}`)
  if (estado.estilo) for (const [id, v] of Object.entries(estado.estilo)) partes.push(id === 'qual' ? `estilo=${v}` : `estilo.${id}=${emTexto(v)}`)
  if (estado.hora) partes.push(`hora=${estado.hora}`, `luz=${estado.luz}`)
  if (estado.agua) for (const id of ['cor', 'areia', 'rocha']) if (estado.agua[id]) partes.push(`agua.${id}=${estado.agua[id]}`)
  return partes.join(' ')
}

/** `{ tipo, semente, gosto }`, ou `{ erro }` com o que está errado. Sem tipo no texto vale o `tipoDaMesa`. */
export function lerReceita(texto, tipoDaMesa = 'murada') {
  const partes = texto.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const comTipo = TIPOS.some((t) => t.id === partes[0])
  const tipo = comTipo ? partes.shift() : tipoDaMesa
  const semente = Number(partes.shift())
  if (!Number.isInteger(semente) || semente < 0 || semente > MAIOR_SEMENTE) return { erro: 'A semente é um número inteiro, como 123456. Você também pode colar aqui uma receita copiada.' }
  if (!comTipo && !partes.length) return { tipo, semente, gosto: null, soSemente: true }
  const jeito = {}
  const estilo = {}
  const agua = {}
  const gosto = { jeito: null }
  for (const parte of partes) {
    const [nome, valor = ''] = parte.split('=')
    const chave = nome.startsWith('estilo.') ? ESCOLHAS_DO_ESTILO : ESCOLHAS[tipo]
    const item = chave.find((i) => i.id.toLowerCase() === nome.replace('estilo.', ''))
    if (nome === 'hora' && TINTAS_DA_HORA[valor]) gosto.hora = valor
    else if (nome === 'luz' && Number.isFinite(Number(valor))) gosto.luz = entre(Number(valor), 0, 1)
    else if (nome === 'estilo' && valor === 'branca') estilo.qual = 'branca'
    else if (nome === 'agua.cor' && CORES_DA_AGUA.some((c) => c.id === valor)) agua.cor = valor
    else if (nome === 'agua.areia' && AREIAS.some(([v]) => v === valor)) agua.areia = valor
    else if (nome === 'agua.rocha' && ROCHAS.some(([v]) => v === valor)) agua.rocha = valor
    else if (item && valorValido(item, valor) !== undefined) (nome.startsWith('estilo.') ? estilo : jeito)[item.id] = valorValido(item, valor)
    else return { erro: `Não entendi "${parte}". Confira se a receita foi colada inteira.` }
  }
  const base = { semente, jeito }
  gosto.jeito = comValor(ESCOLHAS[tipo], base, null, jeito)
  if (estilo.qual && COM_ESTILO.includes(tipo)) gosto.estilo = estilo
  if (gosto.hora && !tipoPeloId(tipo).temAgua) delete gosto.hora
  if (gosto.hora) gosto.luz ??= LUZ_DE_FABRICA
  else if (tipoPeloId(tipo).temAgua || tipo === 'murada') delete gosto.luz
  if (Object.keys(agua).length) gosto.agua = agua
  return { tipo, semente, gosto }
}

export const prontaDaReceita = ({ tipo, semente, gosto }) => prontaDoTipo(tipoPeloId(tipo), semente, gosto)
