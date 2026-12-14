//! A LIXEIRA: o que o mestre apaga muda de lugar em vez de sumir.
//!
//! O ponto não leva imagem. Se apagar um mapa apagasse a pasta dele, voltar no tempo
//! traria o mapa sem o fundo. Por isso apagar é mover, no mesmo disco, para
//! `pontos/lixeira/<id>/<caminho original>`, e a volta move de novo para o lugar.
//!
//! - A etiqueta (`lixeira/<id>.json`) diz o que está guardado. Ela é gravada ANTES de
//!   mover: queda no meio deixa etiqueta sem conteúdo, nunca conteúdo sem etiqueta.
//! - Devolver nunca passa por cima do que já existe no lugar.
//! - Um item só sai de vez quando nenhum ponto vivo o cita: a pasta, pelos caminhos dos
//!   manifestos; o arquivo solto, pelo nome dentro do conteúdo dos pontos. Na dúvida, fica.
//! - E nunca antes de [`ESPERA_MS`]: o que nasceu e foi apagado com os pontos parados (disco
//!   cheio, por exemplo) não está em ponto nenhum, e sairia na primeira limpeza.

use std::collections::{BTreeMap, BTreeSet};
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use super::armazem::{self, Armazem, PontoGuardado};
use super::disco::{self, no_disco};
use super::escopo::{self, Escopo, Tipo};
use super::{erro_disco, pedido_invalido, ErroPontos, PASTA_DOS_PONTOS};
use crate::preludio::plano;

const PASTA_DA_LIXEIRA: &str = "lixeira";
const FORMATO_DA_ETIQUETA: u32 = 1;
/// Etiqueta sem conteúdo mais velha que isto é resto de uma queda. Antes disso pode ser
/// o outro Labirinto, no meio de mover.
const RESTO_DEPOIS_DE_MS: u64 = 86_400_000;
/// O mínimo na lixeira: 7 dias depois de apagado.
const ESPERA_MS: u64 = 7 * 86_400_000;
/// As listas que citam os arquivos soltos: procuradas primeiro, porque quase sempre é lá.
const LISTAS_DE_ARQUIVOS: [&str; 2] = ["tokens/acervo.json", "cutscenes.json"];
/// Nome mais curto que isto apareceria em qualquer texto: não serve de marca.
const MARCA_MIN: usize = 8;

#[derive(Debug, Serialize, Deserialize)]
struct Etiqueta {
    formato: u32,
    /// Quando foi apagado.
    quando: u64,
    /// O lugar de origem, relativo a `<appData>`.
    caminho: String,
    pasta: bool,
}

struct Item {
    id: String,
    etiqueta: Etiqueta,
}

/// Um item que a volta tira da lixeira. Fica escrito em `volta.json`: depois de uma queda,
/// a abertura seguinte sabe o que devolver e, se for desfazer, o que recolher.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(super) struct Devolucao {
    item: String,
    caminho: String,
    quando: u64,
    pasta: bool,
}

impl Devolucao {
    /// `volta.json` vem do disco: o que ele manda mover passa pela mesma regra do pedido.
    pub(super) fn valida(&self, escopo: &Escopo) -> bool {
        armazem::eh_id(&self.item) && combina(escopo, &self.caminho, self.pasta)
    }
}

#[derive(Debug, PartialEq, Eq)]
pub(super) enum Devolvido {
    /// Está no lugar: voltou agora ou já tinha voltado antes de uma queda.
    NoLugar,
    /// Já há outra coisa no lugar, e ela ficou.
    Ocupado,
    /// Alguém esvaziou a lixeira por fora.
    Sumiu,
}

fn pasta_da_lixeira(dados: &Path) -> PathBuf {
    dados.join(PASTA_DOS_PONTOS).join(PASTA_DA_LIXEIRA)
}

fn arquivo_da_etiqueta(lixeira: &Path, id: &str) -> PathBuf {
    lixeira.join(format!("{id}.json"))
}

