// ================================================================
// NAVEGAÇÃO LATERAL
// ================================================================
const lis   = document.querySelectorAll('li.menu'); // CORRIGIDO: a classe "menu" está no próprio <li>
                                                      // (não em um wrapper), então o seletor certo é li.menu.
const conts = document.querySelectorAll('.cont');

lis.forEach((li, index) => {
    li.addEventListener('click', () => {
        // Atualiza item ativo no menu
        lis.forEach(i => i.classList.remove('ativo'));
        li.classList.add('ativo');

        // Oculta todas as seções e mostra a correspondente
        conts.forEach(c => { c.style.display = 'none'; });

        // Dashboard usa grid, demais usam block
        const alvo = conts[index];
        if (!alvo) return;
        alvo.style.display = alvo.id === 'dashboard' ? 'grid' : 'block';

        // Carrega dados ao entrar em cada seção
        if (index === 0) carregarDashboard();
        if (index === 1) carregarSelectsOperacao();
        if (index === 2) carregarListaClientes();
        if (index === 3) carregarListaEmbarcacoes();
        if (index === 4) carregarListaLanchas();
        if (index === 5) carregarListaServicos();
        if (index === 6) carregarSelectsPrecos();
        if (index === 7) carregarFeriados();
        if (index === 8) carregarFuncionarios();
        if (index === 9) carregarHistorico();
        if (index === 10) carregarSelectNota();
    });
});

