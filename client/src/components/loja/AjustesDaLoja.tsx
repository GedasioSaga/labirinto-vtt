/** OS AJUSTES DO MESTRE, em abas: o lugar, a coisa escolhida, o mundo, as pessoas e as regras. Cada coisa tem um lugar só para mexer nela. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { LOJA_DEFEITO_MAX, LOJA_ESTOQUE_MAX, LOJA_NOME_MAX, mercadoriaDeAgora, precoEmMoedas, precoSemOProprio, semPreco } from '../../lib/loja'
import { FotoDaCoisa } from '../../loja/FotoDaCoisa'
import { Icone } from '../../loja/Icone'
import { nitidezDaTela, type Fotos } from '../../loja/palco/fotos'
import { CENARIOS, LUGARES_DA_LOJA, LUGAR_DE_FABRICA } from '../../regras/loja/cenarios'
import * as M from '../../regras/loja/doMestre'
import { POR_PAGINA, prateleirasDe } from '../../regras/loja/doPino'
import { ESCOLHAS, GRUPOS_DE_ESCOLHAS, regrasDeFabrica, soAsMudadas, type RegrasDaLoja } from '../../regras/loja/escolhas'
import { HUMOR_DE_SEMPRE, JEITOS, JEITOS_DA_LOJA, JEITO_DE_FABRICA, NOTICIAS_DE_FABRICA } from '../../regras/loja/jeitos'
import { NOTICIAS_MAX, NOTICIA_NOME_MAX, NOTICIA_PCT, POR_PAGINA_MAX, POR_PAGINA_MIN, QUEM_NOME_MAX, SENHA_MAX } from '../../regras/loja/leitura'
import { corteDaLoja, precoDaEtiqueta } from '../../regras/loja/precos'
import { NOME_DO_MODELO_MAX } from '../../loja/modelos/modelosSalvos'
import type { LojaAoVivo } from '../../regras/loja/aoVivo'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { ponteDaLoja } from '../../stores/lojaAoVivoStore'
import { useModelosDeLojaStore } from '../../stores/modelosDeLojaStore'
import type { LojaItem } from '../../types/map'
import type { LojaDoMestre, LugarDaLoja, NoticiaDaLoja } from '../../types/mapa/loja'
import { Bloco, Campo, Faixa, Liga, Numero, Preco, Seg, Texto } from './campos'
import { coisaDaLoja, porQue, SO_MOEDAS_INTEIRAS, type Avisar } from './tipos'
import type { GestosDaLoja } from './useGestosDaLoja'

export type AbaDaLoja = 'lugar' | 'coisa' | 'mundo' | 'pessoas' | 'regras'
const ABAS: readonly (readonly [AbaDaLoja, string])[] = [['lugar', 'Lugar'], ['coisa', 'Coisa'], ['mundo', 'Mundo'], ['pessoas', 'Pessoas'], ['regras', 'Regras']]
const [MINI_W, MINI_H] = [144, 68]
const VISTAS_DAS_ESCOLHIDAS = 12
const humorEmTexto = (n: number): string => `${n}, ${n >= 66 ? 'de bom humor' : n >= 40 ? 'tranquila' : n >= 18 ? 'sem paciência' : 'azeda'}`
const emPorcento = (n: number): string => `${n > 0 ? '+' : ''}${n}%`

interface Props extends Pick<GestosDaLoja, 'mudar' | 'mudarRegra'> {
  fotos: Fotos
  loja: LojaDoMestre
  regras: RegrasDaLoja
  aba: AbaDaLoja
  aoTrocarDeAba: (aba: AbaDaLoja) => void
  escolhidas: readonly string[]
  aoTirar: (ids: readonly string[]) => void
  /** Guarda a imagem do computador e devolve a referência; `null` = não deu, e o aviso já saiu. */
  guardarImagem: (arquivo: File) => Promise<string | null>
  aoVivo: LojaAoVivo | undefined
  avisar: Avisar
}

export function AjustesDaLoja(props: Props) {
  const { aba, aoTrocarDeAba } = props
  const Aba = { lugar: AbaLugar, coisa: AbaCoisa, mundo: AbaMundo, pessoas: AbaPessoas, regras: AbaRegras }[aba]
  return (
    <aside className="coluna coluna--lado" aria-label="Ajustes da loja">
      <div className="abas" role="tablist">
        {ABAS.map(([id, nome]) => (
          <button key={id} type="button" role="tab" className="aba" aria-selected={id === aba} onClick={() => aoTrocarDeAba(id)}>
            {nome}
          </button>
        ))}
      </div>
      <div className="rola lado__corpo">
        <Aba {...props} />
      </div>
    </aside>
  )
}

