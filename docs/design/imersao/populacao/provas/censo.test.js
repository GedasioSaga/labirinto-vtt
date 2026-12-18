/*
 * Prova 1: o censo é determinístico, a 1ª consulta salva e a próxima sessão devolve a mesma pessoa com a memória.
 * Rodar: node docs/design/imersao/populacao/provas/censo.test.js
 */
'use strict';
const assert = require('node:assert/strict');
const Censo = require('../censo.js');

let passou = 0;
const prova = (nome, fn) => { fn(); passou += 1; console.log('ok   ' + nome); };

prova('a cidade tem 5.000 no censo e ninguém consultado', () => {
  const c = Censo.criar('vila-do-vau');
  assert.equal(Censo.total(c), 5000);
  assert.equal(Censo.quantosConsultados(c), 0);
});

prova('mesma semente + mesmo id = a mesma pessoa; outro id = outra pessoa', () => {
  const a = Censo.criar('vila-do-vau'), b = Censo.criar('vila-do-vau'), outra = Censo.criar('outra-cidade');
  for (const [bairro, n] of [['mercado', 0], ['mercado', 742], ['porto', 1299], ['favela', 13]]) {
    assert.deepEqual(Censo.pessoa(a, bairro, n), Censo.pessoa(b, bairro, n));
    assert.deepEqual(Censo.pessoa(a, bairro, n).rosto.pele, Censo.aparenciaDe(a, bairro, n).pele, 'o boneco e o retrato têm a mesma pele');
  }
  assert.notDeepEqual(Censo.pessoa(a, 'mercado', 1), Censo.pessoa(a, 'mercado', 2));
  assert.notDeepEqual(Censo.pessoa(a, 'mercado', 1), Censo.pessoa(outra, 'mercado', 1));
  // a vaga de uma área aponta sempre para o mesmo morador
  assert.equal(Censo.moradorDaVaga(a, 'mercado', 'praca', 5), Censo.moradorDaVaga(b, 'mercado', 'praca', 5));
});

prova('gerar não salva; a 1ª consulta salva, a 2ª não duplica', () => {
  const c = Censo.criar('vila-do-vau');
  for (let n = 0; n < 500; n++) Censo.pessoa(c, 'porto', n);
  assert.equal(Censo.quantosConsultados(c), 0, 'gerar 500 pessoas não guarda ninguém');
  const r1 = Censo.consultar(c, 'porto', 77);
  assert.equal(r1.nova, true);
  assert.equal(Censo.quantosConsultados(c), 1);
  const r2 = Censo.consultar(c, 'porto', 77);
  assert.equal(r2.nova, false);
  assert.equal(Censo.quantosConsultados(c), 1);
  assert.deepEqual(r2.pessoa, r1.pessoa);
});

prova('próxima sessão: a mesma pessoa volta e lembra do grupo, mesmo depois de salvar e abrir', () => {
  const c = Censo.criar('vila-do-vau');
  const { pessoa } = Censo.consultar(c, 'mercado', 321);
  assert.equal(Censo.lembrar(c, pessoa.id, 'vocês pagaram a rodada'), true);
  assert.equal(Censo.encerrarSessao(c), 1, 'uma pessoa com memória volta');
  const disco = Censo.salvar(c);
  assert.ok(!disco.includes(pessoa.primeiro), 'o disco guarda id e memória, não o nome gerado');
  const aberta = Censo.carregar(disco);
  assert.equal(aberta.sessao, 2);
  const volta = Censo.consultar(aberta, 'mercado', 321);
  assert.equal(volta.nova, false, 'não é gente nova: já estava no censo');
  assert.deepEqual(volta.pessoa, pessoa, 'o mesmo nome, ofício, casa e rosto');
  assert.deepEqual(Censo.lembrancas(aberta, pessoa.id), [{ sessao: 1, texto: 'vocês pagaram a rodada' }]);
  assert.equal(Censo.memoriaDaSessao(aberta, pessoa.id), '', 'a sessão 2 começa sem linha nova');
});

prova('memória: vazio apaga a linha da sessão, texto longo é cortado', () => {
  const c = Censo.criar('x');
  const { pessoa } = Censo.consultar(c, 'templo', 3);
  Censo.lembrar(c, pessoa.id, 'a'.repeat(400));
  assert.equal(Censo.memoriaDaSessao(c, pessoa.id).length, Censo.MEMORIA_MAX);
  Censo.lembrar(c, pessoa.id, '   ');
  assert.equal(Censo.memoriaDaSessao(c, pessoa.id), '');
  assert.equal(Censo.lembrar(c, 'ninguem:0', 'oi'), false);
});

console.log(passou + ' de 5 provas do censo passaram');
