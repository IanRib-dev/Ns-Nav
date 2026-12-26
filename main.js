const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs   = require('fs');
const XLSX = require('xlsx'); // npm install xlsx
const { getDb } = require('./database');

// ============================================================
// JANELA PRINCIPAL
// ============================================================
const createWindow = () => {
    const win = new BrowserWindow({
        width: 900, height: 1200,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
        }
    });
    win.loadFile(path.join(__dirname, 'front', 'index.html'));
    win.setMenuBarVisibility(false);
};

app.whenReady().then(() => {
    try { getDb(); console.log('[NS-Nav] DB pronto.'); }
    catch (err) { console.error('[NS-Nav] ERRO DB:', err); }
    registrarHandlersIPC();
    createWindow();
});
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

// ============================================================
// REGRA DE TARIFAÇÃO — resolve qual das 4 faixas se aplica
// ============================================================
// Diurno = 07:00 às 17:00 (inclusive início, exclusivo fim) | Noturno = 17:00 às 07:00.
// Fim de semana = sábado ou domingo. Feriado = qualquer data cadastrada em `feriados`.
// Retorna o NOME DA COLUNA de precos_personalizados que se aplica ao instante informado.
function classificarFaixaTarifa(dataHoraStr) {
    // dataHoraStr no formato "YYYY-MM-DD HH:MM"
    const [dataParte, horaParte] = String(dataHoraStr).split(' ');
    const [ano, mes, dia] = dataParte.split('-').map(Number);
    const [hora, minuto]  = (horaParte || '00:00').split(':').map(Number);

    const dataLocal = new Date(ano, mes - 1, dia); // sem componente de hora, evita bug de fuso
    const diaSemana  = dataLocal.getDay(); // 0 = domingo ... 6 = sábado

    const ehFeriado = !!getDb().prepare('SELECT 1 FROM feriados WHERE data = ?').get(dataParte);
    const ehFimDeSemanaOuFeriado = diaSemana === 0 || diaSemana === 6 || ehFeriado;

    const minutosDoDia = hora * 60 + minuto;
    const ehDiurno = minutosDoDia >= 7 * 60 && minutosDoDia < 17 * 60;

    if (!ehFimDeSemanaOuFeriado && ehDiurno)  return 'valor_seg_sex_dia';
    if (!ehFimDeSemanaOuFeriado && !ehDiurno) return 'valor_seg_sex_noite';
    if (ehFimDeSemanaOuFeriado && ehDiurno)   return 'valor_fds_feriado_dia';
    return 'valor_fds_feriado_noite';
}