/// Onde mora o conteúdo de um item.
fn lugar_guardado(lixeira: &Path, id: &str, caminho: &str) -> PathBuf {
    no_disco(&lixeira.join(id), caminho)
}

/// O caminho fica dentro de `<appData>` e é do que se põe na lixeira deste jeito?
fn combina(escopo: &Escopo, caminho: &str, pasta: bool) -> bool {
    let tipo = if pasta { Tipo::Pasta } else { Tipo::Arquivo };
    plano::caminho_seguro(caminho) && escopo.tipo_na_lixeira(caminho) == Some(tipo)
}

fn nao_moveu() -> ErroPontos {
    erro_disco("Não deu para mover para a lixeira. Outro programa pode estar com um arquivo aberto. Nada foi apagado.")
}

fn gravar_etiqueta(lixeira: &Path, id: &str, etiqueta: &Etiqueta) -> std::io::Result<()> {
    let texto = serde_json::to_vec(etiqueta)?;
    disco::gravar_com_troca(&arquivo_da_etiqueta(lixeira, id), &texto)
}

// ---------------------------------------------------------------------------
// Pôr
// ---------------------------------------------------------------------------

/// Move `caminho` para a lixeira. O que não existe não é erro: já está apagado.
///
/// Vale também para o segundo Labirinto aberto: a vaga é criada com `create_dir`, que só
/// um dos dois consegue, e nada aqui apaga nem troca arquivo de ponto.
pub(super) fn por(dados: &Path, caminho: &str, agora: u64) -> Result<(), ErroPontos> {
    let recusado = || pedido_invalido("Isso não é um mapa, uma foto de token nem um vídeo da campanha. Nada foi apagado.");
    if !plano::caminho_seguro(caminho) || !disco::sem_atalho(dados, caminho) {
        return Err(recusado());
    }
    let pasta = escopo::escopo()?.tipo_na_lixeira(caminho).ok_or_else(recusado)? == Tipo::Pasta;
    let origem = no_disco(dados, caminho);
    match std::fs::symlink_metadata(&origem) {
        Ok(info) if info.is_dir() == pasta => {}
        Ok(_) => return Err(recusado()),
        Err(erro) if erro.kind() == ErrorKind::NotFound => return Ok(()),
        Err(_) => return Err(nao_moveu()),
    }

    let lixeira = pasta_da_lixeira(dados);
    std::fs::create_dir_all(&lixeira).map_err(|_| nao_moveu())?;
    let (id, quando) = reservar_vaga(&lixeira, agora).map_err(|_| nao_moveu())?;
    let destino = lugar_guardado(&lixeira, &id, caminho);
    let etiqueta = Etiqueta { formato: FORMATO_DA_ETIQUETA, quando, caminho: caminho.to_owned(), pasta };
    let movido = gravar_etiqueta(&lixeira, &id, &etiqueta)
        .and_then(|()| disco::criar_a_mae(&destino))
        .and_then(|()| disco::renomear(&origem, &destino));
    if movido.is_err() {
        limpar_vaga(&lixeira, &id, &destino);
        return Err(nao_moveu());
    }
    Ok(())
}

/// Cria a pasta do item. O id é a hora; se ela já está tomada, o milissegundo seguinte.
fn reservar_vaga(lixeira: &Path, agora: u64) -> std::io::Result<(String, u64)> {
    let mut quando = agora;
    loop {
        let id = armazem::id_de(quando);
        match std::fs::create_dir(lixeira.join(&id)) {
            Ok(()) => return Ok((id, quando)),
            Err(erro) if erro.kind() == ErrorKind::AlreadyExists => quando += 1,
            Err(erro) => return Err(erro),
        }
    }
}

/// Tira as pastas vazias da vaga e, se não sobrou nada nela, a etiqueta.
fn limpar_vaga(lixeira: &Path, id: &str, conteudo: &Path) {
    if disco::ocupado(conteudo) {
        return;
    }
    if let Some(mae) = conteudo.parent() {
        disco::tirar_pastas_vazias(mae, lixeira);
    }
    if !disco::ocupado(&lixeira.join(id)) {
        let _ = disco::apagar_arquivo(&arquivo_da_etiqueta(lixeira, id));
    }
}

