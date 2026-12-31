import { useEffect, useMemo, useState } from 'react'
import type { LojaItem, Pin } from '../types/map'
import { LOJA_ESTOQUE_MAX, LOJA_ITENS_MAX, LOJA_NOME_MAX, mercadoriaDeAgora, novaMercadoria, precoAConferir, precoEmBerries, precoEmMoedas, precoProprio, precoSemOProprio, semPreco, textoDoPrecoDaBanca } from '../lib/loja'
import { ITEM_PRECO_MAX } from '../lib/leituraDoItem'
import { precoEscrito } from '../regras/loja/doMestre'
import { Toggle } from './Toggle'
import { itemParaDar, type ItemDoCatalogo as ItemDoAcervo, type PastaDeItens } from '../lib/acervoDeItens'
import { gruposPorPasta, itemCasaNaBusca, palavrasDaBusca, textosDeBusca } from './BuscaDoAcervoDeItens'
import { lerOAcervoSeFaltar, useAcervoDeItensStore } from '../stores/acervoDeItensStore'
import { MiniaturaDoItem } from './MiniaturaDoItem'
import './PinLojaControls.css'

export interface PinLojaControlsProps {
  /** As mercadorias do pino aberto no painel; `null` = sem loja. */
  loja: LojaItem[] | null
  /** A vitrine do pino. Ausente = a loja de antes dela, em que a mercadoria sem preço sai grátis. */
  vitrine?: Pin['vitrine']
  /** `undefined` tira a loja do pino. `guardada`: a loja que volta como estava, com a vitrine que tinha. */
  onChange: (loja: LojaItem[] | undefined, guardada?: Pick<Pin, 'vitrine'>) => void
  /** Id da mercadoria nova. Ausente = um id aleatório. */
  novoId?: () => string
}

const HINT_ID = 'lb-pin-loja-hint'

const idAleatorio = (): string => `item_${crypto.randomUUID()}`

/** A mercadoria sem o estoque: ausente é "sem conta", e ausente não é `undefined` gravado. A coisa do Acervo fica. */
function semEstoque(item: LojaItem): LojaItem {
  const { estoque: _estoque, ...resto } = item
  return resto
}

/** À vista ou debaixo do balcão: à vista é o campo ausente. */
function comEscondida(item: LojaItem, escondida: boolean): LojaItem {
  const { escondida: _antes, ...resto } = item
  return escondida ? { ...resto, escondida: true } : resto
}

/**
 * Fase 5 (uma porta para criar item): a mercadoria vira a coisa do Acervo
 * escolhida: nome, os dados da coisa e o preço dela, que passa a seguir o
 * Acervo (sem preço próprio: mudar lá chega aqui). "" = volta a ser digitada:
 * o nome fica e, se seguia o Acervo, o preço que cobrava vira o próprio (sem a
 * coisa, ela ficaria sem preço). A que já não tinha preço continua sem.
 */
function comCoisa(item: LojaItem, coisa: ItemDoAcervo | undefined, acervo: readonly ItemDoAcervo[]): LojaItem {
  const { acervo: _antes, ...digitada } = item
  if (coisa === undefined) return digitada.preco === '' && !semPreco(item) ? { ...digitada, preco: String(precoSemOProprio(item)) } : digitada
  // Com as munições e a luz (18/11/2026): a arma comprada chega à mochila com as balas que aceita, e a tocha ilumina.
  const { nome, ...dados } = itemParaDar(coisa, acervo)
  const itemId = dados.itemId ?? coisa.id
  return { ...digitada, nome: nome.slice(0, LOJA_NOME_MAX), preco: '', acervo: { ...dados, itemId } }
}

/** O que o campo de preço vazio diz: o que a mercadoria cobra sem preço próprio. */
function precoDoCampoVazio(item: LojaItem, comVitrine: boolean): string {
  if (comVitrine && semPreco(item)) return 'Sem preço'
  const preco = precoSemOProprio(item)
  const texto = preco === 0 ? 'Grátis' : precoEmBerries(preco)
  return item.acervo === undefined ? texto : `${texto} (do Acervo)`
}

