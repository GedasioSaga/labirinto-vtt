import type { ModDoSelo, RegrasDoSelo, SeloDaBatalha, SeloDoGolpe } from './combate'
import { criarSelo, temQuedaEmPorcento } from './selos'

/**
 * B36 (29/12/2026): a condição criada foi editada com a luta em curso, e o mestre mandou os selos em campo valerem a regra
 * nova. O selo congela a condição ao nascer (D2) e não diz o que veio dela e o que alguém digitou: quem diz é a comparação
 * com a tradução das versões de antes. O número igual ao da versão de que o selo nasceu vem da condição e troca; o que
 * difere é da técnica ou do mestre e fica (D4), como já faz a pilha nova (`seloComPilhas`).
 *
 * Fica sempre: id, nome, turnos, total, pilhas (até o teto novo), quem pôs, a origem e a conta do gatilho.
 *
 * Puro: quem traduz cada versão, com as pilhas, a força e quem pôs deste selo, é `stores/batalha/condicaoEditada.ts`.
 */

/** O valor como texto, com as chaves em ordem: a regra que veio do disco pode trazer as mesmas chaves em outra ordem. */
function chave(valor: unknown): string {
  return JSON.stringify(valor, (_nome: string, dentro: unknown) => (typeof dentro === 'object' && dentro !== null && !Array.isArray(dentro) ? Object.fromEntries(Object.entries(dentro).sort(([a], [b]) => (a < b ? -1 : 1))) : dentro)) ?? ''
}

const igual = (a: unknown, b: unknown): boolean => chave(a) === chave(b)

/** O que fica no campo: o da condição de agora se o selo tinha o da de antes; senão, o do selo. */
function trocado<T>(noSelo: T | undefined, antes: T | undefined, agora: T | undefined): T | undefined {
  return igual(noSelo, antes) ? agora : noSelo
}

/** A regra congelada sem o que muda depois de o selo nascer: o Efeito na vez (vira número no acerto) e as quedas (andam). */
function semOQueAnda({ vez: _vez, quedasAMais: _quedas, ...paradas }: RegrasDoSelo): Omit<RegrasDoSelo, 'vez' | 'quedasAMais'> {
  return paradas
}

type ComMarca = Pick<SeloDaBatalha, 'marca' | 'marcaVezes' | 'marcaFica' | 'marcaDe' | 'marcaVantagem' | 'marcaSo'>

/** A Marca é um campo só: ou a da condição inteira, ou a de quem a pôs. */
function marcaDe({ marca, marcaVezes, marcaFica, marcaDe: dono, marcaVantagem, marcaSo }: ComMarca): ComMarca {
  if (marca !== true) return {}
  return { marca, ...(marcaVezes === undefined ? {} : { marcaVezes }), ...(marcaFica === undefined ? {} : { marcaFica }), ...(dono === undefined ? {} : { marcaDe: dono }), ...(marcaVantagem === undefined ? {} : { marcaVantagem }), ...(marcaSo === undefined ? {} : { marcaSo }) }
}

/** O tanto e o teto da queda, sem os relógios dela (`desde` e `vezes` descem a cada vez). */
const tantoDaQueda = (de: Pick<SeloDoGolpe, 'queda'>): unknown => (de.queda === undefined ? undefined : [de.queda.passo, de.queda.teto])

const numerosDe = (de: SeloDoGolpe | SeloDaBatalha): readonly unknown[] => [de.mods, tantoDaQueda(de), de.porVez, de.regenera, de.drenaSp, de.alcance, de.regra, marcaDe(de), de.regras?.vez]

/**
 * A versão de que o selo nasceu: das que têm a regra congelada igual à dele, a que bate em mais números. Empate = a mais
 * velha: o selo que pegou de novo depois da edição traz a vida por vez da nova e o resto da antiga, e com a nova escolhida ele
 * passaria por atualizado. `null` = nenhuma das conhecidas (a batalha guardada de outro dia): só a regra troca, e todo número fica.
 */