// ---------------------------------------------------------------------------
// Devolver e recolher (só a volta chama)
// ---------------------------------------------------------------------------

/// As etiquetas que abrem, da mais velha para a mais nova. A que não abre fica onde está,
/// com o conteúdo dela: ninguém sabe o que ela guarda.
fn itens(dados: &Path, escopo: &Escopo) -> Result<Vec<Item>, ErroPontos> {
    let lixeira = pasta_da_lixeira(dados);
    let nomes = disco::nomes_em(&lixeira).map_err(|_| erro_disco("Não deu para ler a lixeira."))?;
    let mut itens: Vec<Item> = nomes
        .iter()
        .filter_map(|nome| disco::sem_json(nome))
        .filter_map(|id| {
            let etiqueta = ler_etiqueta(&lixeira, id, escopo)?;
            Some(Item { id: id.to_owned(), etiqueta })
        })
        .collect();
    itens.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(itens)
}

fn ler_etiqueta(lixeira: &Path, id: &str, escopo: &Escopo) -> Option<Etiqueta> {
    if !armazem::eh_id(id) {
        return None;
    }
    let texto = std::fs::read(arquivo_da_etiqueta(lixeira, id)).ok()?;
    let etiqueta: Etiqueta = serde_json::from_slice(&texto).ok()?;
    (etiqueta.formato == FORMATO_DA_ETIQUETA && combina(escopo, &etiqueta.caminho, etiqueta.pasta)).then_some(etiqueta)
}

/// O que sai da lixeira para voltar a este ponto: cada pasta e cada arquivo que ele cita.
/// Apagado mais de uma vez, vale o primeiro depois do ponto (é o que o ponto viu); sem
/// nenhum depois, o mais novo de antes.
pub(super) fn para_voltar(armazem: &Armazem, ponto: &PontoGuardado) -> Result<Vec<Devolucao>, ErroPontos> {
    let lixeira = pasta_da_lixeira(armazem.dados());
    let mut escolhidos: BTreeMap<String, Devolucao> = BTreeMap::new();
    for Item { id, etiqueta } in itens(armazem.dados(), armazem.escopo())? {
        let ja_tem_o_certo =
            escolhidos.get(&etiqueta.caminho).is_some_and(|escolhido| escolhido.quando >= ponto.manifesto.quando);
        if ja_tem_o_certo
            || !disco::ocupado(&lugar_guardado(&lixeira, &id, &etiqueta.caminho))
            || !algum_cita(armazem, std::slice::from_ref(ponto), &etiqueta)
        {
            continue;
        }
        let Etiqueta { quando, caminho, pasta, .. } = etiqueta;
        escolhidos.insert(caminho.clone(), Devolucao { item: id, caminho, quando, pasta });
    }
    Ok(escolhidos.into_values().collect())
}

/// Move de volta para o lugar de origem. A etiqueta fica até a volta terminar.
pub(super) fn devolver(armazem: &Armazem, devolucao: &Devolucao) -> Result<Devolvido, ErroPontos> {
    let lixeira = pasta_da_lixeira(armazem.dados());
    let guardado = lugar_guardado(&lixeira, &devolucao.item, &devolucao.caminho);
    let destino = no_disco(armazem.dados(), &devolucao.caminho);
    match (disco::ocupado(&guardado), disco::ocupado(&destino)) {
        (false, true) => return Ok(Devolvido::NoLugar),
        (false, false) => return Ok(Devolvido::Sumiu),
        (true, true) => return Ok(Devolvido::Ocupado),
        (true, false) => {}
    }
    let nao_voltou = || erro_disco("Não deu para tirar da lixeira o que tinha sido apagado.");
    if !disco::sem_atalho(armazem.dados(), &devolucao.caminho) {
        return Err(nao_voltou());
    }
    disco::criar_a_mae(&destino).and_then(|()| disco::renomear(&guardado, &destino)).map_err(|_| nao_voltou())?;
    Ok(Devolvido::NoLugar)
}