/** O que a banca faz enquanto o preço antigo espera o mestre: a coisa do Acervo com preço vende por ele (`precoEmMoedas`); a outra não sai. */
function vendaAteConferir(item: LojaItem): string {
  const doAcervo = precoEmMoedas(item)
  return doAcervo === null ? 'Até lá ela não sai à venda.' : `Até lá ela sai pelo preço do Acervo (${textoDoPrecoDaBanca(doAcervo)}).`
}

/** O texto da opção: o nome e, com preço, o preço em berries. */
function rotuloDaCoisa(coisa: ItemDoAcervo): string {
  return coisa.preco === null ? coisa.nome : `${coisa.nome} (${precoEmBerries(coisa.preco)})`
}

interface SeletorDaCoisaProps {
  base: string
  numero: number
  item: LojaItem
  doAcervo: readonly ItemDoAcervo[]
  pastas: readonly PastaDeItens[]
  onEscolher: (coisa: ItemDoAcervo | undefined) => void
}

/**
 * A coisa do Acervo da mercadoria (18/11/2026, análise Fable: a loja era um
 * `<select>` sem busca). O campo de busca é o mesmo do painel do Acervo
 * (nome, categoria, descrição e pasta) e estreita a lista; as pastas viram os
 * grupos da lista, na ordem da árvore. A coisa escolhida fica na lista mesmo
 * fora da busca: sem ela o seletor mostraria outra.
 *
 * A lista só nasce quando o mestre chega perto (30/12/2026): numa loja de setenta mercadorias eram setenta Acervos inteiros
 * de uma vez, refeitos a cada preço mudado na vitrine, e a tela parava um terço de segundo.
 */