// ============================================================
// HANDLERS IPC
// ============================================================
function registrarHandlersIPC() {

    // DASHBOARD
    ipcMain.handle('get-dashboard', () => {
        const db = getDb();
        const totalClientes    = db.prepare('SELECT COUNT(*) AS n FROM clientes WHERE ativo = 1').get().n;
        const totalEmbarcacoes = db.prepare('SELECT COUNT(*) AS n FROM embarcacoes WHERE ativa = 1').get().n;
        const totalServicos    = db.prepare('SELECT COUNT(*) AS n FROM historico_servicos').get().n;
        const ganhosMes = db.prepare(`
            SELECT COALESCE(SUM(valor_total),0) AS total FROM historico_servicos
            WHERE strftime('%Y-%m',hora_entrada) = strftime('%Y-%m','now','localtime')
        `).get().total;
        const ultimosServicos = db.prepare(`
            SELECT h.*, c.nome AS cliente_nome, e.nome AS embarcacao_nome, s.nome AS servico_nome
            FROM historico_servicos h
            JOIN clientes c ON c.id=h.cliente_id JOIN embarcacoes e ON e.id=h.embarcacao_id
            JOIN servicos s ON s.id=h.servico_id ORDER BY h.criado_em DESC LIMIT 5
        `).all();
        return { totalClientes, totalEmbarcacoes, totalServicos, ganhosMes, ultimosServicos };
    });

    // CLIENTES
    ipcMain.handle('get-clientes', () =>
        getDb().prepare('SELECT * FROM clientes WHERE ativo=1 ORDER BY nome').all());
    ipcMain.handle('add-cliente', (_, data) =>
        getDb().prepare('INSERT INTO clientes (nome,cpf_cnpj,telefone,email,endereco) VALUES (?,?,?,?,?)')
               .run(data.nome, data.cpf_cnpj, data.telefone, data.email, data.endereco));
    ipcMain.handle('del-cliente', (_, id) =>
        getDb().prepare('UPDATE clientes SET ativo=0 WHERE id=?').run(id));

    // EMBARCAÇÕES (do cliente)
    // ATUALIZADO: agora ligadas a um cliente. Sem filtro (clienteId omitido),
    // devolve todas com o nome do cliente dono (pra tela de cadastro/listagem).
    // Com clienteId, devolve só as daquele cliente (pra filtrar o select de
    // Operações depois que o cliente é escolhido).
    ipcMain.handle('get-embarcacoes', (_, clienteId) => {
        const db = getDb();
        if (clienteId) {
            return db.prepare('SELECT * FROM embarcacoes WHERE ativa=1 AND cliente_id=? ORDER BY nome').all(clienteId);
        }
        return db.prepare(`SELECT e.*, c.nome AS cliente_nome FROM embarcacoes e
            LEFT JOIN clientes c ON c.id = e.cliente_id
            WHERE e.ativa=1 ORDER BY e.nome`).all();
    });
    ipcMain.handle('add-embarcacao', (_, data) =>
        getDb().prepare('INSERT INTO embarcacoes (nome,tipo,registro,comprimento_m,cliente_id) VALUES (?,?,?,?,?)')
               .run(data.nome, data.tipo, data.registro, data.comprimento_m, data.cliente_id || null));
    ipcMain.handle('del-embarcacao', (_, id) =>
        getDb().prepare('UPDATE embarcacoes SET ativa=0 WHERE id=?').run(id));

    // LANCHAS DA EMPRESA (frota própria, usada pra prestar o serviço —
    // diferente de `embarcacoes`, que é o barco do cliente sendo atendido)
    ipcMain.handle('get-lanchas', () =>
        getDb().prepare('SELECT * FROM lanchas_empresa WHERE ativa=1 ORDER BY nome').all());
    ipcMain.handle('add-lancha', (_, data) =>
        getDb().prepare(`INSERT INTO lanchas_empresa (nome,tipo,registro,comprimento_m,capacidade,capacidade_unidade)
            VALUES (?,?,?,?,?,?)`)
               .run(data.nome, data.tipo || null, data.registro || null, data.comprimento_m || null,
                    data.capacidade || null, data.capacidade_unidade || null));
    ipcMain.handle('del-lancha', (_, id) =>
        getDb().prepare('UPDATE lanchas_empresa SET ativa=0 WHERE id=?').run(id));

    // SERVIÇOS
    ipcMain.handle('get-servicos', () =>
        getDb().prepare('SELECT * FROM servicos WHERE ativo=1 ORDER BY nome').all());
    ipcMain.handle('add-servico', (_, data) =>
        getDb().prepare('INSERT INTO servicos (nome,descricao,unidade) VALUES (?,?,?)')
               .run(data.nome, data.descricao, data.unidade || 'hora'));
    ipcMain.handle('del-servico', (_, id) =>
        getDb().prepare('UPDATE servicos SET ativo=0 WHERE id=?').run(id));

    // PREÇOS
    // ATUALIZADO: agora são 4 faixas horárias + valor fixo opcional de
    // barca reservada, em vez de um valor_hora único.
    // CORRIGIDO: bancos criados antes dessa mudança ainda têm a coluna antiga
    // "valor_hora" (NOT NULL) na tabela real, mesmo com o CREATE TABLE novo
    // (que só roda em bancos novos) e a migração (que só ADICIONA colunas,
    // nunca remove). Sem preencher essa coluna, o INSERT falhava sempre com
    // "NOT NULL constraint failed: precos_personalizados.valor_hora",
    // silenciosamente (sem alerta na tela). Agora detectamos se ela ainda
    // existe e, se sim, preenchemos com a tarifa diurna útil como referência.
    ipcMain.handle('add-preco', (_, data) => {
        const db = getDb();
        const colunas = db.prepare("PRAGMA table_info(precos_personalizados)").all().map(c => c.name);

        const campos  = ['cliente_id','servico_id','valor_seg_sex_dia','valor_seg_sex_noite',
                          'valor_fds_feriado_dia','valor_fds_feriado_noite','valor_barca_reservada',
                          'vigencia_inicio','vigencia_fim'];
        const valores = [data.cliente_id, data.servico_id, data.valor_seg_sex_dia, data.valor_seg_sex_noite,
                          data.valor_fds_feriado_dia, data.valor_fds_feriado_noite,
                          data.valor_barca_reservada ?? null, data.vigencia_inicio, data.vigencia_fim || null];

        if (colunas.includes('valor_hora')) {
            campos.push('valor_hora');
            valores.push(data.valor_seg_sex_dia);
        }

        const placeholders = campos.map(() => '?').join(',');
        return db.prepare(`INSERT INTO precos_personalizados (${campos.join(',')}) VALUES (${placeholders})`)
                 .run(...valores);
    });

    // ATUALIZADO: recebe também a data/hora de início da operação (opcional).
    // Quando informada, resolve automaticamente qual das 4 faixas se aplica
    // (dia útil/fim de semana-feriado x diurno/noturno) e devolve esse valor
    // em "valor_aplicavel", além de todas as colunas cruas (incluindo
    // valor_barca_reservada, usado quando a operação é "barca reservada").
    // A vigência é conferida contra a data da própria operação (e não a
    // data de hoje), pra funcionar corretamente também com lançamentos
    // retroativos ou futuros.
    ipcMain.handle('get-preco', (_, clienteId, servicoId, dataHoraInicio) => {
        const dataRef = dataHoraInicio ? String(dataHoraInicio).split(' ')[0] : null;
        const preco = getDb().prepare(`
            SELECT * FROM precos_personalizados
            WHERE cliente_id = ? AND servico_id = ?
              AND vigencia_inicio <= COALESCE(?, date('now','localtime'))
              AND (vigencia_fim IS NULL OR vigencia_fim >= COALESCE(?, date('now','localtime')))
            ORDER BY vigencia_inicio DESC LIMIT 1
        `).get(clienteId, servicoId, dataRef, dataRef);

        if (!preco) return null;
        if (dataHoraInicio) {
            const coluna = classificarFaixaTarifa(dataHoraInicio);
            preco.valor_aplicavel = preco[coluna];
        }
        return preco;
    });

    // FERIADOS
    // NOVO: cadastro manual de feriados, usado por classificarFaixaTarifa()
    // pra saber quando aplicar a tarifa de fim de semana/feriado.
    ipcMain.handle('get-feriados', () =>
        getDb().prepare('SELECT * FROM feriados ORDER BY data').all());
    ipcMain.handle('add-feriado', (_, data) =>
        getDb().prepare('INSERT INTO feriados (data, descricao) VALUES (?, ?)')
               .run(data.data, data.descricao || null));
    ipcMain.handle('del-feriado', (_, id) =>
        getDb().prepare('DELETE FROM feriados WHERE id = ?').run(id));

    // FUNCIONÁRIOS
    ipcMain.handle('get-funcionarios', () =>
        getDb().prepare('SELECT * FROM funcionarios WHERE ativo=1 ORDER BY nome').all());
    ipcMain.handle('add-funcionario', (_, data) =>
        getDb().prepare('INSERT INTO funcionarios (nome,cpf,telefone,email) VALUES (?,?,?,?)')
               .run(data.nome, data.cpf, data.telefone, data.email));
    ipcMain.handle('del-funcionario', (_, id) =>
        getDb().prepare('UPDATE funcionarios SET ativo=0 WHERE id=?').run(id));

    // HISTÓRICO
    // ATUALIZADO: agora traz lancha_nome/lancha_tipo via LEFT JOIN com
    // lanchas_empresa (a lancha DA EMPRESA usada no serviço) — antes
    // "Tipo de Lancha" vinha por engano do tipo da embarcação DO CLIENTE.
    // LEFT JOIN porque lancha_empresa_id é opcional.
    ipcMain.handle('get-historico', () =>
        getDb().prepare(`SELECT h.*, c.nome AS cliente_nome, e.nome AS embarcacao_nome, e.tipo AS embarcacao_tipo,
                   s.nome AS servico_nome, le.nome AS lancha_nome, le.tipo AS lancha_tipo
            FROM historico_servicos h
            JOIN clientes c ON c.id=h.cliente_id JOIN embarcacoes e ON e.id=h.embarcacao_id
            JOIN servicos s ON s.id=h.servico_id
            LEFT JOIN lanchas_empresa le ON le.id=h.lancha_empresa_id
            ORDER BY h.hora_entrada DESC LIMIT 100`).all());

    // ATUALIZADO: grava mestre_id, marinheiro_id, lancha_empresa_id, voucher,
    // atendimento, escopo, solicitante, empresa, tipo_contrato e barca_reservada.
    ipcMain.handle('add-historico', (_, data) =>
        getDb().prepare(`INSERT INTO historico_servicos
            (cliente_id,embarcacao_id,servico_id,mestre_id,marinheiro_id,lancha_empresa_id,voucher,atendimento,escopo,solicitante,empresa,tipo_contrato,barca_reservada,hora_entrada,hora_saida,duracao_horas,valor_unitario_aplicado,valor_total,observacao)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
               .run(data.cliente_id, data.embarcacao_id, data.servico_id,
                    data.mestre_id || null, data.marinheiro_id || null, data.lancha_empresa_id || null,
                    data.voucher || null, data.atendimento || null, data.escopo || null,
                    data.solicitante || null, data.empresa || null, data.tipo_contrato || null,
                    data.barca_reservada ? 1 : 0,
                    data.hora_entrada, data.hora_saida, data.duracao_horas,
                    data.valor_unitario_aplicado, data.valor_total, data.observacao || null));

    // HISTÓRICO — exportação para Excel
    // NOVO: recebe as linhas já formatadas pelo front-end (respeitando os
    // filtros de cliente/data aplicados na tela) e gera um .xlsx.
    ipcMain.handle('exportar-historico-excel', async (_, linhas) => {
        if (!linhas || linhas.length === 0) return { sucesso: false };

        const worksheet = XLSX.utils.json_to_sheet(linhas);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Histórico');

        const { filePath } = await dialog.showSaveDialog({
            title: 'Exportar Histórico para Excel',
            defaultPath: `historico_${new Date().toISOString().slice(0, 10)}.xlsx`,
            filters: [{ name: 'Excel', extensions: ['xlsx'] }],
        });
        if (!filePath) return { sucesso: false };

        XLSX.writeFile(workbook, filePath);
        shell.openPath(filePath);
        return { sucesso: true };
    });

    // NOTA DE SERVIÇO — lista para o select
    ipcMain.handle('get-historico-nota', () =>
        getDb().prepare(`SELECT h.id, h.hora_entrada, h.valor_total,
               c.nome AS cliente_nome, e.nome AS embarcacao_nome, s.nome AS servico_nome
            FROM historico_servicos h
            JOIN clientes c ON c.id=h.cliente_id JOIN embarcacoes e ON e.id=h.embarcacao_id
            JOIN servicos s ON s.id=h.servico_id ORDER BY h.criado_em DESC`).all());

    // NOTA DE SERVIÇO — retorna HTML para prévia
    ipcMain.handle('get-nota-html', (_, id) => {
        const op = buscarOperacao(id);
        return op ? gerarHTMLNota(op) : null;
    });

    // NOTA DE SERVIÇO — gera e salva PDF
    ipcMain.handle('gerar-nota-pdf', async (_, id) => {
        const op = buscarOperacao(id);
        if (!op) return { sucesso: false };

        const win = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true } });
        await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(gerarHTMLNota(op))}`);
        await new Promise(r => setTimeout(r, 500));

        const pdfBuffer = await win.webContents.printToPDF({ pageSize: 'A4', printBackground: true, marginsType: 0 });
        win.destroy();

        const { filePath } = await dialog.showSaveDialog({
            title: 'Salvar Nota de Serviço',
            defaultPath: `nota_${String(op.id).padStart(6,'0')}.pdf`,
            filters: [{ name: 'PDF', extensions: ['pdf'] }],
        });
        if (!filePath) return { sucesso: false };

        fs.writeFileSync(filePath, pdfBuffer);
        shell.openPath(filePath);
        return { sucesso: true };
    });
}

