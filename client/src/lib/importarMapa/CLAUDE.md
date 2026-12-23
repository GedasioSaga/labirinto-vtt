# client/src/lib/importarMapa: o mapa pronto (.dd2vtt, .uvtt, .df2vtt)

Item 27 do goal de 22/12/2026. Livro › Arquivo › "Importar mapa pronto". O formato é o Universal VTT: um JSON com a imagem
em base64 e as paredes, as portas e as luzes medidas em casas.

## O que mora aqui
- `lerUvtt.ts` (`lerUvtt`): o texto do arquivo vira `MapaUvtt`, em casas e já com a origem tirada. Arquivo quebrado volta com a frase para o mestre; peça torta sai sozinha e é contada em `ignorados`.
- `linhasDoUvtt.ts` (`segmentosDasLinhas`): as linhas de parede viram segmentos. Enxuga a curva cheia de pontinhos (em trechos de 500 pontos, para a linha comprida não estourar a pilha), abre o vão onde há porta e corta na beira do mapa. O vão aceita a porta até 0,25 casa fora da linha (ou 20% da largura dela) e liga a parede à porta com um batente; a parede que só cruza a porta fica inteira.
- `mapaDoUvtt.ts` (`mapaDoUvtt`, `resumoDoImportado`): o `MapData` e a frase do aviso. Puro.
- `paredesDaImagem.ts` (`comParedesDaImagem`, `soNaImagem`): a marca `naImagem` da parede que a arte já desenha. A tela do jogador só a pinta enquanto a imagem não está lá; a porta pinta sempre (`aImagemPinta`). Quem chama: `lib/fogFilter.ts` e `net/sessao/recorteNaSessao.ts` (o recorte), `player/vista/camadasDoMapa.ts` e `player/vista/sombrasNaCena.ts` (o desenho).
- `importarUvtt.ts` (`importarUvtt`): o único com disco. Escolhe o arquivo, lê, reduz a imagem e grava a pasta do mapa. A pasta só nasce depois de o arquivo ser aceito.

## Regras
- A grade sai da largura da imagem gravada, não do `pixels_per_grid`: o fundo é pintado em tamanho natural.
- Parede e janela nascem `hidden` e `naImagem`; a porta nasce à vista, para abrir e fechar no desenho, e também leva `naImagem`: virada secreta, o recorte a emenda com as vizinhas (parede com a marca e parede sem ela, na mesma reta, denunciariam a passagem). O disfarce da sala secreta copia a marca da vizinha (`lib/nevoa/paredesDaPortaSecreta.ts`).
- Quem lê as paredes pelo que o jogador vê (`hidden`) passa antes por `comParedesDaImagem`: o recorte (`lib/fogFilter.ts`, `net/sessao/recorteNaSessao.ts`) e a abertura "olhar para baixo" (`lib/nevoa/andarVistoDeCima.ts`).
- A porta secreta que a imagem desenha sai da imagem do jogador: por cima dela vai um trecho liso da mesma parede, trazido ao longo dela (`lib/fundo/paredesTapadas.ts` diz onde tapar e de onde copiar, só pela planta; `lib/fundo/remendoDaParede.ts` escolhe o trecho pela imagem). Vale também para quem já a tinha visto, e revelar devolve a imagem de verdade. Sem parede lisa ao lado (quina, fim de corredor, duas portas juntas, vão largo) não se inventa: a imagem continua a mostrar a porta e a ficha dela avisa o mestre (`lib/fundo/portaNaImagem.ts`, a mesma conta). A folha ou o arco desenhado que passa de meia casa da parede também dá o aviso: a ficha abre a imagem e procura (`lib/fundo/folhaNaImagem.ts`).
- A zona oculta que passa por cima de uma parede usa o mesmo trecho liso, e o chão de cada lado só copia do mesmo cômodo (`lib/fundo/comodos.ts`). Criada em cima do que o jogador já viu, a imagem dele troca na hora. A ficha da zona avisa o mestre que a emenda pode aparecer na beira.
- Passagem com `closed: false` é janela no `.dd2vtt` e porta aberta nos outros dois.
- A frase do aviso conta tudo o que não entrou: a peça torta (sem medida, ou passagem menor que 0,05 casa) e a porta, janela ou luz fora da beira do mapa. As paredes de fora não contam: o arquivo de um recorte sempre as traz.
- A imagem vai aos jogadores em pedaços, só do que cada um conhece: `lib/fundo/`, `net/sessao/fundoNaSessao.ts`, `net/ponte/fundoNaPonte.ts`, `player/vista/fundoNaCena.ts`. O arquivo e o caminho dele nunca vão.

## Como testar
- `npx vitest run src/lib/importarMapa/importarUvtt.test.ts` (o arquivo inteiro e os quebrados).
- `npx vitest run src/net/hostSession.fundoSecreto.test.ts` (a sala secreta não sai no recorte da imagem, e dois segredos em pisos diferentes levam cada um o seu chão).
- `npx vitest run src/lib/fundo/emendas.test.ts` (o tom da beira do remendo nunca vem do segredo).
- `e2e/task-jornada-importar-mapa.spec.ts` (mestre e jogadora, só por cliques; a porta secreta é procurada nos bytes das folhas que saem para ela).
