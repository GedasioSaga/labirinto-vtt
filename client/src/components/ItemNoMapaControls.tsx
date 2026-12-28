import { useEffect, useId, useState } from 'react'
import type { PinItem } from '../types/map'
import { cleanItemName, ITEM_NAME_MAX_LENGTH, ITEM_QUANTIDADE_MAX, quantidadeDe } from '../lib/items'
import { type FormaDoItem, type FormaNoChao, NOME_DO_BRILHO, nomeJaRevelado, nomeNaEstrela } from '../lib/itemNoMapa'
import { itemComNomeDoMestre, nomeParaOMestre } from '../regras/nomeDoVerbete'
import { ImagemOuIniciais } from './FichaPecas'
import { NomeDoPreludio } from './livro/NomeDoPreludio'
import { Toggle } from './Toggle'
import './AcervoDeItensPanel.css'
import './ItemNoMapaControls.css'

/**
 * ITEM NO MAPA (entrega 5) — o painel do item que o mestre soltou do acervo:
 * a imagem e a categoria (do acervo, só leitura aqui), a quantidade da pilha
 * (só no empilhável: o resto vai um por vez) e a forma, "Mostrar como"
 * Estrela, Imagem ou Pino. O nome e o modo de pegar ficam com quem monta a
 * seção: o pino já os tem no "Item pegável" (`PinControls`); o chão, em
 * `ItemNoChaoControls`, logo abaixo.
 */
export interface DadosDoItemNoMapaProps {
  item: PinItem
  forma: FormaDoItem
  onChange: (item: PinItem) => void
  /** Põe o item na forma escolhida. Item sem imagem não vira imagem: a opção fica desligada. */
  onTrocarForma: (forma: FormaDoItem) => void
}

/** As formas, na ordem do painel: a estrela primeiro (a do item sem imagem). */
const FORMAS: readonly { forma: FormaDoItem; nome: string }[] = [
  { forma: 'estrela', nome: 'Estrela' },
  { forma: 'chao', nome: 'Imagem' },
  { forma: 'pino', nome: 'Pino' },
]

export function DadosDoItemNoMapa({ item, forma, onChange, onTrocarForma }: DadosDoItemNoMapaProps) {
  const quantidadeId = useId()
  const formaId = useId()
  const semImagem = item.imagem === undefined
  // Enquanto os jogadores não sabem o que é, a imagem e a categoria ficam guardadas: só o mestre as vê, aqui.
  const guardado = item.doVerbete?.guardado
  // Mostrado só com o nome e o retrato: a categoria espera com o mestre, e a imagem também quando não é o retrato que eles veem.
  const aindaOculto = item.doVerbete?.aindaOculto
  const categoria = item.categoria ?? guardado?.categoria ?? aindaOculto?.categoria
  const imagemGuardada = guardado?.imagem ?? aindaOculto?.imagem
  const porQueSemImagem =
    imagemGuardada === undefined
      ? 'Este item não tem imagem: fica como estrela ou pino.'
      : guardado === undefined
        ? 'Os jogadores já leem o nome, mas ainda não veem esta imagem: fica como estrela ou pino, e ela só pode ir ao mapa quando você revelar o resto do verbete.'
        : 'Os jogadores ainda não sabem o que é: fica como estrela ou pino, e a imagem só pode ir ao mapa depois de revelado.'
  return (
    <div className="lb-item-no-mapa">
      <div className="lb-item-no-mapa__cabeca">
        <span className="lb-itens__foto lb-item-no-mapa__foto">
          <ImagemOuIniciais imagem={item.imagem ?? imagemGuardada} nome={nomeParaOMestre(item)} alt="" />
        </span>
        <span className="lb-item-no-mapa__resumo">
          <span className="lb-item-no-mapa__nome">{nomeParaOMestre(item)}</span>
          {categoria !== undefined && <span className="lb-label">{categoria}</span>}
        </span>
      </div>
      {item.empilhavel === true && (
        <div className="lb-item-no-mapa__linha">
          <label className="lb-label" htmlFor={quantidadeId}>
            Quantidade
          </label>
          <CampoDeQuantidade id={quantidadeId} valor={quantidadeDe(item)} onChange={(quantidade) => onChange(comQuantidade(item, quantidade))} />
        </div>
      )}
      <div className="lb-field">
        <span className="lb-label" id={formaId}>
          Mostrar como
        </span>
        <div className="lb-seg" role="radiogroup" aria-labelledby={formaId}>
          {FORMAS.map((opcao) => (
            <button
              key={opcao.forma}
              type="button"
              role="radio"
              aria-checked={forma === opcao.forma}
              className="lb-seg__option"
              disabled={opcao.forma === 'chao' && semImagem}
              onClick={() => {
                if (opcao.forma !== forma) onTrocarForma(opcao.forma)
              }}
            >
              {opcao.nome}
            </button>
          ))}
        </div>
        {semImagem && <p className="lb-field__hint">{porQueSemImagem}</p>}
        {forma === 'estrela' && <p className="lb-field__hint">{oQueLeemNaEstrela(item)}</p>}
      </div>
    </div>
  )
}

