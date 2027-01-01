import { useState } from 'react'
import { isTauri } from '@tauri-apps/api/core'
import type { CarimboImportado } from '../types/map'
import {
  DENSIDADE_MAX,
  DENSIDADE_MIN,
  ESPACO_DO_TRACO_MAX,
  ESPACO_DO_TRACO_MIN,
  LARGURA_DO_SPRAY_MAX,
  LARGURA_DO_SPRAY_MIN,
  TAMANHO_DO_CARIMBO_MAX,
  TAMANHO_DO_CARIMBO_MIN,
  carimboDestravado,
  type ModoDoCarimbo,
} from '../lib/carimbos'
import { escolherImagemDeCarimbo, imagemDoCarimbo, nomeDoArquivoDoCarimbo } from '../lib/carimboImportado'
import { ImagePickerUnavailableError } from '../lib/imageImport'
import { editandoUmPiso, mapaDoPiso } from '../lib/pisos'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import { PinImageDrop } from './PinImageDrop'
import { Toggle } from './Toggle'
import { FazerCom } from './formaDoTraco/FazerCom'
import { useFormaDasFerramentas } from '../stores/formaDasFerramentas'
import { BotaoProcurarAnimacoes } from './ProcurarAnimacoes'
import { BibliotecaDeCarimbos } from './carimbos/BibliotecaDeCarimbos'
import './CarimbosControls.css'

const MODOS: Array<{ modo: ModoDoCarimbo; rotulo: string; dica: string }> = [
  {
    modo: 'carimbo',
    rotulo: 'Carimbo',
    dica: 'Clique para soltar um. Segure e arraste para espalhar vários; começando na terra, o spray fica na terra. Segure Alt para apagar.',
  },
  {
    modo: 'traco',
    rotulo: 'Traço',
    dica: 'Arraste uma linha: um objeto a cada passo, ao longo do caminho, e o traço inteiro sai num Ctrl+Z. A sebe emenda sem fresta e fecha os cantos. Clique para soltar um; segure Alt para apagar.',
  },
  { modo: 'borracha', rotulo: 'Borracha', dica: 'Clique ou arraste por cima dos objetos para tirá-los. O que vai sair fica apagado até você soltar.' },
]

const SEM_IMPORTADOS: readonly CarimboImportado[] = []

/**
 * Painel da ferramenta Carimbos (`lib/carimbos.ts`): o que o PRÓXIMO gesto
 * faz (Carimbo | Traço | Borracha), a BIBLIOTECA em miniaturas (os
 * embutidos, os do pacote e os que o mestre importou), importar uma imagem, o
 * tamanho do objeto, a largura do spray e a densidade (no Traço, o espaço).
 *
 * Lê e escreve a store direto (como `TexturasControls`). O que não serve ao
 * modo escolhido não aparece (a borracha não tem objeto, tamanho nem
 * densidade; o traço não tem largura nem densidade), para nenhum controle
 * ficar na tela sem efeito.
 */
