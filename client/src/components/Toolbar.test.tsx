import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DrawingTool } from '../types/tools'
import { Toolbar } from './Toolbar'
import type { ToolVariantBindings } from './ToolVariantMenu'
import { TOOL_CLUSTERS, TOOL_LABELS } from './labels'
import { IDS_DA_ARTE_NOVA } from '../lib/mobilia/doMovelDaArteNova/ids'
import { MOVEIS_DA_ARTE_NOVA } from '../lib/mobilia/doMovelDaArteNova/moveis'
import { IDS_DOS_MOVEIS_DAS_SALAS } from '../lib/mobilia/doMovelDeImagem/ids'
import { MOVEIS_DAS_SALAS } from '../lib/mobilia/doMovelDeImagem/todos'

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

function bindings(activeTool: DrawingTool, onSelectTool: (tool: DrawingTool) => void): ToolVariantBindings {
  return {
    doorKind: { value: 'normal', onChange: vi.fn() },
    wallKind: { value: undefined, onChange: vi.fn() },
    wallFeitio: { value: 'pedra', onChange: vi.fn() },
    wallAcabamento: { value: 'linhas', onChange: vi.fn() },
    wallMaterial: { value: 'castelo', onChange: vi.fn() },
    estiloDoMapa: { value: 'atual' },
    regionFillPattern: { value: 'solid', onChange: vi.fn() },
    polygonSides: { value: 6, onChange: vi.fn() },
    stairSizePreset: { value: 'medium', onChange: vi.fn() },
    drawTexture: { value: 'pen', onChange: vi.fn() },
    brushMode: { value: 'traco', onChange: vi.fn() },
    eraseMode: { value: 'objeto', onChange: vi.fn() },
    floorShapeKind: { value: 'rect', onChange: vi.fn() },
    floorOp: { value: 'add', onChange: vi.fn() },
    floorPolygonSides: { value: 6, onChange: vi.fn() },
  floorBrushSize: { value: 1, onChange: vi.fn() },
  floorCamada: { value: 'chao', onChange: vi.fn() },
    mobiliaTipo: { value: 'mesa', onChange: vi.fn() },
    construcaoTipo: { value: 'torreDePedra', onChange: vi.fn() },
    roomFreeKind: { value: 'sala', onChange: vi.fn() },
    roomFreeRounded: { value: false, onChange: vi.fn() },
    drawShape: { value: activeTool, onChange: onSelectTool },
  }
}

function render(
  activeTool: DrawingTool,
  lastDrawingTool: DrawingTool,
  onSelectTool = vi.fn(),
  overrides: Partial<ToolVariantBindings> = {},
) {
  act(() =>
    root.render(
      <Toolbar
        activeTool={activeTool}
        onSelectTool={onSelectTool}
        lastDrawingTool={lastDrawingTool}
        variantBindings={{ ...bindings(activeTool, onSelectTool), ...overrides }}
      />,
    ),
  )
  return onSelectTool
}


const buttonsNamed = (name: string) =>
  Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).filter((b) => b.getAttribute('aria-label') === name)

const botao = (name: string) => {
  const [button] = buttonsNamed(name)
  if (!button) throw new Error(`botão ${name} ausente`)
  return button
}

const desenho = () => botao('Desenho')

/**
 * O balão do grimório de um botão da barra: o foco pelo teclado abre na hora
 * (no jsdom todo foco conta como de teclado). Devolve o texto e a tecla.
 */
function balaoDe(button: HTMLButtonElement): { texto: string; tecla: string | null } {
  // Um Tab antes do foco: depois de um clique, o jsdom deixa de contar o foco como de teclado.
  act(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    button.focus()
  })
  const balao = document.body.querySelector('[role="tooltip"].gr-balao')
  const lido = { texto: balao?.querySelector('span')?.textContent ?? '', tecla: balao?.querySelector('kbd')?.textContent ?? null }
  act(() => button.blur())
  return lido
}

// O menu fechado ainda sai por 120 ms (`ComSaida`), inerte e com `gr-sai`: esse não conta como aberto.
const menu = (nome: string) => document.body.querySelector(`[role="group"][aria-label="Opções de ${nome}"]:not(.gr-sai)`)
const gruposDoMenu = (nome: string) =>
  Array.from(menu(nome)?.querySelectorAll('[role="radiogroup"]') ?? []).map((g) => g.getAttribute('aria-label'))
const radiosDe = (nome: string, grupo: string) =>
  Array.from(menu(nome)?.querySelectorAll<HTMLButtonElement>(`[role="radiogroup"][aria-label="${grupo}"] [role="radio"]`) ?? [])