export function versaoDoSelo(selo: SeloDaBatalha, regras: RegrasDoSelo, versoes: readonly SeloDoGolpe[]): SeloDoGolpe | null {
  const deste = numerosDe(selo)
  const batem = (versao: SeloDoGolpe): number => numerosDe(versao).filter((numero, i) => igual(numero, deste[i])).length
  return versoes
    .filter((versao) => versao.regras !== undefined && igual(semOQueAnda(versao.regras), semOQueAnda(regras)))
    .reduce<SeloDoGolpe | null>((melhor, versao) => (melhor === null || batem(versao) >= batem(melhor) ? versao : melhor), null)
}

type DoAtributo = Pick<SeloDaBatalha, 'mods' | 'queda'> & Pick<RegrasDoSelo, 'quedasAMais'>

const atributoDe = (de: SeloDoGolpe | SeloDaBatalha): DoAtributo => ({ mods: de.mods, queda: de.queda, quedasAMais: de.regras?.quedasAMais })

/** Os mods com a diferença entre as duas versões por cima: o que a queda já desceu fica. */
function comADiferenca(mods: readonly ModDoSelo[] | undefined, antes: readonly ModDoSelo[] | undefined, agora: readonly ModDoSelo[] | undefined): ModDoSelo[] {
  const somados = new Map<string, number>()
  const somar = (lista: readonly ModDoSelo[] | undefined, sinal: 1 | -1): void => {
    for (const { alvo, delta } of lista ?? []) somados.set(alvo, (somados.get(alvo) ?? 0) + sinal * delta)
  }
  somar(mods, 1)
  somar(antes, -1)
  somar(agora, 1)
  return [...somados].filter(([, delta]) => delta !== 0).map(([alvo, delta]) => ({ alvo, delta }))
}

/**
 * O Muda atributo é um campo só (os mods e as quedas), como em `seloComACondicao`. A queda em % virou número no acerto
 * (D10, "fixado no acerto"): com ela de um lado ou do outro, o que o acerto fixou fica.
 */
function atributoNovo(selo: SeloDaBatalha, antes: SeloDoGolpe, agora: SeloDoGolpe): DoAtributo {
  const fica = atributoDe(selo)
  if (igual(atributoDe(antes), atributoDe(agora)) || temQuedaEmPorcento(antes) || temQuedaEmPorcento(agora)) return fica
  if (antes.queda === undefined) {
    if (selo.queda !== undefined || !igual(selo.mods, antes.mods)) return fica
    return atributoDe(criarSelo(selo.tokenId, agora, { id: selo.id, rodada: 0, tokenDaVez: null }))
  }
  if (selo.queda === undefined || !igual(tantoDaQueda(selo), tantoDaQueda(antes))) return fica
  if (agora.queda === undefined) return atributoDe(criarSelo(selo.tokenId, agora, { id: selo.id, rodada: 0, tokenDaVez: null }))
  return {
    mods: comADiferenca(selo.mods, antes.mods, agora.mods),
    // A queda que já tinha começado não volta a esperar o "a partir do turno".
    queda: selo.queda.desde === 0 ? { ...agora.queda, desde: 0 } : agora.queda,
    quedasAMais: agora.regras?.quedasAMais,
  }
}

/** O Efeito na vez que fica: o do selo quando a condição não mexeu nele (o atributo de quem pôs já virou número); a vida por vez própria tira a da condição. */
function vezNova(selo: SeloDaBatalha, antes: SeloDoGolpe | null, agora: SeloDoGolpe): RegrasDoSelo['vez'] {
  if (antes !== null && igual(antes.regras?.vez, agora.regras?.vez)) return selo.regras?.vez
  const comPorVezProprio = selo.porVez !== undefined && !igual(selo.porVez, (antes ?? agora).porVez)
  const vez = (agora.regras?.vez ?? []).filter((efeito) => !comPorVezProprio || !(efeito.quando === 'comeco' && efeito.faz === 'tira' && efeito.recurso === 'vida'))
  return vez.length === 0 ? undefined : vez
}

