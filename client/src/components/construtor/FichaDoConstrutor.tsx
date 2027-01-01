/**
 * A FICHA DO CONSTRUTOR, na página da esquerda: tudo o que dá para mudar no que está escolhido, com a trilha do bairro à casa no alto. Sem nada
 * escolhido, ela é a cidade. Nada aqui dá nome sozinho: o nome só existe se o mestre escrever.
 */
import type { ReactNode } from 'react'
import { AREAS, CHAOS, CORES_DE_TELHADO, LAVOURAS, MATERIAIS, MEIOS_DE_PRACA, PLANTAS, PONTES, RUAS, SOLTAS, TELHADOS, ZONAS, tituloDaZona, type Opcao } from '../../regras/construtor/catalogo'
import { outraMedida } from '../../regras/construtor/casas'
import type { PartesDaCasa } from '../../regras/construtor/casas'
import type { ComNome, QueElaConhece } from '../../regras/construtor/ruas'
import { bairroDaCasa } from '../../regras/construtor/naTela'
import { nomeDaPeca } from '../../regras/construtor/nomeDaPeca'
import { ehMoinhoDoLugar, numeroDoMoinho } from '../../regras/construtor/pegarDoLugar'
import type { Olhar } from '../../regras/construtor/olhar'
import type { Area, Casa, Escolhido, Planta, Rua, Tabela, TipoDeLote, Zona } from '../../regras/construtor/tipos'
import { sementeDaGente, tituloDaCasa, vestirCasa } from '../../regras/construtor/vestir'
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import { fazerNoConstrutor } from '../../stores/construtor/fazerNoConstrutor'
import { apagarOEscolhido, avisar, duplicarOEscolhido, encherOQuarteirao, girarOEscolhido, jeitoDe, mudarTamanho, PASSO_DO_TAMANHO, refazerOQuarteirao, tamanhosDa, umQuartoDeVolta } from '../../stores/construtor/gestosDaTela'
import { useMaoDoConstrutor } from '../../stores/construtor/maoDoConstrutor'
import { useMapStore } from '../../stores/mapStore'
import { pegarACidade } from '../../stores/pegarACidade'
import { Escolha } from '../cidade/Escolha'
import { JeitoDasPas } from '../cidade/CartaoDoMoinho'
import { Toggle } from '../Toggle'
import { FichaDaAgua, FichaDaObra, FichaDoMuro, type PecasDaFicha } from './agua/FichaDaAguaEDosMuros'
import { Chapas, ESTILOS_NA_TELA, LOJAS_NA_LISTA, PLANTAS_NA_TELA, RUAS_NA_TELA, TORTAS, TRACADOS_NA_TELA } from './BarraDoConstrutor'
import { MAIS_ANDARES } from './BarrinhaDoConstrutor'
import { FichaDoNpc, OficiosQueFaltam } from './gente/NaTela'
import { QuemMoraNaCasa } from './gente/QuemMoraNaCasa'
import { QuemMoraNoBairro } from './gente/QuemMoraNoBairro'
import { PASSO_DO_GIRO } from './maoNoMapa'
import { PlantasEmVolta } from './PlantasEmVolta'
import { Botao, Contador, Cores, Icone, Lista, Medida, Nome, Paletas, Quadros, Secao, emCasas, emPalavras, miniatura, oQueNasce, porCento } from './pecas'
import { useConta, useEscolhidos, useOlhar } from './useOlhar'
import './construtor.css'

