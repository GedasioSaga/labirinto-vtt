/**
 * O ROBÔ DO CONSTRUTOR: gestos sorteados com semente fixa, na mesma ordem e com os mesmos sorteios do robô do protótipo aprovado. Por
 * isso a marca da cidade depois de cada gesto tem de ser a mesma dos dois lados (`__fixtures__/prototipo.json`).
 */
import { caixaDosPontos, distanciaDoRetangulo, numeroDoTexto, retangulosSeTocam, type Ponto } from '../cidade/contas'
import { aguaEm } from '../cidade/mar/campo'
import { continuarRuas, encherVazios, moverPontoDoBairro, mudarBairro, porBairro, porPontoNoBairro, refazerBairro, somarForma, tirarPontoDoBairro } from './bairro'
import { caminhoAteARua } from './caminho'
import { apagarCasa, colar, copiar, encaixe, girarCasa, moverCasa, moverVarios, mudarCasa, outraMedida, porPredio, trancarCasa } from './casas'
import type { Cidade } from './cidade'
import { moradores, mudarPessoa, pincelDeGente, quantosMoram, rotina } from './gente'
import { circulo, retanguloNoContorno } from './indice'
import { apagarTudo, colarTudo, copiarTudo, girarTudo, moverTudo } from './levar'
import { cantosDaCasa, temForma, type ZonaComForma } from './lugares'
import { apagarNaMancha, darForma, encherPedaco, fazerArea, mudarLugar, puxarRua } from './noBairro'
import { anelDaRua, apagarRua, apagarTrecho, dividirRua, juntarRuas, linhasDaGrade, moverPontoDaRua, porRua, porRuas } from './ruas'
import { arrancar, moverPonto, plantar, porAgua, porArea, porMuro } from './terreno'
import { TABELAS, type Casa, type Escolhido, type EstiloDaCasa, type FormaDoTelhado, type GrupoDePlanta, type Lado, type Registros, type Rua, type Tabela, type TipoDeArea, type TipoDeLote, type TipoDeZona, type Tracado } from './tipos'
import { apagarZona, manchaDoContorno, manchaDoQuarteirao, manchaDoTraco, mudarZona, pintarZona, refazerPedaco, type JeitoDaZona, type Mancha } from './zonas'

const TIPOS: readonly TipoDeLote[] = ['simples', 'densas', 'nobre', 'comercio', 'oficina', 'porto', 'templo']
const TIPOS_E_VAZIO: readonly TipoDeZona[] = [...TIPOS, 'vazio']
const ESTILOS: readonly EstiloDaCasa[] = ['medieval', 'costeiro', 'imperio', 'moderno']
const TRACADOS: readonly Tracado[] = ['torto', 'grade', 'anel', 'nenhum']
const TELHADOS: readonly FormaDoTelhado[] = ['duas', 'quatro', 'cupula', 'laje']
const LADOS_SORTEADOS: readonly (readonly Lado[])[] = [['e', 'd'], ['e'], ['d']]

/** mulberry32: a mesma semente, a mesma partida. */
function dados(semente: number): () => number {
  let a = semente
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let v = Math.imul(a ^ (a >>> 15), 1 | a)
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296
  }
}

export interface GestoDoRobo {
  readonly nome: string
  readonly ok: boolean
  /** As casas que o gesto apaga de propósito. */
  readonly apagou: readonly number[]
  /** Foi um desfazer ou um refazer. */
  readonly voltou: boolean
}
type Resultado = { readonly ok: boolean } | null
type Gesto = readonly [nome: string, faz: () => Resultado]