function buscarOperacao(id) {
    return getDb().prepare(`
        SELECT h.*, c.nome AS cliente_nome, e.nome AS embarcacao_nome, s.nome AS servico_nome
        FROM historico_servicos h
        JOIN clientes c ON c.id=h.cliente_id JOIN embarcacoes e ON e.id=h.embarcacao_id
        JOIN servicos s ON s.id=h.servico_id WHERE h.id=?`).get(id);
}

// ============================================================
// TEMPLATE HTML DA NOTA — fiel ao modelo NS NAVEGANTES
// ============================================================
function gerarHTMLNota(op) {
    const fmtVal  = v => `R$ ${Number(v).toFixed(2).replace('.',',')}`;
    const fmtH    = h => Number(h).toFixed(1).replace('.',',');
    const fmtData = s => s ? new Date(s).toLocaleDateString('pt-BR') : '—';
    const num     = `${String(op.id).padStart(5,'0')}-${new Date().getFullYear().toString().slice(-2)}`;

    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:Arial,sans-serif;font-size:11.5px;color:#222;padding:28px 36px;background:#fff}

  /* ── CABEÇALHO ── */
  .header{display:flex;align-items:flex-start;gap:14px;padding-bottom:10px;border-bottom:2px solid #2a5f8f}
  .logo-box{width:90px;height:75px;border-radius:4px;
            display:flex;align-items:center;justify-content:center;flex-shrink:0;
            color:#7aaac8;font-size:9px;text-align:center;line-height:1.4;background:#f0f6fb}
  .company-mid{flex:1}
  .company-name{font-size:15px;font-weight:bold;color:#1a3a5c;line-height:1.2}
  .company-sub{font-size:10px;color:#555;margin-top:5px;line-height:1.7}
  .contacts{text-align:right;font-size:10px;color:#444;line-height:1.9;flex-shrink:0}
  .contacts span{display:block}

  /* ── BARRA DE TÍTULO ── */
  .title-bar{display:flex;justify-content:space-between;align-items:center;
             background:#e6f0f8;border:1px solid #b8d0e8;padding:7px 12px;margin-top:10px;
             font-weight:bold;font-size:12.5px;color:#1a3a5c}

  /* ── SEÇÕES ── */
  .section{margin-top:14px}
  .sec-title{font-weight:bold;font-size:11.5px;color:#1a3a5c;
             border-bottom:1.5px solid #2a5f8f;padding-bottom:3px;margin-bottom:0}
  table{width:100%;border-collapse:collapse}
  th{background:#f0f5fa;font-weight:bold;font-size:10.5px;padding:6px 10px;
     border:1px solid #c8d8e8;text-align:left;color:#1a3a5c}
  td{padding:7px 10px;border:1px solid #d0dce8;font-size:11px;vertical-align:top}
  .r{text-align:right}
  .bold{font-weight:bold}

  /* ── OBSERVAÇÕES ── */
  .obs-box{border:1px solid #d0dce8;min-height:55px;padding:8px 10px;
           font-size:11px;margin-top:0;color:#333}

  /* ── ASSINATURAS ── */
  .sigs{display:flex;justify-content:space-around;margin-top:56px}
  .sig{text-align:center;width:210px}
  .sig hr{border:none;border-top:1px solid #333;margin-bottom:6px}
  .sig-name{font-size:11px;font-weight:bold;line-height:1.5}
  .sig-cnpj{font-size:10px;color:#666;margin-top:2px}
</style>
</head>
<body>

  <!-- CABEÇALHO -->
  <div class="header">
    <img src="logo.jpeg" class= "logo-box">
    <div class="company-mid">
      <div class="company-name">NS NAVEGANTES SERVIÇOS MARITIMOS LTDA</div>
      <div class="company-sub">
        27.400.891/0001-20<br>
        Rua Mário Trilha, 88 - Galpão 01 - Ilha da Conceição<br>
        Niterói/RJ - 24050190
      </div>
    </div>
    <div class="contacts">
      <span>&#x260E; (21). 97225-2999</span>
      <span>&#x2709; maxlzt@nsnavegantes.com.br</span>
      <span>&#x1F310; nsnavegantes.com</span>
      <span>&#x1F4F1; (21)972253999</span>
      <span>&#x1F4F7; @nsnavegantes</span>
    </div>
  </div>

  <!-- BARRA DE TÍTULO -->
  <div class="title-bar">
    <span>Nota de Servi&ccedil;o ${num}</span>
    <span>${fmtData(op.hora_entrada)}</span>
  </div>

  <!-- CLIENTE -->
  <div class="section">
    <div class="sec-title">Cliente</div>
    <table>
      <tr><td class="bold" style="width:120px">Nome:</td><td>${op.cliente_nome}</td></tr>
      ${op.solicitante ? `<tr><td class="bold">Solicitante:</td><td>${op.solicitante}</td></tr>` : ''}
    </table>
  </div>

  <!-- PRODUTOS (embarcação) -->
  <div class="section">
    <div class="sec-title">Produtos</div>
    <table>
      <thead><tr><th>Descri&ccedil;&atilde;o</th><th class="r">Valor</th><th class="r">Quantidade</th><th class="r">Total</th></tr></thead>
      <tbody>
        <tr>
          <td>${op.embarcacao_nome}</td>
          <td class="r">${fmtVal(op.valor_unitario_aplicado)}</td>
          <td class="r">${fmtH(op.duracao_horas)}</td>
          <td class="r">${fmtVal(op.valor_total)}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- SERVIÇOS -->
  <div class="section">
    <div class="sec-title">Servi&ccedil;os</div>
    <table>
      <thead><tr><th>Descri&ccedil;&atilde;o</th><th class="r">Valor</th><th class="r">Quantidade</th><th class="r">Total</th></tr></thead>
      <tbody>
        <tr>
          <td>${op.servico_nome}${op.barca_reservada ? ' (Barca Reservada — diária)' : ''}</td>
          <td class="r">${fmtVal(op.valor_unitario_aplicado)}</td>
          <td class="r">${op.barca_reservada ? '1 diária' : fmtH(op.duracao_horas)}</td>
          <td class="r">${fmtVal(op.valor_total)}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- TOTAL -->
  <div class="section">
    <div class="sec-title">Total</div>
    <table>
      <tr>
        <td style="width:60%;border:1px solid #d0dce8"></td>
        <td class="r bold" style="width:120px">Total:</td>
        <td class="r bold" style="width:150px">${fmtVal(op.valor_total)}</td>
      </tr>
    </table>
  </div>

  <!-- OBSERVAÇÕES -->
  <div class="section">
    <div class="sec-title">Observa&ccedil;&otilde;es</div>
    <div class="obs-box">${op.observacao || ''}</div>
  </div>

  <!-- ASSINATURAS -->
  <div class="sigs">
    <div class="sig">
      <div style="height:48px"></div>
      <hr>
      <div class="sig-name">${op.cliente_nome}</div>
    </div>
    <div class="sig">
      <div style="height:48px"></div>
      <hr>
      <div class="sig-name">NS NAVEGANTES<br>SERVI&Ccedil;OS MARITIMOS LTDA</div>
      <div class="sig-cnpj">27.400.891/0001-20</div>
    </div>
  </div>

</body>
</html>`;
}