/** As partes do menu do Objeto, as mesmas da ficha da ferramenta (10/11/2026). */
const PARTES_DO_OBJETO = ['Mesas e assentos', 'Sala', 'Tapetes, luz e enfeites', 'Quarto', 'Cozinha', 'Banheiro', 'Rua e calçada', 'Veículos e transporte', 'Jardim e quintal', 'Esgoto e canal', 'Loja e mercado', 'Lanchonete e café', 'Feira e barraca', 'Taverna e festa', 'Lazer, jogo e esporte', 'Diversão e passeio', 'Cassino', 'Armazenagem', 'Escritório e delegacia', 'Rádio e transmissão', 'Base de transmissão', 'Hospital e necrotério', 'Perícia e laboratório', 'Aparelhos e eletrônicos', 'Obra e canteiro', 'Ferraria e oficina', 'Mina', 'Caverna e gruta', 'Vulcão e lava', 'Fábrica e usina', 'Máquinas a vapor', 'Dieselpunk', 'Frostpunk', 'Peças de megaestrutura', 'Canos e engrenagens', 'Céu e dirigíveis', 'Fazenda', 'Porto e navio', 'Castelo', 'Cerco e defesa', 'Base militar', 'Mar e piratas', 'Marinha', 'Tesouro', 'Destroços e sucata', 'Templo e ruína', 'Prisão e cela', 'Masmorra e armadilha', 'Sala de tortura', 'Cemitério', 'Magia e alquimia']
/** Os objetos do menu do Objeto, nas partes, na ordem de leitura. */
const radiosDoObjeto = () => PARTES_DO_OBJETO.flatMap((parte) => radiosDe('Objeto', parte))

describe('Toolbar — grupos do protótipo consolidado (fatia 6)', () => {
  it('5 grupos com nome, na ordem: Escolher, Construir, Terreno, Esconder e revelar, Anotar', () => {
    render('select', 'brush')
    const grupos = Array.from(document.body.querySelectorAll('.lb-toolbar [role="group"]'))
    expect(grupos.map((g) => g.getAttribute('aria-label'))).toEqual(['Escolher', 'Construir', 'Terreno', 'Esconder e revelar', 'Anotar'])
    const nomes = grupos.map((g) => Array.from(g.querySelectorAll('.lb-ferr')).map((b) => b.getAttribute('aria-label')))
    expect(nomes).toEqual([
      ['Selecionar'],
      // 12/11/2026 (decisões do mestre): o Caminho saiu da barra (o Chão traça o caminho), a Construção
      // tem botão próprio colado no Objeto, a Água entra depois das Texturas e a Neblina virou Ambiente.
      // 31/12/2026: a Cidade saiu das variantes da Sala e ganhou botão próprio, ao lado dela.
      ['Parede', 'Porta', 'Sala', 'Cidade', 'Chão', 'Escada', 'Objeto', 'Construção', 'Luz'],
      // 16/11/2026 (Fase 6): o Ambiente virou Clima, e o Penhasco e o Barranco viraram um botão, o Desnível.
      // 15/12/2026: a Poça (ferramenta própria, fora da Água) entra logo depois dela.
      // 15/12/2026: a Poça virou o Perigo (Poça e Gás), no mesmo lugar.
      ['Desnível', 'Texturas', 'Água', 'Perigo', 'Carimbos', 'Clima'],
      ['Zona oculta', 'Pincel de revelar'],
      ['Desenho', 'Texto', 'Pino', 'Medir', 'Borracha'],
    ])
  })

  it('a placa de latão é uma só, decorativa, e só aparece depois de posta', () => {
    render('wall', 'brush')
    const placas = document.body.querySelectorAll('.lb-toolbar__placa')
    expect(placas).toHaveLength(1)
    expect(placas[0]?.getAttribute('aria-hidden')).toBe('true')
  })
})

describe('Toolbar — o botão que agrupa ferramentas não some', () => {
  it('com qualquer ferramenta do grupo na mão, e depois de voltar ao Selecionar, o botão continua na barra', () => {
    for (const { label, tools } of Object.values(TOOL_CLUSTERS)) {
      for (const tool of tools) {
        render(tool, 'brush')
        expect(buttonsNamed(label), `${label} com ${tool} na mão`).toHaveLength(1)
        render('select', 'brush')
        expect(buttonsNamed(label), `${label} depois de ${tool}`).toHaveLength(1)
      }
    }
  })
})

