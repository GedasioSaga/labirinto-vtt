# Lote M7: cena de crime (10 objetos)

Lista do desenho da Onda 1 da Cidade viva, a partir de `docs/planos/cidade-viva/PARTE-3-CATALOGO-EPOCA-MODERNOS.md`
("(E) Os lotes modernos"). Pedido do dono (17/12, 22:31): "quero fazer um de investigação no ano atual".
Volta 1 escrita em 17/12/2026, 23:22; **volta 2** em 18/12/2026, 00:24, depois do FALTA do conselho. As trocas da
volta 2 são DECISÃO DO CLAUDE, para o lote virar investigação e não cenário. ★ = vai na primeira cena.

## O que mudou na volta 2

- Saiu o Tripé com flash; entrou o **Celular no chão** (tela trincada; a tela acesa é opção liga/desliga).
- Saiu o Cavalete "POLÍCIA", porque a fita já faz a barreira; entrou a **Mancha de luminol** (de chão, nasce
  invisível; o brilho azul é opção liga/desliga do mestre).
- Saiu o Saco mortuário, porque repete o Corpo amortalhado; entrou a **Marca de arrasto** (de chão, estica como as
  pegadas e mostra que o corpo foi movido).
- O marcador de prova ganhou o número na face de cima, legível em 0,4 casa, e o molde de função com registro.
- Tamanhos novos: pistola 0,35 x 0,25 casa; maleta 0,6 x 0,5 casa.

## Como se desenha

- 1 desenhista (`designer-opus`, xhigh), em sequência: pasta `a` (itens 1 a 3), `b` (4 a 6) e `c` (7 a 10).
- Nada entra no catálogo: `lib/mobilia/tipos.ts`, `pecasNovas.ts`, `doGrupoDoObjeto/`, `epocaDoObjeto.ts`,
  `moveis/index.ts`, `moveis/contexto.ts` e `components/icons.tsx` são do integrador, na Onda 3.
- **Onde escrever.** Só arquivo novo em `client/src/texturas/meioTermo/moveis/`. A folha só lê `moveis/*.ts` e
  `moveis/versoes/*.ts` (o `import.meta.glob` de `folhaDeObjetosNovos.test.ts:139`). Objeto simples é um arquivo no
  topo de `moveis/`. Objeto complexo mora em `moveis/do<Nome>/` e ganha um arquivo de entrada no topo de `moveis/`
  que o reexporta, como o `bombaDePistao.ts` faz com `doBombaDePistao/`.
- **A folha.** Sai por `moveis/folhaDeObjetosNovos.test.ts`, em `tmp/cidade-viva/lote-M7/<letra>/folha.png`. Cada
  objeto entra como item novo do pedido (`arquivo`, `exporta`, `nome`, `largura`, `altura`, `perfil`, `materiais`,
  `chao`). O tamanho abaixo é a pegada em casas (largura x altura).
  - Objeto de chão: `"chao": true` (rente, por baixo dos outros, como o Sangue no chão) e `"materiais": {}`.
  - Objeto que não é de chão: `"perfil": { "modo": "derivado" }`, tomando a cerca de ferro como referência
    (`daTresQuartos/perfisPrimeiraMetade.ts:302`, `cercaDeFerro: DERIVADO`), e `"materiais": {}`.
  - A fita, as pegadas e a marca de arrasto entram **duas vezes** no pedido: com a largura da lista e com largura 4,
    para provar que esticam.
- **Opção que muda o desenho** (o número, a tela acesa, o brilho): o desenho é uma função que recebe o valor, e o
  arquivo exporta também um registro com os casos da folha. Cada caso é um `MontarMovel` pronto, e não um valor:
  `um: montarMarcador(1)`, tipado `Readonly<Record<'um' | 'sete' | 'vinte', MontarMovel>>`. O kit só aceita função
  montadora (`folhaDeObjetosNovos.test.ts:186-190`), e o mesmo vale para `{ apagada, acesa }`. O pedido aponta para o caso: `"exporta": "<registro>.um"`,
  como as versões do registro (`folhaDeObjetosNovos.testkit.ts:66`, "versoesDoBau.aberto"). A opção na ficha é do
  integrador; o desenhista só expõe a entrada.
- **Peça que estica** segue a cerca de ferro (`lib/mobilia/pecasNovas.ts:330-332`): corre pelo lado maior e,
  esticada, ganha mais peças, nunca peças mais largas.
- Estilo Meio-Termo, arte original, nenhuma marca real.
- O sangue não entra em nenhum destes desenhos: ele é o objeto à parte `sangueNoChao`.
- Categoria de todos: Perícia e laboratório (`periciaELaboratorio`), que nasce na etapa 2 da parte 3 (Onda 2).
- **Risco:** a folha importa `./index`, que carrega `doBombaDePistao/` e `doCorpoEmPe/`, sujos em outra sessão. Se a
  folha não abrir por causa deles, o desenhista avisa a sessão principal e **não mexe lá**.
