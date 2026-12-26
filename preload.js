const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {

    // Dashboard
    getDashboard: () => ipcRenderer.invoke('get-dashboard'),

    // Clientes
    getClientes:   ()     => ipcRenderer.invoke('get-clientes'),
    addCliente:    (data) => ipcRenderer.invoke('add-cliente', data),
    delCliente:    (id)   => ipcRenderer.invoke('del-cliente', id),

    // Embarcações (do cliente) — clienteId opcional, filtra se informado
    getEmbarcacoes:  (clienteId) => ipcRenderer.invoke('get-embarcacoes', clienteId),
    addEmbarcacao:   (data)      => ipcRenderer.invoke('add-embarcacao', data),
    delEmbarcacao:   (id)        => ipcRenderer.invoke('del-embarcacao', id),

    // Lanchas da Empresa (frota própria)
    getLanchas: ()     => ipcRenderer.invoke('get-lanchas'),
    addLancha:  (data) => ipcRenderer.invoke('add-lancha', data),
    delLancha:  (id)   => ipcRenderer.invoke('del-lancha', id),

    // Serviços
    getServicos:   ()     => ipcRenderer.invoke('get-servicos'),
    addServico:    (data) => ipcRenderer.invoke('add-servico', data),
    delServico:    (id)   => ipcRenderer.invoke('del-servico', id),

    // Preços
    addPreco: (data)                               => ipcRenderer.invoke('add-preco', data),
    getPreco: (clienteId, servicoId, dataHoraInicio) => ipcRenderer.invoke('get-preco', clienteId, servicoId, dataHoraInicio),

    // Feriados
    getFeriados: ()     => ipcRenderer.invoke('get-feriados'),
    addFeriado:  (data) => ipcRenderer.invoke('add-feriado', data),
    delFeriado:  (id)   => ipcRenderer.invoke('del-feriado', id),

    // Funcionários
    // ADICIONADO: faltava por completo — por isso window.api.addFuncionario
    // e afins eram "undefined" ao clicar em Cadastrar Funcionário.
    getFuncionarios: ()     => ipcRenderer.invoke('get-funcionarios'),
    addFuncionario:  (data) => ipcRenderer.invoke('add-funcionario', data),
    delFuncionario:  (id)   => ipcRenderer.invoke('del-funcionario', id),

    // Histórico / Operações
    getHistorico:  ()     => ipcRenderer.invoke('get-historico'),
    addHistorico:  (data) => ipcRenderer.invoke('add-historico', data),
    exportarHistoricoExcel: (linhas) => ipcRenderer.invoke('exportar-historico-excel', linhas),

    // Nota de Serviço
    getHistoricoNota: ()   => ipcRenderer.invoke('get-historico-nota'),
    getNotaHTML:      (id) => ipcRenderer.invoke('get-nota-html', id),
    gerarNotaPdf:     (id) => ipcRenderer.invoke('gerar-nota-pdf', id),
});