describe('Toolbar — botão Desenho', () => {
  it('não existe botão com nome de forma, e existe 1 "Desenho" com 1 cantinho', () => {
    render('select', 'brush')
    for (const shape of TOOL_CLUSTERS.drawing.tools) {
      expect(buttonsNamed(TOOL_LABELS[shape] ?? shape), shape).toHaveLength(0)
    }
    expect(buttonsNamed('Desenho')).toHaveLength(1)
    expect(buttonsNamed('Opções de Desenho')).toHaveLength(1)
    // Token escondido (FEATURES.tokenTool) e Texto/Medir/Borracha continuam soltos.
    expect(buttonsNamed('Token')).toHaveLength(0)
    expect(buttonsNamed('Texto')).toHaveLength(1)
  })

  it('activeTool=line: aria-pressed e balão "Desenho: Linha" com a tecla L', () => {
    render('line', 'brush')
    expect(desenho().getAttribute('aria-pressed')).toBe('true')
    expect(balaoDe(desenho())).toEqual({ texto: 'Desenho: Linha', tecla: 'L' })
  })

  it('com Selecionar ativo e lastDrawingTool=rect, o botão não está pressionado e o clique ativa rect', () => {
    const onSelectTool = render('select', 'rect')
    expect(desenho().getAttribute('aria-pressed')).toBe('false')
    expect(balaoDe(desenho())).toEqual({ texto: 'Desenho: Retângulo', tecla: 'R' })
    act(() => desenho().click())
    expect(onSelectTool).toHaveBeenCalledWith('rect')
  })

  it('o cantinho abre "Opções de Desenho" com Forma (7, com ícone) e, no Pincel, Modo e Textura do traço', () => {
    render('brush', 'brush')
    act(() => botao('Opções de Desenho').click())
    expect(menu('Desenho')).not.toBeNull()
    expect(gruposDoMenu('Desenho')).toEqual(['Forma', 'Modo', 'Textura do traço'])
    const shapes = radiosDe('Desenho', 'Forma')
    expect(shapes.map((r) => r.getAttribute('aria-label'))).toEqual(['Pincel', 'Linha', 'Curva', 'Círculo', 'Elipse', 'Retângulo', 'Polígono'])
    expect(shapes.every((r) => r.querySelector('svg'))).toBe(true)
  })

  it('com a Linha, o menu só tem Forma; escolher Elipse ativa a ferramenta e fecha', () => {
    const onSelectTool = render('line', 'line')
    act(() => botao('Opções de Desenho').click())
    expect(gruposDoMenu('Desenho')).toEqual(['Forma'])
    act(() => radiosDe('Desenho', 'Forma').find((r) => r.getAttribute('aria-label') === 'Elipse')?.click())
    expect(onSelectTool).toHaveBeenCalledWith('ellipse')
    expect(menu('Desenho')).toBeNull()
  })

  it('a descrição da opção vai para aria-describedby, fora do nome acessível (D10)', () => {
    render('line', 'line')
    act(() => botao('Opções de Desenho').click())
    const line = document.body.querySelector<HTMLButtonElement>('[role="radio"][aria-label="Linha"]')
    const descId = line?.getAttribute('aria-describedby')
    expect(descId).toBeTruthy()
    expect(document.getElementById(descId ?? '')?.textContent).toBe('Reta entre dois pontos (L)')
  })
})

describe('Toolbar — botão Sala (as quatro salas e a Região)', () => {
  it('não existe botão com nome de forma de sala; existe 1 "Sala" com 1 cantinho', () => {
    render('select', 'brush')
    for (const shape of TOOL_CLUSTERS.sala.tools.filter((tool) => tool !== 'room')) {
      expect(buttonsNamed(TOOL_LABELS[shape] ?? shape), shape).toHaveLength(0)
    }
    expect(buttonsNamed('Sala')).toHaveLength(1)
    expect(buttonsNamed('Opções de Sala')).toHaveLength(1)
  })

  it('o menu tem Forma com os nomes curtos; escolher Circular arma a Sala Circular e fecha', () => {
    const onSelectTool = render('select', 'brush')
    act(() => botao('Opções de Sala').click())
    expect(gruposDoMenu('Sala')).toEqual(['Forma', 'Preenchimento', 'Desenho da parede'])
    // 19/12/2026 (Cidade viva, B4): o pincel de Zona entrou no fim do botão Sala. 29/12/2026: a Caverna. 31/12/2026: a Cidade saiu daqui e ganhou botão próprio.
    expect(radiosDe('Sala', 'Forma').map((r) => r.getAttribute('aria-label'))).toEqual(['Retângulo', 'Circular', 'Polígono', 'Livre', 'Região', 'Zona', 'Caverna'])
    act(() => radiosDe('Sala', 'Forma').find((r) => r.getAttribute('aria-label') === 'Circular')?.click())
    expect(onSelectTool).toHaveBeenCalledWith('roomCircle')
    expect(menu('Sala')).toBeNull()
  })

  it('a última forma usada (até pela tecla) é a que o clique no botão arma de novo', () => {
    const onSelectTool = render('roomPolygon', 'brush')
    expect(botao('Sala').getAttribute('aria-pressed')).toBe('true')
    render('select', 'brush', onSelectTool)
    expect(botao('Sala').getAttribute('aria-pressed')).toBe('false')
    act(() => botao('Sala').click())
    expect(onSelectTool).toHaveBeenCalledWith('roomPolygon')
  })

  it('com o Polígono, o menu traz também os lados; com a Região, o preenchimento', () => {
    render('roomPolygon', 'brush')
    act(() => botao('Opções de Sala').click())
    // "Desenho da parede" (pedra ou linha, 29/10) fecha o menu das salas que fazem parede.
    expect(gruposDoMenu('Sala')).toEqual(['Forma', 'Preenchimento', 'Lados do polígono', 'Desenho da parede'])
  })
})

describe('Toolbar — botão Desnível (Relevo, Penhasco da costa e Abismo)', () => {
  it('um botão "Desnível" no lugar deles; o primeiro clique arma o Relevo', () => {
    const onSelectTool = render('select', 'brush')
    expect(buttonsNamed('Penhasco')).toHaveLength(0)
    expect(buttonsNamed('Barranco')).toHaveLength(0)
    act(() => botao('Desnível').click())
    expect(onSelectTool).toHaveBeenCalledWith('relevo')
  })

  it('o menu oferece as três caras; escolher Penhasco arma o Penhasco, e o botão fica marcado com ele', () => {
    const onSelectTool = render('barranco', 'brush')
    act(() => botao('Opções de Desnível').click())
    // 16/11/2026: a terceira cara, o Abismo (`lib/abismo.ts`).
    expect(radiosDe('Desnível', 'Cara').map((r) => r.getAttribute('aria-label'))).toEqual(['Relevo', 'Penhasco da costa', 'Abismo'])
    act(() => radiosDe('Desnível', 'Cara').find((r) => r.getAttribute('aria-label') === 'Penhasco da costa')?.click())
    expect(onSelectTool).toHaveBeenCalledWith('penhasco')
    render('penhasco', 'brush', onSelectTool)
    expect(botao('Desnível').getAttribute('aria-pressed')).toBe('true')
  })

  it('escolher Abismo arma o Abismo, e o botão fica marcado com ele', () => {
    const onSelectTool = render('barranco', 'brush')
    act(() => botao('Opções de Desnível').click())
    act(() => radiosDe('Desnível', 'Cara').find((r) => r.getAttribute('aria-label') === 'Abismo')?.click())
    expect(onSelectTool).toHaveBeenCalledWith('abismo')
    render('abismo', 'brush', onSelectTool)
    expect(botao('Desnível').getAttribute('aria-pressed')).toBe('true')
  })
})

