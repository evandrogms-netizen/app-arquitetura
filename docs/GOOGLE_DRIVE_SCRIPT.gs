/**
 * Ponte gratuita do TraçoLab para a pasta "TraçoLab - Plantas" no seu Google Drive.
 * Roda na sua própria conta Google (ex.: 5 TB) — sem servidor pago e sem login que expira.
 *
 * Como usar: veja o guia simples em docs/ATIVAR_DRIVE_5TB.md
 */

var CHAVE_FAMILIA = 'TROQUE-PELA-SUA-SENHA-DA-FAMILIA';
var NOME_PASTA = 'TraçoLab - Plantas';

function responder_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function obterOuCriarPasta_() {
  var pastas = DriveApp.getFoldersByName(NOME_PASTA);
  if (pastas.hasNext()) return pastas.next();
  return DriveApp.createFolder(NOME_PASTA);
}

function buscarArquivoNaPasta_(pasta, nome) {
  var arquivos = pasta.getFilesByName(nome);
  return arquivos.hasNext() ? arquivos.next() : null;
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!CHAVE_FAMILIA || payload.key !== CHAVE_FAMILIA) {
      return responder_({ ok: false, error: 'chave_invalida' });
    }

    var pasta = obterOuCriarPasta_();
    var action = payload.action;

    if (action === 'ping') {
      return responder_({ ok: true, folderName: pasta.getName() });
    }

    if (action === 'list') {
      var lista = [];
      var arquivos = pasta.getFiles();
      while (arquivos.hasNext()) {
        var f = arquivos.next();
        if (f.getName().slice(-14) !== '.tracolab.json') continue;
        try {
          var proj = JSON.parse(f.getBlob().getDataAsString('UTF-8'));
          proj.driveFileId = f.getId();
          lista.push(proj);
        } catch (err) {
          // Ignora arquivo corrompido sem travar a lista
        }
      }
      return responder_({ ok: true, projects: lista });
    }

    if (action === 'saveProject') {
      var project = payload.project;
      if (!project || !project.id) return responder_({ ok: false, error: 'projeto_invalido' });
      var nomeProj = String(project.id).replace(/[^a-zA-Z0-9_-]/g, '') + '.tracolab.json';
      var conteudo = JSON.stringify(project);
      var existente = buscarArquivoNaPasta_(pasta, nomeProj);
      var arquivo;
      if (existente) {
        existente.setContent(conteudo);
        arquivo = existente;
      } else {
        arquivo = pasta.createFile(nomeProj, conteudo, 'application/json');
      }
      return responder_({
        ok: true,
        driveFileId: arquivo.getId(),
        syncedAt: new Date().toISOString(),
      });
    }

    if (action === 'saveSheet') {
      var nomeArq = String(payload.fileName || 'prancha-tracolab.png').replace(/[\\/:*?"<>|]/g, '-');
      var mime = payload.mimeType === 'application/pdf' ? 'application/pdf' : 'image/png';
      var bytes = Utilities.base64Decode(String(payload.base64Data || ''));
      var blob = Utilities.newBlob(bytes, mime, nomeArq);
      var salvo = pasta.createFile(blob);
      return responder_({
        ok: true,
        driveFileId: salvo.getId(),
        url: salvo.getUrl(),
      });
    }

    return responder_({ ok: false, error: 'acao_desconhecida' });
  } catch (erro) {
    return responder_({ ok: false, error: String(erro) });
  }
}