function Miniatura({ fotos, lugar }: { fotos: Fotos; lugar: LugarDaLoja }) {
  const quadro = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (quadro.current !== null) fotos.pintura(quadro.current, { faz: 'miniatura', lugar, w: MINI_W, h: MINI_H, e: nitidezDaTela() }, MINI_W, MINI_H)
  }, [fotos, lugar])
  return <canvas ref={quadro} className="lugar__mini" aria-hidden="true" />
}

function DeArquivo({ rotulo, guardarImagem, aoUsar }: Pick<Props, 'guardarImagem'> & { rotulo: string; aoUsar: (referencia: string) => void }) {
  const campo = useRef<HTMLInputElement>(null)
  const usar = async (arquivo: File | undefined): Promise<void> => {
    const referencia = arquivo === undefined ? null : await guardarImagem(arquivo)
    if (referencia !== null) aoUsar(referencia)
  }
  return (
    <>
      <input ref={campo} type="file" accept="image/*" hidden onChange={(e) => {
        const [arquivo] = e.target.files ?? []
        e.target.value = ''
        void usar(arquivo)
      }} />
      <button type="button" className="gr-bt" onClick={() => campo.current?.click()}><Icone nome="subir" />{rotulo}</button>
    </>
  )
}

function AbaLugar({ fotos, loja, mudar, guardarImagem, avisar }: Props) {
  const { vitrine } = loja
  const { quem } = vitrine
  const jeito = vitrine.jeito ?? JEITO_DE_FABRICA
  const muda = (x: Parameters<typeof M.mudarVitrine>[1], passo?: string): void => mudar((l) => M.mudarVitrine(l, x), passo)
  const mudaQuem = (x: { nome?: string; imagem?: string }): void => {
    const novo = { ...quem, ...x }
    const limpo = { ...(novo.nome?.trim() ? { nome: novo.nome.trim() } : {}), ...(novo.imagem ? { imagem: novo.imagem } : {}) }
    muda({ quem: Object.keys(limpo).length === 0 ? undefined : limpo })
  }
  return (
    <>
      <div className="lugares" role="group" aria-label="Cenário">
        {LUGARES_DA_LOJA.map((lugar) => (
          <button key={lugar} type="button" className="lugar" aria-pressed={lugar === (vitrine.cenario ?? LUGAR_DE_FABRICA)} onClick={() => muda({ cenario: lugar === LUGAR_DE_FABRICA ? undefined : lugar })}>
            <Miniatura fotos={fotos} lugar={lugar} />
            <span>{CENARIOS[lugar].nome}</span>
          </button>
        ))}
      </div>
      <div className="duas">
        <DeArquivo rotulo="Minha imagem no fundo" guardarImagem={guardarImagem} aoUsar={(fundo) => muda({ fundo })} />
        {vitrine.fundo !== undefined && <button type="button" className="gr-bt" onClick={() => muda({ fundo: undefined })}>Tirar a imagem</button>}
      </div>
      <Bloco>
        <Texto rotulo="Nome da loja" valor={loja.nome} dica="Pode ficar sem nome" aoMudar={(nome) => mudar((l) => ({ ...l, nome }))} />
        <div className="quem">
          <div className="quem__imagem" title="Arraste para cá uma imagem do Acervo, ou solte um arquivo">
            {quem?.imagem === undefined ? <span>solte uma imagem</span> : <FotoDeQuem fotos={fotos} nome={quem.nome ?? ''} imagem={quem.imagem} />}
          </div>
          <div className="quem__campos">
            <Texto rotulo="Quem vende" valor={quem?.nome ?? ''} max={QUEM_NOME_MAX} dica="Só se quiser" aoMudar={(nome) => mudaQuem({ nome })} />
            {quem?.imagem !== undefined && <button type="button" className="bloco__mais" onClick={() => mudaQuem({ imagem: '' })}>Tirar a imagem</button>}
          </div>
        </div>
        <p className="gr-nota">Aparecem na placa da loja. A imagem é sua: o token ou o retrato de quem já existe na campanha.</p>
      </Bloco>
      <Bloco nome="Como esta loja negocia">
        <Seg nome="Como esta loja negocia" quebra opcoes={JEITOS_DA_LOJA.map((id) => ({ id, texto: JEITOS[id].nome }))} valor={jeito} aoMudar={(novo) => muda({ jeito: novo })} />
        <p className="gr-nota">{JEITOS[jeito].nota}</p>
        <Faixa rotulo="Humor com que ela amanhece" valor={vitrine.humor ?? HUMOR_DE_SEMPRE} min={0} max={100} dizer={humorEmTexto} aoMudar={(humor) => muda({ humor }, 'humor')} />
      </Bloco>
      <Bloco nome="Vitrine">
        <Faixa rotulo="Coisas por página" valor={vitrine.porPagina ?? POR_PAGINA} min={POR_PAGINA_MIN} max={POR_PAGINA_MAX} passo={2} aoMudar={(porPagina) => muda({ porPagina }, 'porPagina')} />
        <button type="button" className="gr-bt gr-bt--sair" disabled={loja.itens.length === 0} onClick={() => {
          mudar((l) => ({ ...l, itens: [] }))
          avisar('Vitrine vazia. O Desfazer traz de volta.')
        }}>Esvaziar</button>
      </Bloco>
      <Modelos loja={loja} mudar={mudar} avisar={avisar} />
    </>
  )
}