const LOTES: readonly TipoDeLote[] = ['simples', 'densas', 'nobre', 'comercio', 'oficina', 'porto', 'templo']
const USOS: readonly Opcao<TipoDeLote>[] = LOTES.map((id) => [id, ZONAS[id].nome])
const contar = (n: number, um: string, varios: string): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`
const darNome = (tabela: ComNome, id: number) => (nome: string): void => fazerNoConstrutor({ tipo: 'darNome', tabela, id, nome })
const irPara = (item: Escolhido): void => useConstrutorStore.getState().escolher([item])

export default function FichaDoConstrutor() {
  const olhar = useOlhar()
  const itens = useEscolhidos(olhar)
  const quarteirao = useConstrutorStore((s) => s.selecao.quarteirao)
  const idDoNpc = useConstrutorStore((s) => s.npc)
  const npc = useMapStore((s) => (idDoNpc === null ? undefined : s.map.tokens.find((t) => t.id === idDoNpc)))
  return (
    <div className="lb-ctr-ficha">
      {olhar === null ? <p className="lb-ctr-nota" role="status">Lendo a cidade deste mapa.</p>
        : npc !== undefined ? <FichaDoNpc key={npc.id} olhar={olhar} npc={npc} cabeca={(titulo, frase) => <Cabeca titulo={titulo} frase={frase} />} />
        : conteudo(olhar, itens, quarteirao)}
    </div>
  )
}

function conteudo(olhar: Olhar, itens: readonly Escolhido[], quarteirao: readonly [number, number] | null): ReactNode {
  if (quarteirao !== null) return <DoQuarteirao olhar={olhar} em={quarteirao} />
  const unico = itens.at(0)
  if (unico === undefined) return <DaCidade olhar={olhar} />
  if (itens.length > 1) return <DeVarios olhar={olhar} itens={itens} />
  const { tabela, id } = unico
  const zona = tabela === 'zonas' ? olhar.pega('zonas', id) : null
  if (zona !== null) return <DoBairro key={id} olhar={olhar} zona={zona} />
  const casa = tabela === 'casas' ? olhar.pega('casas', id) : null
  if (casa !== null) return <DaCasa key={id} olhar={olhar} casa={casa} />
  const rua = tabela === 'ruas' ? olhar.pega('ruas', id) : null
  if (rua !== null) return <DaRua key={id} rua={rua} />
  const area = tabela === 'areas' ? olhar.pega('areas', id) : null
  if (area !== null) return <DaArea key={id} area={area} />
  const planta = tabela === 'plantas' ? olhar.pega('plantas', id) : null
  if (planta !== null) return <DaPlanta key={id} planta={planta} />
  const comum = <T extends ComNome & QueElaConhece>(de: T, r: { readonly nome?: string; readonly conhecida?: boolean }): PecasDaFicha => ({
    cabeca: (titulo, frase, cor) => <Cabeca titulo={titulo} frase={frase} cor={cor} />,
    nome: (rotulo) => <Nome rotulo={rotulo} valor={r.nome ?? ''} aoMudar={darNome(de, id)} />,
    naVistaDela: (qual) => <NaVistaDela tabela={de} id={id} qual={qual} conhecida={r.conhecida} />,
  })
  const agua = tabela === 'aguas' ? olhar.pega('aguas', id) : null
  if (agua !== null) return <FichaDaAgua key={id} olhar={olhar} agua={agua} {...comum('aguas', agua)} />
  const obra = tabela === 'obras' ? olhar.pega('obras', id) : null
  if (obra !== null) return <FichaDaObra key={id} obra={obra} {...comum('obras', obra)} />
  const muro = tabela === 'muros' ? olhar.pega('muros', id) : null
  if (muro !== null) return <FichaDoMuro key={id} muro={muro} {...comum('muros', muro)} />
  return <><Cabeca titulo={NOMES[tabela][0]} frase="Arraste para mover, ou puxe os pontos claros para mudar a forma." /><CopiarEApagar /></>
}

function Cabeca({ titulo, frase, cor }: { readonly titulo: string; readonly frase: string; readonly cor?: string }) {
  return (
    <header className="lb-ctr-cabeca">
      {cor !== undefined && <i className="lb-ctr-ponto" style={{ background: cor }} />}
      <div>
        <h2>{titulo}</h2>
        <p>{frase}</p>
      </div>
      <button type="button" className="lb-ctr-fechar" aria-label="Largar o que está escolhido" title="Esc" onClick={() => useConstrutorStore.getState().escolher([])}><Icone nome="fechar" /></button>
    </header>
  )
}
const CopiarEApagar = ({ apagar = 'Apagar' }: { readonly apagar?: string }) => (
  <div className="lb-ctr-linha">
    <Botao ic="copiar" texto="Copiar" titulo="Põe uma cópia ao lado. Ctrl+D" ao={duplicarOEscolhido} />
    <Botao ic="apagar" texto={apagar} titulo="Delete" perigo ao={apagarOEscolhido} />
  </div>
)

/** Onde ele está: o bairro, o quarteirão e a casa. Cada passo é um clique para subir ou descer. */
function Trilha({ olhar, bairro, casa = null }: { readonly olhar: Olhar; readonly bairro: number | null; readonly casa?: Casa | null }) {
  const quarteirao = useConstrutorStore((s) => s.selecao.quarteirao)
  const passo = (nome: string, aqui: boolean, ao: () => void): ReactNode => <li key={nome}>{aqui ? <b aria-current="true">{nome}</b> : <button type="button" onClick={ao}>{nome}</button>}</li>
  const aoQuarteirao = (): void => {
    if (casa === null) return
    if (olhar.quarteirao(casa.x, casa.y) === null) avisar('As ruas não fecham um quarteirão aqui.')
    else useConstrutorStore.getState().escolherQuarteirao([casa.x, casa.y])
  }
  return (
    <ol className="lb-ctr-trilha" aria-label="Onde você está">
      {bairro !== null && passo('Bairro', casa === null && quarteirao === null, () => irPara({ tabela: 'zonas', id: bairro }))}
      {(casa !== null || quarteirao !== null) && passo('Quarteirão', quarteirao !== null, aoQuarteirao)}
      {casa !== null && passo('Casa', true, () => undefined)}
    </ol>
  )
}

/** Desligada de fábrica: o nome é só do mestre até ele contar. */
const NaVistaDela = ({ tabela, id, qual, conhecida = false }: { readonly tabela: QueElaConhece; readonly id: number; readonly qual: string; readonly conhecida?: boolean }) => (
  <Secao titulo="Na vista da jogadora">
    <Toggle label={`A jogadora conhece ${qual}`} checked={conhecida} onChange={(v) => fazerNoConstrutor({ tipo: 'darAConhecer', tabela, id, conhecida: v })} />
    <p className="lb-ctr-nota">Ligada, o nome que você escreveu aparece para ela nos pedaços que ela já viu. Desligada, só você lê.</p>
  </Secao>
)

// ---------------------------------------------------------------- a cidade

const MAIS_BAIRROS = 40
function DaCidade({ olhar }: { readonly olhar: Olhar }) {
  const { casas, zonas, ruas } = olhar.dados.tabelas
  const gente = new Map(useConta()?.porZona.map(([id, , moradores]) => [id, moradores]))
  const porBairro = new Map<number, number>()
  for (const { zona } of casas) porBairro.set(zona, (porBairro.get(zona) ?? 0) + 1)
  const bairros = zonas.filter((z) => z.p !== undefined || porBairro.has(z.id)).sort((a, b) => (porBairro.get(b.id) ?? 0) - (porBairro.get(a.id) ?? 0))
  return (
    <>
      <header className="lb-ctr-cabeca">
        <div>
          <h2>A cidade</h2>
          <p>{casas.length + ruas.length > 0 ? 'Clique em qualquer coisa do mapa para mudar.' : 'Ainda não há casa. Desenhe um bairro para começar.'}</p>
        </div>
      </header>
      {casas.length > 0 && <p className="lb-ctr-nota">{`${contar(casas.length, 'casa', 'casas')}, ${contar(ruas.length, 'rua', 'ruas')}, ${contar(bairros.length, 'bairro', 'bairros')}.`}</p>}
      <div className="lb-ctr-linha">
        <Botao ic="zonas" texto="Desenhar um bairro" ao={() => useMaoDoConstrutor.getState().abrir('zonas')} />
        <Botao ic="cidade" texto="Cidade pronta" titulo="Faz uma cidade inteira num clique" ao={pegarACidade} />
      </div>
      <OficiosQueFaltam />
      <PlantasEmVolta bairro={null} />
      {bairros.length > 0 && (
        <Secao titulo="Bairros">
          <ul className="lb-ctr-bairros">
            {bairros.slice(0, MAIS_BAIRROS).map((z) => (
              <li key={z.id}>
                <button type="button" onClick={() => irPara({ tabela: 'zonas', id: z.id })}>
                  <i className="lb-ctr-ponto" style={{ background: ZONAS[z.tipo].cor }} />
                  <span>{tituloDaZona(z)}</span>
                  <small>{`${contar(porBairro.get(z.id) ?? 0, 'casa', 'casas')}, ${contar(gente.get(z.id) ?? 0, 'pessoa', 'pessoas')}`}</small>
                </button>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </>
  )
}

// ---------------------------------------------------------------- o bairro e o quarteirão

function DoBairro({ olhar, zona: z }: { readonly olhar: Olhar; readonly zona: Zona }) {
  const mudar = (partes: Partial<Zona>, nome: string, juntar?: string): void => fazerNoConstrutor({ tipo: 'mudarBairro', id: z.id, partes, nome }, { juntar })
  const { mexerNaBeira } = useMaoDoConstrutor.getState()
  const casas = olhar.dados.tabelas.casas.filter((c) => c.zona === z.id).length
  const vazio = z.tipo === 'vazio'
  const comForma = z.p !== undefined
  const [menos, mais] = z.andares ?? ZONAS[z.tipo].andares
  const medida = (rotulo: string, campo: 'tamanho' | 'aperto' | 'quintal' | 'verde' | 'torto', valor: number, dizer: (v: number) => string, nome: string): ReactNode => (
    <Medida rotulo={rotulo} limites={[0, 1]} passo={0.05} valor={valor} dizer={dizer} aoMudar={(v, juntar) => mudar({ [campo]: v }, nome, juntar)} />
  )
  return (
    <>
      <Trilha olhar={olhar} bairro={z.id} />
      <Cabeca titulo={tituloDaZona(z)} cor={ZONAS[z.tipo].cor} frase={vazio ? 'Nada nasce aqui até você encher.' : `${contar(casas, 'casa', 'casas')}. ${comForma ? 'Puxe as bolinhas da beira para mudar a forma. Clique de novo no mapa para pegar só o quarteirão.' : 'Pintado na beira das ruas. Clique de novo no mapa para pegar só o quarteirão.'}`} />
      <Nome rotulo="Nome do bairro" valor={z.nome} aoMudar={darNome('zonas', z.id)} />
      <Secao titulo="O que nasce aqui">
        <Quadros rotulo="O que nasce aqui" pequenos opcoes={oQueNasce(z.estilo, comForma)} valor={z.tipo} aoEscolher={(tipo) => mudar({ tipo }, 'Mudar o bairro')} />
      </Secao>
      {comForma && (
        <Secao titulo="As ruas e a forma">
          {!vazio && <Escolha rotulo="Como as ruas nascem" opcoes={TRACADOS_NA_TELA} valor={z.tracado ?? null} aoEscolher={(tracado) => mudar({ tracado }, 'Mudar as ruas do bairro')} />}
          <Toggle label="Beira arredondada" checked={z.curva === true} onChange={(curva) => mudar({ curva }, 'Mudar a beira do bairro')} />
          <div className="lb-ctr-linha">
            <Botao ic="mais" texto="Aumentar" titulo="Pintar para fora da beira" ao={() => mexerNaBeira(z.id, true)} />
            <Botao ic="menos" texto="Diminuir" titulo="Pintar por cima da beira" ao={() => mexerNaBeira(z.id, false)} />
          </div>
        </Secao>
      )}
      {!vazio && (
        <Secao titulo="Como são as casas">
          <Escolha rotulo="Estilo" opcoes={ESTILOS_NA_TELA} valor={z.estilo} aoEscolher={(estilo) => mudar({ estilo }, 'Mudar o estilo do bairro')} />
          <Paletas estilo={z.estilo} valor={z.cores} aoEscolher={(cores) => mudar({ cores }, 'Mudar as cores do bairro')} />
          <Contador rotulo="Andares, no mínimo" valor={menos} limites={[1, 12]} aoMudar={(v) => mudar({ andares: [v, Math.max(v, mais)] }, 'Mudar os andares do bairro')} />
          <Contador rotulo="Andares, no máximo" valor={mais} limites={[1, 12]} aoMudar={(v) => mudar({ andares: [Math.min(v, menos), v] }, 'Mudar os andares do bairro')} />
          {medida('Tamanho das casas', 'tamanho', z.tamanho, emPalavras('menores', 'misturadas', 'maiores'), 'Mudar o tamanho das casas')}
          {medida('Aperto entre elas', 'aperto', z.aperto, emPalavras('soltas', 'comum', 'coladas'), 'Mudar o aperto das casas')}
          {medida('Quintal', 'quintal', z.quintal, porCento, 'Mudar os quintais')}
          {medida('Árvores no quintal', 'verde', z.verde ?? ZONAS[z.tipo].verde, porCento, 'Mudar as árvores dos quintais')}
          {medida('Casas tortas', 'torto', z.torto ?? 0, TORTAS, 'Entortar as casas')}
          <p className="lb-ctr-nota">O que você moveu, trancou ou mudou à mão fica como está.</p>
        </Secao>
      )}
      {!vazio && <QuemMoraNoBairro zona={z} />}
      {comForma && <PlantasEmVolta bairro={z.id} />}
      <NaVistaDela tabela="zonas" id={z.id} qual="este bairro" conhecida={z.conhecida} />
      <div className="lb-ctr-linha">
        <Botao ic="refaz" texto="Refazer" titulo="Outras ruas e outras casas" ao={() => fazerNoConstrutor({ tipo: 'refazerBairro', id: z.id })} />
        {!comForma && <Botao ic="laco" texto="Dar contorno" titulo="Desenha uma beira que se puxa, em volta do que você pintou" ao={() => fazerNoConstrutor({ tipo: 'darForma', id: z.id })} />}
        <Botao ic="apagar" texto="Apagar o bairro" perigo ao={apagarOEscolhido} />
      </div>
    </>
  )
}

function DoQuarteirao({ olhar, em }: { readonly olhar: Olhar; readonly em: readonly [number, number] }) {
  const zona = olhar.donoDoChao(...em)
  const quarteirao = olhar.quarteirao(...em)
  const casas = quarteirao === null ? [] : olhar.casasDoQuarteirao(quarteirao)
  const usos = new Set(casas.map((c) => c.uso))
  const { estilo, cores } = zona ?? jeitoDe('simples')
  return (
    <>
      <Trilha olhar={olhar} bairro={zona?.id ?? null} />
      <Cabeca titulo="Quarteirão" cor={zona === null ? undefined : ZONAS[zona.tipo].cor} frase={`${contar(casas.length, 'casa', 'casas')}. ${zona === null ? 'O resto da cidade não muda.' : `Fica em ${tituloDaZona(zona)}; o resto do bairro não muda.`}`} />
      <Secao titulo="Encher só este com">
        <Quadros rotulo="Encher só este com" pequenos opcoes={oQueNasce(estilo)} valor={casas.length === 0 ? 'vazio' : usos.size === 1 ? ([...usos].at(0) ?? null) : null} aoEscolher={(tipo) => encherOQuarteirao(em, { tipo, estilo, cores })} />
        <p className="lb-ctr-nota">As casas que você mexeu ou trancou ficam.</p>
      </Secao>
      <div className="lb-ctr-linha">
        <Botao ic="refaz" texto="Refazer só este" ao={() => refazerOQuarteirao(em)} />
        <Botao ic="apagar" texto="Apagar as casas" perigo ao={apagarOEscolhido} />
      </div>
    </>
  )
}

// ---------------------------------------------------------------- a casa

const TELHA_QUE_SE_ESCOLHE: ReadonlySet<string> = new Set(MATERIAIS.map(([id]) => id))
const TELHADOS_NA_TELA = TELHADOS.map(([id, nome]) => ({ id, nome, img: miniatura(`telhado-${id}`) }))
function DaCasa({ olhar, casa }: { readonly olhar: Olhar; readonly casa: Casa }) {
  const { id, trancada: parado, telhado, w, d, semente, andares, pessoas } = casa
  const mudar = (partes: PartesDaCasa): void => fazerNoConstrutor({ tipo: 'mudarCasa', id, partes })
  const trocar = (): void => {
    const zona = olhar.pega('zonas', casa.zona)
    // Só a casa muda: quem mora nela, quantos são e o que funciona ali continuam.
    if (zona !== null) mudar({ semente: semente + 1, pessoas: { ...pessoas, semente: sementeDaGente(casa) }, ...vestirCasa(zona, { w, d, andares, semente: semente + 1 }) })
  }
  return (
    <>
      <Trilha olhar={olhar} bairro={bairroDaCasa(olhar, casa)} casa={casa} />
      <Cabeca titulo={tituloDaCasa(casa)} cor={ZONAS[casa.uso].cor} frase={`${ZONAS[casa.uso].nome}, ${w} por ${d} quadrados. ${parado ? 'Trancada: nada mexe nela.' : 'Puxe os lados dela para mudar o tamanho.'}`} />
      <Botao ic={parado ? 'tranca' : 'destranca'} texto={parado ? 'Destrancar' : 'Trancar'} titulo="Trancada, nada mexe nela" ligado={parado} ao={() => fazerNoConstrutor({ tipo: 'trancarCasa', id, trancada: !parado })} />
      <div className="lb-ctr-acoes">
        <Botao ic="girar" texto="Girar" titulo="Um quarto de volta. A tecla R gira aos poucos" parado={parado} ao={() => umQuartoDeVolta(casa)} />
        <Botao ic="menos" texto="Menor" titulo="Casa menor" parado={parado} ao={() => mudar(outraMedida(casa, -1))} />
        <Botao ic="mais" texto="Maior" titulo="Casa maior" parado={parado} ao={() => mudar(outraMedida(casa, 1))} />
        <Botao ic="refaz" texto="Trocar" titulo="Outra casa do mesmo tamanho" parado={parado} ao={trocar} />
        <Botao ic="copiar" texto="Copiar" titulo="Põe uma cópia ao lado. Ctrl+D" ao={duplicarOEscolhido} />
        <Botao ic="apagar" texto="Apagar" titulo="Delete" perigo parado={parado} ao={apagarOEscolhido} />
      </div>
      <Botao ic="ruas" texto="Virar para a rua" titulo="Encosta na rua mais perto, de frente para ela" parado={parado} ao={() => fazerNoConstrutor({ tipo: 'moverCasa', id, em: [casa.x, casa.y] })} />
      <Secao titulo="A casa">
        <Nome rotulo="Nome" valor={casa.nome ?? ''} aoMudar={darNome('casas', id)} />
        <Lista rotulo="O que funciona nela" opcoes={LOJAS_NA_LISTA} valor={casa.loja === undefined ? 'costume' : casa.loja || 'nada'} parado={parado} aoEscolher={(l) => mudar({ loja: l === 'costume' ? undefined : l === 'nada' ? '' : l })} />
        <Lista rotulo="Para que serve" opcoes={USOS} valor={casa.uso === 'vazio' ? 'simples' : casa.uso} parado={parado} aoEscolher={(uso) => mudar({ uso })} />
        <Contador rotulo="Andares" valor={andares} limites={[1, MAIS_ANDARES]} parado={parado} aoMudar={(v) => mudar({ andares: v })} />
      </Secao>
      <QuemMoraNaCasa olhar={olhar} casa={casa} />
      {!parado && (
        <Secao titulo="O telhado">
          <Quadros rotulo="Forma do telhado" pequenos opcoes={TELHADOS_NA_TELA} valor={telhado.forma} aoEscolher={(forma) => mudar({ telhado: { forma } })} />
          {TELHA_QUE_SE_ESCOLHE.has(telhado.material) && <Escolha rotulo="Feito de" opcoes={MATERIAIS.map(([m, nome]) => ({ id: m, nome }))} valor={telhado.material} aoEscolher={(material) => mudar({ telhado: { material } })} />}
          <Cores rotulo="Cor do telhado" opcoes={CORES_DE_TELHADO} valor={telhado.cor} aoEscolher={(cor) => mudar({ telhado: { cor } })} />
          <Toggle label="Virar a cumeeira" checked={telhado.atraves} onChange={(atraves) => mudar({ telhado: { atraves } })} />
        </Secao>
      )}
    </>
  )
}

// ---------------------------------------------------------------- a rua, a praça, a plantação e a planta

function DaRua({ rua }: { readonly rua: Rua }) {
  const { id, chao, largura } = rua
  const pedir = useMaoDoConstrutor((s) => s.pedir)
  const mudar = (partes: Partial<Rua>, juntar?: string): void => fazerNoConstrutor({ tipo: 'mudarRua', id, partes }, { juntar })
  // Duas ruas têm o mesmo chão: a largura mais perto diz qual das duas ela é.
  const tipo = [...RUAS].filter((r) => r.chao === chao).sort((a, b) => Math.abs(a.largura - largura) - Math.abs(b.largura - largura)).at(0)
  const dosLados = (qual: TipoDeLote | 'nada'): void => fazerNoConstrutor({ tipo: 'pintarBeira', onde: { como: 'pincel', linha: rua.p, raio: largura / 2 + DOS_LADOS }, jeito: qual === 'nada' ? null : jeitoDe(qual) })
  return (
    <>
      <Cabeca titulo={rua.nome === undefined || rua.nome === '' ? (tipo?.nome ?? 'Rua') : rua.nome} frase={(rua.da ?? 0) > 0 ? 'Nasceu com o bairro. Se você mexer nela, ela passa a ser sua e fica quando o bairro se refaz.' : 'Puxe os pontos claros para mudar a forma. Dois cliques num ponto tiram ele.'} />
      <Nome rotulo="Nome da rua" valor={rua.nome ?? ''} aoMudar={darNome('ruas', id)} />
      <Secao titulo="O chão">
        <Quadros rotulo="Tipo de rua" pequenos opcoes={RUAS_NA_TELA} valor={tipo?.id ?? null} aoEscolher={(novo) => {
          const r = RUAS.find((v) => v.id === novo)
          if (r !== undefined) mudar({ tipo: r.id, chao: r.chao, largura: r.largura })
        }} />
        <Medida rotulo="Largura" limites={[1.2, 10]} passo={0.2} valor={largura} dizer={emCasas} aoMudar={(v, juntar) => mudar({ largura: v }, juntar)} />
        <Lista rotulo="Feita de" opcoes={CHAOS} valor={chao} aoEscolher={(c) => mudar({ chao: c })} />
        <Toggle label="Reta entre os pontos" checked={rua.reta === true} onChange={(reta) => mudar({ reta })} />
        <Lista rotulo="Quando passa pela água" opcoes={PONTES} valor={rua.travessia} aoEscolher={(travessia) => mudar({ travessia })} />
      </Secao>
      <Secao titulo="O que nasce dos dois lados">
        <Chapas rotulo="O que nasce dos dois lados" opcoes={[...LOTES, 'nada']} valor={null} aoEscolher={dosLados} />
      </Secao>
      <NaVistaDela tabela="ruas" id={id} qual="esta rua" conhecida={rua.conhecida} />
      <Secao titulo="Mexer na rua">
        <div className="lb-ctr-linha">
          <Botao ic="dividir" texto="Dividir" ao={() => pedir({ tipo: 'dividir', id })} />
          <Botao ic="juntar" texto="Juntar com outra" ao={() => pedir({ tipo: 'juntar', id })} />
          <Botao ic="apagar" texto="Apagar um trecho" ao={() => pedir({ tipo: 'trecho', id, de: null })} />
          <Botao ic="apagar" texto="Apagar a rua" perigo ao={apagarOEscolhido} />
        </div>
      </Secao>
    </>
  )
}
/** Quanto a faixa dos lados passa da beira da rua, para pegar os lotes dos dois lados. */
const DOS_LADOS = 6

const MEIOS_NA_TELA = MEIOS_DE_PRACA.map(([id, nome]) => ({ id, nome, img: miniatura(`solta-${id}`) }))
const LAVOURAS_NA_TELA = LAVOURAS.map(([id, nome]) => ({ id, nome, img: miniatura(`lavoura-${id}`) }))
const EM_GRAUS = 180 / Math.PI
function DaArea({ area }: { readonly area: Area }) {
  const { id, tipo } = area
  const praca = tipo === 'praca'
  const mudar = (partes: Partial<Area>, juntar?: string): void => fazerNoConstrutor({ tipo: 'mudarArea', id, partes }, { juntar })
  return (
    <>
      <Cabeca titulo={area.nome === undefined || area.nome === '' ? AREAS[tipo].nome : area.nome} cor={AREAS[tipo].cor} frase="Puxe os pontos claros para mudar a forma." />
      <Nome rotulo={praca ? 'Nome da praça' : 'Nome da plantação'} valor={area.nome ?? ''} aoMudar={darNome('areas', id)} />
      {praca ? (
        <Secao titulo="No meio">
          <Quadros rotulo="No meio da praça" pequenos opcoes={MEIOS_NA_TELA} valor={area.meio ?? null} aoEscolher={(meio) => mudar({ meio })} />
          <Toggle label="Barracas de feira" checked={area.barracas === true} onChange={(barracas) => mudar({ barracas })} />
          <Toggle label="Árvores na praça" checked={area.arvores === true} onChange={(arvores) => mudar({ arvores })} />
        </Secao>
      ) : (
        <Secao titulo="O que se planta">
          <Quadros rotulo="Lavoura" pequenos opcoes={LAVOURAS_NA_TELA} valor={area.lavoura ?? null} aoEscolher={(lavoura) => mudar({ lavoura })} />
          <Medida rotulo="Direção das fileiras" limites={[0, 175]} passo={5} valor={Math.round((((area.giro ?? 0) * EM_GRAUS) % 180) / 5) * 5} dizer={(v) => `${v} graus`} aoMudar={(v, juntar) => mudar({ giro: v / EM_GRAUS }, juntar)} />
          <Toggle label="Cerca em volta" checked={area.cerca === true} onChange={(cerca) => mudar({ cerca })} />
        </Secao>
      )}
      <NaVistaDela tabela="areas" id={id} qual={praca ? 'esta praça' : 'esta plantação'} conhecida={area.conhecida} />
      <CopiarEApagar apagar={praca ? 'Apagar a praça' : 'Apagar a plantação'} />
    </>
  )
}

function DaPlanta({ planta: p }: { readonly planta: Planta }) {
  const { id, grupo, tam } = p
  const solta = grupo === 'solta'
  const [menor, maior] = tamanhosDa(p)
  const mudar = (partes: Partial<Planta>): void => fazerNoConstrutor({ tipo: 'mudarPlanta', id, partes })
  return (
    <>
      <Cabeca titulo={solta ? (SOLTAS.find((s) => s.id === p.qual)?.nome ?? nomeDaPeca(p.peca)) : PLANTAS[grupo].nome.replace(/s$/, '')} frase={solta ? 'Arraste para mover.' : 'Arraste para mover. Para mexer em várias, arraste uma caixa ou use o pincel em Verde.'} />
      <div className="lb-ctr-acoes">
        <Botao ic="mover" texto="Mover" titulo="Clique aqui e depois no lugar novo" ao={() => useMaoDoConstrutor.getState().pedir({ tipo: 'mover' })} />
        <Botao ic="girar" texto="Girar" titulo="Tecla R" ao={() => girarOEscolhido(Math.PI / 4)} />
        <Botao ic="menos" texto="Menor" parado={tam <= menor} ao={() => mudarTamanho(p, tam - PASSO_DO_TAMANHO)} />
        <Botao ic="mais" texto="Maior" parado={tam >= maior} ao={() => mudarTamanho(p, tam + PASSO_DO_TAMANHO)} />
      </div>
      <Secao titulo={solta ? 'O tamanho' : 'O que é'}>
        {!solta && (
          <Quadros rotulo="Tipo de planta" pequenos opcoes={PLANTAS_NA_TELA} valor={grupo} aoEscolher={(novo) => mudar({ grupo: novo, peca: PLANTAS[novo].pecas[Math.abs(id) % PLANTAS[novo].pecas.length], r: PLANTAS[novo].raio * tam })} />
        )}
        <Medida rotulo="Tamanho" limites={[menor, maior]} passo={0.05} valor={tam} dizer={porCento} aoMudar={(v, juntar) => mudarTamanho(p, v, juntar)} />
      </Secao>
      {ehMoinhoDoLugar(id) && (
        <Secao titulo="As pás">
          <JeitoDasPas numero={numeroDoMoinho(id)} aoFazer={(gesto, juntar) => fazerNoConstrutor(gesto, { juntar })} />
        </Secao>
      )}
      <CopiarEApagar />
    </>
  )
}

// ---------------------------------------------------------------- várias

const NOMES: Readonly<Record<Tabela, readonly [um: string, varios: string]>> = { casas: ['casa', 'casas'], plantas: ['planta', 'plantas'], ruas: ['rua', 'ruas'], areas: ['praça ou plantação', 'praças e plantações'], aguas: ['Água', 'águas'], obras: ['Cais', 'cais'], muros: ['Muralha', 'muralhas'], zonas: ['bairro', 'bairros'], npcs: ['pessoa', 'pessoas'] }
function DeVarios({ olhar, itens }: { readonly olhar: Olhar; readonly itens: readonly Escolhido[] }) {
  const conta = new Map<Tabela, number>()
  for (const { tabela } of itens) conta.set(tabela, (conta.get(tabela) ?? 0) + 1)
  const casas = itens.flatMap(({ tabela, id }) => (tabela === 'casas' ? [olhar.exige('casas', id)] : []))
  const trancadas = casas.every((c) => c.trancada)
  const { escolher } = useConstrutorStore.getState()
  const nasCasas = (partes: (casa: Casa) => PartesDaCasa): void => fazerNoConstrutor({ tipo: 'mudarCasas', casas: casas.map((c) => ({ id: c.id, partes: partes(c) })) })
  const so = (tabela: Tabela): void => escolher(itens.filter((s) => s.tabela === tabela))
  return (
    <>
      <Cabeca titulo={`${itens.length} coisas escolhidas`} frase={`${[...conta].map(([qual, n]) => contar(n, ...NOMES[qual]).toLowerCase()).join(', ')}. Arraste qualquer uma para mover todas.`} />
      <div className="lb-ctr-linha">
        <Botao ic="girar" texto="Girar" titulo="Tecla R" ao={() => girarOEscolhido(PASSO_DO_GIRO)} />
        <Botao ic="copiar" texto="Copiar" titulo="Ctrl+D" ao={duplicarOEscolhido} />
        <Botao ic="apagar" texto="Apagar" titulo="Delete" perigo ao={apagarOEscolhido} />
      </div>
      {casas.length > 0 && (
        <Secao titulo="As casas escolhidas">
          <div className="lb-ctr-linha">
            <Botao ic={trancadas ? 'tranca' : 'destranca'} texto={trancadas ? 'Destrancar todas' : 'Trancar todas'} ao={() => fazerNoConstrutor({ tipo: 'trancarCasas', ids: casas.map((c) => c.id), trancada: !trancadas })} />
            <Botao ic="menos" texto="Um andar a menos" parado={trancadas} ao={() => nasCasas((c) => ({ andares: Math.max(1, c.andares - 1) }))} />
            <Botao ic="mais" texto="Um andar a mais" parado={trancadas} ao={() => nasCasas((c) => ({ andares: Math.min(MAIS_ANDARES, c.andares + 1) }))} />
          </div>
          <Cores rotulo="Cor dos telhados" opcoes={CORES_DE_TELHADO} valor={null} parado={trancadas} aoEscolher={(cor) => nasCasas(() => ({ telhado: { cor } }))} />
        </Secao>
      )}
      {conta.size > 1 && (conta.has('casas') || conta.has('plantas')) && (
        <div className="lb-ctr-linha">
          {conta.has('casas') && <Botao texto="Ficar só com as casas" ao={() => so('casas')} />}
          {conta.has('plantas') && <Botao texto="Ficar só com as plantas" ao={() => so('plantas')} />}
        </div>
      )}
    </>
  )
}