export function CarimbosControls() {
  const modo = useMapStore((s) => s.carimboModo)
  const setModo = useMapStore((s) => s.setCarimboModo)
  const forma = useFormaDasFerramentas((s) => s.forma.carimbos)
  const escolhido = useMapStore((s) => s.carimboEscolhido)
  const tamanho = useMapStore((s) => s.carimboTamanho)
  const setTamanho = useMapStore((s) => s.setCarimboTamanho)
  const largura = useMapStore((s) => s.carimboLargura)
  const setLargura = useMapStore((s) => s.setCarimboLargura)
  const densidade = useMapStore((s) => s.carimboDensidade)
  const setDensidade = useMapStore((s) => s.setCarimboDensidade)
  const espaco = useMapStore((s) => s.carimboEspaco)
  const setEspaco = useMapStore((s) => s.setCarimboEspaco)
  const barra = useMapStore((s) => s.carimboBarra)
  const setBarra = useMapStore((s) => s.setCarimboBarra)
  const importados = useMapStore((s) => s.map.carimbosImportados ?? SEM_IMPORTADOS)
  // PISOS: "apagar todos" só alcança o piso em edição; a contagem e o botão leem o mesmo recorte.
  const quantos = useMapStore((s) => mapaDoPiso(s.map, s.pisoAtivo).carimbos?.length ?? 0)
  const ondeConta = useMapStore((s) => (editandoUmPiso(s.map, s.pisoAtivo) ? 'neste piso' : 'nesta cena'))
  const importar = useMapStore((s) => s.importarCarimbo)
  const remover = useMapStore((s) => s.removerCarimboImportado)
  const apagarTodos = useMapStore((s) => s.apagarTodosOsCarimbos)
  // Os de cadeado fechado ficam no "Apagar todos" (22/12/2026, item 26): o botão ao lado os solta.
  const travados = useMapStore((s) => (mapaDoPiso(s.map, s.pisoAtivo).carimbos ?? []).reduce((soma, c) => (carimboDestravado(c) ? soma : soma + 1), 0))
  const destravarTodos = useMapStore((s) => s.destravarTodosDoPiso)
  const [importando, setImportando] = useState(false)

  const importadoEscolhido = importados.find((c) => c.id === escolhido)
  const dicaDoModo = MODOS.find((m) => m.modo === modo)?.dica ?? ''

  const avisar = (erro: unknown) => {
    const texto = erro instanceof Error ? erro.message : 'não deu para importar essa imagem'
    useToastStore.getState().push('error', `Carimbo não importado: ${texto}`)
  }

  const receberImagem = async (blob: Blob) => {
    setImportando(true)
    try {
      const imagem = await imagemDoCarimbo(blob)
      importar(blob instanceof File ? nomeDoArquivoDoCarimbo(blob.name) : 'Carimbo importado', imagem)
    } catch (erro) {
      avisar(erro)
    } finally {
      setImportando(false)
    }
  }

  const escolherDoDisco = async () => {
    setImportando(true)
    try {
      const escolha = await escolherImagemDeCarimbo()
      if (escolha !== null) importar(escolha.nome, escolha.imagem)
    } catch (erro) {
      if (erro instanceof ImagePickerUnavailableError) useToastStore.getState().push('instrucao', erro.message)
      else avisar(erro)
    } finally {
      setImportando(false)
    }
  }

  return (
    <section className="lb-section lb-carimbos">
      <h2 className="lb-eyebrow">Ao clicar</h2>
      <div className="lb-seg" role="radiogroup" aria-label="Ao clicar">
        {MODOS.map((opcao) => (
          <button
            key={opcao.modo}
            type="button"
            role="radio"
            aria-checked={modo === opcao.modo}
            className="lb-seg__option"
            onClick={() => setModo(opcao.modo)}
          >
            {opcao.rotulo}
          </button>
        ))}
      </div>
      <p className="lb-field__hint">{dicaDoModo}</p>
      {modo !== 'traco' && <FazerCom ferramenta="carimbos" />}

      {modo !== 'borracha' && (
        <>
          <h2 className="lb-eyebrow">Objeto</h2>
          <BibliotecaDeCarimbos />
          {importadoEscolhido !== undefined && (
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => remover(importadoEscolhido.id)}>
              Remover “{importadoEscolhido.nome}”
            </button>
          )}
          <h2 className="lb-eyebrow">Importar carimbo</h2>
          <PinImageDrop onImage={(blob) => void receberImagem(blob)} rotulo="Colar ou soltar a imagem do novo carimbo" />
          {isTauri() && (
            <button type="button" className="lb-btn lb-btn--block" disabled={importando} onClick={() => void escolherDoDisco()}>
              {importando ? 'Importando…' : 'Escolher imagem…'}
            </button>
          )}
          {importando && !isTauri() && (
            <p className="lb-field__hint" role="status">
              Importando…
            </p>
          )}
          <p className="lb-field__hint">Uma imagem com fundo transparente (PNG) vira um objeto com sombra. Carimbos novos também chegam pelo pacote de animações.</p>
          <BotaoProcurarAnimacoes rotulo="Procurar carimbos novos" />

          <div className="lb-field">
            <div className="lb-section__row">
              <label className="lb-label" htmlFor="lb-carimbo-tamanho">
                Tamanho
              </label>
              <span className="lb-num">{tamanho}%</span>
            </div>
            <input
              id="lb-carimbo-tamanho"
              className="lb-range"
              type="range"
              min={TAMANHO_DO_CARIMBO_MIN}
              max={TAMANHO_DO_CARIMBO_MAX}
              step={5}
              value={tamanho}
              onChange={(event) => setTamanho(Number(event.target.value))}
            />
          </div>
          <div className="lb-field">
            <Toggle label="Os próximos barram a passagem" checked={barra} onChange={setBarra} describedBy="lb-carimbo-barra-dica" />
            <p id="lb-carimbo-barra-dica" className="lb-field__hint">
              Para a pedra e a mata que seguram o grupo. Cada um posto ganha a chave “Barra a passagem” ligada; clique num carimbo para mudar só ele.
            </p>
          </div>
        </>
      )}

      {modo === 'traco' ? (
        <div className="lb-field">
          <div className="lb-section__row">
            <label className="lb-label" htmlFor="lb-carimbo-espaco">
              Espaço no traço
            </label>
            <span className="lb-num">{Math.round(espaco * 100)}%</span>
          </div>
          <input
            id="lb-carimbo-espaco"
            className="lb-range"
            type="range"
            min={ESPACO_DO_TRACO_MIN}
            max={ESPACO_DO_TRACO_MAX}
            step={0.02}
            value={espaco}
            aria-describedby="lb-carimbo-espaco-dica"
            onChange={(event) => setEspaco(Number(event.target.value))}
          />
          <p id="lb-carimbo-espaco-dica" className="lb-field__hint">
            De um objeto ao outro, em % do tamanho dele. Cada carimbo começa no espaço dele: a sebe, emendada.
          </p>
        </div>
      ) : forma !== 'pincel' ? null : (
        // No Traço os objetos caem no caminho da mão, sem largura: o controle some (o Alt apaga na largura de sempre). Numa área fechada, também.
        <div className="lb-field">
          <div className="lb-section__row">
            <label className="lb-label" htmlFor="lb-carimbo-largura">
              {modo === 'borracha' ? 'Largura da borracha' : 'Largura do spray'}
            </label>
            <span className="lb-num">{largura}</span>
          </div>
          <input
            id="lb-carimbo-largura"
            className="lb-range"
            type="range"
            min={LARGURA_DO_SPRAY_MIN}
            max={LARGURA_DO_SPRAY_MAX}
            step={2}
            value={largura}
            onChange={(event) => setLargura(Number(event.target.value))}
          />
        </div>
      )}
      {modo === 'carimbo' && (
        <div className="lb-field">
          <div className="lb-section__row">
            <label className="lb-label" htmlFor="lb-carimbo-densidade">
              Densidade do spray
            </label>
            <span className="lb-num">{Math.round(densidade * 100)}%</span>
          </div>
          <input
            id="lb-carimbo-densidade"
            className="lb-range"
            type="range"
            min={DENSIDADE_MIN}
            max={DENSIDADE_MAX}
            step={0.05}
            value={densidade}
            onChange={(event) => setDensidade(Number(event.target.value))}
          />
        </div>
      )}
      {quantos > 0 && (
        <>
          <p className="lb-field__hint" role="status">
            {quantos === 1 ? `1 objeto ${ondeConta}` : `${quantos.toLocaleString('pt-BR')} objetos ${ondeConta}`}
          </p>
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={apagarTodos}>
            Apagar todos os objetos
          </button>
          {travados > 0 && (
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => destravarTodos('carimbo')}>
              {`Destravar todos (${travados.toLocaleString('pt-BR')})`}
            </button>
          )}
        </>
      )}
    </section>
  )
}