function FotoDeQuem({ fotos, nome, imagem }: { fotos: Fotos; nome: string; imagem: string }) {
  const coisa = useMemo(() => ({ nome, desenho: 'curiosidade' as const, imagem }), [nome, imagem]) // as const: o nome do desenho é um dos do pintor, não um texto qualquer
  return <FotoDaCoisa fotos={fotos} coisa={coisa} lado={62} />
}

function Modelos({ loja, mudar, avisar }: Pick<Props, 'loja' | 'mudar' | 'avisar'>) {
  const { modelos, aviso, podeGravar, guardar, apagar } = useModelosDeLojaStore()
  const [nome, setNome] = useState('')
  const guardarEsta = async (): Promise<void> => {
    try {
      const novo = await guardar(nome, { ...loja, itens: loja.itens.filter((item) => item.nome.trim() !== '') })
      if (novo === null) return avisar(nome.trim() === '' ? 'Dê um nome ao modelo.' : 'Você já tem 20 lojas guardadas. Apague uma para guardar outra.', true)
      setNome('')
      avisar(`Loja guardada: ${novo.nome}.`)
    } catch (erro) {
      avisar(porQue(erro), true)
    }
  }
  return (
    <Bloco nome="Guardar e usar em outra cena">
      {aviso !== null && <p className="gr-nota gr-nota--forte">{aviso}</p>}
      <form className="junto junto--largo" onSubmit={(e) => {
        e.preventDefault()
        void guardarEsta()
      }}>
        <input className="gr-texto" maxLength={NOME_DO_MODELO_MAX} placeholder="Nome do modelo" aria-label="Nome do modelo" value={nome} onChange={(e) => setNome(e.target.value)} />
        <button type="submit" className="gr-bt" disabled={!podeGravar}><Icone nome="modelo" />Guardar</button>
      </form>
      {modelos.map((modelo) => (
        <div key={modelo.id} className="modelo">
          <span>
            <b>{modelo.nome}</b>
            <small>{CENARIOS[modelo.loja.vitrine.cenario ?? LUGAR_DE_FABRICA].nome}, {modelo.loja.itens.length} coisas</small>
          </span>
          <button type="button" className="gr-bt gr-bt--mini" onClick={() => {
            // O nome é o do ponto, e só vem do modelo quando este ainda não tem um.
            mudar((l) => ({ nome: l.nome || modelo.loja.nome, itens: modelo.loja.itens.map((item) => ({ ...item, id: `item_${crypto.randomUUID()}` })), vitrine: modelo.loja.vitrine }))
            avisar(`${modelo.nome} montada aqui.`)
          }}>Usar aqui</button>
          <button type="button" className="gr-bt gr-bt--mini gr-bt--so-ic" aria-label={`Apagar o modelo ${modelo.nome}`} disabled={!podeGravar} onClick={() => apagar(modelo.id).catch((erro: unknown) => avisar(porQue(erro), true))}><Icone nome="lixo" /></button>
        </div>
      ))}
    </Bloco>
  )
}

function AbaCoisa(props: Props) {
  const { loja, escolhidas } = props
  const itens = loja.itens.filter((item) => escolhidas.includes(item.id))
  if (itens.length === 0) return <p className="gr-nota">Clique numa coisa da vitrine para mexer nela. O preço e o nome também mudam na própria plaqueta: Enter pula para a próxima.</p>
  return itens.length === 1 ? <UmaCoisa key={itens[0].id} {...props} item={itens[0]} /> : <VariasCoisas {...props} itens={itens} />
}