export function robo(c: Cidade, semente: number): () => GestoDoRobo {
  const h = dados(semente)
  const um = <V>(lista: readonly V[]): V => lista[Math.floor(h() * lista.length)]
  /** Como `um`, mas a lista pode estar vazia. Gasta o sorteio do mesmo jeito. */
  const umOuNada = <V>(lista: readonly V[]): V | null => {
    const k = Math.floor(h() * lista.length)
    return k < lista.length ? lista[k] : null
  }
  const lugar = (): Ponto => [132 + h() * 130, 200 + h() * 120]
  const todos = <T extends Tabela>(tabela: T): Registros[T][] => [...c.mesa.t[tabela].values()]
  const jeito = (): JeitoDaZona => ({ tipo: um(TIPOS), estilo: um(ESTILOS) })
  const perto = ([x, y]: Ponto, r: number): Ponto => [x + (h() - 0.5) * r, y + (h() - 0.5) * r]
  const mancha = (): Mancha => {
    const p = lugar()
    if (h() < 0.4) return manchaDoTraco([p, perto(p, 40)], 3 + h() * 9)
    if (h() < 0.6) return manchaDoContorno(circulo(...p, 10 + h() * 20))
    return manchaDoQuarteirao(c, ...p) ?? manchaDoTraco([p], 12)
  }
  const comCasa = (f: (casa: Casa) => Resultado) => (): Resultado => {
    const casa = umOuNada(todos('casas'))
    return casa && f(casa)
  }
  const comRua = (f: (rua: Rua) => Resultado) => (): Resultado => {
    const rua = umOuNada(todos('ruas'))
    return rua && f(rua)
  }
  const comBairro = (f: (z: ZonaComForma, sel: readonly Escolhido[]) => Resultado) => (): Resultado => {
    const z = umOuNada(todos('zonas').filter(temForma))
    return z && f(z, [{ tabela: 'zonas', id: z.id }])
  }
  const roda = (p: Ponto, r: number): Ponto[] => circulo(...p, r, 8 + Math.floor(h() * 10)).map((v) => perto(v, r * 0.3))
  const vezes = (n: number, gesto: Gesto): Gesto[] => Array.from({ length: n }, () => gesto)
  let apagadas: readonly number[] = []
  // O peso de cada gesto é quantas vezes ele aparece na lista.
  const gestos: readonly Gesto[] = [
    ...vezes(5, ['desenhar bairro', () => porBairro(c, roda(lugar(), 16 + h() * 26), { tipo: h() < 0.1 ? 'vazio' : um(TIPOS), estilo: um(ESTILOS), tracado: um(TRACADOS), torto: h(), curva: h() < 0.5 })]),
    ['bairro sem fôlego', () => {
      // A tela abre as ruas aos poucos: a conta interrompida a cada passo tem de acabar igual de limpa.
      c.folego = 0
      const r = porBairro(c, roda(lugar(), 30 + h() * 20), { tipo: um(TIPOS), estilo: um(ESTILOS), tracado: 'torto' })
      for (let voltas = 0; continuarRuas(c, 0) || !c.lotesEmDia(); voltas += 1) if (voltas > 2000) throw new Error('sem fôlego, o bairro nunca acaba de encher')
      c.folego = Infinity
      c.atualizarLotes()
      return r
    }],
    ...vezes(3, ['puxar ponto do bairro', comBairro((z) => {
      const k = Math.floor(h() * z.p.length)
      return moverPontoDoBairro(c, z.id, k, perto(z.p[k], 26))
    })]),
    ['ponto a mais no bairro', comBairro((z) => porPontoNoBairro(c, z.id, 1, perto(z.p[0], 14)))],
    ['ponto a menos no bairro', comBairro((z) => tirarPontoDoBairro(c, z.id, Math.floor(h() * z.p.length)))],
    ...vezes(2, ['aumentar ou diminuir', comBairro((z) => {
      const p = um(z.p)
      const traco = h() < 0.7 ? { linha: [p, perto(p, 24)], raio: 5 + h() * 8 } : { contorno: circulo(...p, 8 + h() * 8) }
      return somarForma(c, z.id, traco, h() < 0.6)
    })]),
    ['refazer bairro', comBairro((z) => refazerBairro(c, z.id))],
    ...vezes(2, ['mudar bairro', comBairro((z) => mudarBairro(c, z.id, um([{ tracado: um(TRACADOS) }, { tipo: um(TIPOS_E_VAZIO) }, { estilo: um(ESTILOS) }, { torto: h() }, { aperto: h() }]), 'Mudar'))]),
    ...vezes(2, ['mover bairro', comBairro((_, sel) => moverTudo(c, sel, (h() - 0.5) * 50, (h() - 0.5) * 50))]),
    ['girar bairro', comBairro((z, sel) => girarTudo(c, sel, z.p[0], h() * 3))],
    ['copiar bairro', comBairro((_, sel) => {
      const copia = copiarTudo(c, sel)
      return colarTudo(c, copia, lugar())
    })],
    ['apagar bairro', comBairro((z, sel) => {
      apagadas = todos('casas').filter((v) => v.zona === z.id).map((v) => v.id)
      return apagarTudo(c, sel)
    })],
    ['encher vazios', comBairro((z) => encherVazios(c, z.id))],
    ...vezes(2, ['encher só o quarteirão', comBairro((z) => {
      const m = manchaDoQuarteirao(c, ...um(z.p.map((v): Ponto => [(v[0] + z.p[0][0]) / 2, (v[1] + z.p[0][1]) / 2])))
      return m && encherPedaco(c, m, { tipo: um(TIPOS_E_VAZIO), estilo: um(ESTILOS) })
    })]),
    ['dar contorno', () => {
      const z = umOuNada(todos('zonas').filter((v) => !temForma(v)))
      return z && darForma(c, z.id)
    }],
    ['praça no bairro', comBairro((z) => fazerArea(c, um<TipoDeArea>(['praca', 'plantacao']), { contorno: circulo(...perto(z.p[0], 20), 4 + h() * 7, 12) }))],
    ['puxar praça', () => {
      const a = umOuNada(todos('areas'))
      return a && mudarLugar(c, a.id, { p: a.p.map((v, k) => (k > 0 ? v : perto(v, 14))) }, 'Puxar')
    }],
    ...vezes(2, ['rua no bairro', comBairro((z) => puxarRua(c, [z.p[0], perto(z.p[0], 20), um(z.p)], { tipo: um(['pedra', 'cascalho']), nascem: h() < 0.5 ? jeito() : undefined }))]),
    ['pincel de gente', () => pincelDeGente(c, mancha(), h() < 0.6 ? 2 : -2)],
    ['pincel de apagar', () => {
      const m = mancha()
      apagadas = c.casas.perto(m.caixa).filter((v) => m.dentro(v.casa.x, v.casa.y)).map((v) => v.id)
      return apagarNaMancha(c, m, um([{ casas: true }, { plantas: true }, { casas: true, plantas: true }]))
    }],
    ...vezes(5, ['puxar rua', () => {
      const p = [lugar()]
      for (let k = 0; k < 1 + Math.floor(h() * 3); k += 1) p.push(perto(p[p.length - 1], 90))
      return porRua(c, p, { tipo: um(['beco', 'cascalho', 'pedra', 'avenida']), reta: h() < 0.3, nascem: h() < 0.8 ? jeito() : undefined, lados: um(LADOS_SORTEADOS) })
    }]),
    ['anel', () => porRua(c, anelDaRua(lugar(), 12 + h() * 20), { tipo: 'pedra', nascem: jeito() })],
    ['grade', () => {
      const p = lugar()
      return porRuas(c, linhasDaGrade(p, perto(p, 110), [30, 24]), { tipo: 'pedra', reta: true, nascem: jeito() })
    }],
    ...vezes(4, ['pintar zona', () => pintarZona(c, mancha(), jeito())]),
    ['apagar zona', () => apagarZona(c, mancha())],
    ...vezes(4, ['refazer quarteirão', () => refazerPedaco(c, mancha())]),
    ...vezes(5, ['mover casa', comCasa((casa) => {
      const [x, y] = perto([casa.x, casa.y], 50)
      const novo = h() < 0.5 ? encaixe(c, x, y, casa.w, casa.d) : { x, y, giro: h() * 6 }
      return moverCasa(c, casa.id, { x: novo.x, y: novo.y, giro: novo.giro })
    })]),
    ['girar casa', comCasa((casa) => girarCasa(c, casa.id, casa.giro + 0.4))],
    ['crescer casa', comCasa((casa) => mudarCasa(c, casa.id, h() < 0.5 ? { andares: 1 + Math.floor(h() * 4) } : outraMedida(casa, h() < 0.5 ? 1 : -1)))],
    ['telhado', comCasa((casa) => mudarCasa(c, casa.id, { telhado: { forma: um(TELHADOS), cor: '#5b6670' } }))],
    ...vezes(2, ['trancar', comCasa((casa) => trancarCasa(c, casa.id, h() < 0.75))]),
    ['morador', comCasa((casa) => (h() < 0.5 ? quantosMoram(c, casa.id, Math.floor(h() * 9)) : mudarPessoa(c, casa.id, 0, { nome: 'Dona Aurora', oficio: 'padeiro' })))],
    ['pôr casa', () => {
      const [x, y] = lugar()
      return porPredio(c, um(['casinha', 'loja', 'casarao', 'predio']), encaixe(c, x, y, 5, 5), jeito())
    }],
    ...vezes(2, ['apagar casa', comCasa((casa) => {
      apagadas = [casa.id]
      return apagarCasa(c, casa.id)
    })]),
    ['apagar rua', comRua((rua) => apagarRua(c, rua.id))],
    ['apagar trecho', comRua((rua) => apagarTrecho(c, rua.id, rua.p[0], perto(rua.p[1], 6)))],
    ...vezes(3, ['puxar ponto', comRua((rua) => {
      const k = Math.floor(h() * rua.p.length)
      return moverPontoDaRua(c, rua.id, k, perto(rua.p[k], 40))
    })]),
    ['dividir', comRua((rua) => dividirRua(c, rua.id, [(rua.p[0][0] + rua.p[1][0]) / 2, (rua.p[0][1] + rua.p[1][1]) / 2]))],
    ['juntar', comRua((rua) => {
      const outra = umOuNada(todos('ruas').filter((r) => r.id !== rua.id))
      return outra && juntarRuas(c, rua.id, outra.id)
    })],
    ['mudar zona', () => {
      const z = umOuNada(todos('zonas'))
      return z && mudarZona(c, z.id, um([{ estilo: um(ESTILOS) }, { tipo: um(TIPOS) }, { aperto: h() }, { tamanho: h() }]))
    }],
    ['lago', () => porAgua(c, 'lago', circulo(...lugar(), 4 + h() * 8, 10))],
    ['puxar água', () => {
      const a = umOuNada(todos('aguas').filter((v) => v.qual === 'lago'))
      return a && moverPonto(c, 'aguas', a.id, 0, perto(a.p[0], 12))
    }],
    ['muralha', () => {
      const p = lugar()
      return porMuro(c, [p, perto(p, 60), perto(p, 60)])
    }],
    ['praça', () => porArea(c, 'praca', { contorno: circulo(...lugar(), 5 + h() * 7, 12) })],
    ['plantar', () => plantar(c, um<GrupoDePlanta>(['arvore', 'moita', 'pedra']), mancha())],
    ['tirar plantas', () => arrancar(c, mancha(), h() < 0.5 ? null : new Set<GrupoDePlanta>(['arvore']))],
    ['copiar e colar', () => {
      const casa = umOuNada(todos('casas'))
      const rua = umOuNada(todos('ruas'))
      return casa && rua && colar(c, copiar(c, [{ tabela: 'casas', id: casa.id }, { tabela: 'ruas', id: rua.id }]), lugar())
    }],
    ['mover seleção', () => {
      const sel: readonly Escolhido[] = [...todos('casas').slice(0, 3).map((v): Escolhido => ({ tabela: 'casas', id: v.id })), ...todos('ruas').slice(0, 1).map((v): Escolhido => ({ tabela: 'ruas', id: v.id }))]
      return sel.length === 0 ? null : moverVarios(c, sel, (h() - 0.5) * 30, (h() - 0.5) * 30)
    }],
    ...vezes(4, [DESFAZER, () => voltar(c, c.mesa.desfazer())]),
    [REFAZER, () => voltar(c, c.mesa.refazer())],
  ]
  return () => {
    const [nome, faz] = um(gestos)
    apagadas = []
    return { nome, ok: faz()?.ok === true, apagou: apagadas, voltou: nome === DESFAZER || nome === REFAZER }
  }
}
const DESFAZER = 'desfazer'
const REFAZER = 'refazer o desfeito'
function voltar(c: Cidade, nome: string | null): Resultado {
  c.atualizarLotes()
  return { ok: nome !== null }
}