/** O que os jogadores leem ao tocar a estrela. O nome já revelado e ainda assim escondido pela estrela: diz como o mostrar. */
function oQueLeemNaEstrela(item: PinItem): string {
  const nome = nomeNaEstrela(item)
  if (nome !== NOME_DO_BRILHO) return `No mapa, os jogadores leem "${nome}".`
  return `No mapa, os jogadores leem "${NOME_DO_BRILHO}" até pegar.${nomeJaRevelado(item) ? ' Para o nome aparecer, escolha Imagem ou Pino.' : ''}`
}

/** O item com a pilha nova: 1 tira o campo (ausente === 1, o arquivo fica como o de antes). */
function comQuantidade(item: PinItem, quantidade: number): PinItem {
  const { quantidade: _antiga, ...resto } = item
  return quantidade > 1 ? { ...resto, quantidade } : resto
}

/**
 * Inteiro de 1 a `ITEM_QUANTIDADE_MAX`, gravado ao sair do campo (ou Enter):
 * cada dígito não vira um passo do desfazer. Texto que não é número volta ao
 * valor de antes; fora da faixa vai para a borda.
 */
function CampoDeQuantidade({ id, valor, onChange }: { id: string; valor: number; onChange: (valor: number) => void }) {
  const [texto, setTexto] = useState(String(valor))
  useEffect(() => setTexto(String(valor)), [valor])
  const gravar = () => {
    const numero = /^\d+$/.test(texto.trim()) ? Number(texto.trim()) : Number.NaN
    if (!Number.isSafeInteger(numero)) {
      setTexto(String(valor))
      return
    }
    const limitado = Math.min(Math.max(numero, 1), ITEM_QUANTIDADE_MAX)
    setTexto(String(limitado))
    if (limitado !== valor) onChange(limitado)
  }
  return (
    <input
      id={id}
      className="lb-input lb-item-no-mapa__quantidade"
      inputMode="numeric"
      value={texto}
      onChange={(event) => setTexto(event.target.value)}
      onBlur={gravar}
      onKeyDown={(event) => {
        if (event.key === 'Enter') gravar()
      }}
    />
  )
}

export interface ItemNoChaoControlsProps {
  item: PinItem
  /** A forma de agora do objeto: a imagem ou a estrela (`formaNoChao`). */
  forma: FormaNoChao
  onChange: (item: PinItem) => void
  onTrocarForma: (forma: FormaDoItem) => void
}

/**
 * O item no chão (o objeto com `item`, imagem ou estrela): nome que vai para
 * a mochila, o modo de pegar ("Pega direto" ligado, o padrão; desligado, "Pede
 * ao mestre") e os dados acima. Girar, travar, esconder no editor e o "Oculto
 * para jogadores" são os do objeto, logo abaixo (`ItemTransformControls`).
 */
export function ItemNoChaoControls({ item, forma, onChange, onTrocarForma }: ItemNoChaoControlsProps) {
  const nome = nomeParaOMestre(item)
  const [rascunho, setRascunho] = useState(nome)
  useEffect(() => setRascunho(nome), [nome])
  const gravarNome = () => {
    const limpo = cleanItemName(rascunho)
    // Nome apagado volta ao que era: item sem nome não é pegável, e sumiria calado.
    if (limpo === '' || limpo === nome) {
      setRascunho(nome)
      return
    }
    onChange(itemComNomeDoMestre(item, limpo))
  }
  return (
    <>
      <p className="lb-eyebrow">Item no chão</p>
      <input
        className="lb-input"
        type="text"
        aria-label="Nome do item"
        value={rascunho}
        maxLength={ITEM_NAME_MAX_LENGTH}
        onChange={(event) => setRascunho(event.target.value)}
        onBlur={gravarNome}
        onKeyDown={(event) => {
          if (event.key === 'Enter') gravarNome()
        }}
      />
      <NomeDoPreludio verbeteId={item.doVerbete?.verbeteId} doItem={item.doVerbete} />
      <Toggle label="Pega sem pedir ao mestre" checked={item.livre === true} onChange={(livre) => onChange(comModoDePegar(item, livre))} />
      <DadosDoItemNoMapa item={item} forma={forma} onChange={onChange} onTrocarForma={onTrocarForma} />
    </>
  )
}

/** "Pega direto" (`livre`) liga e desliga sem perder os dados do item. */
export function comModoDePegar(item: PinItem, livre: boolean): PinItem {
  const { livre: _antes, ...resto } = item
  return livre ? { ...resto, livre: true } : resto
}
