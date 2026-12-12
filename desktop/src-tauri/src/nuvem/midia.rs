//! A imagem da campanha: sobe lida do disco (a cópia da pasta ou a mídia da
//! mesa), conferida pelo hash, e desce para `<appData>/midia` só se os bytes
//! conferem com o id.

use std::path::Path;

use rand::Rng;
use serde_json::Value;

use super::credencial::Credencial;
use super::http::{enviar, pedir_json, Corpo, Ponte};
use super::rotas::{CampanhaId, IdDeImagem, Rota};
use super::{
    erro_disco, midia_invalida, pedido_invalido, ErroNuvem, ID_DE_PASTA_MAX, PASTA_DAS_PASTAS,
    PASTA_DE_MIDIA_DA_PASTA, PREFIXO_DO_ID_DE_PASTA,
};
use crate::net::media::{self, ErroDeMidia};

fn validar_id_de_pasta(bruto: &str) -> Result<(), ErroNuvem> {
    let ok = bruto
        .strip_prefix(PREFIXO_DO_ID_DE_PASTA)
        .is_some_and(|resto| {
            (1..=ID_DE_PASTA_MAX).contains(&resto.len())
                && resto.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
        });
    if ok {
        Ok(())
    } else {
        Err(pedido_invalido("O id da pasta não tem a forma esperada."))
    }
}

/// Os bytes da imagem a subir: a cópia da pasta e, se não estiver lá, a mídia
/// da mesa. Os dois caminhos são montados só com ids conferidos, e
/// `media::ler_midia` confere tamanho, tipo pelos bytes e hash.
pub(super) async fn ler_imagem_para_enviar(
    dados_do_app: &Path,
    pasta_id: &str,
    midia: &IdDeImagem,
) -> Result<Vec<u8>, ErroNuvem> {
    validar_id_de_pasta(pasta_id)?;
    let da_pasta = dados_do_app
        .join(PASTA_DAS_PASTAS)
        .join(pasta_id)
        .join(PASTA_DE_MIDIA_DA_PASTA);
    let da_mesa = dados_do_app.join(media::PASTA_DE_MIDIA);
    let lida = match media::ler_midia(&da_pasta, &midia.id).await {
        Err(ErroDeMidia::NaoEncontrada) => media::ler_midia(&da_mesa, &midia.id).await,
        outra => outra,
    };
    match lida {
        Ok((bytes, _)) => Ok(bytes),
        Err(ErroDeMidia::NaoEncontrada) => Err(ErroNuvem::novo(
            "midia_ausente",
            "A imagem não está na pasta nem na mídia do app.",
        )),
        Err(ErroDeMidia::GrandeDemais) => Err(midia_invalida("A imagem passa de 2 MiB.")),
        Err(ErroDeMidia::IdInvalido | ErroDeMidia::ConteudoNaoConfere) => Err(midia_invalida(
            "O arquivo da imagem não confere com o nome (hash ou tipo).",
        )),
    }
}

pub(super) async fn enviar_imagem(
    ponte: &Ponte,
    credencial: &Credencial,
    campanha: CampanhaId,
    midia: IdDeImagem,
    bytes: Vec<u8>,
) -> Result<Value, ErroNuvem> {
    let corpo = Corpo {
        bytes,
        tipo: midia.tipo.mime(),
    };
    let rota = Rota::EnviarMidia { campanha, midia };
    pedir_json(ponte, credencial, &rota, Some(corpo)).await
}

/// Grava a imagem baixada em `pasta` só se os bytes conferem com o id (tipo e
/// hash). Grava num nome temporário e troca, para nunca deixar meia imagem
/// com o nome certo.
pub(super) async fn gravar_imagem_baixada(
    pasta: &Path,
    midia: &IdDeImagem,
    bytes: &[u8],
) -> Result<(), ErroNuvem> {
    let cabe = u64::try_from(bytes.len()).is_ok_and(|n| n <= media::MIDIA_MAX_BYTES);
    let hash_ok = midia
        .id
        .split_once('.')
        .is_some_and(|(hash, _)| hash == media::hash_hex(bytes));
    if !cabe || !hash_ok || media::tipo_dos_bytes(bytes) != Some(midia.tipo) {
        return Err(midia_invalida(
            "A imagem que veio do Lobby não confere com o nome (hash ou tipo).",
        ));
    }
    tokio::fs::create_dir_all(pasta).await.map_err(erro_disco)?;
    let temporario = pasta.join(format!(
        "{}.baixando-{:016x}",
        midia.id,
        rand::rng().random::<u64>()
    ));
    tokio::fs::write(&temporario, bytes).await.map_err(erro_disco)?;
    if let Err(erro) = tokio::fs::rename(&temporario, pasta.join(&midia.id)).await {
        // Limpeza de melhor esforço: o erro que importa é o da troca.
        let _ = tokio::fs::remove_file(&temporario).await;
        return Err(erro_disco(erro));
    }
    Ok(())
}

pub(super) async fn baixar_imagem(
    ponte: &Ponte,
    credencial: &Credencial,
    campanha: CampanhaId,
    midia: IdDeImagem,
    pasta_da_mesa: &Path,
) -> Result<(), ErroNuvem> {
    // Já está e confere: nada a baixar.
    if media::ler_midia(pasta_da_mesa, &midia.id).await.is_ok() {
        return Ok(());
    }
    let teto = usize::try_from(media::MIDIA_MAX_BYTES).unwrap_or(usize::MAX);
    let rota = Rota::BaixarMidia { campanha, midia };
    let bytes = enviar(ponte, credencial, &rota, None, teto).await?;
    let Rota::BaixarMidia { midia, .. } = &rota else {
        // A rota foi montada como BaixarMidia duas linhas acima.
        return Err(pedido_invalido("Rota de mídia inesperada."));
    };
    gravar_imagem_baixada(pasta_da_mesa, midia, &bytes).await
}