// ================================================================
// UTILITÁRIO: MODAL
// ================================================================
function criarModal(titulo, corpoHTML, aoConfirmar) {
    // Remove modal anterior se existir
    document.getElementById('__modal__')?.remove();

    const overlay = document.createElement('div');
    overlay.id = '__modal__';
    overlay.style.cssText = `
        position: fixed; inset: 0;
        background: rgba(0,0,0,.45);
        display: flex; align-items: center; justify-content: center;
        z-index: 9999;
    `;
    overlay.innerHTML = `
        <div style="
            background: #fff; border-radius: 10px;
            padding: 2rem; max-width: 500px; width: 92%;
            box-shadow: 0 8px 32px rgba(11,61,99,.25);
        ">
            <h2 style="color:#0b3d63; font-size:1.15rem; margin-bottom:1.4rem;">${titulo}</h2>
            <div id="__modalCorpo__">${corpoHTML}</div>
            <div style="display:flex; gap:0.8rem; justify-content:flex-end; margin-top:1.4rem;">
                <button id="__btnCancelar__"
                    style="background:#8fb9d6; margin-top:0;">Cancelar</button>
                <button id="__btnSalvar__"
                    style="margin-top:0;">Salvar</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);

    overlay.querySelector('#__btnCancelar__').onclick = () => overlay.remove();
    overlay.querySelector('#__btnSalvar__').onclick = async () => {
        const sucesso = await aoConfirmar(overlay);
        if (sucesso) overlay.remove();
    };

    // Fecha ao clicar fora
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
    return overlay;
}

// ================================================================
// DASHBOARD
// ================================================================
async function carregarDashboard() {
    try {
        const d = await window.api.getDashboard();

        // Cards numéricos
        document.getElementById('ultcli').textContent   = d.totalClientes;
        document.getElementById('ultemb').textContent   = d.totalEmbarcacoes;
        document.getElementById('ultservi').textContent = d.totalServicos;

        // Ganhos mensais — 4º card
        const cards = document.querySelectorAll('.card');
        if (cards[3]) {
            let p = cards[3].querySelector('p');
            if (!p) { p = document.createElement('p'); cards[3].appendChild(p); }
            p.style.cssText = 'font-size:1.5rem; font-weight:700; color:#0b3d63; margin-top:.5rem;';
            p.textContent = Number(d.ganhosMes).toLocaleString('pt-BR', {
                style: 'currency', currency: 'BRL'
            });
        }

        // Tabela de últimos serviços
        const tbl = document.querySelector('#ultservico table');
        if (d.ultimosServicos.length === 0) {
            tbl.innerHTML = '<tr><td style="color:#5b7a90;padding:1rem;">Nenhum serviço registrado ainda.</td></tr>';
            return;
        }
        tbl.innerHTML = `
            <thead>
                <tr>
                    <th>Data/Hora</th><th>Cliente</th>
                    <th>Embarcação</th><th>Serviço</th><th>Valor</th>
                </tr>
            </thead>
            <tbody>
                ${d.ultimosServicos.map(s => `
                    <tr>
                        <td>${s.hora_entrada}</td>
                        <td>${s.cliente_nome}</td>
                        <td>${s.embarcacao_nome}</td>
                        <td>${s.servico_nome}</td>
                        <td>${Number(s.valor_total).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</td>
                    </tr>
                `).join('')}
            </tbody>
        `;
    } catch (err) {
        console.error('Erro dashboard:', err);
    }
}

// ================================================================
// CLIENTES
// ================================================================
document.getElementById('cadcli')?.addEventListener('click', () => {
    criarModal('Cadastrar Cliente', `
        <div>
            <label>Nome *</label>
            <input type="text" id="mNome" placeholder="Nome completo">
            <label>CNPJ</label>
            <input type="text" id="mCpf" placeholder="000.000.000-00">
            <label>Telefone</label>
            <input type="text" id="mTel" placeholder="(00) 00000-0000">
            <label>E-mail</label>
            <input type="email" id="mEmail" placeholder="email@exemplo.com">
            <label>Endereço</label>
            <input type="text" id="mEnd" placeholder="Rua, número, cidade">
        </div>
    `, async (modal) => {
        const nome = modal.querySelector('#mNome').value.trim();
        if (!nome) { alert('O nome é obrigatório.'); return false; }
        await window.api.addCliente({
            nome,
            cpf_cnpj:  modal.querySelector('#mCpf').value.trim(),
            telefone:  modal.querySelector('#mTel').value.trim(),
            email:     modal.querySelector('#mEmail').value.trim(),
            endereco:  modal.querySelector('#mEnd').value.trim(),
        });
        carregarListaClientes();
        return true;
    });
});

async function carregarListaClientes() {
    const clientes = await window.api.getClientes();
    const tbl = document.getElementById('clientescadstrados');
    if (clientes.length === 0) {
        tbl.innerHTML = '<tr><td style="color:#5b7a90;padding:1rem;">Nenhum cliente cadastrado.</td></tr>';
        return;
    }
    tbl.innerHTML = `
        <thead>
            <tr><th>Nome</th><th>CPF/CNPJ</th><th>Telefone</th><th>E-mail</th><th></th></tr>
        </thead>
        <tbody>
            ${clientes.map(c => `
                <tr>
                    <td>${c.nome}</td>
                    <td>${c.cpf_cnpj || '—'}</td>
                    <td>${c.telefone || '—'}</td>
                    <td>${c.email    || '—'}</td>
                    <td><button class="btn-del" data-id="${c.id}" data-tipo="cliente">🗑 Deletar</button></td>
                </tr>
            `).join('')}
        </tbody>
    `;
    tbl.querySelectorAll('.btn-del').forEach(btn => btn.addEventListener('click', async () => {
        if (!confirm(`Deletar o cliente "${btn.closest('tr').cells[0].textContent}"?`)) return;
        await window.api.delCliente(Number(btn.dataset.id));
        carregarListaClientes();
    }));
}

// ================================================================
// EMBARCAÇÕES
// ================================================================
document.getElementById('cademb')?.addEventListener('click', async () => {
    // Busca os clientes primeiro pra montar o select dentro do modal —
    // toda embarcação agora precisa estar ligada a um cliente dono.
    const clientes = await window.api.getClientes();
    const opcoesClientes = '<option value="">Selecione o cliente...</option>' +
        clientes.map(c => `<option value="${c.id}">${c.nome}</option>`).join('');

    criarModal('Cadastrar Embarcação', `
        <div>
            <label>Cliente dono da embarcação *</label>
            <select id="mClienteEmb">${opcoesClientes}</select>
            <label>Nome da Embarcação *</label>
            <input type="text" id="mNomeEmb" placeholder="Ex: Mar Azul">
            <label>Tipo</label>
            <input type="text" id="mTipo" placeholder="Lancha, Veleiro, Rebocador…">
            <label>Nº de Registro</label>
            <input type="text" id="mRegistro" placeholder="Ex: RJ-12345-A">
            <label>Comprimento (metros)</label>
            <input type="number" id="mComp" step="0.1" min="0" placeholder="Ex: 12.5">
        </div>
    `, async (modal) => {
        const nome      = modal.querySelector('#mNomeEmb').value.trim();
        const clienteId = modal.querySelector('#mClienteEmb').value;
        if (!nome)      { alert('O nome é obrigatório.'); return false; }
        if (!clienteId) { alert('Selecione o cliente dono da embarcação.'); return false; }
        await window.api.addEmbarcacao({
            nome,
            cliente_id:    Number(clienteId),
            tipo:          modal.querySelector('#mTipo').value.trim()     || null,
            registro:      modal.querySelector('#mRegistro').value.trim() || null,
            comprimento_m: Number(modal.querySelector('#mComp').value)    || null,
        });
        carregarListaEmbarcacoes();
        return true;
    });
});

async function carregarListaEmbarcacoes() {
    const lista = await window.api.getEmbarcacoes(); // sem filtro = todas, com cliente_nome
    const tbl   = document.getElementById('embarcacoescadastradas');
    if (lista.length === 0) {
        tbl.innerHTML = '<tr><td style="color:#5b7a90;padding:1rem;">Nenhuma embarcação cadastrada.</td></tr>';
        return;
    }
    tbl.innerHTML = `
        <thead>
            <tr><th>Nome</th><th>Cliente</th><th>Tipo</th><th>Registro</th><th>Comprimento</th><th></th></tr>
        </thead>
        <tbody>
            ${lista.map(e => `
                <tr>
                    <td>${e.nome}</td>
                    <td>${e.cliente_nome  || '—'}</td>
                    <td>${e.tipo          || '—'}</td>
                    <td>${e.registro      || '—'}</td>
                    <td>${e.comprimento_m ? e.comprimento_m + ' m' : '—'}</td>
                    <td><button class="btn-del" data-id="${e.id}">🗑 Deletar</button></td>
                </tr>
            `).join('')}
        </tbody>
    `;
    tbl.querySelectorAll('.btn-del').forEach(btn => btn.addEventListener('click', async () => {
        if (!confirm(`Deletar a embarcação "${btn.closest('tr').cells[0].textContent}"?`)) return;
        await window.api.delEmbarcacao(Number(btn.dataset.id));
        carregarListaEmbarcacoes();
    }));
}

// ================================================================
// LANCHAS DA EMPRESA (frota própria — diferente da embarcação do cliente)
// ================================================================
document.getElementById('cadlancha')?.addEventListener('click', async () => {
    criarModal('Cadastrar Lancha da Empresa', `
        <div>
            <label>Nome da Lancha *</label>
            <input type="text" id="mNomeLancha" placeholder="Ex: NS-01">
            <label>Tipo</label>
            <input type="text" id="mTipoLancha" placeholder="Ex: Lancha rápida, Rebocador, Carga…">
            <label>Nº de Registro</label>
            <input type="text" id="mRegistroLancha" placeholder="Ex: RJ-98765-B">
            <label>Tamanho (metros)</label>
            <input type="number" id="mTamanhoLancha" step="0.1" min="0" placeholder="Ex: 15.0">
            <label>Capacidade</label>
            <input type="number" id="mCapacidadeLancha" step="0.01" min="0" placeholder="Ex: 12">
            <label>Unidade da capacidade</label>
            <select id="mCapacidadeUnidade">
                <option value="passageiros">Passageiros (pessoas)</option>
                <option value="kg">Carga (kg)</option>
            </select>
        </div>
    `, async (modal) => {
        const nome = modal.querySelector('#mNomeLancha').value.trim();
        if (!nome) { alert('O nome é obrigatório.'); return false; }
        const capacidade = modal.querySelector('#mCapacidadeLancha').value;
        await window.api.addLancha({
            nome,
            tipo:               modal.querySelector('#mTipoLancha').value.trim()      || null,
            registro:           modal.querySelector('#mRegistroLancha').value.trim()  || null,
            comprimento_m:      Number(modal.querySelector('#mTamanhoLancha').value)  || null,
            capacidade:         capacidade ? Number(capacidade) : null,
            capacidade_unidade: capacidade ? modal.querySelector('#mCapacidadeUnidade').value : null,
        });
        carregarListaLanchas();
        return true;
    });
});

async function carregarListaLanchas() {
    const lista = await window.api.getLanchas();
    const tbl   = document.getElementById('lanchascadastradas');
    if (lista.length === 0) {
        tbl.innerHTML = '<tr><td style="color:#5b7a90;padding:1rem;">Nenhuma lancha da empresa cadastrada.</td></tr>';
        return;
    }
    tbl.innerHTML = `
        <thead>
            <tr><th>Nome</th><th>Tipo</th><th>Registro</th><th>Tamanho</th><th>Capacidade</th><th></th></tr>
        </thead>
        <tbody>
            ${lista.map(l => `
                <tr>
                    <td>${l.nome}</td>
                    <td>${l.tipo          || '—'}</td>
                    <td>${l.registro      || '—'}</td>
                    <td>${l.comprimento_m ? l.comprimento_m + ' m' : '—'}</td>
                    <td>${l.capacidade ? `${l.capacidade} ${l.capacidade_unidade === 'kg' ? 'kg' : 'pessoas'}` : '—'}</td>
                    <td><button class="btn-del" data-id="${l.id}">🗑 Deletar</button></td>
                </tr>
            `).join('')}
        </tbody>
    `;
    tbl.querySelectorAll('.btn-del').forEach(btn => btn.addEventListener('click', async () => {
        if (!confirm(`Deletar a lancha "${btn.closest('tr').cells[0].textContent}"?`)) return;
        await window.api.delLancha(Number(btn.dataset.id));
        carregarListaLanchas();
    }));
}

// ================================================================
// SERVIÇOS
// ================================================================
document.getElementById('cadser')?.addEventListener('click', () => {
    criarModal('Cadastrar Serviço', `
        <div>
            <label>Nome do Serviço *</label>
            <input type="text" id="mNomeSer" placeholder="Ex: Reparo de motor">
            <label>Descrição</label>
            <textarea id="mDescSer" rows="3"
                style="width:100%;padding:.6rem .8rem;border:1px solid #d3e6f3;
                       border-radius:6px;font-size:.95rem;resize:vertical;"
                placeholder="Descrição opcional"></textarea>
            <label>Unidade de cobrança</label>
            <select id="mUnid">
                <option value="hora">Hora</option>
                <option value="diaria">Diária</option>
                <option value="unidade">Unidade</option>
            </select>
        </div>
    `, async (modal) => {
        const nome = modal.querySelector('#mNomeSer').value.trim();
        if (!nome) { alert('O nome é obrigatório.'); return false; }
        try {
            await window.api.addServico({
                nome,
                descricao: modal.querySelector('#mDescSer').value.trim() || null,
                unidade:   modal.querySelector('#mUnid').value,
            });
            carregarListaServicos();
            return true;
        } catch {
            alert('Já existe um serviço com esse nome.');
            return false;
        }
    });
});

async function carregarListaServicos() {
    const lista = await window.api.getServicos();
    const secao = document.getElementById('cadastrarservicos');

    let tbl = secao.querySelector('table');
    if (!tbl) { tbl = document.createElement('table'); secao.appendChild(tbl); }

    if (lista.length === 0) {
        tbl.innerHTML = '<tr><td style="color:#5b7a90;padding:1rem;">Nenhum serviço cadastrado.</td></tr>';
        return;
    }
    tbl.innerHTML = `
        <thead>
            <tr><th>Nome</th><th>Descrição</th><th>Unidade</th><th></th></tr>
        </thead>
        <tbody>
            ${lista.map(s => `
                <tr>
                    <td>${s.nome}</td>
                    <td>${s.descricao || '—'}</td>
                    <td>${s.unidade}</td>
                    <td><button class="btn-del" data-id="${s.id}">🗑 Deletar</button></td>
                </tr>
            `).join('')}
        </tbody>
    `;
    tbl.querySelectorAll('.btn-del').forEach(btn => btn.addEventListener('click', async () => {
        if (!confirm(`Deletar o serviço "${btn.closest('tr').cells[0].textContent}"?`)) return;
        await window.api.delServico(Number(btn.dataset.id));
        carregarListaServicos();
    }));
}

// ================================================================
// PREÇOS PERSONALIZADOS
// ================================================================
async function carregarSelectsPrecos() {
    const [clientes, servicos] = await Promise.all([
        window.api.getClientes(),
        window.api.getServicos(),
    ]);

    const selCli = document.getElementById('clien');
    selCli.innerHTML = '<option value="">Selecione um cliente...</option>' +
        clientes.map(c => `<option value="${c.id}">${c.nome}</option>`).join('');

    const selSer = document.getElementById('serv');
    selSer.innerHTML = '<option value="">Selecione um serviço...</option>' +
        servicos.map(s => `<option value="${s.id}">${s.nome}</option>`).join('');
}

document.getElementById('cadastrarpreco')?.addEventListener('click', async () => {
    const clienteId          = document.getElementById('clien').value;
    const servicoId           = document.getElementById('serv').value;
    const valorSegSexDia      = document.getElementById('valorSegSexDia').value;
    const valorSegSexNoite    = document.getElementById('valorSegSexNoite').value;
    const valorFdsFeriadoDia  = document.getElementById('valorFdsFeriadoDia').value;
    const valorFdsFeriadoNoite= document.getElementById('valorFdsFeriadoNoite').value;
    const valorBarcaReservada = document.getElementById('valorBarcaReservada').value;
    const inicio              = document.getElementById('precIni').value;
    const fim                 = document.getElementById('precFim').value;

    if (!clienteId || !servicoId || !valorSegSexDia || !valorSegSexNoite ||
        !valorFdsFeriadoDia || !valorFdsFeriadoNoite || !inicio) {
        alert('Preencha cliente, serviço, as 4 faixas de valor e vigência início. A barca reservada é opcional.');
        return;
    }

    try {
        await window.api.addPreco({
            cliente_id:              Number(clienteId),
            servico_id:              Number(servicoId),
            valor_seg_sex_dia:       Number(valorSegSexDia),
            valor_seg_sex_noite:     Number(valorSegSexNoite),
            valor_fds_feriado_dia:   Number(valorFdsFeriadoDia),
            valor_fds_feriado_noite: Number(valorFdsFeriadoNoite),
            valor_barca_reservada:   valorBarcaReservada ? Number(valorBarcaReservada) : null,
            vigencia_inicio:         inicio,
            vigencia_fim:            fim || null,
        });
    } catch (err) {
        console.error('Erro ao cadastrar preço:', err);
        alert(`Não foi possível cadastrar o preço.\n${err.message || err}`);
        return;
    }

    alert('Preço cadastrado com sucesso!');

    // Limpa os campos de valor e datas, mantém os selects
    ['valorSegSexDia', 'valorSegSexNoite', 'valorFdsFeriadoDia', 'valorFdsFeriadoNoite',
     'valorBarcaReservada', 'precIni', 'precFim'].forEach(id => {
        document.getElementById(id).value = '';
    });
});

// ================================================================
// FERIADOS
// ================================================================
document.getElementById('cadferiado')?.addEventListener('click', async () => {
    const data      = document.getElementById('feriadoData').value;
    const descricao = document.getElementById('feriadoDescricao').value.trim();

    if (!data) { alert('Escolha a data do feriado.'); return; }

    try {
        await window.api.addFeriado({ data, descricao: descricao || null });
        document.getElementById('feriadoData').value = '';
        document.getElementById('feriadoDescricao').value = '';
        carregarFeriados();
    } catch {
        alert('Já existe um feriado cadastrado nessa data.');
    }
});

async function carregarFeriados() {
    const lista = await window.api.getFeriados();
    const tbl   = document.getElementById('feriadoscadastrados');
    if (lista.length === 0) {
        tbl.innerHTML = '<tr><td style="color:#5b7a90;padding:1rem;">Nenhum feriado cadastrado.</td></tr>';
        return;
    }
    tbl.innerHTML = `
        <thead>
            <tr><th>Data</th><th>Descrição</th><th></th></tr>
        </thead>
        <tbody>
            ${lista.map(f => `
                <tr>
                    <td>${new Date(f.data + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                    <td>${f.descricao || '—'}</td>
                    <td><button class="btn-del" data-id="${f.id}">🗑 Deletar</button></td>
                </tr>
            `).join('')}
        </tbody>
    `;
    tbl.querySelectorAll('.btn-del').forEach(btn => btn.addEventListener('click', async () => {
        if (!confirm('Deletar esse feriado?')) return;
        await window.api.delFeriado(Number(btn.dataset.id));
        carregarFeriados();
    }));
}

// ================================================================
// FUNCIONÁRIOS
// ================================================================
// BUG CORRIGIDO: o modal chamava window.api.addCliente(...), então todo
// "funcionário" cadastrado na verdade virava um CLIENTE no banco.
// Agora chama window.api.addFuncionario(...).
// -> Você precisa garantir que essa função exista no seu preload/main
//    (equivalente a addCliente, mas gravando na tabela de funcionários).
document.getElementById('cadfunc')?.addEventListener('click', () => {
    criarModal('Cadastrar Funcionário', `
        <div>
            <label>Nome *</label>
            <input type="text" id="fNome" placeholder="Nome completo">
            <label>CPF</label>
            <input type="text" id="fCpf" placeholder="000.000.000-00">
            <label>Telefone</label>
            <input type="text" id="fTel" placeholder="(00) 00000-0000">
            <label>E-mail</label>
            <input type="email" id="fEmail" placeholder="email@exemplo.com">
        </div>
    `, async (modal) => {
        const nome = modal.querySelector('#fNome').value.trim();
        if (!nome) { alert('O nome é obrigatório.'); return false; }
        await window.api.addFuncionario({          // <- CORRIGIDO (era addCliente)
            nome,
            cpf:       modal.querySelector('#fCpf').value.trim(),
            telefone:  modal.querySelector('#fTel').value.trim(),
            email:     modal.querySelector('#fEmail').value.trim(),
        });
        carregarFuncionarios();
        return true;
    });
});

// CORRIGIDO: a função estava vazia (nunca renderizava nada na tela).
// Segue o mesmo padrão usado em Clientes/Embarcações/Serviços.
async function carregarFuncionarios() {
    const tbl = document.getElementById('funcionarioscadastrados'); // ajuste o id conforme seu HTML
    if (!tbl) return; // evita erro se a tabela ainda não existir no HTML

    const lista = await window.api.getFuncionarios(); // <- precisa existir no preload/main
    if (!lista || lista.length === 0) {
        tbl.innerHTML = '<tr><td style="color:#5b7a90;padding:1rem;">Nenhum funcionário cadastrado.</td></tr>';
        return;
    }
    tbl.innerHTML = `
        <thead>
            <tr><th>Nome</th><th>CPF</th><th>Telefone</th><th>E-mail</th><th></th></tr>
        </thead>
        <tbody>
            ${lista.map(f => `
                <tr>
                    <td>${f.nome}</td>
                    <td>${f.cpf      || '—'}</td>
                    <td>${f.telefone || '—'}</td>
                    <td>${f.email    || '—'}</td>
                    <td><button class="btn-del" data-id="${f.id}">🗑 Deletar</button></td>
                </tr>
            `).join('')}
        </tbody>
    `;
    tbl.querySelectorAll('.btn-del').forEach(btn => btn.addEventListener('click', async () => {
        if (!confirm(`Deletar o funcionário "${btn.closest('tr').cells[0].textContent}"?`)) return;
        await window.api.delFuncionario(Number(btn.dataset.id)); // <- precisa existir também
        carregarFuncionarios();
    }));
}

// ================================================================
// OPERAÇÕES — carrega selects e envia serviço ao banco
// ================================================================
async function carregarSelectsOperacao() {
    const [clientes, servicos, funcionarios, lanchas] = await Promise.all([
        window.api.getClientes(),
        window.api.getServicos(),
        window.api.getFuncionarios(),
        window.api.getLanchas(),
    ]);

    const selCli = document.getElementById('cliente');
    selCli.innerHTML = '<option value="">Selecione...</option>' +
        clientes.map(c => `<option value="${c.id}">${c.nome}</option>`).join('');

    // ATUALIZADO: Embarcação agora depende do Cliente escolhido (cada barco
    // pertence a um cliente). Começa travada; o listener de troca de
    // cliente (registrado uma única vez, logo abaixo desta função) é quem
    // busca e popula as embarcações daquele cliente específico.
    const selEmb = document.getElementById('embarca');
    selEmb.innerHTML = '<option value="">Selecione um cliente primeiro...</option>';

    const selSer = document.getElementById('sevico');
    selSer.innerHTML = '<option value="">Selecione...</option>' +
        servicos.map(s => `<option value="${s.id}">${s.nome}</option>`).join('');

    // Lancha da empresa é opcional (nem toda operação precisa registrar isso),
    // por isso sempre tem a opção "Nenhuma" além da lista.
    const selLancha = document.getElementById('lanchaEmpresa');
    selLancha.innerHTML = '<option value="">Nenhuma / não informado</option>' +
        lanchas.map(l => `<option value="${l.id}">${l.nome}${l.tipo ? ` (${l.tipo})` : ''}</option>`).join('');

    // Mestre e Marinheiro usam a mesma lista de funcionários — ambos os
    // selects são populados a partir de getFuncionarios(). Se a lista vier
    // vazia, avisa isso explicitamente na própria option (em vez de mostrar
    // só "Selecione..." sem contexto, o que parecia um select "quebrado").
    const opcoesFuncionarios = funcionarios.length > 0
        ? '<option value="">Selecione...</option>' + funcionarios.map(f => `<option value="${f.id}">${f.nome}</option>`).join('')
        : '<option value="">Nenhum funcionário cadastrado</option>';

    const selMestre = document.getElementById('mestre');
    selMestre.innerHTML = opcoesFuncionarios;

    const selMarinheiro = document.getElementById('marinheiro');
    selMarinheiro.innerHTML = opcoesFuncionarios;
}

// Sempre que o Cliente muda em Operações, recarrega o select de Embarcação
// só com as embarcações daquele cliente. Registrado uma única vez aqui fora
// (não dentro de carregarSelectsOperacao) pra não empilhar listeners
// duplicados toda vez que a aba de Operações é reaberta.
document.getElementById('cliente')?.addEventListener('change', async function () {
    const selEmb = document.getElementById('embarca');
    const clienteId = this.value;
    if (!clienteId) {
        selEmb.innerHTML = '<option value="">Selecione um cliente primeiro...</option>';
        return;
    }
    selEmb.innerHTML = '<option value="">Carregando...</option>';
    try {
        const embarcacoes = await window.api.getEmbarcacoes(Number(clienteId));
        selEmb.innerHTML = embarcacoes.length > 0
            ? '<option value="">Selecione...</option>' + embarcacoes.map(e => `<option value="${e.id}">${e.nome}</option>`).join('')
            : '<option value="">Esse cliente não tem embarcação cadastrada</option>';
    } catch (err) {
        console.error('Erro ao buscar embarcações do cliente:', err);
        selEmb.innerHTML = '<option value="">Erro ao carregar embarcações</option>';
    }
});

// ================================================================
// CÁLCULO DE TARIFA POR FAIXA HORÁRIA
// ================================================================
// Quando uma operação atravessa mais de uma faixa (ex: começa às 16h no
// diurno útil e termina às 18h, já no noturno útil), o valor é dividido:
// cada pedaço é cobrado pela tarifa correspondente ao horário em que
// efetivamente ocorreu, em vez de aplicar uma tarifa única pra tudo.

const ROTULOS_FAIXA_TARIFA = {
    valor_seg_sex_dia:       'Seg-Sex Diurno (07h-17h)',
    valor_seg_sex_noite:     'Seg-Sex Noturno (17h-07h)',
    valor_fds_feriado_dia:   'Fim de semana/Feriado Diurno (07h-17h)',
    valor_fds_feriado_noite: 'Fim de semana/Feriado Noturno (17h-07h)',
};

// Converte minutos de uso dentro de UMA faixa em horas cobradas, com a
// mesma tolerância de 15 minutos (1:15 cobra 1h, 1:16 cobra 2h).
function minutosParaHorasFaturadas(minutos) {
    const horasCompletas    = Math.floor(minutos / 60);
    const minutosExcedentes = minutos % 60;
    return minutosExcedentes <= 15 ? horasCompletas : horasCompletas + 1;
}

// Determina qual das 4 colunas de precos_personalizados se aplica a um
// instante específico (mesma regra do backend, replicada aqui pra poder
// dividir uma operação que atravessa mais de uma faixa).
function chaveTarifaParaInstante(dataHora, feriadosSet) {
    const dataStr = `${dataHora.getFullYear()}-${String(dataHora.getMonth() + 1).padStart(2, '0')}-${String(dataHora.getDate()).padStart(2, '0')}`;
    const diaSemana = dataHora.getDay(); // 0=domingo ... 6=sábado
    const ehFimDeSemanaOuFeriado = diaSemana === 0 || diaSemana === 6 || feriadosSet.has(dataStr);

    const minutosDoDia = dataHora.getHours() * 60 + dataHora.getMinutes();
    const ehDiurno = minutosDoDia >= 7 * 60 && minutosDoDia < 17 * 60;

    if (!ehFimDeSemanaOuFeriado && ehDiurno)  return 'valor_seg_sex_dia';
    if (!ehFimDeSemanaOuFeriado && !ehDiurno) return 'valor_seg_sex_noite';
    if (ehFimDeSemanaOuFeriado && ehDiurno)   return 'valor_fds_feriado_dia';
    return 'valor_fds_feriado_noite';
}

// Próxima virada de faixa (07:00, 17:00 ou meia-noite) depois do instante informado.
function proximoLimiteDeTarifa(dataHora) {
    const minutosDoDia = dataHora.getHours() * 60 + dataHora.getMinutes();
    let proximoMinuto;
    if (minutosDoDia < 7 * 60)       proximoMinuto = 7 * 60;
    else if (minutosDoDia < 17 * 60) proximoMinuto = 17 * 60;
    else                              proximoMinuto = 24 * 60; // meia-noite do dia seguinte

    const limite = new Date(dataHora);
    limite.setHours(0, 0, 0, 0);
    limite.setMinutes(proximoMinuto);
    return limite;
}

// Quebra o intervalo [inicioDate, fimDate) em pedaços homogêneos de tarifa,
// cortando em cada virada de 07:00/17:00. Retorna { chaveDaFaixa: minutos }.
function dividirPorFaixaTarifa(inicioDate, fimDate, feriadosSet) {
    const segmentos = {};
    let cursor = new Date(inicioDate);
    while (cursor < fimDate) {
        const chave = chaveTarifaParaInstante(cursor, feriadosSet);
        const proximoLimite = proximoLimiteDeTarifa(cursor);
        const proximoPasso = proximoLimite < fimDate ? proximoLimite : fimDate;
        const minutos = (proximoPasso - cursor) / 60000;
        segmentos[chave] = (segmentos[chave] || 0) + minutos;
        cursor = proximoPasso;
    }
    return segmentos;
}

// Botão Enviar da seção Operações
document.querySelector('#operaçao button[type="button"]')
    ?.addEventListener('click', async () => {
        const clienteId     = document.getElementById('cliente').value;
        const embarcacaoId  = document.getElementById('embarca').value;
        const servicoId     = document.getElementById('sevico').value;
        const mestreId      = document.getElementById('mestre').value;
        const marinheiroId  = document.getElementById('marinheiro').value;
        const lanchaEmpresaId = document.getElementById('lanchaEmpresa').value; // opcional
        const inicio        = document.getElementById('inicio').value;
        const fim            = document.getElementById('fim').value;
        const dia            = document.getElementById('dia').value;
        const barcaReservada = document.getElementById('barcaReservada').checked;

        const camposFaltando = [];
        if (!clienteId)    camposFaltando.push('Cliente');
        if (!embarcacaoId) camposFaltando.push('Embarcação');
        if (!servicoId)    camposFaltando.push('Serviço');
        if (!mestreId)     camposFaltando.push('Mestre');
        if (!marinheiroId) camposFaltando.push('Marinheiro');
        if (!inicio)       camposFaltando.push('Hora de início');
        if (!fim)          camposFaltando.push('Hora de saída');
        if (!dia)          camposFaltando.push('Data');

        if (camposFaltando.length > 0) {
            alert(`Preencha os campos que estão faltando:\n- ${camposFaltando.join('\n- ')}`);
            return;
        }

        // Calcula duração real em minutos (a partir de instantes reais,
        // pra poder cortar exatamente nas viradas de 07:00/17:00)
        const inicioDate = new Date(`${dia}T${inicio}:00`);
        const fimDate    = new Date(`${dia}T${fim}:00`);
        const duracaoMin = (fimDate - inicioDate) / 60000;
        if (duracaoMin <= 0) {
            alert('A hora de saída deve ser posterior à hora de entrada. (Operações que viram a noite ainda não são suportadas — me avise se precisar disso.)');
            return;
        }

        // Busca o preço cru do cliente/serviço (as 4 faixas + barca reservada),
        // com vigência resolvida pela data da própria operação.
        const dataHoraInicio = `${dia} ${inicio}`;
        let preco;
        try {
            preco = await window.api.getPreco(Number(clienteId), Number(servicoId), dataHoraInicio);
        } catch (err) {
            console.error('Erro ao buscar preço:', err);
            alert(`Não foi possível buscar o preço cadastrado.\n${err.message || err}`);
            return;
        }

        let valorUnitario, valorTotal, horasFaturadas, detalheCalculo;

        if (barcaReservada) {
            // Barca reservada: valor fixo da diária, independente das horas
            if (!preco || preco.valor_barca_reservada == null) {
                alert('Não há valor de diária (barca reservada) cadastrado para esse cliente/serviço. Cadastre em "Cadastrar Preços" antes de continuar.');
                return;
            }
            valorUnitario  = preco.valor_barca_reservada;
            valorTotal     = preco.valor_barca_reservada;
            horasFaturadas = null; // não se aplica — é diária fixa
            detalheCalculo = 'Barca reservada (diária fixa)';
        } else {
            // REGRA DE COBRANÇA: divide a operação em pedaços por faixa
            // horária (cortando nas viradas de 07:00/17:00) e aplica a
            // tolerância de 15 minutos (1:15 cobra 1h, 1:16 cobra 2h) em
            // CADA pedaço separadamente, depois soma tudo.
            let feriadosSet = new Set();
            try {
                const feriados = await window.api.getFeriados();
                feriadosSet = new Set(feriados.map(f => f.data));
            } catch (err) {
                console.error('Erro ao buscar feriados (seguindo sem eles):', err);
            }

            const segmentosMinutos = dividirPorFaixaTarifa(inicioDate, fimDate, feriadosSet);

            valorTotal = 0;
            horasFaturadas = 0;
            const linhasDetalhe = [];
            for (const [chave, minutos] of Object.entries(segmentosMinutos)) {
                const horasDoSegmento  = minutosParaHorasFaturadas(minutos);
                const valorDoSegmento  = (preco && preco[chave] != null) ? preco[chave] : 100;
                const totalDoSegmento  = horasDoSegmento * valorDoSegmento;
                valorTotal     += totalDoSegmento;
                horasFaturadas += horasDoSegmento;
                if (horasDoSegmento > 0) {
                    linhasDetalhe.push(`${ROTULOS_FAIXA_TARIFA[chave]}: ${horasDoSegmento}h × R$${valorDoSegmento.toFixed(2)} = R$${totalDoSegmento.toFixed(2)}`);
                }
            }
            // Valor "por hora" médio, só pra manter o campo preenchido na
            // Nota de Serviço/Histórico (o valor_total é que manda de verdade).
            valorUnitario  = horasFaturadas > 0 ? valorTotal / horasFaturadas : 0;
            detalheCalculo = linhasDetalhe.join('\n');
        }

        // Empresa não é mais um campo digitado — usa o nome do próprio cliente selecionado
        const clienteNomeSelecionado = document.getElementById('cliente').selectedOptions[0]?.textContent || null;

        try {
            await window.api.addHistorico({
                cliente_id:              Number(clienteId),
                embarcacao_id:           Number(embarcacaoId),
                servico_id:              Number(servicoId),
                mestre_id:               Number(mestreId),
                marinheiro_id:           Number(marinheiroId),
                lancha_empresa_id:       lanchaEmpresaId ? Number(lanchaEmpresaId) : null,
                voucher:                 document.getElementById('voucher').value.trim() || null,
                atendimento:             document.getElementById('atendimento').value.trim() || null,
                escopo:                  document.getElementById('escopo').value.trim() || null,
                solicitante:             document.getElementById('nomeSolicitante').value.trim() || null,
                empresa:                 clienteNomeSelecionado,
                tipo_contrato:           document.getElementById('tipoContrato').value.trim() || null,
                barca_reservada:         barcaReservada ? 1 : 0,
                hora_entrada:            `${dia} ${inicio}`,
                hora_saida:              `${dia} ${fim}`,
                // Barca reservada não tem "horas cobradas" (é diária fixa) —
                // guarda a duração real só como referência do período usado.
                duracao_horas:           barcaReservada ? duracaoMin / 60 : horasFaturadas,
                valor_unitario_aplicado: valorUnitario,
                valor_total:             valorTotal,
                observacao:              document.getElementById('protocolo').value.trim() || null,
            });
        } catch (err) {
            console.error('Erro ao registrar operação:', err);
            alert(`Não foi possível registrar a operação.\n${err.message || err}`);
            return;
        }

        alert(`Operação registrada!\nTempo de uso: ${formatarDuracaoHHMM(duracaoMin / 60)}\n\n${detalheCalculo}\n\nValor total: R$ ${valorTotal.toFixed(2)}`);

        // Limpa o formulário
        ['protocolo', 'inicio', 'fim', 'dia', 'voucher', 'atendimento', 'escopo',
         'nomeSolicitante', 'tipoContrato'].forEach(id => {
            document.getElementById(id).value = '';
        });
        document.getElementById('barcaReservada').checked = false;
        document.getElementById('cliente').value     = '';
        document.getElementById('embarca').value     = '';
        document.getElementById('sevico').value      = '';
        document.getElementById('mestre').value      = '';
        document.getElementById('marinheiro').value  = '';
        document.getElementById('lanchaEmpresa').value = '';
    });

// ================================================================
// HISTÓRICO
// ================================================================
// Cache da última lista carregada, usada para filtrar sem precisar
// buscar tudo de novo no banco a cada clique em "Filtrar".
let historicoCompleto = [];

async function carregarHistorico() {
    historicoCompleto = await window.api.getHistorico();
    popularFiltrosHistorico(historicoCompleto);
    renderizarHistorico(historicoCompleto);
}

// Preenche os selects de filtro com os clientes e datas que
// realmente aparecem no histórico (evita listar opções sem resultado).
function popularFiltrosHistorico(lista) {
    const selCliente = document.getElementById('filtroCliente');
    const selData    = document.getElementById('filtroData');
    if (!selCliente || !selData) return;

    const clienteAtual = selCliente.value;
    const dataAtual     = selData.value;

    // Clientes únicos (id -> nome), ordenados por nome
    const clientesMap = new Map();
    lista.forEach(h => clientesMap.set(h.cliente_id, h.cliente_nome));
    const clientesOrdenados = [...clientesMap.entries()].sort((a, b) => a[1].localeCompare(b[1]));

    selCliente.innerHTML = '<option value="">Todos os clientes</option>' +
        clientesOrdenados.map(([id, nome]) => `<option value="${id}">${nome}</option>`).join('');

    // Datas únicas (formato YYYY-MM-DD, extraído de "YYYY-MM-DD HH:MM"), mais recentes primeiro
    const datasUnicas = [...new Set(lista.map(h => String(h.hora_entrada).slice(0, 10)))]
        .sort((a, b) => b.localeCompare(a));

    selData.innerHTML = '<option value="">Todas as datas</option>' +
        datasUnicas.map(d => `<option value="${d}">${new Date(d + 'T00:00:00').toLocaleDateString('pt-BR')}</option>`).join('');

    // Restaura a seleção anterior, se ainda existir entre as opções novas
    if ([...selCliente.options].some(o => o.value === clienteAtual)) selCliente.value = clienteAtual;
    if ([...selData.options].some(o => o.value === dataAtual)) selData.value = dataAtual;
}

// Converte duração em horas decimais (ex: 2.5) para "HH:MM" (ex: "02:30"),
// no mesmo formato da coluna "Tempo" do modelo BM de Serviço.
function formatarDuracaoHHMM(horas) {
    const totalMin = Math.round(Number(horas) * 60);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// ATUALIZADO: layout da tabela seguindo o modelo "BM DE SERVIÇO"
// (Data | Empresa | Embarcação | Voucher | Atendimento | Escopo | Serviços |
//  Solicitante | H.Inicial | H.Final | Tempo | Qtd H | Valor Real | R$-Faturar |
//  Tipo de Lancha | Tipo de Contrato). "Empresa" e "Cliente" foram mesclados
// numa coluna só (Empresa = o próprio cliente), e a coluna "Lancha" foi removida.
function renderizarHistorico(lista) {
    const tbl = document.getElementById('hitorico');
    if (lista.length === 0) {
        tbl.innerHTML = '<tr><td style="color:#5b7a90;padding:1rem;">Nenhum serviço encontrado para esse filtro.</td></tr>';
        return;
    }
    tbl.innerHTML = `
        <thead>
            <tr>
                <th>Data</th><th>Empresa</th><th>Embarcação</th><th>Voucher</th>
                <th>Atendimento</th><th>Escopo</th><th>Serviços</th><th>Solicitante</th>
                <th>H.Inicial</th><th>H.Final</th><th>Tempo</th><th>Qtd H</th>
                <th>Barca Reservada</th><th>Valor Real</th><th>R$ - Faturar</th>
                <th>Lancha</th><th>Tipo de Lancha</th><th>Tipo de Contrato</th>
            </tr>
        </thead>
        <tbody>
            ${lista.map(h => {
                const [dataParte, horaInicioParte] = String(h.hora_entrada).split(' ');
                const horaFimParte  = String(h.hora_saida).split(' ')[1] || '—';
                const dataFormatada = dataParte ? new Date(dataParte + 'T00:00:00').toLocaleDateString('pt-BR') : '—';
                return `
                    <tr>
                        <td>${dataFormatada}</td>
                        <td>${h.empresa || h.cliente_nome}</td>
                        <td>${h.embarcacao_nome}</td>
                        <td>${h.voucher || '—'}</td>
                        <td>${h.atendimento || '—'}</td>
                        <td>${h.escopo || '—'}</td>
                        <td>${h.servico_nome}</td>
                        <td>${h.solicitante || '—'}</td>
                        <td>${horaInicioParte || '—'}</td>
                        <td>${horaFimParte}</td>
                        <td>${formatarDuracaoHHMM(h.duracao_horas)}</td>
                        <td>${Number(h.duracao_horas).toFixed(2)}</td>
                        <td>${Number(h.barca_reservada) === 1 ? 'Sim' : 'Não'}</td>
                        <td>${Number(h.valor_unitario_aplicado).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</td>
                        <td>${Number(h.valor_total).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</td>
                        <td>${h.lancha_nome || '—'}</td>
                        <td>${h.lancha_tipo || '—'}</td>
                        <td>${h.tipo_contrato || '—'}</td>
                    </tr>
                `;
            }).join('')}
        </tbody>
    `;
}

// Aplica os filtros de cliente/data atualmente selecionados sobre o
// histórico completo já carregado. Usado tanto pelo botão "Filtrar"
// quanto pela exportação para Excel (pra exportar exatamente o que
// está sendo exibido na tela).
function historicoFiltradoAtual() {
    const clienteId = document.getElementById('filtroCliente').value;
    const data      = document.getElementById('filtroData').value;

    let filtrado = historicoCompleto;
    if (clienteId) filtrado = filtrado.filter(h => String(h.cliente_id) === clienteId);
    if (data)      filtrado = filtrado.filter(h => String(h.hora_entrada).slice(0, 10) === data);
    return filtrado;
}

// Botão "Filtrar" — aplica cliente e/ou data sobre o histórico já carregado
document.getElementById('filtrar')?.addEventListener('click', () => {
    renderizarHistorico(historicoFiltradoAtual());
});

// Botão "Exportar Excel" — gera uma planilha com as colunas:
// Data, Embarcação, Voucher, Escopo, Serviços, Solicitante, Hora Inicial,
// Hora Final, R$-Faturar, Lancha, Tipo de Lancha, Tipo de Contrato.
// Respeita o filtro de cliente/data ativo no momento do clique.
document.getElementById('exportarExcel')?.addEventListener('click', async () => {
    const lista = historicoFiltradoAtual();
    if (lista.length === 0) {
        alert('Não há registros para exportar com esse filtro.');
        return;
    }

    const linhas = lista.map(h => {
        const [dataParte, horaInicioParte] = String(h.hora_entrada).split(' ');
        const horaFimParte  = String(h.hora_saida).split(' ')[1] || '';
        const dataFormatada = dataParte ? new Date(dataParte + 'T00:00:00').toLocaleDateString('pt-BR') : '';
        return {
            'Data':             dataFormatada,
            'Embarcação':       h.embarcacao_nome || '',
            'Voucher':          h.voucher || '',
            'Escopo':           h.escopo || '',
            'Serviços':         h.servico_nome || '',
            'Solicitante':      h.solicitante || '',
            'Hora Inicial':     horaInicioParte || '',
            'Hora Final':       horaFimParte,
            'R$ - Faturar':     Number(h.valor_total || 0),
            'Lancha':           h.lancha_nome || '',
            'Tipo de Lancha':   h.lancha_tipo || '',
            'Tipo de Contrato': h.tipo_contrato || '',
        };
    });

    try {
        await window.api.exportarHistoricoExcel(linhas);
    } catch (err) {
        console.error('Erro ao exportar Excel:', err);
        alert(`Não foi possível exportar o Excel.\n${err.message || err}`);
    }
});

// ================================================================
// NOTA DE SERVIÇO
// ================================================================
async function carregarSelectNota() {
    const lista = await window.api.getHistoricoNota();
    const sel   = document.getElementById('servi');

    if (lista.length === 0) {
        sel.innerHTML = '<option value="">Nenhuma operação encontrada</option>';
        return;
    }

    sel.innerHTML = '<option value="">Selecione uma operação...</option>' +
        lista.map(h => {
            const data  = h.hora_entrada ? new Date(h.hora_entrada).toLocaleDateString('pt-BR') : '—';
            const valor = Number(h.valor_total).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
            return `<option value="${h.id}">#${String(h.id).padStart(5,'0')} — ${h.cliente_nome} | ${h.embarcacao_nome} | ${data} | ${valor}</option>`;
        }).join('');
}

