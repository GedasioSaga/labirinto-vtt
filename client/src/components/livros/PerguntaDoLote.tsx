import { memo, useCallback, useId, useMemo, useState, type KeyboardEvent, type RefObject } from 'react'
import { moldeDoTexto, pedacosDoTexto, type CartaDoLote, type GrupoDaSaude } from '../../lib/livros/gruposDaSaude'
import { opcoesDoGrupo, podeGravar, respostaNaCarta, respostaPadrao, type IdDaOpcao, type RespostaDoLote, type ResultadoNaCarta } from '../../lib/livros/respostasDaSaude'
import { CAMPO_DO_CARTAO, ROTULO_DO_CAMPO } from '../../lib/livros/saude'
import type { Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { useMundoDoLivroStore } from '../../stores/mundoDoLivroStore'
import { formatarNumero, Retrato } from './comum'
import { IconeDoMundo } from './icones'
import { outrosCampos, Releitura } from './saudeComum'

/**
 * UMA PERGUNTA do "Corrigir em lote": o texto que a batalha não lê, "o que isto
 * quer dizer?" com as respostas (a recomendada já marcada) e, ao lado, como
 * CADA carta fica, relida pelo app. Uma carta ou uma ficha inteira sai do grupo
 * na caixa dela. Nada se grava aqui: quem grava é `CorrigirEmLote`.
 */

/** Quantas cartas a prévia desenha por vez (o botão de aplicar conta todas). */
const PASSO_DA_PREVIA = 30
const OUTROS_JEITOS_MAX = 3
const NOMES_MAX = 4

const nomeDaCarta = (carta: CartaDoLote): string => (carta.nomeDoCartao.trim().length > 0 ? carta.nomeDoCartao : 'a técnica')
export const contarCartas = (n: number): string => `${formatarNumero(n)} ${n === 1 ? 'carta' : 'cartas'}`
export const contarFichas = (n: number): string => `${formatarNumero(n)} ${n === 1 ? 'ficha' : 'fichas'}`

/** "Bruno, Bia, Caio, Duda e mais 3". */
function nomesDasFichas(cartas: readonly CartaDoLote[]): string {
  const nomes = [...new Map(cartas.map((carta) => [carta.personagemId, carta.personagem.nome])).values()]
  return nomes.length <= NOMES_MAX ? nomes.join(', ') : `${nomes.slice(0, NOMES_MAX).join(', ')} e mais ${nomes.length - NOMES_MAX}`
}

/** Os jeitos de escrever do grupo além do que a pergunta mostra. O que só muda o número ou o atributo ("Gasta 12 de SP", "Gasta 14 de SP") é o mesmo jeito. */
function outrosJeitosDe(grupo: GrupoDaSaude, sistema: SistemaDeRpg): string[] {
  const porJeito = new Map<string, string>()
  for (const { texto } of grupo.escritos) {
    const jeito = pedacosDoTexto(texto, grupo.campo, sistema)
      .reduceRight((frase, { vaga, inicio, fim }) => (vaga === undefined ? frase : `${frase.slice(0, inicio)}#${frase.slice(fim)}`), texto)
      .toLowerCase()
    if (!porJeito.has(jeito)) porJeito.set(jeito, texto)
  }
  return [...porJeito.values()].slice(1)
}

const temAviso = (resultado: ResultadoNaCarta | null): boolean => resultado !== null && 'aviso' in resultado && resultado.aviso !== undefined

/** Uma carta na prévia: como fica (`null` = ainda sem resposta escolhida) e se entra no Aplicar. */
interface LinhaDaPrevia {
  carta: CartaDoLote
  resultado: ResultadoNaCarta | null
  /** Sem jeito com esta resposta: não dá para marcar. */
  travada: boolean
  marcada: boolean
}

interface CartaNaPreviaProps extends LinhaDaPrevia {
  /** A única carta da ficha no grupo: o nome da ficha entra na linha dela, com uma caixa só para as duas. */
  comFicha: boolean
  sistema: SistemaDeRpg
  parada: boolean
  onMarcar: (marca: string, sim: boolean) => void
}

const CartaNaPrevia = memo(function CartaNaPrevia({ carta, resultado, travada, marcada, comFicha, sistema, parada, onMarcar }: CartaNaPreviaProps) {
  const campoId = CAMPO_DO_CARTAO[carta.campo]
  const idDoAviso = useId()
  const semJeito = resultado !== null && 'semJeito' in resultado ? resultado.semJeito : null
  const mudanca = resultado !== null && 'sugestao' in resultado ? resultado : null
  const fica = mudanca?.sugestao.campos[campoId]
  const junto = mudanca === null ? [] : outrosCampos(mudanca.sugestao.campos, campoId, sistema)
  return (
    <li className={comFicha ? 'mu-lote__carta mu-lote__carta--sozinha' : 'mu-lote__carta'} data-fora={marcada ? undefined : ''}>
      <div className="mu-lote__carta-cab">
        <label className="mu-lote__marca">
          <input type="checkbox" checked={marcada} disabled={travada || parada} aria-describedby={semJeito !== null || mudanca?.aviso !== undefined ? idDoAviso : undefined} onChange={(evento) => onMarcar(carta.marca, evento.target.checked)} />
          {comFicha && <Retrato imagem={carta.personagem.retrato} nome={carta.personagem.nome} tamanho="p" />}
          <span>
            {comFicha && <b>{carta.personagem.nome}</b>}
            {nomeDaCarta(carta)}
            {carta.forma !== undefined && <small> na forma {carta.forma}</small>}
          </span>
        </label>
        <button type="button" className="mu-bt mu-bt--p mu-bt--fantasma" onClick={() => useMundoDoLivroStore.getState().abrirFicha(carta.personagemId, false, carta.cartaoId)}>
          Ver na ficha
        </button>
      </div>
      <p className="mu-lote__linha">
        Está escrito <q>{carta.texto}</q>
      </p>
      {fica !== undefined && fica !== '' && (
        <p className="mu-lote__linha">
          Fica <q>{fica}</q>
        </p>
      )}
      {mudanca !== null && (
        <p className="mu-lote__leitura">
          <Releitura campo={carta.campo} leitura={mudanca.leitura} />
        </p>
      )}
      {junto.length > 0 && <p className="mu-lote__leitura">Também muda: {junto.join(', ')}.</p>}
      {mudanca?.aviso !== undefined && (
        <p className="mu-lote__aviso" id={idDoAviso}>
          <IconeDoMundo nome="alerta" />
          <span>{mudanca.aviso} Marque só se é isso mesmo.</span>
        </p>
      )}
      {semJeito !== null && (
        <p className="mu-lote__aviso" id={idDoAviso}>
          <IconeDoMundo nome="alerta" />
          <span>{semJeito}</span>
        </p>
      )}
    </li>
  )
})

/** A caixa da ficha: marca ou tira todas as cartas dela; com só uma parte marcada, mostra o traço. */
function CaixaDaFicha({ ficha, linhas, parada, onMarcar }: { ficha: Personagem; linhas: readonly LinhaDaPrevia[]; parada: boolean; onMarcar: (marcas: readonly string[], sim: boolean) => void }) {
  const livres = linhas.filter((linha) => !linha.travada)
  const marcadas = livres.filter((linha) => linha.marcada).length
  const todas = livres.length > 0 && marcadas === livres.length
  return (
    <label className="mu-lote__marca mu-lote__marca--ficha">
      <input
        type="checkbox"
        checked={todas}
        disabled={livres.length === 0 || parada}
        ref={(caixa) => {
          if (caixa !== null) caixa.indeterminate = marcadas > 0 && !todas
        }}
        onChange={() => onMarcar(livres.map((linha) => linha.carta.marca), !todas)}
      />
      <Retrato imagem={ficha.retrato} nome={ficha.nome} tamanho="p" />
      <b>{ficha.nome}</b>
      <small>{contarCartas(linhas.length)}</small>
    </label>
  )
}

export interface PerguntaDoLoteProps {
  grupo: GrupoDaSaude
  sistema: SistemaDeRpg
  numero: number
  total: number
  /** Gravando: tudo travado até o disco responder. */
  parada: boolean
  tituloRef: RefObject<HTMLHeadingElement | null>
  /** Grava a resposta nas `cartas`; as `fora` ficam para depois. */
  onAplicar: (cartas: readonly CartaDoLote[], fora: readonly CartaDoLote[], resposta: RespostaDoLote) => void
  onPular: (cartas: readonly CartaDoLote[]) => void
  onParar: () => void
}

export function PerguntaDoLote({ grupo, sistema, numero, total, parada, tituloRef, onAplicar, onPular, onParar }: PerguntaDoLoteProps) {
  const idBase = useId()
  const opcoes = useMemo(() => opcoesDoGrupo(grupo, sistema), [grupo, sistema])
  const [escolhida, setEscolhida] = useState<IdDaOpcao | null>(() => opcoes.find((opcao) => opcao.recomendada)?.id ?? null)
  const [oMesmo, setOMesmo] = useState(false)
  const [valor, setValor] = useState(() => moldeDoTexto(grupo.modelo.texto, grupo.campo, sistema).vagas.find((vaga) => vaga.tipo === 'numero')?.texto ?? '1')
  const [novo, setNovo] = useState(() => grupo.modelo.texto.trim())
  const [guardarFrase, setGuardarFrase] = useState(true)
  /** Só o que o mestre mexeu; o resto segue o que a resposta permite. */
  const [mexidas, setMexidas] = useState<Readonly<Record<string, boolean>>>({})
  const [mostrar, setMostrar] = useState(PASSO_DA_PREVIA)

  const opcao = opcoes.find((candidata) => candidata.id === escolhida) ?? null
  const comValor = opcao !== null && opcao.pedeNumero && oMesmo
  const valorRuim = comValor && !/^[1-9][0-9]{0,4}$/.test(valor.trim())
  const resposta = useMemo<RespostaDoLote | null>(
    () => (opcao === null || valorRuim ? null : { ...respostaPadrao(grupo, opcao.id), valor: comValor ? Number(valor) : null, novo, guardarFrase }),
    [grupo, opcao, valorRuim, comValor, valor, novo, guardarFrase],
  )
  const resultados = useMemo(() => new Map<string, ResultadoNaCarta>(resposta === null ? [] : grupo.cartas.map((carta) => [carta.marca, respostaNaCarta(resposta, carta, sistema)])), [grupo, resposta, sistema])

  const linhas = grupo.cartas.map((carta): LinhaDaPrevia => {
    const resultado = resultados.get(carta.marca) ?? null
    const travada = resultado !== null && !podeGravar(resultado)
    return { carta, resultado, travada, marcada: !travada && (mexidas[carta.marca] ?? !temAviso(resultado)) }
  })
  const entram = resposta === null ? [] : linhas.filter((linha) => linha.marcada).map((linha) => linha.carta)
  const temSobra = linhas.some(({ resultado }) => resultado !== null && 'sobra' in resultado && resultado.sobra)

  const porFicha = new Map<string, LinhaDaPrevia[]>()
  for (const linha of linhas) porFicha.set(linha.carta.personagemId, [...(porFicha.get(linha.carta.personagemId) ?? []), linha])

  const marcar = useCallback((marcas: readonly string[], sim: boolean) => setMexidas((atuais) => ({ ...atuais, ...Object.fromEntries(marcas.map((marca) => [marca, sim])) })), [])
  const marcarUma = useCallback((marca: string, sim: boolean) => marcar([marca], sim), [marcar])
  const escolher = (id: IdDaOpcao) => {
    setEscolhida(id)
    // A ficha tirada continua fora; a carta com aviso, marcada numa resposta, é decidida de novo na outra.
    setMexidas((atuais) => Object.fromEntries(Object.entries(atuais).filter(([, sim]) => !sim)))
  }

  const aplicar = () => {
    if (parada || resposta === null || entram.length === 0) return
    const dentro = new Set(entram.map((carta) => carta.marca))
    onAplicar(
      entram,
      grupo.cartas.filter((carta) => !dentro.has(carta.marca)),
      resposta,
    )
  }

  /** Enter aplica de qualquer lugar da pergunta, menos em cima de um botão (aí é do botão). Tecla presa não emenda na pergunta seguinte. */
  const aoTeclar = (evento: KeyboardEvent<HTMLElement>) => {
    if (evento.key !== 'Enter' || evento.defaultPrevented || (evento.target instanceof HTMLElement && evento.target.closest('button') !== null)) return
    evento.preventDefault()
    if (!evento.repeat) aplicar()
  }

  const outrosJeitos = useMemo(() => outrosJeitosDe(grupo, sistema), [grupo, sistema])
  let restam = mostrar

  return (
    <section className="mu-cartao mu-lote__pergunta" aria-labelledby={`${idBase}-tit`} aria-busy={parada} onKeyDown={aoTeclar}>
      <header className="mu-lote__cab">
        <h3 className="mu-lote__passo" id={`${idBase}-tit`} ref={tituloRef} tabIndex={-1}>
          Pergunta {formatarNumero(numero)} de {formatarNumero(total)} · {ROTULO_DO_CAMPO[grupo.campo]}
        </h3>
        <button type="button" className="mu-bt mu-bt--p mu-bt--fantasma" disabled={parada} onClick={onParar}>
          Parar por aqui
        </button>
      </header>
      <p className="mu-lote__escrito">
        <q>{grupo.modelo.texto.trim()}</q>
      </p>
      {outrosJeitos.length > 0 && (
        <p className="mu-lote__outros">
          Também escrito assim:{' '}
          {outrosJeitos.slice(0, OUTROS_JEITOS_MAX).map((texto, i) => (
            <span key={texto}>
              {i > 0 && ', '}
              <q>{texto}</q>
            </span>
          ))}
          {outrosJeitos.length > OUTROS_JEITOS_MAX && ` e mais ${formatarNumero(outrosJeitos.length - OUTROS_JEITOS_MAX)}`}
        </p>
      )}
      <p className="mu-lote__outros">{grupo.modelo.leitura.motivo}</p>
      <p className="mu-lote__quantas">
        <b>
          {contarCartas(grupo.cartas.length)} em {contarFichas(grupo.fichas)}
        </b>
        : {nomesDasFichas(grupo.cartas)}
      </p>

      <div className="mu-lote__meio">
        <div className="mu-lote__lado">
          <fieldset className="mu-lote__opcoes" disabled={parada}>
            <legend>O que isto quer dizer?</legend>
            {opcoes.map((candidata) => (
              <div key={candidata.id} className="mu-lote__opcao" data-escolhida={candidata.id === escolhida ? '' : undefined}>
                <label className="mu-lote__escolha">
                  <input type="radio" name={`${idBase}-opcao`} checked={candidata.id === escolhida} onChange={() => escolher(candidata.id)} />
                  <span>
                    {candidata.rotulo}
                    {candidata.recomendada && <em className="mu-lote__recomendada">Recomendado</em>}
                    {candidata.recomendada && candidata.porque !== undefined && <small>{candidata.porque}</small>}
                  </span>
                </label>
                {candidata.id === escolhida && candidata.pedeNumero && (
                  <div className="mu-lote__detalhe" role="radiogroup" aria-label="Quanto é N">
                    <label className="mu-lote__escolha">
                      <input type="radio" name={`${idBase}-n`} checked={!oMesmo} onChange={() => setOMesmo(false)} />
                      <span>N é o número de cada carta</span>
                    </label>
                    <div className="mu-lote__mesmo">
                      <label className="mu-lote__escolha">
                        <input type="radio" name={`${idBase}-n`} checked={oMesmo} onChange={() => setOMesmo(true)} />
                        <span>N é o mesmo para todas</span>
                      </label>
                      {oMesmo && <input className="mu-entrada mu-lote__valor" inputMode="numeric" aria-label="O número para todas" aria-invalid={valorRuim} value={valor} onChange={(evento) => setValor(evento.target.value)} />}
                    </div>
                    {valorRuim && <p className="mu-campo__erro">Escreva um número inteiro, de 1 para cima.</p>}
                  </div>
                )}
                {candidata.id === escolhida && candidata.id === 'escrever' && (
                  <div className="mu-lote__detalhe mu-campo">
                    <label htmlFor={`${idBase}-novo`}>Como fica {nomeDaCarta(grupo.modelo)}</label>
                    <input className="mu-entrada" id={`${idBase}-novo`} value={novo} autoComplete="off" spellCheck={false} aria-describedby={`${idBase}-dica`} onChange={(evento) => setNovo(evento.target.value)} />
                    <p className="mu-campo__dica" id={`${idBase}-dica`}>
                      Corrija esta: o app repete nas outras, com o número{grupo.campo === 'dano' ? ' e o atributo' : ''} de cada uma.
                    </p>
                  </div>
                )}
              </div>
            ))}
          </fieldset>
          {opcao === null && <p className="mu-lote__sem-palpite">O app não tem palpite seguro: escolha, escreva ou pule.</p>}
          {temSobra && (
            <label className="mu-lote__marca mu-lote__guardar">
              <input type="checkbox" checked={guardarFrase} disabled={parada} onChange={(evento) => setGuardarFrase(evento.target.checked)} />
              <span>
                Guardar a frase antiga na Descrição
                <small>{guardarFrase ? 'O texto novo não diz tudo o que ela dizia: assim nada se perde.' : 'Desligado: a frase antiga sai da ficha.'}</small>
              </span>
            </label>
          )}
        </div>

        <div className="mu-lote__lado" role="group" aria-label="Como cada carta fica">
          <h4 className="mu-lote__sub">Como cada carta fica</h4>
          <ul className="mu-lote__fichas">
            {[...porFicha.values()].map((daFicha) => {
              const visiveis = daFicha.slice(0, Math.max(0, restam))
              restam -= visiveis.length
              if (visiveis.length === 0) return null
              const ficha = daFicha[0].carta.personagem
              if (daFicha.length === 1) return <CartaNaPrevia key={ficha.id} {...daFicha[0]} comFicha sistema={sistema} parada={parada} onMarcar={marcarUma} />
              return (
                <li key={ficha.id} className="mu-lote__ficha">
                  <CaixaDaFicha ficha={ficha} linhas={daFicha} parada={parada} onMarcar={marcar} />
                  <ul className="mu-lote__cartas">
                    {visiveis.map((linha) => (
                      <CartaNaPrevia key={linha.carta.marca} {...linha} comFicha={false} sistema={sistema} parada={parada} onMarcar={marcarUma} />
                    ))}
                  </ul>
                </li>
              )
            })}
          </ul>
          {linhas.length > mostrar && (
            <button type="button" className="mu-bt mu-bt--p mu-lote__mais" onClick={() => setMostrar((atual) => atual + PASSO_DA_PREVIA)}>
              Mostrar mais {formatarNumero(Math.min(PASSO_DA_PREVIA, linhas.length - mostrar))} (faltam {formatarNumero(linhas.length - mostrar)})
            </button>
          )}
        </div>
      </div>

      <footer className="mu-lote__pe">
        <button type="button" className="mu-bt mu-bt--primario" disabled={parada || entram.length === 0} onClick={aplicar}>
          {parada ? 'Gravando…' : entram.length === 0 ? 'Aplicar' : `Aplicar em ${contarCartas(entram.length)}`}
        </button>
        <button type="button" className="mu-bt" disabled={parada} onClick={() => onPular(grupo.cartas)}>
          Pular este grupo
        </button>
        <p className="mu-lote__dica">{dicaDoPe(opcao !== null, entram.length, linhas)}</p>
      </footer>
    </section>
  )
}

/** Por que o Aplicar está travado, ou o que acontece com as cartas que ficam de fora. */
function dicaDoPe(respondida: boolean, entram: number, linhas: readonly LinhaDaPrevia[]): string {
  if (!respondida) return 'Escolha uma resposta para aplicar.'
  if (entram === 0) return linhas.every((linha) => linha.travada) ? 'Com esta resposta o app não leria nenhuma destas cartas.' : 'Nenhuma carta marcada.'
  const fora = linhas.length - entram
  if (fora === 0) return 'Enter aplica.'
  // A carta com aviso pode estar abaixo do "Mostrar mais": o rodapé é o que está sempre à vista.
  const comAviso = linhas.filter((linha) => !linha.marcada && temAviso(linha.resultado)).length
  const quais = comAviso === 0 ? '' : comAviso === fora ? ', com aviso' : `, ${formatarNumero(comAviso)} com aviso`
  return `${contarCartas(fora)} de fora${quais}: ${fora === 1 ? 'fica' : 'ficam'} para depois.`
}