/// Desfaz [`devolver`]. O que ainda está na lixeira não saiu dela: nada a recolher.
pub(super) fn recolher(armazem: &Armazem, devolucao: &Devolucao) -> Result<(), ErroPontos> {
    let Devolucao { item, caminho, quando, pasta } = devolucao;
    let lixeira = pasta_da_lixeira(armazem.dados());
    let guardado = lugar_guardado(&lixeira, item, caminho);
    let no_lugar = no_disco(armazem.dados(), caminho);
    if disco::ocupado(&guardado) || !disco::ocupado(&no_lugar) {
        return Ok(());
    }
    // A limpeza pode ter levado a etiqueta enquanto o conteúdo estava fora.
    let etiqueta = Etiqueta { formato: FORMATO_DA_ETIQUETA, quando: *quando, caminho: caminho.clone(), pasta: *pasta };
    gravar_etiqueta(&lixeira, item, &etiqueta)
        .and_then(|()| disco::criar_a_mae(&guardado))
        .and_then(|()| disco::renomear(&no_lugar, &guardado))
        .map_err(|_| erro_disco("Não deu para devolver à lixeira o que tinha saído dela."))
}

/// A volta terminou: tira a etiqueta do que voltou.
pub(super) fn esquecer(armazem: &Armazem, devolucoes: &[Devolucao]) {
    let lixeira = pasta_da_lixeira(armazem.dados());
    for devolucao in devolucoes {
        limpar_vaga(&lixeira, &devolucao.item, &lugar_guardado(&lixeira, &devolucao.item, &devolucao.caminho));
    }
}

// ---------------------------------------------------------------------------
// Quem ainda precisa do item
// ---------------------------------------------------------------------------

/// Algum destes pontos cita o item? Na dúvida, sim.
fn algum_cita(armazem: &Armazem, pontos: &[PontoGuardado], etiqueta: &Etiqueta) -> bool {
    if etiqueta.pasta {
        // Em minúsculas: no Windows, `maps/A` e `maps/a` são a mesma pasta.
        let dentro = format!("{}/", etiqueta.caminho).to_lowercase();
        return pontos
            .iter()
            .flat_map(PontoGuardado::arquivos)
            .any(|entrada| entrada.caminho.to_lowercase().starts_with(&dentro));
    }
    let Some(marca) = marca_do_nome(&etiqueta.caminho) else {
        return true;
    };
    // As listas primeiro e, depois, do menor para o maior: quase sempre a busca para no
    // primeiro objeto que abre.
    let objetos: BTreeSet<(bool, u64, &str)> = pontos
        .iter()
        .flat_map(PontoGuardado::arquivos)
        .map(|entrada| (!LISTAS_DE_ARQUIVOS.contains(&entrada.caminho.as_str()), entrada.tamanho, entrada.sha256.as_str()))
        .collect();
    objetos.iter().any(|(_, _, hash)| {
        let texto = armazem.ler_objeto(hash).ok().and_then(|conteudo| String::from_utf8(conteudo).ok());
        texto.is_none_or(|texto| texto.contains(marca))
    })
}

/// O que procurar no conteúdo dos pontos para achar este arquivo: o nome sem extensão e
/// sem o `token_`/`_original` do acervo (a foto pode ter dois arquivos, e a lista só cita
/// um deles, mais o id). `None` = o nome é curto ou tem letra que o JSON pode escrever de
/// outro jeito.
fn marca_do_nome(caminho: &str) -> Option<&str> {
    let nome = caminho.rsplit('/').next()?.split('.').next()?;
    let sem_prefixo = nome.strip_prefix("token_").unwrap_or(nome);
    let marca = sem_prefixo.strip_suffix("_original").unwrap_or(sem_prefixo);
    let simples = marca.bytes().all(|letra| letra.is_ascii_alphanumeric() || matches!(letra, b'-' | b'_'));
    (simples && marca.len() >= MARCA_MIN).then_some(marca)
}

