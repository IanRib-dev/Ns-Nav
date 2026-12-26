const Database = require('better-sqlite3');
const path = require('path');
const {app} = require('electron');

let db
function getDb(){
    if(db){
        return db
    }
    const dbPath = path.join(app.getPath('userData'),'NS_Nav.db');
    db = new Database(dbPath);

    db.pragma('journal_mode = WAL');

    db.exec(`
        CREATE TABLE IF NOT EXISTS clientes (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      nome      TEXT NOT NULL,
      cpf_cnpj  TEXT,
      telefone  TEXT,
      email     TEXT,
      endereco  TEXT,
      ativo     INTEGER NOT NULL DEFAULT 1,
      criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    -- ATUALIZADO: embarcação agora é ligada a um cliente (cliente_id).
    -- Nullable pra não quebrar registros já existentes sem dono definido.
    CREATE TABLE IF NOT EXISTS embarcacoes (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id    INTEGER,
      nome          TEXT NOT NULL,
      tipo          TEXT,
      registro      TEXT,
      comprimento_m REAL,
      ativa         INTEGER NOT NULL DEFAULT 1,
      criado_em     TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (cliente_id) REFERENCES clientes(id)
    );

    -- NOVO: frota da própria empresa ("lancha" usada pra prestar o serviço),
    -- separada de 'embarcacoes' (que é o barco DO CLIENTE sendo atendido).
    -- ATUALIZADO: ganhou registro, tamanho (comprimento_m) e capacidade
    -- (em peso pra embarcação de carga, ou em nº de pessoas pra passageiros —
    -- capacidade_unidade guarda qual das duas se aplica).
    CREATE TABLE IF NOT EXISTS lanchas_empresa (
      id                 INTEGER PRIMARY KEY AUTOINCREMENT,
      nome               TEXT NOT NULL,
      tipo               TEXT,
      registro           TEXT,
      comprimento_m      REAL,
      capacidade         REAL,
      capacidade_unidade TEXT, -- 'kg' (carga) ou 'passageiros'
      ativa              INTEGER NOT NULL DEFAULT 1,
      criado_em          TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS servicos (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      nome      TEXT NOT NULL UNIQUE,
      descricao TEXT,
      unidade   TEXT NOT NULL DEFAULT 'hora',
      ativo     INTEGER NOT NULL DEFAULT 1
    );

    -- ATUALIZADO: em vez de um valor_hora único, agora existem 4 faixas
    -- (dia útil diurno/noturno, fim de semana ou feriado diurno/noturno)
    -- mais um valor fixo opcional para a "barca reservada" (diária).
    -- Diurno = 07:00 às 17:00 | Noturno = 17:00 às 07:00.
    CREATE TABLE IF NOT EXISTS precos_personalizados (
      id                       INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id               INTEGER NOT NULL,
      servico_id               INTEGER NOT NULL,
      valor_seg_sex_dia        REAL NOT NULL,
      valor_seg_sex_noite      REAL NOT NULL,
      valor_fds_feriado_dia    REAL NOT NULL,
      valor_fds_feriado_noite  REAL NOT NULL,
      valor_barca_reservada    REAL,
      vigencia_inicio          TEXT NOT NULL,
      vigencia_fim             TEXT,
      criado_em                TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (cliente_id) REFERENCES clientes(id),
      FOREIGN KEY (servico_id) REFERENCES servicos(id)
    );

    -- NOVO: cadastro de feriados, usado para saber quando aplicar a tarifa
    -- de fim de semana/feriado em vez da tarifa de dia útil.
    CREATE TABLE IF NOT EXISTS feriados (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      data      TEXT NOT NULL UNIQUE,  -- formato YYYY-MM-DD
      descricao TEXT
    );

    -- CORRIGIDO:
    --   1) "INT PRIMARY KEY AUTOINCREMENT" foi trocado por "INTEGER PRIMARY KEY AUTOINCREMENT"
    --      (no SQLite, AUTOINCREMENT só é aceito com o tipo exatamente "INTEGER").
    --   2) Tabela renomeada de "funcionario" para "funcionarios" e colunas renomeadas
    --      para o mesmo padrão de clientes/embarcacoes/servicos (nome, telefone, email, ativo),
    --      além de adicionar "cpf" (o formulário do front-end já coleta isso).
    CREATE TABLE IF NOT EXISTS funcionarios (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      nome      TEXT NOT NULL,
      cpf       TEXT,
      telefone  TEXT,
      email     TEXT,
      ativo     INTEGER NOT NULL DEFAULT 1,
      criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    -- CORRIGIDO: mestre_id/marinheiro_id passaram a aceitar NULL.
    -- O formulário de Operações no HTML ainda não tem campos para selecionar
    -- mestre/marinheiro, então exigir NOT NULL aqui travava todo cadastro de
    -- operação com "NOT NULL constraint failed". Quando você implementar os
    -- selects de mestre/marinheiro na tela de Operações, me avise que eu ajudo
    -- a tornar essas colunas obrigatórias de novo com a validação correta.
    -- ATUALIZADO: colunas novas para acompanhar o modelo "BM DE SERVIÇO"
    -- (voucher, atendimento, escopo, solicitante, empresa, tipo_contrato).
    -- lancha_empresa_id substitui o antigo campo de texto livre "lancha" —
    -- agora aponta pra um cadastro de verdade em lanchas_empresa.
    CREATE TABLE IF NOT EXISTS historico_servicos (
      id                      INTEGER PRIMARY KEY AUTOINCREMENT,
      cliente_id              INTEGER NOT NULL,
      embarcacao_id           INTEGER NOT NULL,
      servico_id              INTEGER NOT NULL,
      mestre_id               INTEGER,
      marinheiro_id           INTEGER,
      lancha_empresa_id       INTEGER,
      voucher                 TEXT,
      atendimento             TEXT,
      escopo                  TEXT,
      solicitante             TEXT,
      lancha                  TEXT,
      empresa                 TEXT,
      tipo_contrato           TEXT,
      barca_reservada         INTEGER NOT NULL DEFAULT 0,
      hora_entrada            TEXT NOT NULL,
      hora_saida              TEXT NOT NULL,
      duracao_horas           REAL NOT NULL,
      valor_unitario_aplicado REAL NOT NULL,
      valor_total             REAL NOT NULL,
      observacao              TEXT,
      nota_gerada             INTEGER NOT NULL DEFAULT 0,
      criado_em               TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (cliente_id)        REFERENCES clientes(id),
      FOREIGN KEY (embarcacao_id)     REFERENCES embarcacoes(id),
      FOREIGN KEY (servico_id)        REFERENCES servicos(id),
      FOREIGN KEY (mestre_id)         REFERENCES funcionarios(id),
      FOREIGN KEY (marinheiro_id)     REFERENCES funcionarios(id),
      FOREIGN KEY (lancha_empresa_id) REFERENCES lanchas_empresa(id)
    );

    CREATE INDEX IF NOT EXISTS idx_hist_cliente ON historico_servicos(cliente_id);
    CREATE INDEX IF NOT EXISTS idx_hist_data    ON historico_servicos(hora_entrada);
    CREATE INDEX IF NOT EXISTS idx_preco_cs     ON precos_personalizados(cliente_id, servico_id);
    `)

    // MIGRAÇÃO: se o banco já existia de antes (criado com o schema antigo,
    // sem essas colunas), o "CREATE TABLE IF NOT EXISTS" acima não altera a
    // tabela existente. Este bloco adiciona as colunas que estiverem faltando,
    // sem apagar nenhum dado já gravado.
    const colunasNovasHistorico = [
        ['mestre_id',         'INTEGER'],
        ['marinheiro_id',     'INTEGER'],
        ['lancha_empresa_id', 'INTEGER'],
        ['voucher',           'TEXT'],
        ['atendimento',       'TEXT'],
        ['escopo',            'TEXT'],
        ['solicitante',       'TEXT'],
        ['lancha',            'TEXT'],
        ['empresa',           'TEXT'],
        ['tipo_contrato',     'TEXT'],
        ['barca_reservada',   'INTEGER NOT NULL DEFAULT 0'],
    ];
    const colunasExistentes = db.prepare("PRAGMA table_info(historico_servicos)").all().map(c => c.name);
    for (const [nome, tipo] of colunasNovasHistorico) {
        if (!colunasExistentes.includes(nome)) {
            db.exec(`ALTER TABLE historico_servicos ADD COLUMN ${nome} ${tipo}`);
        }
    }

    // MIGRAÇÃO: mesma lógica para precos_personalizados — quem já tinha a
    // tabela antiga (só com valor_hora) ganha as colunas novas sem perder
    // os registros existentes. Preços cadastrados antes dessa mudança vão
    // ficar com as faixas novas em branco até serem recadastrados.
    const colunasNovasPreco = [
        ['valor_seg_sex_dia',       'REAL'],
        ['valor_seg_sex_noite',     'REAL'],
        ['valor_fds_feriado_dia',   'REAL'],
        ['valor_fds_feriado_noite', 'REAL'],
        ['valor_barca_reservada',   'REAL'],
    ];
    const colunasPrecoExistentes = db.prepare("PRAGMA table_info(precos_personalizados)").all().map(c => c.name);
    for (const [nome, tipo] of colunasNovasPreco) {
        if (!colunasPrecoExistentes.includes(nome)) {
            db.exec(`ALTER TABLE precos_personalizados ADD COLUMN ${nome} ${tipo}`);
        }
    }

    // LIMPEZA: remove a coluna antiga "valor_hora" (NOT NULL) de bancos
    // criados antes do sistema de preços por faixa. Ela era a causa do
    // cadastro de preço falhar silenciosamente. DROP COLUMN exige SQLite
    // 3.35+; o try/catch é só uma rede de segurança para versões antigas
    // (o handler add-preco no main.js já contorna o problema de qualquer forma).
    if (colunasPrecoExistentes.includes('valor_hora')) {
        try {
            db.exec('ALTER TABLE precos_personalizados DROP COLUMN valor_hora');
            console.log('[NS-Nav] Coluna antiga valor_hora removida de precos_personalizados.');
        } catch (err) {
            console.error('[NS-Nav] Não foi possível remover valor_hora automaticamente:', err.message);
        }
    }

    // MIGRAÇÃO: embarcacoes ganha cliente_id (liga o barco ao cliente dono).
    const colunasEmbarcacaoExistentes = db.prepare("PRAGMA table_info(embarcacoes)").all().map(c => c.name);
    if (!colunasEmbarcacaoExistentes.includes('cliente_id')) {
        db.exec('ALTER TABLE embarcacoes ADD COLUMN cliente_id INTEGER REFERENCES clientes(id)');
    }

    // MIGRAÇÃO: lanchas_empresa ganha registro, comprimento_m, capacidade
    // e capacidade_unidade.
    const colunasNovasLancha = [
        ['registro',           'TEXT'],
        ['comprimento_m',      'REAL'],
        ['capacidade',         'REAL'],
        ['capacidade_unidade', 'TEXT'],
    ];
    const colunasLanchaExistentes = db.prepare("PRAGMA table_info(lanchas_empresa)").all().map(c => c.name);
    for (const [nome, tipo] of colunasNovasLancha) {
        if (!colunasLanchaExistentes.includes(nome)) {
            db.exec(`ALTER TABLE lanchas_empresa ADD COLUMN ${nome} ${tipo}`);
        }
    }

    console.log("Banco de dados pronto em:", dbPath);
    return db;
}

module.exports ={getDb};