// ---------------------------------------------------------------- a marca e a conferência

/** Os campos que só o protótipo tem, ou que aqui se calculam. */
const SO_LA: Readonly<Partial<Record<Tabela, ReadonlySet<string>>>> = { obras: new Set(['faixas', 'da']) }
function emOrdem(v: unknown, fora?: ReadonlySet<string>): unknown {
  if (Array.isArray(v)) return v.map((e: unknown) => emOrdem(e))
  if (typeof v !== 'object' || v === null) return v
  return Object.fromEntries(Object.entries(v).filter(([k, w]) => w !== undefined && fora?.has(k) !== true).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, w]) => [k, emOrdem(w)]))
}
/** Um número por tabela: a mesma cidade dá sempre os mesmos, e o que difere diz onde olhar. */
export const marcaDaCidade = (c: Cidade): string =>
  TABELAS.map((tabela) => numeroDoTexto([...c.mesa.t[tabela].values()].sort((a, b) => a.id - b.id).map((r) => JSON.stringify(emOrdem(r, SO_LA[tabela]))).join('\n')).toString(36)).join('.')

/** Quem mora em cada casa, no que trabalha e por onde anda a cada hora, num número só. */
export const marcaDaGente = (c: Cidade): string =>
  numeroDoTexto([...c.mesa.t.casas.values()].flatMap((casa) => moradores(c, casa).map((p) => JSON.stringify(emOrdem(p)) + JSON.stringify(rotina(c, casa, p)))).join('\n')).toString(36)

