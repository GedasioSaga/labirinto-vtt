import { describe, expect, it } from 'vitest'
import { ROTULO_MOBILIA } from '../../mobilia'
import { ehMovelDaArteNova } from '../doMovelDaArteNova/moveis'
import { GRUPOS_DE_OBJETO, acharObjetos, grupoDoObjeto, partesDoObjeto, type IdDoGrupoDeObjeto } from '../gruposDoObjeto'
import { ehMovelDeImagem } from '../moveisDeImagem'
import { TIPOS_DO_OBJETO } from '../pecasNovas'
import type { TipoMobilia } from '../tipos'
import { opcoesDoPainel } from '../versoes'
import ANTES from './gruposAntesDe18-12.json'

/**
 * AS CATEGORIAS DE 18/12/2026 (etapa 2 da parte 3 da Cidade viva). A etapa 1 provou com um SHA-256 que partir a tabela
 * não mexeu em nada; aqui a prova é que o CONJUNTO de tipos do Objeto é o mesmo de antes (o mesmo SHA dos ids) e que
 * cada tipo só trocou de grupo pelo caminho da tabela da PARTE-3. O mapa salvo guarda o tipo, nunca o grupo.
 */

/** SHA-256 dos 445 ids do Objeto em ordem, gravado de antes da mudança (`gruposAntesDe18-12.json`). */
const SHA_DOS_IDS = '2f058902916d53f4ed3dbd706aa269b175d7feb81a5500cc734f172fb5585907'

/** Para onde cada grupo de antes pode ir, pela tabela "Para onde vai cada objeto" da PARTE-3. */
const DESTINOS: Readonly<Record<string, readonly IdDoGrupoDeObjeto[]>> = {
  // Os Tapetes, luz e enfeites saíram da Sala em 28/12/2026, quando ela passou de 30.
  salaEQuarto: ['mesasEAssentos', 'sala', 'enfeites', 'quarto', 'escritorioEDelegacia'],
  cidadeEVila: ['ruaECalcada', 'esgotoECanal', 'fazenda', 'veiculos', 'castelo'],
  descansoEBrincadeira: ['esporteELazer'],
  ruaEJardim: ['ruaEJardim', 'ruaECalcada'],
  feira: ['feira', 'veiculos'],
  // A mina e os canos e engrenagens saíram da Oficina em 29/12/2026, quando ganharam o grupo deles.
  oficina: ['oficina', 'fabricaEUsina', 'obra', 'mina', 'canosEEngrenagens'],
  temploEMasmorra: ['temploEMasmorra', 'prisaoECela', 'magiaEAlquimia', 'masmorraEArmadilha'],
  necroterioELaboratorio: ['necroterioELaboratorio', 'periciaELaboratorio', 'escritorioEDelegacia'],
}