/** A cor da pílula só muda se a condição trocou de lado (negativa e positiva). */
function naturezaNova({ natureza, regras }: SeloDaBatalha, agora: RegrasDoSelo): SeloDaBatalha['natureza'] {
  if (regras?.tipo === agora.tipo) return natureza
  return agora.tipo === 'positiva' ? (natureza ?? 'buff') : natureza === 'buff' ? undefined : natureza
}

/**
 * O selo com a regra de agora da condição dele. `versoes` = a condição traduzida para ESTE selo, da mais nova (a que passa
 * a valer) à mais velha. Nada a trocar = o MESMO selo.
 */
export function seloComRegraNova(selo: SeloDaBatalha, versoes: readonly SeloDoGolpe[]): SeloDaBatalha {
  const agora = versoes[0]
  if (agora?.regras === undefined || selo.regras === undefined) return selo
  const daqui = versaoDoSelo(selo, selo.regras, versoes)
  if (daqui === agora) return selo
  // Sem saber de que versão ele é, compara com a de agora: o número diferente dela fica.
  const antes = daqui ?? agora
  const { mods: _mods, queda: _queda, porVez: _porVez, regenera: _regenera, drenaSp: _drena, alcance: _alcance, regra: _regra, natureza: _natureza, pilhas: _pilhas, ...resto } = selo
  const { marca: _marca, marcaVezes: _vezes, marcaFica: _fica, marcaDe: _de, marcaVantagem: _vantagem, marcaSo: _so, ...semNumeros } = resto

  const { mods, queda, quedasAMais } = atributoNovo(selo, antes, agora)
  const vez = vezNova(selo, daqui, agora)
  const porVez = trocado(selo.porVez, antes.porVez, agora.porVez)
  const regenera = trocado(selo.regenera, antes.regenera, agora.regenera)
  const drenaSp = trocado(selo.drenaSp, antes.drenaSp, agora.drenaSp)
  const alcance = trocado(selo.alcance, antes.alcance, agora.alcance)
  const danoRecebido = trocado(selo.regra?.danoRecebido, antes.regra?.danoRecebido, agora.regra?.danoRecebido)
  const curaRecebida = trocado(selo.regra?.curaRecebida, antes.regra?.curaRecebida, agora.regra?.curaRecebida)
  const reageComDesvantagem = trocado(selo.regra?.reageComDesvantagem, antes.regra?.reageComDesvantagem, agora.regra?.reageComDesvantagem)
  const natureza = naturezaNova(selo, agora.regras)
  const pilhas = selo.pilhas === undefined ? undefined : agora.pilhas
  const posPor = selo.posPor ?? agora.posPor

  const depois: SeloDaBatalha = {
    ...semNumeros,
    ...(mods === undefined || mods.length === 0 ? {} : { mods }),
    ...(queda === undefined ? {} : { queda }),
    ...(porVez === undefined ? {} : { porVez }),
    ...(regenera === undefined ? {} : { regenera }),
    ...(drenaSp === undefined ? {} : { drenaSp }),
    ...(alcance === undefined ? {} : { alcance }),
    ...(danoRecebido === undefined && curaRecebida === undefined && reageComDesvantagem === undefined
      ? {}
      : { regra: { ...(danoRecebido === undefined ? {} : { danoRecebido }), ...(curaRecebida === undefined ? {} : { curaRecebida }), ...(reageComDesvantagem === undefined ? {} : { reageComDesvantagem }) } }),
    ...(natureza === undefined ? {} : { natureza }),
    ...(pilhas === undefined ? {} : { pilhas }),
    ...(posPor === undefined ? {} : { posPor }),
    ...(trocado(marcaDe(selo), marcaDe(antes), marcaDe(agora)) ?? {}),
    regras: { ...semOQueAnda(agora.regras), ...(vez === undefined ? {} : { vez }), ...(quedasAMais === undefined ? {} : { quedasAMais }) },
  }
  return igual(depois, selo) ? selo : depois
}