/** Nada em cima de nada, e nada apontando para o que não existe. Lista vazia = a cidade está inteira. */
export function conferir(c: Cidade): readonly string[] {
  const faltas: string[] = []
  const { casas, areas, ruas } = c.mesa.t
  const campo = c.campo()
  for (const casa of casas.values()) {
    const falta = (motivo: string): number => faltas.push(`casa ${casa.id} ${motivo}`)
    const P = cantosDaCasa(casa)
    const caixa = caixaDosPontos(P)
    for (const o of c.casas.perto(caixa)) if (o.id > casa.id && retangulosSeTocam(P, cantosDaCasa(o.casa), -0.05)) falta(`em cima da casa ${o.id}`)
    if (c.ruas.perto(caixa).some((s) => distanciaDoRetangulo(P, s.a, s.b) < s.r - 0.02)) falta('em cima de uma rua')
    if (c.muros.perto(caixa).some((s) => distanciaDoRetangulo(P, s.a, s.b) < s.r - 0.02)) falta('em cima de um muro')
    for (const a of areas.values()) if (retanguloNoContorno(P, a.p, 0)) falta(`em cima da ${a.tipo} ${a.id}`)
    if (P.some(([x, y]) => aguaEm(campo, x, y) > 0)) falta('dentro da água')
    if (casa.semRua === true) {
      if (!casa.mao && !casa.trancada) falta('nasceu sem rua')
      else if (!c.ruas.vazio && caminhoAteARua(c, casa) !== null) falta('sem rua, mas há caminho')
    } else if (c.pega('ruas', casa.rua) === null) falta('com endereço numa rua que não existe')
    else if (!casa.caminho && c.ruaDaPorta(casa, 0.2) === null) falta('longe da rua')
    else if (casa.caminho && !c.caminhoServe(casa, casa.caminho)) falta('com o caminho tapado')
    if (c.pega('zonas', casa.zona) === null) falta('sem zona')
  }
  for (const r of ruas.values()) {
    if (r.da !== undefined && r.da > 0 && !c.bairros.has(r.da)) faltas.push(`rua ${r.id} de um bairro que não existe`)
    for (const f of [...r.faixas.e, ...r.faixas.d]) if (f[2] > 0 && c.pega('zonas', f[2]) === null) faltas.push(`rua ${r.id} pintada com uma zona que não existe`)
  }
  for (const { zona, contorno } of c.bairros.values()) if (zona.p.length < 3 || contorno.some(([x, y]) => !Number.isFinite(x + y))) faltas.push(`bairro ${zona.id} com o contorno quebrado`)
  return faltas
}