/// Apagado há menos de [`ESPERA_MS`]? `saturating_sub`: com o relógio que andou para trás, o
/// que foi apagado "no futuro" conta como apagado agora, e fica.
fn na_espera(etiqueta: &Etiqueta, agora: u64) -> bool {
    agora.saturating_sub(etiqueta.quando) < ESPERA_MS
}

/// Apaga de vez o que já esperou e nenhum ponto vivo cita, e os restos de uma queda. Só a
/// limpeza dos pontos chama, com TODOS os manifestos lidos. Melhor esforço.
pub(super) fn varrer(armazem: &Armazem, vivos: &[PontoGuardado], agora: u64) {
    let Ok(itens) = itens(armazem.dados(), armazem.escopo()) else {
        return;
    };
    let lixeira = pasta_da_lixeira(armazem.dados());
    let limite = armazem::id_de(agora.saturating_sub(RESTO_DEPOIS_DE_MS));
    for Item { id, etiqueta } in &itens {
        let conteudo = lugar_guardado(&lixeira, id, &etiqueta.caminho);
        if !disco::ocupado(&conteudo) {
            if *id < limite {
                limpar_vaga(&lixeira, id, &conteudo);
            }
        } else if !na_espera(etiqueta, agora)
            && !algum_cita(armazem, vivos, etiqueta)
            && disco::apagar_pasta(&lixeira.join(id)).is_ok()
        {
            let _ = disco::apagar_arquivo(&arquivo_da_etiqueta(&lixeira, id));
        }
    }
    // Vaga criada e queda antes da etiqueta: `remove_dir` só leva pasta vazia.
    for nome in disco::nomes_em(&lixeira).unwrap_or_default() {
        if armazem::eh_id(&nome) && nome < limite && !disco::ocupado(&arquivo_da_etiqueta(&lixeira, &nome)) {
            let _ = std::fs::remove_dir(lixeira.join(&nome));
        }
    }
}

pub(super) fn tamanho(armazem: &Armazem) -> u64 {
    disco::tamanho_da_pasta(&pasta_da_lixeira(armazem.dados()))
}

// ---------------------------------------------------------------------------
// Testes (pastas temporárias, dados inventados)
// ---------------------------------------------------------------------------

#[cfg(test)]
mod testes {
    use super::super::apoio::{ambiente, Pasta, Resultado, AGORA, FOTO, UM_DIA, UM_MINUTO};
    use super::super::armazem::{criar, id_de, Motivo};
    use super::*;

    const MAPA: &str = "maps/map_b";

    fn ponto_agora(pasta: &Pasta, agora: u64) -> Result<PontoGuardado, ErroPontos> {
        let id = criar(pasta.dados(), Motivo::AntesDeRestaurar, &ambiente(agora))?.ponto.id;
        Armazem::abrir(pasta.dados())?.ler_ponto(&id)
    }

    #[test]
    fn a_pasta_vai_inteira_e_volta_inteira() -> Resultado {
        let pasta = Pasta::com_campanha("lixeira-pasta")?;
        let ponto = ponto_agora(&pasta, AGORA)?;
        let antes = pasta.foto()?;
        por(pasta.dados(), MAPA, AGORA + UM_MINUTO)?;
        assert!(!pasta.tem(MAPA));
        por(pasta.dados(), MAPA, AGORA + UM_MINUTO)?;

        let armazem = Armazem::abrir(pasta.dados())?;
        assert!(tamanho(&armazem) > 0);
        let devolver_isto = para_voltar(&armazem, &ponto)?;
        assert_eq!(devolver_isto.len(), 1);
        assert_eq!(devolver(&armazem, &devolver_isto[0])?, Devolvido::NoLugar);
        assert_eq!(pasta.foto()?, antes, "a imagem veio junto");
        assert_eq!(devolver(&armazem, &devolver_isto[0])?, Devolvido::NoLugar, "de novo, depois de uma queda");
        esquecer(&armazem, &devolver_isto);
        assert_eq!(tamanho(&armazem), 0);
        Ok(())
    }

