/**
 * O ESTADO E O DESFAZER. O estado inteiro é um objeto só, que nunca muda por dentro: cada passo guarda uma cópia nova que
 * divide com a antiga tudo o que não mudou, e o Ctrl+Z é só voltar uma casa.
 */
import { deFabrica } from '../conta/escolhas.js'

export const estadoNovo = (semente) => ({ semente, escolhas: deFabrica(), estilo: 'ilustrado', ligas: {}, gestos: [], nomes: {}, reinos: {}, pecas: {}, segredos: {}, notas: {}, brasoes: {}, conhecido: [], grupo: null, dias: 0 })
const LIMITE = 120

export function criarEstado(inicial, aoMudar) {
  let atual = inicial, passados = [], futuros = [], junta = null
  const contar = (motivo) => aoMudar(atual, motivo, { desfazer: passados.length > 0, refazer: futuros.length > 0 })
  return {
    ver: () => atual,
    /** `juntar`: mudanças seguidas da mesma chave (arrastar um controle) viram um passo só. */
    mudar(m, motivo = '', juntar = null) {
      const novo = { ...atual, ...(typeof m === 'function' ? m(atual) : m) }
      if (!juntar || juntar !== junta) { passados.push(atual); if (passados.length > LIMITE) passados.shift() }
      junta = juntar
      futuros = []
      atual = novo
      contar(motivo)
    },
    soltar() { junta = null },
    gesto(g) { this.mudar((e) => ({ gestos: [...e.gestos, g] })) },
    desfazer() { if (!passados.length) return false; futuros.push(atual); atual = passados.pop(); junta = null; contar('desfazer'); return true },
    refazer() { if (!futuros.length) return false; passados.push(atual); atual = futuros.pop(); junta = null; contar('refazer'); return true },
  }
}
