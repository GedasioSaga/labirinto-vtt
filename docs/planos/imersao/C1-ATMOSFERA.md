# C1: névoa com cor, luz que pulsa e objeto que faz som

Bloco da 0.6.41. Cobre as ideias 1 e 2 do `PLANO.md`, com o acréscimo do dono: "Eu quero tambem Objetos que fazem isso que emitem som e pulsam em vermelho". A ideia 15 saiu deste bloco: o /goal de 14/12 deixou as outras ideias para depois.

## O que o dono vai perceber

1. A névoa e o gás têm cor. Em Ambiente, e no pincel, ele escolhe entre seis cores prontas ou uma cor própria.
2. A luz tem ritmo: parada, crepita, pulsa, sirene ou falha como lâmpada velha. Ele regula a velocidade e o quanto ela escurece.
3. Qualquer objeto do mapa pode brilhar, pulsar e fazer som. No painel do objeto aparecem duas chaves, "Brilha" e "Faz som". Um modelo pronto, "Alarme", liga as duas em vermelho com um clique.

## Contrato

Todo campo novo é opcional. Ausente quer dizer o comportamento de hoje, e o mapa antigo abre igual. Valor torto no arquivo sai na leitura, sem derrubar o resto.

### Névoa e gás
- `cor?: '#rrggbb'` em `NeblinaDoMapa`, `PinceladaDeNeblina`, no efeito de fumaça do mapa e na pincelada de fumaça, e em `Hazard` (o perigo que avança pelas portas).
- Cores prontas: branca, roxa, rosa, verde, cinza-escura e âmbar.
- A ficha continua legível dentro da névoa mais forte, em qualquer cor. A cor não muda a opacidade máxima de hoje.
- Duas pinceladas de cores diferentes se misturam na beira, sem linha dura.

### Luz com ritmo
- `ritmo?: { tipo: 'pulsa' | 'sirene' | 'falha'; velocidade?: 'lenta' | 'media' | 'rapida'; minimo?: number }` em `Light`. `minimo` vai de 0 a 100 e diz quanto sobra de luz no ponto mais fraco. `crepita` continua como está.
- Nenhum ritmo passa de 2 batidas por segundo, nem em "rápida".
- O ritmo sai do relógio de cada tela, a partir do id da luz. Não viaja mensagem por batida. Luzes com o mesmo ritmo e a opção "juntas" batem no mesmo instante.
- "Menos movimento" deixa a luz parada no brilho médio.
- A luz que pulsa não pode custar mais que a que crepita: nada de refazer sombra a cada quadro.

### Objeto que brilha e faz som
- `brilho?: { cor; raio; ritmo?; ligado? }` e `som?: { id; volume; alcance; quando: 'continuo' | 'deVezEmQuando'; deSegundos?; ateSegundos?; ligado? }` no objeto do mapa.
- O som vem da biblioteca que o programa já tem. O alcance é em casas, e o volume cai com a distância da ficha.
- **O jogador só ouve o objeto que a tela dele já recebe** e que está ao alcance da ficha. Ouvir através da porta é a ideia 7, que está em protótipo e não entra aqui.
- O mestre ouve pelo volume geral e tem uma chave "Ouvir os objetos do mapa". O clique dele em Sons sempre vence.
- Objeto copiado leva o brilho e o som. Objeto destruído ou escondido cala e apaga.
- Teto por cena: 8 sons tocando ao mesmo tempo por tela, os mais próximos.

## Segurança do recorte
- A cor da névoa, o ritmo da luz e o brilho do objeto só vão ao jogador junto com a névoa, a luz ou o objeto que ele já receberia.
- O nome do arquivo de som não vai ao jogador. Vai o que o transporte de sons de hoje já manda.

## Como sabemos que ficou pronto
1. Mapa salvo na 0.6.40 abre igual, e mapa novo aberto na 0.6.40 não perde o resto da cena.
2. Testes de regra: no máximo 2 por situação (leitura do campo, recorte do jogador, ritmo no relógio).
3. Teste da campanha inteira verde.
4. Uma jornada só de cliques: pintar gás roxo, ligar a sirene numa luz, pôr o "Alarme" num objeto, e a jogadora vê e ouve.
5. Passeio num mapa grande com 20 luzes pulsando: 95% dos quadros abaixo de 20 ms.
6. Conselho olha as telas e o pedido literal.

## Andamento
- **Parte 1, névoa e gás com cor: aprovada pelo conselho na 4ª volta, 14/12 13:35.** As três primeiras negaram: piso pintado no lugar de gás, bola de chão limpo em volta da ficha, gás que tapava baú e porta a 2 casas. Receita para ver as duas cores juntas: perigo Fumaça na cor Rosa na sala e Fumaça do clima na cor Roxa no mapa inteiro, a partir de 50% de intensidade.
- Parte 2, luz com ritmo: em prova.
- Parte 3, objeto que brilha e faz som: a construir.

## Decisões do Claude
- A ideia 2 vira três ritmos, não um campo livre: cobre sirene, batida e lâmpada velha sem tela complicada.
- O som do objeto é separado do som do lugar (ideia 6). Os dois vão usar o mesmo tocador, para não brigarem depois.