    #[test]
    fn devolver_nao_passa_por_cima_e_recolher_desfaz() -> Resultado {
        let pasta = Pasta::com_campanha("lixeira-ocupado")?;
        let ponto = ponto_agora(&pasta, AGORA)?;
        por(pasta.dados(), MAPA, AGORA + UM_MINUTO)?;
        let sem_o_mapa = pasta.foto()?;
        let armazem = Armazem::abrir(pasta.dados())?;
        let saem = para_voltar(&armazem, &ponto)?;
        let devolucao = saem.first().ok_or("faltou a devolução")?;

        // Recolher antes de devolver não mexe em nada.
        recolher(&armazem, devolucao)?;
        devolver(&armazem, devolucao)?;
        recolher(&armazem, devolucao)?;
        recolher(&armazem, devolucao)?;
        assert_eq!(pasta.foto()?, sem_o_mapa);

        // Outro mapa tomou o lugar: ele fica, e o da lixeira também.
        pasta.gravar("maps/map_b/map.json", "outro mapa")?;
        assert_eq!(devolver(&armazem, devolucao)?, Devolvido::Ocupado);
        recolher(&armazem, devolucao)?;
        assert_eq!(pasta.ler("maps/map_b/map.json").as_deref(), Some("outro mapa"));
        assert_eq!(para_voltar(&armazem, &ponto)?, saem);
        Ok(())
    }

    #[test]
    fn so_aceita_mapa_foto_de_token_e_video_de_dentro_da_pasta() -> Resultado {
        let pasta = Pasta::com_campanha("lixeira-recusa")?;
        pasta.gravar("maps/solto.json", "um arquivo onde se espera uma pasta")?;
        let antes = pasta.foto()?;
        for caminho in [
            "", "..", "maps", "maps/..", "maps/../contas", "/maps/map_a", "C:/maps/map_a", "maps\\map_a", "maps/map_a/map.json",
            "maps/solto.json", "contas/contas.json", "tokens/acervo.json", "pontos", "pontos/objetos", "pastas/pasta_x",
        ] {
            assert!(por(pasta.dados(), caminho, AGORA).is_err_and(|erro| erro.codigo == "pedido_invalido"), "{caminho}");
        }
        // O que já não existe não é erro.
        por(pasta.dados(), "maps/nao-existe", AGORA)?;
        assert_eq!(pasta.foto()?, antes);
        assert!(pasta.foto_dos_pontos()?.is_empty());
        Ok(())
    }

    #[test]
    fn a_pasta_so_sai_de_vez_quando_nenhum_ponto_a_cita() -> Resultado {
        let pasta = Pasta::com_campanha("lixeira-varrer")?;
        let cita = ponto_agora(&pasta, AGORA)?;
        por(pasta.dados(), MAPA, AGORA + UM_MINUTO)?;
        let nao_cita = ponto_agora(&pasta, AGORA + 2 * UM_MINUTO)?;
        let armazem = Armazem::abrir(pasta.dados())?;
        let muito_depois = AGORA + 400 * UM_DIA;

        varrer(&armazem, &[cita.clone(), nao_cita.clone()], muito_depois);
        assert_eq!(para_voltar(&armazem, &cita)?.len(), 1);
        assert!(para_voltar(&armazem, &nao_cita)?.is_empty());
        varrer(&armazem, &[nao_cita], muito_depois);
        assert!(para_voltar(&armazem, &cita)?.is_empty());
        assert_eq!(tamanho(&armazem), 0);
        Ok(())
    }