const EXPOR = [{ id: 'sozinho', texto: 'Sozinha' }, { id: 'pe', texto: 'Em pé' }, { id: 'moldura', texto: 'Na moldura' }] as const // as const: os ids são as três opções, não textos quaisquer

/** O preço que ela lê hoje, com as notícias e a falta na conta, e até onde a pechincha o leva. O segundo número só o mestre vê. */
function precoDeHoje(item: LojaItem, preco: number, regras: RegrasDaLoja, { vitrine }: LojaDoMestre): string {
  const mundo = { regras, loja: { noticias: vitrine.noticias ?? [], jeito: vitrine.jeito ?? JEITO_DE_FABRICA } }
  const hoje = precoDaEtiqueta(mundo, { preco, qtd: item.estoque ?? Number.POSITIVE_INFINITY, comum: item.comum ?? item.estoque ?? 1, novidade: item.novidade === true, coisa: { tipo: mercadoriaDeAgora(item).acervo?.categoria ?? '' } })
  const etiqueta = hoje === preco ? '' : `Hoje a etiqueta mostra ${hoje}. `
  return hoje === 0 || !regras.pechincha.liga ? etiqueta.trim() : `${etiqueta}Na pechincha, a loja desce até ${Math.max(1, Math.ceil(hoje * (1 - corteDaLoja(mundo))))}.`
}

function UmaCoisa({ fotos, item, loja, regras, mudar, aoTirar, avisar }: Props & { item: LojaItem }) {
  const muda = (x: M.MudancaNaCoisa): void => mudar((l) => M.mudarMercadorias(l, [item.id], x))
  const coisa = useMemo(() => coisaDaLoja(item), [item])
  const doAcervo = item.acervo !== undefined
  const falta = semPreco(item)
  const preco = falta ? null : precoEmMoedas(item)
  const hoje = preco === null ? '' : precoDeHoje(item, preco, regras, loja)
  return (
    <>
      <div className="coisa-aberta"><FotoDaCoisa fotos={fotos} coisa={coisa} lado={190} modo="livre" jeito={item.expor} /></div>
      <Texto rotulo="Nome da coisa" valor={item.nome} max={LOJA_NOME_MAX} aoMudar={(nome) => muda({ nome })} />
      <div className="duas duas--campos">
        <Preco rotulo="Preço" valor={item.preco} dica={falta ? 'Sem preço' : doAcervo ? `${precoSemOProprio(item)} (Acervo)` : '0'} aoMudar={(texto) => {
          const novo = M.precoEscrito(texto)
          if (novo === undefined) avisar(SO_MOEDAS_INTEIRAS, true)
          else if (novo !== item.preco) muda({ preco: novo })
        }} />
        {item.estoque !== undefined && <Numero rotulo="Quantas há" valor={String(item.estoque)} max={LOJA_ESTOQUE_MAX} aoMudar={(texto) => texto !== '' && muda({ estoque: Number(texto) })} />}
      </div>
      {hoje !== '' && <p className="gr-nota">{hoje}</p>}
      {falta && <p className="gr-nota gr-nota--forte">Sem preço, os jogadores não veem esta coisa. Escreva um número; para dar de graça, 0.</p>}
      {!falta && preco === null && <p className="gr-nota gr-nota--forte">Este preço está em texto. Escreva um número: até lá ela não sai à venda.</p>}
      <Liga rotulo="Não acaba" nota="Sem contar quantas restam." ligado={item.estoque === undefined} aoMudar={(semFim) => muda({ estoque: semFim ? null : 1 })} />
      <Liga rotulo="Em destaque" nota="Maior, no meio da vitrine. Até três por página." ligado={item.destaque === true} aoMudar={(destaque) => muda({ destaque })} />
      <Liga rotulo="Escondida, debaixo do balcão" nota={regras.balcao.liga ? 'Só aparece para quem disser a senha.' : 'Ninguém vê. Com “Debaixo do balcão” ligado, aparece para quem disser a senha.'} ligado={item.escondida === true} aoMudar={(escondida) => muda({ escondida })} />
      <Liga rotulo="Novidade" nota="Uma por vez, com desconto." ligado={item.novidade === true && regras.novidade.liga} aoMudar={(novidade) => muda({ novidade })} />
      <div className="gr-campo">
        <span className="gr-campo__rot">Como aparece</span>
        <Seg nome="Como aparece" opcoes={EXPOR} valor={item.expor ?? 'sozinho'} aoMudar={(expor) => muda({ expor: expor === 'sozinho' ? null : expor })} />
      </div>
      <Texto rotulo="Defeito que ela pode achar" valor={item.defeito ?? ''} max={LOJA_DEFEITO_MAX} dica="Vira argumento na pechincha" aoMudar={(defeito) => muda({ defeito })} />
      {doAcervo && <p className="gr-nota">A imagem, a categoria e a descrição são as do Acervo.</p>}
      <button type="button" className="gr-bt gr-bt--sair" onClick={() => aoTirar([item.id])}><Icone nome="lixo" />Tirar da loja</button>
    </>
  )
}

