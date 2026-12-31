/** AS ESCOLHAS: tudo o que ele pode mudar sem desenhar, com o que vem de fábrica. A tela, a receita e a conta leem daqui. */
import { LISTA_DE_SOTAQUES, SOTAQUES } from './nomes.js'
import { entre } from './base.js'

const numero = (id, nome, padrao, op = {}) => ({ id, nome, tipo: 'numero', padrao, min: 0, max: 1, passo: 0.05, ...op })
const inteiro = (id, nome, padrao, min, max, op = {}) => ({ id, nome, tipo: 'numero', padrao, min, max, passo: 1, inteiro: true, ...op })
const liga = (id, nome, padrao, op = {}) => ({ id, nome, tipo: 'liga', padrao, ...op })

/** `grupo` é a gaveta em "Mais escolhas"; quem tem `aVista` aparece logo de cara. */
export const ESCOLHAS = [
  { id: 'tamanho', nome: 'Tamanho', tipo: 'lista', padrao: 'continente', opcoes: [['continente', 'Continente'], ['mundi', 'Mapa-múndi']], aVista: true },
  numero('mar', 'Quanto de mar', 0.62, { min: 0.3, max: 0.9, passo: 0.02, aVista: true }),
  inteiro('reinos', 'Reinos', 7, 0, 16, { aVista: true }),
  inteiro('continentes', 'Continentes', 1, 1, 9, { grupo: 'terra' }),
  numero('recorte', 'Recorte da costa', 0.5, { grupo: 'terra' }), numero('ilhas', 'Ilhas', 0.5, { grupo: 'terra' }), numero('montanhas', 'Montanhas', 0.65, { grupo: 'terra' }),
  { id: 'borda', nome: 'O continente sai pela folha', tipo: 'lista', padrao: 'nenhuma', opcoes: [['nenhuma', 'Não, mar em volta'], ['leste', 'Pela direita'], ['oeste', 'Pela esquerda'], ['norte', 'Por cima'], ['sul', 'Por baixo']], grupo: 'terra' },
  liga('marInterior', 'Mar interior', false, { grupo: 'terra' }),
  numero('calor', 'Calor', 0.5, { grupo: 'clima' }), numero('umidade', 'Chuva', 0.55, { grupo: 'clima' }), numero('rios', 'Rios', 0.6, { grupo: 'clima' }), numero('lagos', 'Lagos', 0.45, { grupo: 'clima' }),
  inteiro('vulcoes', 'Vulcões', 2, 0, 8, { grupo: 'especiais' }), inteiro('crateras', 'Crateras de mar', 0, 0, 4, { grupo: 'especiais' }), liga('redemoinho', 'Redemoinho mágico', true, { grupo: 'especiais' }), liga('furacao', 'Furacão', false, { grupo: 'especiais' }),
  liga('canion', 'Cânion', true, { grupo: 'especiais' }), liga('grandeDeserto', 'Grande deserto', true, { grupo: 'especiais' }), liga('florestaMagica', 'Floresta mágica', true, { grupo: 'especiais' }),
  numero('cidades', 'Cidades e portos', 0.55, { grupo: 'lugares' }), numero('vilas', 'Vilas', 0.6, { grupo: 'lugares' }), numero('misterios', 'Ruínas e mistérios', 0.5, { grupo: 'lugares' }), liga('estradas', 'Estradas', true, { grupo: 'lugares' }), liga('rotas', 'Rotas de navio', true, { grupo: 'lugares' }),
  { id: 'sotaque', nome: 'Sotaque dos nomes', tipo: 'lista', padrao: 'misturado', opcoes: [['misturado', 'Um para cada reino'], ...LISTA_DE_SOTAQUES.map((s) => [s, SOTAQUES[s].nome])], grupo: 'lugares' },
  inteiro('largura', 'Largura do mapa em km', 4200, 400, 40000, { passo: 100, grupo: 'lugares' }),
]
export const GAVETAS = [['terra', 'Terra e mar'], ['clima', 'Clima e água'], ['especiais', 'Lugares especiais'], ['lugares', 'Cidades, caminhos e nomes']]
export const deFabrica = () => Object.fromEntries(ESCOLHAS.map((e) => [e.id, e.padrao]))
/** O que muda sozinho ao trocar o tamanho: um mundo inteiro pede mais continentes, mais mar e mais quilômetros. */
export const AO_TROCAR = { continente: { continentes: 1, mar: 0.62, reinos: 7, largura: 4200, ilhas: 0.5 }, mundi: { continentes: 5, mar: 0.7, reinos: 12, largura: 32000, ilhas: 0.45 } }