- Pronto quando: as 3 folhas gravadas e aceitas pela sessão principal, e nada mudado fora dos arquivos novos de
  `moveis/` e de `tmp/cidade-viva/lote-M7/`.

## A lista

1. **Fita de isolamento** (`fitaDeIsolamento`) ★. A fita zebrada que fecha o local do crime. Tamanho: 2 x 0,3 casas
   (e 4 x 0,3 no pedido); chão: não. Época: moderno. Categoria: Perícia e laboratório. Desenho: fita amarela com
   listras pretas diagonais, esticada com uma leve barriga entre estacas baixas; trecho reto pelo lado maior.
   **REGRA NOVA:** uma estaca a cada 2 casas. A cerca de ferro só tem pilarete nas pontas e ganha barras ao esticar;
   a fita é a primeira peça que ganha suporte no meio pela distância. Esticada a 4 casas, tem 3 estacas.
2. **Marcador de prova** (`marcadorDeProva`) ★. A plaquinha numerada que o perito põe ao lado de cada pista.
   Tamanho: 0,4 x 0,4 casa; chão: não. Época: moderno. Categoria: Perícia e laboratório. Desenho: placa amarela
   dobrada em tenda; o número preto fica na face que se vê **de cima** e é legível com 0,4 casa (a folha prova no
   tamanho de mesa, 1x). É uma função que recebe o número (1 a 20), mais um registro exportado `{ um, sete, vinte }`;
   o pedido usa `"exporta": "<registro>.um"` (e `.sete`, `.vinte`). O integrador cria duas opções na ficha: o número
   e a **nota da pista**, um texto só do mestre, que nunca vai ao jogador e não aparece no desenho.
3. **Contorno de giz** (`contornoDeGiz`) ★. O traço de giz onde o corpo caiu. Tamanho: 1,7 x 1,1 casas; chão: sim.
   Época: moderno. Categoria: Perícia e laboratório. Desenho: linha branca de giz, um pouco falhada, de um corpo
   caído de lado, com um braço dobrado acima da cabeça e as pernas abertas; só o contorno, nada dentro.
4. **Cápsulas no chão** (`capsulasNoChao`) ★. Os estojos vazios que sobram do tiro. Tamanho: 0,8 x 0,5 casa;
   chão: sim. Época: moderno. Categoria: Perícia e laboratório. Desenho: seis cápsulas de latão do mesmo tamanho,
   espalhadas e deitadas em direções diferentes, com um brilho pequeno na boca; nenhuma bala inteira.
5. **Pegadas no chão** (`pegadasNoChao`). Um rastro de passos saindo da cena. Tamanho: 2 x 0,5 casas (e 4 x 0,5 no
   pedido); chão: sim. Época: ambas (serve também à investigação medieval). Categoria: Perícia e laboratório.
   Desenho: pegadas alternadas, esquerda e direita, de sola lisa de bota (sem desenho de tênis, para servir às duas
   épocas), em barro escuro; correm pelo lado maior e, esticadas, ganham mais passos, nunca passos maiores.
6. **Maleta de perícia** (`maletaDePericia`) ★. A maleta aberta do perito, com o material de coleta. Tamanho:
   0,6 x 0,5 casa; chão: não. Época: moderno. Categoria: Perícia e laboratório. Desenho: maleta de alumínio aberta,
   tampa em pé atrás, bandejas com pincel de pó, frascos, saquinhos de prova e um par de luvas azuis.
7. **Marca de arrasto** (`marcaDeArrasto`). O rastro de algo pesado puxado pelo chão: mostra que o corpo foi
   movido. Tamanho: 2 x 0,6 casas (e 4 x 0,6 no pedido); chão: sim. Época: ambas (rastro na poeira serve a qualquer
   época). Categoria: Perícia e laboratório. Desenho: duas faixas paralelas de poeira raspada, de borda irregular,
   com riscos finos no sentido do puxão e um pouco de terra empurrada na ponta de saída; estica como as pegadas
   (mais trecho, nunca faixa mais larga). Sem sangue: o sangue, se o mestre quiser, é o Sangue no chão por cima.
8. **Mancha de luminol** (`manchaDeLuminol`). O sangue limpo que só aparece com o reagente. Tamanho: 1,2 x 0,9
   casa; chão: sim. Época: moderno. Categoria: Perícia e laboratório. Desenho: nasce invisível; com o brilho ligado
   (opção liga/desliga do mestre), uma mancha de respingos e de pano passado em azul-esverdeado claro, com a borda
   mais acesa que o meio. É brilho pintado, sem luz em volta. Função que recebe o ligado, mais o registro
   `{ apagada, acesa }`. O pedido da folha leva SÓ `manchaDeLuminol.acesa`: a apagada é vazia, e cena vazia dá
   `limitesDaCena` com Infinity (`motor.ts:670-676`) e altura NaN no lado a lado (`folhaDeObjetosNovos.test.ts:367-375`),
   o que pode quebrar a folha inteira da pasta. O desenhista confere à parte que a apagada é vazia
   (`cena.partes.length === 0`) e relata. O celular apagado não é vazio e entra normal nos dois casos.