function VariasCoisas({ fotos, itens, loja, mudar, aoTirar }: Props & { itens: readonly LojaItem[] }) {
  const ids = itens.map((item) => item.id)
  const todas = (x: M.MudancaNaCoisa) => () => mudar((l) => M.mudarMercadorias(l, ids, x))
  return (
    <>
      <div className="coisa-aberta coisa-aberta--varias">{itens.slice(0, VISTAS_DAS_ESCOLHIDAS).map((item) => <MiniDaLoja key={item.id} fotos={fotos} item={item} />)}</div>
      <h3 className="bloco__nome">{ids.length} coisas escolhidas</h3>
      <p className="gr-nota">Arraste uma delas e todas vão junto. O preço das escolhidas muda na barra embaixo da loja.</p>
      <Campo rotulo="Passar para a prateleira">
        <select className="gr-texto" value="" onChange={(e) => mudar((l) => M.moverMercadorias(l, ids, { prateleira: e.target.value }))}>
          <option value="">Escolha</option>
          {prateleirasDe(loja).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
      </Campo>
      <div className="duas">
        <button type="button" className="gr-bt" onClick={todas({ escondida: true })}>Esconder todas</button>
        <button type="button" className="gr-bt" onClick={todas({ escondida: false })}>Mostrar todas</button>
        <button type="button" className="gr-bt" onClick={todas({ expor: 'moldura' })}>Todas na moldura</button>
        <button type="button" className="gr-bt" onClick={todas({ expor: null })}>Como a loja quiser</button>
        <button type="button" className="gr-bt" onClick={todas({ estoque: null })}>Não acabam</button>
      </div>
      <button type="button" className="gr-bt gr-bt--sair" onClick={() => aoTirar(ids)}><Icone nome="lixo" />Tirar as {ids.length} da loja</button>
    </>
  )
}
function MiniDaLoja({ fotos, item }: { fotos: Fotos; item: LojaItem }) {
  const coisa = useMemo(() => coisaDaLoja(item), [item])
  return <FotoDaCoisa fotos={fotos} coisa={coisa} lado={56} />
}

function AbaMundo({ loja, regras, mudar, mudarRegra }: Props) {
  const noticias = loja.vitrine.noticias ?? NOTICIAS_DE_FABRICA
  const categorias = useAcervoDeItensStore((s) => s.categorias)
  const muda = (novas: NoticiaDaLoja[], passo?: string): void => mudar((l) => M.mudarVitrine(l, { noticias: novas }), passo)
  const uma = (id: string, x: Partial<NoticiaDaLoja>, passo?: string): void => muda(noticias.map((n) => (n.id === id ? { ...n, ...x } : n)), passo)
  const ligar = (id: string, liga: boolean): void => {
    muda(noticias.map(({ ligada, ...n }) => ((n.id === id ? liga : ligada === true) ? { ...n, ligada: true } : n)))
    // Uma notícia ligada com a regra desligada não faria nada.
    if (liga && !regras.eventos.liga) mudarRegra('eventos', { liga: true })
  }
  return (
    <>
      <Bloco nome="Notícias que mexem no preço">
        {noticias.map((n) => (
          <div key={n.id} className="noticia">
            <Liga rotulo={n.nome} ligado={n.ligada === true && regras.eventos.liga} aoMudar={(liga) => ligar(n.id, liga)} />
            <Faixa rotulo={n.categoria} valor={n.pct} min={NOTICIA_PCT[0]} max={NOTICIA_PCT[1]} passo={5} dizer={emPorcento} aoMudar={(pct) => uma(n.id, { pct }, `noticia:${n.id}`)} />
            <details>
              <summary className="bloco__mais">Mudar esta notícia</summary>
              <Texto rotulo="O que aconteceu" valor={n.nome} max={NOTICIA_NOME_MAX} aoMudar={(nome) => nome.trim() !== '' && uma(n.id, { nome: nome.trim() })} />
              <Campo rotulo="Em que categoria">
                <select className="gr-texto" value={n.categoria} onChange={(e) => uma(n.id, { categoria: e.target.value })}>
                  {[...new Set([n.categoria, ...categorias])].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Campo>
              <button type="button" className="gr-bt gr-bt--mini gr-bt--sair" onClick={() => muda(noticias.filter((x) => x.id !== n.id))}><Icone nome="lixo" />Tirar</button>
            </details>
          </div>
        ))}
        <button type="button" className="gr-bt" disabled={noticias.length >= NOTICIAS_MAX} onClick={() => muda([...noticias, { id: `n${crypto.randomUUID().slice(0, 8)}`, nome: 'Notícia nova', categoria: categorias[0] ?? 'Arma', pct: 20 }])}><Icone nome="mais" />Outra notícia</button>
      </Bloco>
      <Bloco nome="Debaixo do balcão">
        <Texto rotulo="Senha" valor={loja.vitrine.senha ?? ''} max={SENHA_MAX} aoMudar={(senha) => mudar((l) => M.mudarVitrine(l, { senha: senha.trim() || undefined }))} />
        <p className="gr-nota">{regras.balcao.liga ? 'Quem disser a senha no caderno da loja vê o que está escondido.' : 'A senha só vale com “Debaixo do balcão” ligado, em Regras.'}</p>
      </Bloco>
    </>
  )
}

function AbaPessoas({ aoVivo, avisar }: Props) {
  if (aoVivo === undefined || aoVivo.pessoas.length === 0) return <p className="gr-nota">Ninguém na loja agora. A bolsa e a mochila de cada uma são as da ficha.</p>
  const { humor, pessoas } = aoVivo
  const [primeira] = pessoas
  return (
    <>
      <Faixa rotulo="Humor da loja agora" valor={Math.round(humor)} min={0} max={100} dizer={humorEmTexto} aoMudar={(valor) => ponteDaLoja()?.responderNaLoja(primeira.playerId, { t: 'humor', valor })} />
      {pessoas.map(({ playerId, nome, bolsa, brigou }) => (
        <Bloco key={playerId} nome={nome}>
          <p className="gr-nota">Tem {bolsa} moedas na bolsa. {brigou ? 'A loja não negocia alguma coisa com ela hoje.' : 'Está em paz com a loja.'}</p>
          <button type="button" className="gr-bt" disabled={!brigou} onClick={() => {
            const erro = ponteDaLoja()?.responderNaLoja(playerId, { t: 'esquecerABriga' }) ?? null
            avisar(erro ?? `A loja volta a negociar com ${nome}.`, erro !== null)
          }}>Esquecer a briga de hoje</button>
        </Bloco>
      ))}
    </>
  )
}

function AbaRegras({ regras, mudarRegra, mudar }: Props) {
  const deFabrica = soAsMudadas(regras) === undefined
  return (
    <>
      <p className="gr-nota">De fábrica só vem ligado o simples. Ligue o que quiser e mude o valor.</p>
      <button type="button" className="gr-bt" disabled={deFabrica} onClick={() => {
        const fabrica = regrasDeFabrica()
        mudar((l) => M.mudarVitrine(l, { regras: undefined }), 'fabrica')
        // Estas duas a loja da cidade guarda na casa dela.
        mudarRegra('vender', fabrica.vender, 'fabrica')
        mudarRegra('esperaVoce', fabrica.esperaVoce, 'fabrica')
      }}>Voltar ao de fábrica</button>
      {GRUPOS_DE_ESCOLHAS.map((grupo) => (
        <Bloco key={grupo} nome={grupo}>
          {ESCOLHAS.filter((e) => e.grupo === grupo).map(({ chave, nome, nota, valor }) => (
            <div key={chave} className="escolha">
              <Liga rotulo={nome} nota={nota} ligado={regras[chave].liga} aoMudar={(liga) => mudarRegra(chave, { liga, ...(valor === undefined ? {} : { valor: regras[chave].valor || valor.fabrica }) })} />
              {valor !== undefined && regras[chave].liga && <Faixa rotulo={valor.nome} valor={regras[chave].valor} min={valor.min} max={valor.max} passo={valor.passo} dizer={(n) => `${n}${valor.sufixo}`} aoMudar={(n) => mudarRegra(chave, { liga: true, valor: n }, chave)} />}
            </div>
          ))}
        </Bloco>
      ))}
    </>
  )
}