    /// Os pontos pararam (disco cheio, por exemplo), e um mapa nasceu e foi apagado sem que
    /// nenhum o visse. O ponto seguinte não pode levar as imagens dele na hora.
    #[test]
    fn o_que_nenhum_ponto_viu_espera_sete_dias_na_lixeira() -> Resultado {
        let pasta = Pasta::com_campanha("lixeira-espera")?;
        ponto_agora(&pasta, AGORA)?;
        pasta.gravar("maps/map_c/map.json", "mapa novo")?;
        pasta.gravar("maps/map_c/fundo.png", "imagem do mapa novo")?;
        let apagado = AGORA + UM_MINUTO;
        por(pasta.dados(), "maps/map_c", apagado)?;
        let imagem = format!("pontos/lixeira/{}/maps/map_c/fundo.png", id_de(apagado));

        for (agora, fica) in [(apagado + UM_MINUTO, true), (apagado + 7 * UM_DIA - 1, true), (apagado + 7 * UM_DIA, false)] {
            // Mudou: cada volta do laço cria um ponto, e a limpeza roda.
            pasta.gravar("maps/map_a/map.json", &format!("gravado em {agora}"))?;
            ponto_agora(&pasta, agora)?;
            assert_eq!(pasta.tem(&imagem), fica, "{} ms depois de apagar", agora - apagado);
        }
        Ok(())
    }

    #[test]
    fn relogio_que_anda_para_tras_nao_esvazia_a_lixeira() -> Resultado {
        let pasta = Pasta::com_campanha("lixeira-relogio")?;
        por(pasta.dados(), MAPA, AGORA + 30 * UM_DIA)?;
        let armazem = Armazem::abrir(pasta.dados())?;
        varrer(&armazem, &[], AGORA);
        assert!(tamanho(&armazem) > 0, "apagado no futuro conta como apagado agora");
        Ok(())
    }