/** Botões prontos: cada um é só um punhado de escolhas, que aparecem nos controles e podem mudar. */
export const PRONTOS = [
  { id: 'coroas', nome: 'Reinos em paz', dica: 'Um continente verde, com serra comprida e muitas cidades', semente: 20265, muda: {} },
  { id: 'elementos', nome: 'Terra dos elementos', dica: 'Doze reinos, cada um com a cara do seu elemento', semente: 7123, estilo: 'tematico', muda: { reinos: 12, mar: 0.56, vulcoes: 3, ilhas: 0.65, recorte: 0.55 } },
  { id: 'crateras', nome: 'Continente quebrado', dica: 'Crateras de mar, cânion e um deserto enorme', semente: 5150, estilo: 'pergaminho', muda: { crateras: 3, recorte: 0.9, umidade: 0.35, calor: 0.6, reinos: 6 } },
  { id: 'ilhas', nome: 'Mil ilhas', dica: 'Arquipélagos em arco e muita rota de navio', semente: 31337, muda: { continentes: 4, mar: 0.8, ilhas: 1, recorte: 0.75, reinos: 8, calor: 0.7 } },
  { id: 'gelo', nome: 'Norte gelado', dica: 'Geleiras, fiordes e taiga', semente: 90210, muda: { calor: 0.12, recorte: 0.85, umidade: 0.6, reinos: 6, grandeDeserto: false, vulcoes: 1 } },
  { id: 'fronteira', nome: 'Terra sem fim', dica: 'O continente sai pela folha, para continuar em outro mapa', semente: 4242, estilo: 'pergaminho', muda: { borda: 'leste', mar: 0.44, reinos: 6 } },
  { id: 'atlas', nome: 'Folha de atlas', dica: 'Altitude, estradas e rotas com dias de viagem', semente: 1884, estilo: 'atlas', muda: { reinos: 6, cidades: 0.8, vilas: 0.9 } },
  { id: 'planeta', nome: 'Planeta inteiro', dica: 'Mapa-múndi com polos e seis continentes', semente: 60606, estilo: 'satelite', muda: { ...AO_TROCAR.mundi, tamanho: 'mundi', continentes: 6, vulcoes: 4, furacao: true } },
]

const texto = (v) => (v === true ? 'sim' : v === false ? 'nao' : String(v))
/** Uma linha que refaz o mundo em qualquer página: só vai o que é diferente de fábrica. O desenho à mão não cabe nela. */
export function receitaEmTexto({ semente, escolhas, estilo }) {
  const partes = [escolhas.tamanho, semente, `estilo=${estilo}`]
  for (const e of ESCOLHAS) if (e.id !== 'tamanho' && escolhas[e.id] !== (AO_TROCAR[escolhas.tamanho][e.id] ?? e.padrao)) partes.push(`${e.id}=${texto(escolhas[e.id])}`)
  return partes.join(' ')
}
export function lerReceita(linha, estilos) {
  const partes = linha.trim().split(/\s+/).filter(Boolean)
  const tamanho = AO_TROCAR[partes[0]] ? partes.shift() : 'continente', semente = Number(partes.shift())
  if (!Number.isInteger(semente) || semente < 0 || semente > 2e9) return { erro: 'A semente é um número inteiro, como 20265.' }
  const escolhas = { ...deFabrica(), ...AO_TROCAR[tamanho], tamanho }
  let estilo = null
  for (const p of partes) {
    const [id, v = ''] = p.split('='), e = ESCOLHAS.find((x) => x.id === id)
    if (id === 'estilo' && estilos.includes(v)) { estilo = v; continue }
    if (!e) return { erro: `Não entendi "${p}". Confira se a receita foi colada inteira.` }
    if (e.tipo === 'liga') escolhas[id] = v === 'sim'
    else if (e.tipo === 'lista') { if (!e.opcoes.some(([o]) => o === v)) return { erro: `"${v}" não é uma opção de ${e.nome}.` }; escolhas[id] = v }
    else { const n = Number(v); if (!Number.isFinite(n)) return { erro: `"${p}" devia ter um número.` }; escolhas[id] = entre(n, e.min, e.max) }
  }
  return { semente, escolhas, estilo }
}