/** SHA-256 em hexadecimal, pelo crypto da plataforma (o mesmo dos testes das texturas). */
async function sha256(texto: string): Promise<string> {
  const resumo = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return Array.from(new Uint8Array(resumo), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function antes(): Map<TipoMobilia, string> {
  const grupoDeAntes = new Map<TipoMobilia, string>()
  const tipos = new Set<string>(TIPOS_DO_OBJETO)
  for (const [grupo, lista] of Object.entries(ANTES)) {
    if (!Array.isArray(lista)) continue
    for (const tipo of TIPOS_DO_OBJETO) if (lista.includes(tipo)) grupoDeAntes.set(tipo, grupo)
    // Tipo de antes que não está mais no catálogo apareceria aqui (e o SHA abaixo também falharia).
    expect(lista.filter((tipo) => !tipos.has(tipo))).toEqual([])
  }
  return grupoDeAntes
}

describe('categorias novas do painel Objeto (18/12/2026)', () => {
  it('os 445 tipos são os mesmos de antes (mesmo SHA dos ids), cada um num grupo só, nenhum em "Outros", e só o grupo mudou', async () => {
    const partes = partesDoObjeto(TIPOS_DO_OBJETO)
    // Os móveis de imagem da taverna (20/12/2026) e os da arte nova (22/12/2026) nasceram depois das categorias: o SHA é
    // dos 445 de antes.
    const depois = partes.flatMap((parte) => parte.tipos).filter((tipo) => !ehMovelDeImagem(tipo) && !ehMovelDaArteNova(tipo))
    expect(depois).toHaveLength(445)
    expect(new Set(depois).size).toBe(445)
    expect(await sha256([...depois].sort().join('\n'))).toBe(SHA_DOS_IDS)
    expect(partes.map((parte) => parte.id)).not.toContain('outros')

    const grupoDeAntes = antes()
    expect(grupoDeAntes.size).toBe(445)
    const foraDoCaminho = depois.filter((tipo) => {
      const velho = grupoDeAntes.get(tipo) ?? ''
      const novo = grupoDoObjeto(tipo)
      return !(DESTINOS[velho] ?? [velho]).includes(novo)
    })
    expect(foraDoCaminho).toEqual([])
  })

  it('a tabela da PARTE-3: os grupos e as contas de hoje, os que somem e o título de antes que a busca ainda acha', () => {
    expect(partesDoObjeto(TIPOS_DO_OBJETO).map((parte) => [parte.titulo, parte.tipos.length])).toEqual([
      // Os 133 móveis de imagem das 8 salas (20/12/2026) somam nas contas (a Loja e mercado nasce com os 26 da loja). O
      // Banheiro passa de 30 (36) e falta partir por lugar, como pede a regra da PARTE-3.
      // A arte nova (22/12/2026, item 16) soma 48 (26 do 1º lote e 22 do 2º), sem fazer nenhuma passar de 30; a mesa de
      // alquimia (23/12/2026) soma 1 na Magia e alquimia. A Marinha (25/12/2026) e o Cassino (26/12/2026) são grupos novos: aqui, só as peças deles.
      // A Marinha ganhou 19 da arte nova em 31/12/2026.
      // A cena do crime (28/12/2026) soma 10 na Perícia e laboratório. A delegacia (28/12/2026), 11 no Escritório e 1 na Prisão.
      // O transporte (28/12/2026) soma 9 nos Veículos, e os 10 aparelhos do mesmo dia abrem um grupo novo.
      // A rua de hoje (28/12/2026) soma 10. A loja ganha 8 e cede 5 à Lanchonete, grupo novo, que nasce com a cabine e a máquina de café.
      // A casa de hoje (28/12/2026) soma 9: a Sala passaria de 30 e cede 15 ao grupo dos tapetes, da luz e dos enfeites; a cadeira de
      // bebê vai da Cozinha para os assentos. O hospital do mesmo dia soma 9. O laboratório soma 8 na Perícia, e a obra, 8 no Canteiro.
      // A sala de rádio (29/12/2026) abre um grupo novo, com as 24 peças dela, logo depois do Escritório.
      ['Mesas e assentos', 18], ['Sala', 20], ['Tapetes, luz e enfeites', 15], ['Quarto', 26], ['Cozinha', 30], ['Banheiro', 36],
      ['Rua e calçada', 30], ['Veículos e transporte', 14], ['Jardim e quintal', 22], ['Esgoto e canal', 9], ['Loja e mercado', 29],
      ['Lanchonete e café', 7],
      // Taverna e festa: 13 de 18/12 mais os 6 móveis de imagem do lote 1 e os 7 do lote 2 (20/12/2026).
      ['Feira e barraca', 12], ['Taverna e festa', 27], ['Lazer, jogo e esporte', 27], ['Diversão e passeio', 28], ['Cassino', 23], ['Armazenagem', 30],
      ['Escritório e delegacia', 18], ['Rádio e transmissão', 24], ['Base de transmissão', 15], ['Hospital e necrotério', 17], ['Perícia e laboratório', 21], ['Aparelhos e eletrônicos', 10], ['Obra e canteiro', 12],
      // A mina e a gruta (29/12/2026): 4 peças da ferraria e 14 novas numa, 13 na outra; a mochila é do Jardim e quintal.
      // O céu steampunk (29/12/2026): 20 máquinas num grupo novo; no dos canos, 2 da ferraria, 5 da fábrica e 2 novas.
      ['Ferraria e oficina', 24], ['Mina', 18], ['Caverna e gruta', 13],
      // O vulcão (30/12/2026): as 10 dele; a fornalha, os cristais e outras de antes aparecem lá por `TAMBEM_NO_GRUPO`.
      ['Vulcão e lava', 10], ['Fábrica e usina', 20], ['Máquinas a vapor', 20], ['Dieselpunk', 16], ['Frostpunk', 13], ['Peças de megaestrutura', 9], ['Canos e engrenagens', 9], ['Céu e dirigíveis', 22], ['Fazenda', 17], ['Porto e navio', 19],
      ['Castelo', 18], ['Cerco e defesa', 21], ['Base militar', 16], ['Mar e piratas', 14], ['Marinha', 44], ['Tesouro', 9], ['Destroços e sucata', 17],
      ['Templo e ruína', 19], ['Prisão e cela', 20], ['Masmorra e armadilha', 22], ['Sala de tortura', 17], ['Cemitério', 20], ['Magia e alquimia', 16],
    ])
    const ids: readonly string[] = GRUPOS_DE_OBJETO.map((grupo) => grupo.id)
    for (const sumiu of ['salaEQuarto', 'cidadeEVila', 'descansoEBrincadeira']) expect(ids).not.toContain(sumiu)

    // Quem procurava pelo nome do grupo de antes acha as mesmas peças de antes (e o título novo acha por conta própria).
    const titulo = new Map<string, string>(GRUPOS_DE_OBJETO.map((grupo) => [grupo.id, grupo.titulo]))
    const itens = TIPOS_DO_OBJETO.map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: titulo.get(grupoDoObjeto(tipo)) ?? '' }))
    for (const [grupo, consulta] of [['salaEQuarto', 'sala e quarto'], ['cidadeEVila', 'cidade e vila'], ['descansoEBrincadeira', 'descanso'], ['oficina', 'oficina'], ['temploEMasmorra', 'templo e masmorra'], ['ruaEJardim', 'rua e jardim'], ['esporteELazer', 'esporte e lazer'], ['necroterioELaboratorio', 'necroterio e laboratorio']] as const) {
      const achados = new Set<string>(acharObjetos(itens, consulta).map((item) => item.tipo))
      expect(ANTES[grupo].filter((tipo) => !achados.has(tipo)), consulta).toEqual([])
    }
  })

  it('os 22 nomes da lista da casa moderna e do hospital (28/12/2026) acham a peça, a nova ou a que já existia', () => {
    const titulo = new Map<string, string>(GRUPOS_DE_OBJETO.map((grupo) => [grupo.id, grupo.titulo]))
    const itens = TIPOS_DO_OBJETO.map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: titulo.get(grupoDoObjeto(tipo)) ?? '' }))
    const nomes: readonly (readonly [string, TipoMobilia])[] = [
      ['fogão a gás', 'fogaoAGas'], ['micro-ondas', 'microOndas'], ['armário de cozinha', 'armario'], ['cama box', 'camaBox'], ['cômoda', 'comoda'],
      ['ventilador de pé', 'ventiladorDePe'], ['ar-condicionado', 'arCondicionado'], ['luminária de chão', 'luminariaDeChao'], ['estante moderna', 'estanteModerna'],
      ['mesa de centro de vidro', 'mesaDeCentroDeVidro'], ['sofá moderno', 'sofaModerno'], ['poltrona reclinável', 'poltronaReclinavel'],
      ['suporte de soro', 'suporteDeSoro'], ['monitor cardíaco', 'monitorCardiaco'], ['cadeira de rodas', 'cadeiraDeRodas'], ['biombo hospitalar', 'biomboHospitalar'],
      ['armário de remédios', 'armarioDeRemedios'], ['carrinho de emergência', 'carrinhoDeEmergencia'], ['longarina de espera', 'bancoDeEspera'],
      ['mesa de cirurgia com foco', 'mesaDeCirurgia'], ['cilindro de oxigênio', 'cilindroDeOxigenio'], ['lixeira hospitalar', 'lixeiraHospitalar'],
    ]
    expect(nomes).toHaveLength(22)
    for (const [nome, tipo] of nomes) expect(acharObjetos(itens, nome).map((item) => item.tipo), nome).toContain(tipo)
    // Quem procura a luminária acha as duas: a de hoje primeiro, e o abajur de pé.
    expect(acharObjetos(itens, 'luminária de chão').map((item) => item.tipo)).toEqual(['luminariaDeChao', 'abajurDePe'])
  })

  it('os 16 nomes da lista do laboratório e da obra (28/12/2026) acham a peça, e a caçamba e o cavalete de antes só ficam em quem já os tem', () => {
    const titulo = new Map<string, string>(GRUPOS_DE_OBJETO.map((grupo) => [grupo.id, grupo.titulo]))
    const itens = TIPOS_DO_OBJETO.map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: titulo.get(grupoDoObjeto(tipo)) ?? '' }))
    const nomes: readonly (readonly [string, TipoMobilia])[] = [
      ['microscópio', 'microscopio'], ['centrífuga', 'centrifuga'], ['capela de exaustão', 'capelaDeExaustao'], ['estante de reagentes', 'estanteDeReagentes'],
      ['geladeira de amostras', 'geladeiraDeAmostras'], ['mesa de luz', 'mesaDeLuz'], ['armário de inflamáveis', 'armarioDeInflamaveis'], ['lava-olhos', 'lavaOlhos'],
      ['andaime', 'andaime'], ['betoneira', 'betoneira'], ['caçamba de entulho', 'cacambaDeEntulho'], ['tapume', 'tapume'], ['pilha de tijolos', 'pilhaDeTijolos'],
      ['sacos de cimento', 'sacosDeCimento'], ['cavalete de obra', 'cavaleteDeObra'], ['banheiro químico', 'banheiroQuimico'],
    ]
    expect(nomes).toHaveLength(16)
    const achados = (nome: string) => acharObjetos(itens, nome).map((item) => item.tipo)
    for (const [nome, tipo] of nomes) expect(achados(nome), nome).toContain(tipo)
    expect([achados('caçamba').includes('lixeiraDeRua'), achados('cavalete').includes('coneDeTransito')]).toEqual([false, false])
    // As versões pequenas se aposentaram: quem está nelas num mapa salvo as vê; as outras peças, não.
    const versoes = (tipo: TipoMobilia, emVigor?: string) => opcoesDoPainel(tipo, emVigor).map((opcao) => opcao.id)
    expect([versoes('lixeiraDeRua'), versoes('coneDeTransito')]).toEqual([['lixeira'], ['cone', 'barril']])
    expect([versoes('lixeiraDeRua', 'cacamba'), versoes('coneDeTransito', 'cavalete')]).toEqual([['lixeira', 'cacamba'], ['cone', 'cavalete', 'barril']])
  })
})