function SeletorDaCoisa({ base, numero, item, doAcervo, pastas, onEscolher }: SeletorDaCoisaProps) {
  const [busca, setBusca] = useState('')
  const [chegou, setChegou] = useState(false)
  const palavras = palavrasDaBusca(busca)
  const comLista = chegou || palavras.length > 0
  const textos = useMemo(() => (comLista ? textosDeBusca(doAcervo, pastas) : null), [comLista, doAcervo, pastas])
  const achados = textos === null ? [] : palavras.length === 0 ? doAcervo : doAcervo.filter((coisa) => itemCasaNaBusca(textos.get(coisa.id), palavras))
  const grupos = gruposPorPasta(achados, pastas)
  const escolhidaId = item.acervo?.itemId
  const escolhida = escolhidaId === undefined ? undefined : doAcervo.find((coisa) => coisa.id === escolhidaId)
  const escolhidaFora = escolhida !== undefined && !achados.includes(escolhida)
  const nadaAchado = palavras.length > 0 && achados.length === 0
  return (
    <>
      <label className="lb-label" htmlFor={`${base}-acervo-busca`}>
        {`Buscar no Acervo, mercadoria ${numero}`}
      </label>
      <input
        id={`${base}-acervo-busca`}
        className="lb-input"
        type="search"
        value={busca}
        placeholder="Nome, categoria ou pasta"
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => setBusca(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || busca === '') return
          // Esc limpa a busca e não chega ao mapa; com ela vazia, o Esc segue o caminho de sempre.
          event.preventDefault()
          event.stopPropagation()
          setBusca('')
        }}
      />
      <label className="lb-label" htmlFor={`${base}-acervo`}>
        {`Coisa do Acervo da mercadoria ${numero}`}
      </label>
      <select id={`${base}-acervo`} className="lb-input" value={escolhidaId ?? ''} onPointerEnter={() => setChegou(true)} onFocus={() => setChegou(true)} onChange={(event) => onEscolher(doAcervo.find((coisa) => coisa.id === event.target.value))}>
        <option value="">Nenhuma (digitada)</option>
        {/* A coisa que saiu do Acervo continua escolhida: a mercadoria guarda a cópia dela. */}
        {escolhidaId !== undefined && escolhida === undefined && <option value={escolhidaId}>{item.nome} (fora do Acervo)</option>}
        {escolhidaFora && <option value={escolhida.id}>{rotuloDaCoisa(escolhida)}</option>}
        {grupos.map((grupo) => (
          <optgroup key={grupo.id ?? 'sem-pasta'} label={grupo.rotulo}>
            {grupo.itens.map((coisa) => (
              <option key={coisa.id} value={coisa.id}>
                {rotuloDaCoisa(coisa)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {nadaAchado && (
        <p className="lb-label" role="status">
          {`Nada no Acervo com “${busca.trim()}”.`}
        </p>
      )}
    </>
  )
}

/**
 * A foto e a descrição da coisa, como a banca as mostra agora (28/12/2026). Só leitura: quem as muda é o Acervo, e a banca
 * segue. A coisa apagada de lá continua à venda com a cópia de quando foi escolhida.
 */
function AmostraDaCoisa({ item, noAcervo }: { item: LojaItem; noAcervo: boolean }) {
  const { acervo } = mercadoriaDeAgora(item)
  if (acervo === undefined) return null
  return (
    <div className="lb-loja__coisa">
      <MiniaturaDoItem imagem={acervo.imagem} nome={item.nome} />
      <div>
        {acervo.descricao !== undefined && <p className="lb-loja__descricao">{acervo.descricao}</p>}
        <p className="lb-label">{noAcervo ? 'Foto e descrição seguem o Acervo.' : 'Fora do Acervo: fica a cópia de quando você escolheu.'}</p>
      </div>
    </div>
  )
}

/**
 * O estoque que o campo digitado pede: vazio = sem conta (`null`); número vira
 * inteiro dentro da faixa; lixo (`NaN`) = não mexe (`undefined`).
 */
function estoqueDigitado(texto: string): number | null | undefined {
  if (texto.trim() === '') return null
  const numero = Number(texto)
  if (!Number.isFinite(numero)) return undefined
  return Math.min(LOJA_ESTOQUE_MAX, Math.max(0, Math.floor(numero)))
}

/**
 * LOJA COM PREÇOS no painel do pino "!"/"?". O mestre liga a loja e escreve
 * cada mercadoria: nome, preço (número de berries; vazio = o do Acervo, ou
 * grátis na digitada) e estoque (vazio = não acaba). O jogador vê a lista no
 * cartão, com o preço que a bolsa paga, e toca "Quero"; o pedido chega na
 * caixa "Pedidos" com "Vender" e "Não".
 */
export function PinLojaControls({
  loja,
  vitrine,
  onChange,
  novoId = idAleatorio,
  embutido = false,
}: PinLojaControlsProps & {
  /** Dentro da ficha do recurso (fatia 12): sem o interruptor, que lá é o "Tirar do pino". */
  embutido?: boolean
}) {
  const doAcervo = useAcervoDeItensStore((state) => state.itens)
  const pastas = useAcervoDeItensStore((state) => state.pastas)
  // O Acervo mora no disco do app: sem o painel aberto antes, a lista da loja nasceria vazia.
  useEffect(() => lerOAcervoSeFaltar(), [])
  const trocar = (indice: number, item: LojaItem) => {
    if (loja === null) return
    onChange(loja.map((atual, i) => (i === indice ? item : atual)))
  }
  const tirar = (indice: number) => {
    if (loja === null) return
    onChange(loja.filter((_, i) => i !== indice))
  }
  return (
    <div className="lb-field">
      {!embutido && (
        <Toggle
          label="Loja com preços"
          checked={loja !== null}
          describedBy={loja === null ? undefined : HINT_ID}
          onChange={(on) => onChange(on ? [] : undefined)}
        />
      )}
      {loja !== null && (
        <>
          <ul className="lb-loja" aria-label="Mercadorias da loja">
            {loja.map((item, indice) => {
              const numero = indice + 1
              const base = `lb-loja-${item.id}`
              const aConferir = precoAConferir(item)
              const conferirId = `${base}-preco-conferir`
              return (
                <li key={item.id} className="lb-loja__item">
                  <label className="lb-label" htmlFor={`${base}-nome`}>
                    {`Mercadoria ${numero}`}
                  </label>
                  <input
                    id={`${base}-nome`}
                    className="lb-input"
                    type="text"
                    value={item.nome}
                    maxLength={LOJA_NOME_MAX}
                    placeholder="Xarope de tosse"
                    onChange={(event) => trocar(indice, { ...item, nome: event.target.value })}
                  />
                  <SeletorDaCoisa
                    base={base}
                    numero={numero}
                    item={item}
                    doAcervo={doAcervo}
                    pastas={pastas}
                    onEscolher={(coisa) => trocar(indice, comCoisa(item, coisa, doAcervo))}
                  />
                  <AmostraDaCoisa item={item} noAcervo={doAcervo.some((coisa) => coisa.id === item.acervo?.itemId)} />
                  <div className="lb-loja__linha">
                    <div className="lb-loja__campo">
                      <label className="lb-label" htmlFor={`${base}-preco`}>
                        Preço
                        <span className="lb-sr-only">{` da mercadoria ${numero}`}</span>
                      </label>
                      <input
                        id={`${base}-preco`}
                        className="lb-input"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={ITEM_PRECO_MAX}
                        step={1}
                        value={precoProprio(item) ?? ''}
                        placeholder={aConferir === null ? precoDoCampoVazio(item, vitrine !== undefined) : 'Berries'}
                        aria-describedby={aConferir === null ? undefined : conferirId}
                        onChange={(event) => {
                          // "-" ou "e" no meio da digitação chegam como vazio: não apagam o preço nem o texto antigo a conferir.
                          if (event.target.validity.badInput) return
                          const preco = precoEscrito(event.target.value)
                          if (preco !== undefined) trocar(indice, { ...item, preco })
                        }}
                      />
                    </div>
                    <div className="lb-loja__campo">
                      <label className="lb-label" htmlFor={`${base}-estoque`}>
                        Estoque
                        <span className="lb-sr-only">{` da mercadoria ${numero}`}</span>
                      </label>
                      <input
                        id={`${base}-estoque`}
                        className="lb-input"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={LOJA_ESTOQUE_MAX}
                        step={1}
                        value={item.estoque ?? ''}
                        placeholder="Sem conta"
                        onChange={(event) => {
                          const estoque = estoqueDigitado(event.target.value)
                          if (estoque === undefined) return
                          trocar(indice, estoque === null ? semEstoque(item) : { ...item, estoque })
                        }}
                      />
                    </div>
                  </div>
                  <Toggle label="Debaixo do balcão (só você vê)" checked={item.escondida === true} onChange={(on) => trocar(indice, comEscondida(item, on))} />
                  {vitrine !== undefined && item.nome.trim() !== '' && semPreco(item) && <p className="lb-field__error">Sem preço: os jogadores não veem esta mercadoria. Para dar de graça, escreva 0.</p>}
                  {aConferir !== null && (
                    <p className="lb-field__error" id={conferirId}>
                      {`O preço antigo “${aConferir}” não é número: escreva em berries (0 = grátis). ${vendaAteConferir(item)}`}
                    </p>
                  )}
                  <button
                    type="button"
                    className="lb-btn lb-btn--ghost"
                    aria-label={`Tirar ${item.nome.trim() === '' ? `mercadoria ${numero}` : item.nome}`}
                    onClick={() => tirar(indice)}
                  >
                    Tirar
                  </button>
                </li>
              )
            })}
          </ul>
          <button type="button" className="lb-btn lb-btn--block" disabled={loja.length >= LOJA_ITENS_MAX} onClick={() => onChange([...loja, novaMercadoria(novoId())])}>
            + Mercadoria
          </button>
          <p className="lb-label" id={HINT_ID}>
            {vitrine === undefined
              ? 'O jogador vê foto, nome, preço e estoque no cartão, lê a descrição ao clicar no nome e toca “Quero”; o pedido chega a você com Vender e Não (na loja da aba População, o lojista vende sozinho). Vender baixa o estoque, põe a mercadoria na mochila dele e tira o preço da bolsa dele. Preço vazio segue o Acervo (a digitada sai grátis); um número vale só nesta banca. Estoque vazio não acaba. A coisa do Acervo chega com foto e empilha. Mudou a foto, a descrição ou o efeito no Acervo, a banca muda junto.'
              : 'O jogador chega perto, entra na loja, vê o que tem nome e preço, e compra. Ela vende sozinha; para cada compra esperar você, mude em Regras da casa, na vitrine. Preço vazio segue o Acervo, e 0 é grátis; um número vale só nesta loja. Estoque vazio não acaba. Mudou a foto, a descrição ou o efeito no Acervo, a loja muda junto.'}
          </p>
        </>
      )}
    </div>
  )
}