document.getElementById('servi')?.addEventListener('change', async function () {
    const wrapper = document.getElementById('previewWrapper');
    const iframe  = document.getElementById('previewNota');

    if (!this.value) {
        wrapper.style.display = 'none';
        iframe.srcdoc = '';
        return;
    }

    wrapper.style.display = 'block';
    iframe.srcdoc = '<p style="font-family:Arial;padding:20px;color:#888">Carregando prévia...</p>';

    const html = await window.api.getNotaHTML(Number(this.value));
    if (html) iframe.srcdoc = html;
});

document.getElementById('btnGerarNota')?.addEventListener('click', async () => {
    const id = document.getElementById('servi').value;
    if (!id) { alert('Selecione uma operação antes de gerar a nota.'); return; }

    const btn = document.getElementById('btnGerarNota');
    btn.disabled    = true;
    btn.textContent = 'Gerando PDF...';

    const resultado = await window.api.gerarNotaPdf(Number(id));

    btn.disabled    = false;
    btn.textContent = '📄 Gerar PDF';

    if (!resultado.sucesso) alert('Operação cancelada ou erro ao gerar o PDF.');
});

// ================================================================
// INICIALIZAÇÃO — carrega dados do dashboard ao abrir o app
// ================================================================
carregarDashboard();
carregarSelectsOperacao();