9. **Pistola no chão** (`pistolaNoChao`). A arma largada na cena. Tamanho: 0,35 x 0,25 casa; chão: sim. Época:
   moderno. Categoria: Perícia e laboratório. Desenho: pistola preta fosca deitada de lado, genérica (sem modelo nem
   marca que se reconheça), cano apontando para um canto e um brilho leve no ferrolho.
10. **Celular no chão** (`celularNoChao`). O telefone da vítima ou do suspeito, caído com a tela trincada. Tamanho:
    0,3 x 0,2 casa; chão: sim. Época: moderno. Categoria: Perícia e laboratório. Desenho: aparelho retangular de
    cantos redondos, capa escura, tela com uma trinca em teia saindo de um canto; com a tela acesa (opção
    liga/desliga), a tela fica clara e a trinca aparece mais escura por cima. Função que recebe o aceso, mais o
    registro `{ apagada, acesa }`; a folha mostra os dois.

Os ids entre crases são sugestão do W3; o integrador confirma ao registrar.

## Ideias para outro lote

- **Cacos de vidro** (época ambas, de chão). Ficaram de fora para o lote seguir com 10 objetos, todos de pista. Os
  cacos são cenário: contam que algo quebrou (janela, garrafa, vitrine), mas não apontam quem nem como, e servem
  às duas épocas, então cabem melhor num lote de destroços ou de casa.

## Como ficou (28/12/2026)

- Os 10 entraram pela tabela da arte nova (`client/src/lib/mobilia/doMovelDaArteNova/moveis.ts`), na Perícia e laboratório.
- O número do marcador é a **versão** da peça, de 1 a 20: vai com ela, copia e cola, e a jogadora lê no desenho.
- A mancha de luminol tem só a cara acesa, e **nasce com o "Oculto" ligado** (`nasceOculta`): revelar é tirar o Oculto.
- A tela acesa do celular é versão (Tela apagada, Tela acesa, Tocando, Virado para baixo).
- Em 28/12/2026, no lote M9: a peça passou a se chamar **Celular**, ganhou a versão Sem trinca e aparece também em
  Aparelhos e eletrônicos. O celular (0,45 x 0,3) e a pistola (0,5 x 0,35) cresceram de fábrica, para se reconhecerem no zoom
  de 100%. O que já está no mapa guarda a medida dele.
- Pistola, celular, marcador e maleta ficam por cima dos móveis; giz, cápsulas, pegadas, arrasto e luminol, no chão.
- Nenhuma barra a passagem, nem a fita: quem quer fechar o caminho liga a chave na ficha dela.
- Não entrou: a **nota da pista** do marcador (um texto só do mestre). Fica para outro item.

## Referências

Tudo é desenho nosso, por código. Das fontes saíram só medidas, cores e o jeito das coisas: nenhuma imagem foi copiada, decalcada
nem guardada no repositório.

| Peça | O que a referência ensinou | Fonte e licença |
|---|---|---|
| Fita de isolamento | faixa de uns 7,5 cm; amarela e preta, ou vermelha e branca, em diagonal | Wikipedia, "Barricade tape" (CC BY-SA 4.0); medida de uma fita de 3 polegadas da Uline (S-22041, só a medida) |
| Marcador de prova | tenda dobrada de uns 7,5 cm, amarela, com o número preto na aba | foto "Crime scene markers at Tonic bar 2017-12 jeh", Jim.henderson, Wikimedia Commons (CC BY-SA 4.0); medidas das tendas da Safariland e da Ward's (só a medida) |
| Contorno de giz | o branco com halo de pó e falhas, em cima da calçada clara | foto "CrimeSceneMarkingsAachen", Túrelio, Wikimedia Commons (CC BY-SA 3.0 de) |
| Cápsulas no chão | estojo de 19,15 mm com aro de 9,96 mm: comprido como dois calibres | Wikipedia, "9×19mm Parabellum" (CC BY-SA 4.0) |
| Mancha de luminol | o brilho azul, com a beira do líquido mais acesa | foto "Luminol", "everyone's idle", Wikimedia Commons (CC BY-SA 2.5); Wikipedia, "Luminol" (CC BY-SA 4.0) |
| Celular no chão | a trinca em teia, que sai de um ponto só | fotos "A cracked telephone screen", Sima shimony (CC BY-SA 4.0), e "Samsung Galaxy S2 shattered screen", Ashwin Kumar (CC BY-SA 2.0), Wikimedia Commons: só pela descrição |
| Pegadas, maleta, arrasto e pistola | sem foto de cima com licença livre achada na busca de 28/12/2026: proporções de uso comum | nenhuma |

Na mesa as peças pequenas saem maiores que na vida, para se ler com 50 px por casa: o marcador tem 0,4 casa, o estojo, 0,14.