    #[test]
    fn a_foto_do_token_fica_enquanto_um_ponto_fala_nela() -> Resultado {
        let pasta = Pasta::com_campanha("lixeira-token")?;
        // A versão reamostrada, que a lista não cita: só o id aparece lá.
        let reamostrada = FOTO.replace("_original", "");
        pasta.gravar(&reamostrada, "a menor")?;
        let cita = ponto_agora(&pasta, AGORA)?;
        pasta.gravar("tokens/acervo.json", r#"{"itens":[]}"#)?;
        por(pasta.dados(), FOTO, AGORA + UM_MINUTO)?;
        por(pasta.dados(), &reamostrada, AGORA + UM_MINUTO)?;
        let nao_cita = ponto_agora(&pasta, AGORA + 2 * UM_MINUTO)?;

        let armazem = Armazem::abrir(pasta.dados())?;
        let muito_depois = AGORA + 400 * UM_DIA;
        varrer(&armazem, &[cita.clone(), nao_cita.clone()], muito_depois);
        let voltam = para_voltar(&armazem, &cita)?;
        assert_eq!(voltam.len(), 2);
        for devolucao in &voltam {
            assert_eq!(devolver(&armazem, devolucao)?, Devolvido::NoLugar);
        }
        assert_eq!(pasta.ler(FOTO).as_deref(), Some("foto do token 1"));

        for devolucao in &voltam {
            recolher(&armazem, devolucao)?;
        }
        varrer(&armazem, &[nao_cita], muito_depois);
        assert_eq!(tamanho(&armazem), 0);
        Ok(())
    }

    #[test]
    fn nome_curto_ou_estranho_nao_serve_de_marca() {
        assert_eq!(marca_do_nome("tokens/token_teste-0001_original.png"), Some("teste-0001"));
        assert_eq!(marca_do_nome("tokens/token_teste-0001.webp"), Some("teste-0001"));
        assert_eq!(marca_do_nome("tokens/token_x.png"), None);
        assert_eq!(marca_do_nome("tokens/capitão inventado.png"), None);
        let hash = "a".repeat(64);
        assert_eq!(marca_do_nome(&format!("midia/{hash}.mp4")), Some(hash.as_str()));
    }

    #[test]
    fn apagado_duas_vezes_volta_o_primeiro_depois_do_ponto() -> Resultado {
        let pasta = Pasta::com_campanha("lixeira-duas-vezes")?;
        let depois = |minutos: u64| AGORA + minutos * UM_MINUTO;
        por(pasta.dados(), MAPA, depois(0))?;
        pasta.gravar("maps/map_b/map.json", "o segundo")?;
        let ponto = ponto_agora(&pasta, depois(1))?;
        let armazem = Armazem::abrir(pasta.dados())?;
        assert_eq!(para_voltar(&armazem, &ponto)?[0].item, id_de(depois(0)), "só há um de antes: é ele");

        // Os dois no mesmo milissegundo: cada um tem a sua vaga.
        por(pasta.dados(), MAPA, depois(2))?;
        pasta.gravar("maps/map_b/map.json", "o terceiro")?;
        por(pasta.dados(), MAPA, depois(2))?;
        assert_eq!(para_voltar(&armazem, &ponto)?[0].item, id_de(depois(2)));
        assert_eq!(itens(pasta.dados(), armazem.escopo())?.len(), 3);
        Ok(())
    }

    #[test]
    fn resto_de_queda_sai_depois_de_um_dia() -> Resultado {
        let pasta = Pasta::nova("lixeira-restos")?;
        let id = id_de(AGORA);
        pasta.gravar(&format!("pontos/lixeira/{id}.json"), &format!(r#"{{"formato":1,"quando":{AGORA},"caminho":"maps/x","pasta":true}}"#))?;
        std::fs::create_dir_all(pasta.dados().join(format!("pontos/lixeira/{id}/maps")))?;
        std::fs::create_dir_all(pasta.dados().join(format!("pontos/lixeira/{}", id_de(AGORA + 1))))?;
        let armazem = Armazem::abrir(pasta.dados())?;
        varrer(&armazem, &[], AGORA + UM_MINUTO);
        assert_eq!(disco::nomes_em(&pasta.dados().join("pontos/lixeira"))?.len(), 3, "pode ser o outro Labirinto movendo");
        varrer(&armazem, &[], AGORA + 2 * UM_DIA);
        assert!(disco::nomes_em(&pasta.dados().join("pontos/lixeira"))?.is_empty());
        Ok(())
    }

    #[cfg(windows)]
    #[test]
    fn pasta_com_arquivo_preso_fica_no_lugar_sem_deixar_resto() -> Resultado {
        use std::os::windows::fs::OpenOptionsExt as _;

        let pasta = Pasta::com_campanha("lixeira-preso")?;
        let antes = pasta.foto()?;
        // Sem `FILE_SHARE_DELETE`, como um visualizador de fotos.
        const SO_LEITURA: u32 = 1;
        let preso = std::fs::OpenOptions::new().read(true).share_mode(SO_LEITURA).open(pasta.dados().join("maps/map_b/fundo.png"))?;
        assert!(por(pasta.dados(), MAPA, AGORA).is_err_and(|erro| erro.codigo == "disco"));
        drop(preso);
        assert_eq!(pasta.foto()?, antes);
        assert!(pasta.foto_dos_pontos()?.is_empty());
        assert!(disco::nomes_em(&pasta.dados().join("pontos/lixeira"))?.is_empty());
        Ok(())
    }

    #[cfg(windows)]
    #[test]
    fn juncao_nao_vai_para_a_lixeira() -> Resultado {
        let fora = Pasta::nova("lixeira-do-outro-lado")?;
        fora.gravar("map.json", "de outro disco")?;
        let pasta = Pasta::com_campanha("lixeira-juncao")?;
        pasta.juncao("maps/map_c", fora.dados())?;
        assert!(por(pasta.dados(), "maps/map_c", AGORA).is_err_and(|erro| erro.codigo == "pedido_invalido"));
        assert_eq!(fora.ler("map.json").as_deref(), Some("de outro disco"));
        Ok(())
    }
}