describe('Toolbar — dica de ferramenta sem atalho', () => {
  // Sala livre, Caminho e Objetos nasceram sem letra (lib/keymap.ts). A dica dizia
  // "Sala: Sala livre ()": o parêntese vazio sugeria um atalho que não existe.
  it.each<[DrawingTool, string]>([
    ['roomFree', 'Sala'],
    // O Caminho saiu da barra em 12/11/2026; a Construção e a Água nasceram sem letra.
    ['mobilia', 'Objeto'],
    ['construcao', 'Construção'],
    ['agua', 'Água'],
  ])('%s: o balão não promete tecla', (tool, nomeDoBotao) => {
    render(tool, 'brush')
    const lido = balaoDe(botao(nomeDoBotao))
    expect(lido.texto).not.toContain('()')
    expect(lido.tecla).toBeNull()
  })

  it('ferramenta com atalho mostra a letra como tecla', () => {
    render('line', 'brush')
    expect(balaoDe(desenho()).tecla).toBe('L')
  })
})

describe('Toolbar — Sala livre: Parede e Arredondar', () => {
  it('com a Sala livre, o menu da Sala oferece Criar (Sala ou Parede) e Arredondar, acima do preenchimento', () => {
    render('roomFree', 'brush')
    act(() => botao('Opções de Sala').click())
    expect(gruposDoMenu('Sala')).toEqual(['Forma', 'Criar', 'Arredondar', 'Preenchimento', 'Desenho da parede'])
    expect(radiosDe('Sala', 'Criar').map((r) => r.getAttribute('aria-label'))).toEqual(['Sala', 'Parede'])
    expect(radiosDe('Sala', 'Arredondar').map((r) => r.getAttribute('aria-label'))).toEqual(['Desligado', 'Ligado'])
    // O padrão é o de hoje: Sala, cantos vivos.
    expect(radiosDe('Sala', 'Criar').map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false'])
    expect(radiosDe('Sala', 'Arredondar').map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false'])
  })

  it('escolher Parede e ligar Arredondar escreve nas preferências e fecha o menu', () => {
    const roomFreeKind: ToolVariantBindings['roomFreeKind'] = { value: 'sala', onChange: vi.fn() }
    const roomFreeRounded: ToolVariantBindings['roomFreeRounded'] = { value: false, onChange: vi.fn() }
    render('roomFree', 'brush', vi.fn(), { roomFreeKind, roomFreeRounded })
    act(() => botao('Opções de Sala').click())
    act(() => radiosDe('Sala', 'Criar').find((r) => r.getAttribute('aria-label') === 'Parede')?.click())
    expect(roomFreeKind.onChange).toHaveBeenCalledWith('parede')
    expect(menu('Sala')).toBeNull()
    act(() => botao('Opções de Sala').click())
    act(() => radiosDe('Sala', 'Arredondar').find((r) => r.getAttribute('aria-label') === 'Ligado')?.click())
    expect(roomFreeRounded.onChange).toHaveBeenCalledWith(true)
  })

  it('no modo Parede, a dica ensina a traçar parede (linha aberta, 2 pontos), não sala', () => {
    render('roomFree', 'brush', vi.fn(), { roomFreeKind: { value: 'parede', onChange: vi.fn() } })
    const dica = document.body.querySelector('.lb-hint')?.textContent ?? ''
    expect(dica).toContain('parede')
    expect(dica).toContain('2 pontos')
    expect(dica).not.toContain('sala')
  })
})

describe('Toolbar — Objeto (o móvel desenhado e a imagem)', () => {
  it('1 botão "Objeto" com 1 cantinho, na construção; Objetos e Peça não são mais botões', () => {
    render('select', 'brush')
    expect(buttonsNamed('Objeto')).toHaveLength(1)
    expect(buttonsNamed('Opções de Objeto')).toHaveLength(1)
    expect(buttonsNamed('Objetos')).toHaveLength(0)
    expect(buttonsNamed('Peça')).toHaveLength(0)
    expect(botao('Objeto').closest('[role="group"]')?.getAttribute('aria-label')).toBe('Construir')
  })

  it('o cantinho abre "Opções de Objeto" com Colocar e todos os objetos nas partes da ficha (lib/mobilia/gruposDoObjeto.ts), cada um com o próprio desenho, e Mesa marcada', () => {
    render('select', 'brush')
    act(() => botao('Opções de Objeto').click())
    expect(gruposDoMenu('Objeto')).toEqual(['Colocar', ...PARTES_DO_OBJETO])
    expect(radiosDe('Objeto', 'Colocar').map((r) => r.getAttribute('aria-label'))).toEqual(['Móvel', 'Imagem', 'Trilhos'])
    const radios = radiosDoObjeto()
    // Os 133 móveis de imagem das 8 salas (20/12/2026) têm a lista à parte (`moveisDeImagem.test.ts`): aqui, a conta e
    // o ícone emprestado de um parente. Os da arte nova (22/12/2026), a conta e o ícone próprio.
    const daArteNova = IDS_DA_ARTE_NOVA.map((id) => MOVEIS_DA_ARTE_NOVA[id].rotulo)
    const dasSalas = new Set([...IDS_DOS_MOVEIS_DAS_SALAS.map((id) => MOVEIS_DAS_SALAS[id].rotulo), ...daArteNova])
    const deAntes = radios.filter((r) => !dasSalas.has(r.getAttribute('aria-label') ?? ''))
    expect(radios).toHaveLength(deAntes.length + IDS_DOS_MOVEIS_DAS_SALAS.length + IDS_DA_ARTE_NOVA.length)
    // As mesmas partes da ficha da ferramenta (10/11/2026), com as categorias de 18/12/2026 (Casa, Cidade, Trabalho, Aventura, Mistério).
    // CONSTRUÇÕES (12/11/2026, decisão do mestre): as 19 construções (torres, moinho, mausoléu, poço, chafariz,
    // estátua, tendas...) saíram do Objeto para a ferramenta Construção (`lib/mobilia/construcoes.ts`): 176 - 19 = 157.
    expect(deAntes.map((r) => r.getAttribute('aria-label'))).toEqual([
      // Mesas e assentos.
      'Mesa', 'Cadeira', 'Mesa quadrada', 'Mesa redonda', 'Sofá', 'Poltrona', 'Banqueta', 'Cadeira de espaldar alto',
      'Centro de mesa', 'Mesa de caixote', 'Cadeira remendada', 'Cadeira de plástico',
      // Sala.
      'Aparador', 'Lareira', 'Estante de livros', 'Escrivaninha', 'Biombo', 'Piano',
      // Tapetes, luz e enfeites.
      'Tapete', 'Tapete longo', 'Candelabro de chão', 'Cortina de passagem', 'Vela no pires', 'Relógio de pé', 'Pintura',
      // Quarto.
      'Cama', 'Guarda-roupa', 'Criado-mudo com vela', 'Cama de casal', 'Berço', 'Catre desarrumado', 'Cama de caixotes', 'Cama de trapos',
      // Cozinha.
      'Armário de cozinha', 'Balcão', 'Fogão', 'Geladeira', 'Pia', 'Pratos', 'Caldeirão', 'Forno de pão',
      'Prateleira de potes', 'Mesa de corte', 'Gancho com carne pendurada', 'Fogareiro de ferro',
      // Banheiro.
      'Privada', 'Vaso sanitário moderno', 'Bidê', 'Suporte de papel', 'Banheira', 'Banheira moderna', 'Tina de madeira', 'Box de chuveiro',
      'Tapete de banheiro', 'Toalheiro', 'Lavatório com jarro', 'Gabinete de banheiro', 'Armário de banheiro', 'Prateleira de frascos', 'Cesto de roupa', 'Lixeira de pedal',
      'Prateleira de toalhas', 'Vaso com pia de aço', 'Chuveiro coletivo', 'Máquina de lavar',
      // Rua e calçada.
      'Placa de seta', 'Lampião', 'Banco de praça', 'Placa de loja pendurada', 'Poste de amarrar cavalos', 'Relógio de sol', 'Sino no suporte', 'Elevador antigo',
      'Fonte de parede', 'Poste de luz', 'Semáforo', 'Hidrante', 'Placa de trânsito', 'Lixeira de rua', 'Cone de trânsito', 'Ponto de ônibus',
      'Lance de degraus', 'Prédio de janelinhas', 'Relógio de fachada', 'Sobrado de telhado de ardósia',
      // Veículos e transporte.
      'Carroça', 'Liteira', 'Carro antigo', 'Trenó', 'Carro moderno',
      // Jardim e quintal.
      'Cerca', 'Jardineira', 'Vaso de planta', 'Fogueira', 'Fogo', 'Muro de fogo', 'Ponte', 'Varal de roupa',
      'Horta', 'Canteiro de flores', 'Muro baixo de pedra', 'Carrinho de mão', 'Deck de madeira', 'Mesa de pátio', 'Cerca de alambrado', 'Banco de tronco',
      'Estufa de vidro',
      // Esgoto e canal.
      'Bueiro', 'Cano', 'Saída de esgoto', 'Comporta', 'Fungos pequenos', 'Fungos médios', 'Fungos grandes', 'Degraus para o canal',
      'Cisterna',
      // Feira e barraca.
      'Quadro de avisos', 'Cata-vento de brinquedo', 'Banca de frutas', 'Toldo listrado', 'Balança de mercador', 'Gaiola com aves', 'Rolos de tecido', 'Palco de bardo',
      'Barril de peixe', 'Banca de especiarias',
      // Taverna e festa.
      'Balcão de taverna', 'Alvo de dardos', 'Mesa de queda de braço', 'Varal de bandeirinhas', 'Varal de lanternas', 'Mastro de fitas', 'Caixa de fogos de artifício', 'Barraca de jogos da feira',
      'Barraca de comida com fogareiro', 'Churrasqueira', 'Harpa', 'Tambores',
      // Os móveis de imagem da taverna, lote 1 (20/12/2026).
      'Prateleira de garrafas', 'Banco de encosto alto', 'Barril no cavalete', 'Lareira de coifa', 'Lareira central', 'Mesa redonda de seis',
      'Banco corrido',
      // Lazer, jogo e esporte.
      'Campinho de futebol', 'Boneco de treino', 'Alvo de arco e flecha', 'Mesa de jogo', 'Ringue de luta', 'Balanço', 'Mesa de sinuca', 'Rede de dormir',
      'Guarda-sol com espreguiçadeira', 'Toalha de piquenique', 'Xadrez gigante de jardim', 'Boliche de grama', 'Gangorra', 'Escorregador', 'Aquário', 'Ofurô',
      'Telescópio', 'Globo terrestre', 'Pebolim', 'Arquibancada de torneio', 'Liça de justa', 'Armário de vestiário', 'Balaustrada de camarote', 'Boneco de neve',
      // Armazenagem.
      'Barril', 'Caixa', 'Baú', 'Sacos de grão', 'Prateleira de depósito', 'Pilha de caixas', 'Barris deitados', 'Tonel de adega',
      'Ânforas de barro', 'Cesto de vime', 'Cofre', 'Trouxa de roupa',
      // Escritório e delegacia.
      'Cadeira giratória', 'Máquina de escrever', 'Mesa com computador',
      // Hospital e necrotério.
      'Mesa de autópsia', 'Maca com lençol', 'Câmara frigorífica', 'Bandeja de instrumentos', 'Esterilizador', 'Panelas e bacias', 'Leito hospitalar',
      // Perícia e laboratório.
      'Mesa de laboratório', 'Luminária articulada', 'Tanque de vidro',
      // Obra e canteiro.
      'Viga treliçada', 'Guindaste de torre',
      // Ferraria e oficina.
      'Fornalha de ferreiro', 'Bigorna', 'Balde de água', 'Bancada de ferramentas', 'Pedra de amolar', 'Suporte de armas', 'Fole', 'Manequim com armadura',
      'Pilha de lingotes', 'Serra', 'Autômato', 'Roda de empurrar',
      // Mina.
      'Carrinho de mina', 'Trilho de mina', 'Escora de mina', 'Pilha de minério',
      // Fábrica e usina.
      'Caldeira a vapor', 'Chaminé industrial', 'Caldeira colossal', 'Tambor químico',
      'Guarda-corpo de aço', 'Bomba de pistão', 'Cadinho de fundição', 'Coluna de descarga', 'Cuba de composto', 'Destilador industrial', 'Dínamo gigante',
      'Escada de marinheiro', 'Quadro de disjuntores', 'Ventilador gigante',
      // Canos e engrenagens (29/12/2026): os que vieram da ferraria e da fábrica.
      'Engrenagem', 'Mostrador de relógio', 'Painel de válvulas', 'Tubulão', 'Tubulão em pé', 'Feixe de canos', 'Respiro blindado',
      // Fazenda.
      'Troncos', 'Feno', 'Espantalho', 'Cocho', 'Colmeia', 'Arado', 'Toco com machado cravado', 'Plantação em fileiras',
      'Tear', 'Roca de fiar', 'Lagar', 'Mó de pedra', 'Roda de carroça', 'Casinha de cachorro',
      // Porto e navio.
      'Canhão', 'Âncora', 'Cordas enroladas', 'Timão', 'Bote', 'Rede de pesca', 'Píer', 'Caixote de peixe',
      'Bússola de ampulheta', 'Bússola de esfera', 'Bússola de pedestal', 'Estante de bússolas', 'Mesa de calibragem',
      // Castelo.
      'Trono', 'Cama de dossel', 'Estandarte de pé', 'Tapeçaria de parede', 'Lustre de velas', 'Panóplia', 'Mesa de banquete posta', 'Bancos de capela',
      'Mesa de guerra', 'Poleiro de falcão', 'Aljavas e feixes de flechas', 'Estátua de cavalo', 'Estátua de cavalo sem pedestal', 'Ponte levadiça', 'Peça de xadrez gigante',
      // Cerco e defesa.
      'Catapulta', 'Balista', 'Aríete com teto', 'Escada de cerco', 'Cavalo de frisa', 'Pilha de balas de canhão', 'Tacho de óleo quente', 'Canhão colossal',
      'Canhão colossal visto de frente', 'Canhão de casamata', 'Canhão de muralha', 'Torreta em domo', 'Parapeito com ameias', 'Canhão antiaéreo', 'Canhão de jato', 'Canhão longo',
      'Canhão órgão', 'Cúpula blindada', 'Morteiro de cerco', 'Prateleira de canos de canhão',
      // Base militar.
      'Sacos de areia', 'Caixas de munição', 'Ouriço antitanque', 'Arame farpado em rolo', 'Barreira de concreto', 'Cancela listrada', 'Beliche', 'Armário de ferro',
      'Rádio de campanha', 'Holofote', 'Rede de camuflagem', 'Metralhadora no tripé', 'Paletes de madeira', 'Gerador', 'Mastro com bandeira', 'Mastro de sinais',
      // Mar e piratas.
      'Caracol-telefone', 'Caracol-câmera', 'Caracol-telefone dourado', 'Cartaz de procurado', 'Fruta de espirais', 'Bandeira pirata', 'Mesa de navegação', 'Laranjeira em canteiro',
      'Prato de carne no osso', 'Prancha do navio', 'Esqueleto de peixe gigante', 'Navio na garrafa', 'Concha mágica', 'Lanterna de pedra japonesa',
      // Tesouro.
      'Barra de ouro', 'Monte de ouro', 'Moeda de ouro', 'Monte de moedas de ouro', 'Diamante', 'Monte de diamantes', 'Joia', 'Monte de joias',
      // Destroços e sucata.
      'Destroços de madeira', 'Sucata de metal: chapas', 'Sucata de metal: engrenagens', 'Sucata de metal: tambores', 'Escombros de pedra', 'Ossos', 'Carroça quebrada', 'Barril quebrado',
      'Caixa quebrada', 'Viga caída', 'Armadura enferrujada', 'Armadura despedaçada', 'Crânio', 'Monte de entulho', 'Ossada gigante',
      // Templo e ruína.
      'Altar', 'Braseiro', 'Coluna quebrada', 'Altar redondo', 'Laje de sacrifício', 'Pilar com braseiro', 'Coluna lisa', 'Pilastra quadrada',
      'Muro em ruína', 'Pedestal entalhado', 'Coluna com glifos', 'Estela entalhada', 'Cabeça colossal', 'Ídolo dourado', 'Coluna egípcia', 'Frontão de templo',
      // Prisão e cela.
      'Cela com grade', 'Corrente', 'Cadeira de ferro', 'Mesa de ferro', 'Catre de ferro', 'Esteira de palha', 'Balde de dejetos', 'Grilhões de parede',
      'Bola de ferro com corrente', 'Latrina de cela', 'Banco de pedra', 'Mesa do carcereiro', 'Quadro de chaves', 'Jaula de chão', 'Baú de ferro', 'Grade de corredor',
      'Pertences confiscados', 'Mesinha de cela', 'Portão de jaula',
      // Masmorra e armadilha.
      'Armadura', 'Armadilha de espinhos', 'Teia de aranha', 'Tocha de parede', 'Tocha de pé', 'Alçapão', 'Corpo amortalhado', 'Lanterna gradeada de parede',
      'Placa de pressão', 'Escada de mão', 'Corrente pendurada', 'Lâmina pendular', 'Respiradouro vulcânico', 'Estaca com crânio', 'Pilar de ossos', 'Alavanca de parede',
      'Alavanca de chão', 'Painel de alavancas', 'Manivela de válvula',
      // Sala de tortura.
      'Potro de tortura', 'Dama de ferro', 'Tronco de prisioneiro', 'Gaiola suspensa', 'Cadeira de interrogatório', 'Mesa de instrumentos de tortura', 'Sangue no chão', 'Ralo de masmorra',
      'Tábua de pregos', 'Cepo do carrasco', 'Poste de açoite', 'Prancha de tortura', 'Braseiro com ferros de marcar', 'Roda de tortura', 'Guilhotina', 'Guincho de corrente',
      'Poço de sangue',
      // Cemitério.
      'Lápide', 'Cova', 'Caixão', 'Caixão aberto', 'Cruz de madeira', 'Cerca de ferro', 'Pá cravada na terra', 'Velas e oferendas',
      'Túmulo de pedra', 'Lápide torta', 'Sarcófago entreaberto', 'Sarcófago de bronze', 'Caixão de ferro', 'Laje tumular', 'Nicho funerário', 'Urna funerária',
      'Sarcófago de cristais', 'Relicário de cristal', 'Laje tumular acesa', 'Ossário',
      // Magia e alquimia.
      'Círculo mágico', 'Estante de poções', 'Bola de cristal', 'Pedestal com livro aberto', 'Globo de luz rubra', 'Selo de órbitas', 'Pedestal com cristal', 'Arandela de cristal',
      'Braseiro de chama fria', 'Selo de cristal', 'Portal mágico', 'Esfera armilar',
    ])
    const desenhos = radios.map((r) => r.querySelector('svg')?.innerHTML ?? '')
    expect(desenhos.every((svg) => svg !== '')).toBe(true)
    // 275 menos a natureza que foi para o Carimbo na Fase 6 (pedras e rochas, toco de árvore, árvore seca e a sebe),
    // mais a caixa quebrada (16/11/2026) e as duas estátuas de cavalo (21/11/2026): cada um com um desenho diferente.
    // E a pintura de parede (28/11/2026): 390. E as quatro alavancas (07/12/2026): 394. E os cinco do esgoto (08/12/2026): 399.
    // E os 20 da leva de 14/12/2026: 419. E os 26 da de 15/12/2026: 445. E os 6 móveis de imagem da taverna (20/12/2026): 451.
    // Os 133 das 8 salas (20/12/2026) emprestam o ícone de um parente: o número de desenhos diferentes não muda. Os 48 da
    // arte nova (22/12/2026) têm cada um o seu: 499. E a mesa de alquimia (23/12/2026, 079b55619), com o dela: 500.
    // Os 18 da Marinha (25/12/2026) emprestam também, 4 deles de Construções (a torre de rádio, o farol, a guarita e a
    // antena parabólica): 504. O caça-níquel e o pachinko deixaram de dividir um ícone (27/12/2026, 2762ee9fb): 506.
    // Os 10 da cena do crime (28/12/2026), cada um com o seu: 516. E os 12 da delegacia (28/12/2026): 528.
    // E os 9 do transporte e os 10 aparelhos (28/12/2026), cada um com o seu: 547. E os 20 da loja e da rua (28/12/2026): 567.
    // E os 18 da casa de hoje e do hospital (28/12/2026): 585. E os 16 do laboratório e da obra (28/12/2026): 601.
    // E os 24 da sala de rádio (29/12/2026): 625. E os 28 da mina e da caverna (29/12/2026): 653.
    // E os 22 da casa de máquinas (29/12/2026): 675. E os 12 do céu (30/12/2026): 687. E os 10 das bases no céu (30/12/2026): 697.
    // E os 16 da base de transmissão por fora (30/12/2026): 713.
    // E as 11 dos pontos turísticos (30/12/2026): 724. E os 10 do vulcão (30/12/2026): 734. E as 16 do dieselpunk (31/12/2026): 750.
    // E as 26 da Marinha (31/12/2026): 776. E as 17 da 2ª parte dos pontos turísticos (31/12/2026): 793. E as 13 do frostpunk (31/12/2026): 806.
    // E as 9 das megaestruturas (31/12/2026): 815.
    expect(new Set(desenhos).size).toBe(815)
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(radios.map((_, i) => (i === 0 ? 'true' : 'false')))
  })

  it('escolher Barril muda a preferência, fecha o menu, não troca de ferramenta, e a barra ecoa "Próximo objeto Barril"', () => {
    const mobiliaTipo: ToolVariantBindings['mobiliaTipo'] = { value: 'mesa', onChange: vi.fn() }
    const onSelectTool = render('select', 'brush', vi.fn(), { mobiliaTipo })
    act(() => botao('Opções de Objeto').click())
    act(() => radiosDoObjeto().find((r) => r.getAttribute('aria-label') === 'Barril')?.click())
    expect(mobiliaTipo.onChange).toHaveBeenCalledWith('barril')
    expect(menu('Objeto')).toBeNull()
    expect(onSelectTool).not.toHaveBeenCalled()
    // O App grava a escolha no mapStore e a barra re-renderiza com o valor novo.
    render('select', 'brush', onSelectTool, { mobiliaTipo: { value: 'barril', onChange: mobiliaTipo.onChange } })
    const balao = document.body.querySelector('.lb-hint')?.textContent ?? ''
    expect(balao).toContain('Próximo objeto')
    expect(balao).toContain('Barril')
    // O menu abre com mais de setecentos desenhos: com a máquina cheia passa dos 5 s de fábrica (30/12/2026).
  }, 20_000)

  it('o botão ativa o móvel; ativo, fica pressionado e a dica ensina o clique no mapa', () => {
    const onSelectTool = render('select', 'brush')
    act(() => botao('Objeto').click())
    expect(onSelectTool).toHaveBeenCalledWith('mobilia')
    render('mobilia', 'brush', onSelectTool)
    expect(botao('Objeto').getAttribute('aria-pressed')).toBe('true')
    expect(document.body.querySelector('.lb-hint')?.textContent).toContain('clique no mapa')
  })

  it('Imagem arma a Peça (B), e o botão passa a mostrar a Peça', () => {
    const onSelectTool = render('select', 'brush')
    act(() => botao('Opções de Objeto').click())
    act(() => radiosDe('Objeto', 'Colocar').find((r) => r.getAttribute('aria-label') === 'Imagem')?.click())
    expect(onSelectTool).toHaveBeenCalledWith('prop')
    render('prop', 'brush', onSelectTool)
    expect(balaoDe(botao('Objeto'))).toEqual({ texto: 'Objeto: Imagem', tecla: 'B' })
  })
})

describe('Toolbar — clique direito e segurar abrem as variantes', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('clique direito no botão abre o menu e arma a ferramenta', () => {
    const onSelectTool = render('select', 'brush')
    const evento = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    act(() => botao('Porta').dispatchEvent(evento))
    expect(evento.defaultPrevented).toBe(true)
    expect(menu('Porta')).not.toBeNull()
    expect(onSelectTool).toHaveBeenCalledWith('door')
  })

  it('ferramenta sem variantes deixa o clique direito em paz', () => {
    render('select', 'brush')
    const evento = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    act(() => botao('Luz').dispatchEvent(evento))
    expect(evento.defaultPrevented).toBe(false)
  })

  it('segurar o botão abre o menu; soltar antes do tempo é só um clique', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    render('wall', 'brush')
    act(() => botao('Parede').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' })))
    act(() => vi.advanceTimersByTime(300))
    act(() => botao('Parede').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerType: 'mouse' })))
    act(() => vi.advanceTimersByTime(600))
    expect(menu('Parede')).toBeNull()
    act(() => botao('Parede').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' })))
    act(() => vi.advanceTimersByTime(450))
    expect(menu('Parede')).not.toBeNull()
  })
})
