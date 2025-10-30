// Configurações globais
const API_URL = 'http://localhost:3000/api';
let currentUser = null;
let sessionId = null;

// Sistema de Rotas e Navegação
function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    document.getElementById(pageId).classList.add('active');
}

function showTab(tabId) {
    const currentPage = document.querySelector('.page.active');
    const tabPanes = currentPage.querySelectorAll('.tab-pane');
    const tabBtns = currentPage.querySelectorAll('.tab-btn');
    
    tabPanes.forEach(tab => {
        tab.classList.remove('active');
    });
    
    tabBtns.forEach(btn => {
        btn.classList.remove('active');
    });
    
    document.getElementById(tabId).classList.add('active');
    event.target.classList.add('active');
}

// Sistema de Login
document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await fazerLogin(document.getElementById('loginEmail').value, document.getElementById('loginSenha').value);
});

document.getElementById('alunoLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await fazerLogin(document.getElementById('alunoLoginEmail').value, document.getElementById('alunoLoginSenha').value);
});

document.getElementById('professorLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await fazerLogin(document.getElementById('professorEmail').value, document.getElementById('professorSenha').value);
});

document.getElementById('secretariaLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await fazerLogin(document.getElementById('secretariaEmail').value, document.getElementById('secretariaSenha').value);
});

async function fazerLogin(email, senha) {
    try {
        const response = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, senha })
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.usuario;
            sessionId = data.sessionId;
            localStorage.setItem('sessionId', sessionId);
            localStorage.setItem('user', JSON.stringify(currentUser));
            
            switch(currentUser.tipo) {
                case 'admin':
                    showPage('adminPage');
                    carregarDashboardAdmin();
                    break;
                case 'professor':
                    showPage('professorPage');
                    carregarDashboardProfessor();
                    break;
                case 'aluno':
                    showPage('alunoPage');
                    carregarDashboardAluno();
                    break;
                case 'secretaria':
                    showPage('secretariaPage');
                    carregarDashboardSecretaria();
                    break;
            }
        } else {
            alert('Erro no login: ' + data.erro);
        }
    } catch (error) {
        alert('Erro de conexão: ' + error.message);
    }
}

// Cadastro de Aluno com Pagamento
document.getElementById('cadastroForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const metodoPagamento = document.querySelector('input[name="metodoPagamento"]:checked');
    if (!metodoPagamento) {
        alert('Selecione um método de pagamento');
        return;
    }
    
    const alunoData = {
        email: document.getElementById('cadEmail').value,
        senha: document.getElementById('cadSenha').value,
        nome: document.getElementById('cadNome').value,
        cpf: document.getElementById('cadCPF').value,
        telefone: document.getElementById('cadTelefone').value,
        curso: document.getElementById('cadCurso').value,
        turno: document.getElementById('cadTurno').value,
        metodo_pagamento: metodoPagamento.value
    };
    
    try {
        const response = await fetch(`${API_URL}/aluno/cadastro`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(alunoData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('🎉 Matrícula realizada com sucesso!\n\n' +
                  `Valor pago: R$ ${data.pagamento.valor.toFixed(2)}\n` +
                  `Método: ${formatarMetodoPagamento(data.pagamento.metodo)}\n` +
                  `Código: ${data.pagamento.codigo}\n\n` +
                  'Faça login para acessar seu portal.');
            showLoginAluno();
        } else {
            alert('Erro no cadastro: ' + data.erro);
        }
    } catch (error) {
        alert('Erro de conexão: ' + error.message);
    }
});

function formatarMetodoPagamento(metodo) {
    const metodos = {
        'pix': 'PIX',
        'cartao': 'Cartão de Crédito',
        'boleto': 'Boleto Bancário'
    };
    return metodos[metodo] || metodo;
}

// Atualizar valor do curso
function atualizarValorCurso() {
    const cursoSelect = document.getElementById('cadCurso');
    const selectedOption = cursoSelect.options[cursoSelect.selectedIndex];
    const valor = selectedOption.getAttribute('data-valor');
    
    const valorElement = document.getElementById('valorCurso');
    if (valor) {
        valorElement.textContent = `R$ ${parseFloat(valor).toFixed(2)}`;
    } else {
        valorElement.textContent = 'R$ 0,00';
    }
}

// Funções de Navegação
function showCadastroAluno() {
    showPage('cadastroPage');
    atualizarValorCurso();
}

function showLoginAluno() {
    showPage('alunoLoginPage');
}

function showLoginProfessor() {
    showPage('professorLoginPage');
}

function showLoginSecretaria() {
    showPage('secretariaLoginPage');
}

function showLogin() {
    showPage('loginPage');
}

function logout() {
    currentUser = null;
    sessionId = null;
    localStorage.removeItem('sessionId');
    localStorage.removeItem('user');
    showPage('loginPage');
}

// Sistema de Modais
function showModal(modalId) {
    document.getElementById(modalId).classList.add('active');
    
    if (modalId === 'addTurma') {
        inicializarModalTurma();
    }
    if (modalId === 'addDisciplina' || modalId === 'editDisciplina') {
        carregarProfessoresParaSelect();
    }
    if (modalId === 'gerenciarMatriculas') {
        carregarMatriculasTurma();
    }
    if (modalId === 'addMatricula') {
        carregarAlunosDisponiveis();
    }
}

function closeModal() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.classList.remove('active');
    });
    
    // Resetar formulários
    document.querySelectorAll('form').forEach(form => form.reset());
}

document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
});

// DASHBOARD ADMIN
async function carregarDashboardAdmin() {
    document.getElementById('adminNome').textContent = currentUser.nome;
    await carregarEstatisticasReais();
    await carregarUsuarios();
    await carregarDisciplinas();
    await carregarTurmas();
    await carregarCursosParaFiltros();
}

// DASHBOARD COM DADOS REAIS E FICTÍCIOS
async function carregarEstatisticasReais() {
    try {
        const response = await fetch(`${API_URL}/admin/dashboard/estatisticas`);
        const estatisticas = await response.json();
        
        // Exibir dados reais + fictícios
        document.getElementById('totalAlunos').textContent = estatisticas.alunos_ativos || 1600;
        document.getElementById('totalProfessores').textContent = estatisticas.professores_ativos || 0;
        document.getElementById('totalTurmas').textContent = estatisticas.turmas_ativas || 0;
        document.getElementById('totalDisciplinas').textContent = estatisticas.disciplinas_ativas || 0;
        
        // Adicionar tooltip para mostrar que inclui dados fictícios
        const totalAlunosElement = document.getElementById('totalAlunos');
        totalAlunosElement.title = `Inclui ${estatisticas.alunos_ficticios || 1600} alunos fictícios para demonstração`;
        totalAlunosElement.style.cursor = 'help';
        
    } catch (error) {
        console.error('Erro ao carregar estatísticas:', error);
        // Em caso de erro, mostrar apenas dados fictícios
        document.getElementById('totalAlunos').textContent = '1600';
        document.getElementById('totalProfessores').textContent = '0';
        document.getElementById('totalTurmas').textContent = '0';
        document.getElementById('totalDisciplinas').textContent = '0';
    }
}

function atualizarDashboard() {
    carregarEstatisticasReais();
    alert('Dashboard atualizado!');
}

function verDetalhes(tipo) {
    switch(tipo) {
        case 'alunos':
            showTab('admin-usuarios');
            document.getElementById('filterTipo').value = 'aluno';
            carregarUsuarios();
            break;
        case 'professores':
            showTab('admin-usuarios');
            document.getElementById('filterTipo').value = 'professor';
            carregarUsuarios();
            break;
        case 'turmas':
            showTab('admin-turmas');
            break;
        case 'disciplinas':
            showTab('admin-disciplinas');
            break;
    }
}

// USUÁRIOS
async function carregarUsuarios() {
    try {
        const tipo = document.getElementById('filterTipo').value;
        let url = `${API_URL}/admin/usuarios`;
        if (tipo) url += `?tipo=${tipo}`;
        
        const response = await fetch(url);
        const usuarios = await response.json();
        
        const tbody = document.getElementById('usuariosBody');
        tbody.innerHTML = '';
        
        usuarios.forEach(usuario => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${usuario.nome}</td>
                <td>${usuario.email}</td>
                <td><span class="badge">${usuario.tipo}</span></td>
                <td>${usuario.curso || '-'}</td>
                <td><span class="status ${usuario.situacao}">${usuario.situacao}</span></td>
                <td>
                    <button class="btn-sm" onclick="editarUsuario(${usuario.id})">Editar</button>
                    <button class="btn-sm btn-danger" onclick="excluirUsuario(${usuario.id})">Excluir</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('Erro ao carregar usuários:', error);
    }
}

// EDITAR USUÁRIO
async function editarUsuario(id) {
    try {
        const response = await fetch(`${API_URL}/admin/usuarios`);
        const usuarios = await response.json();
        const usuario = usuarios.find(u => u.id === id);
        
        if (usuario) {
            document.getElementById('editUsuarioId').value = usuario.id;
            document.getElementById('editUsuarioNome').value = usuario.nome;
            document.getElementById('editUsuarioEmail').value = usuario.email;
            document.getElementById('editUsuarioCPF').value = usuario.cpf || '';
            document.getElementById('editUsuarioTelefone').value = usuario.telefone || '';
            document.getElementById('editUsuarioCurso').value = usuario.curso || '';
            document.getElementById('editUsuarioSituacao').value = usuario.situacao;
            
            showModal('editUsuario');
        }
    } catch (error) {
        alert('Erro ao carregar dados do usuário: ' + error.message);
    }
}

// EXCLUIR USUÁRIO
async function excluirUsuario(id) {
    if (confirm('Tem certeza que deseja excluir este usuário?')) {
        try {
            const response = await fetch(`${API_URL}/admin/usuarios/${id}`, {
                method: 'DELETE'
            });
            
            const data = await response.json();
            
            if (data.success) {
                alert(data.message);
                carregarUsuarios();
                carregarEstatisticasReais();
            } else {
                alert('Erro: ' + data.erro);
            }
        } catch (error) {
            alert('Erro de conexão: ' + error.message);
        }
    }
}

// FORMULÁRIO EDITAR USUÁRIO
document.getElementById('formEditUsuario').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const userData = {
        nome: document.getElementById('editUsuarioNome').value,
        email: document.getElementById('editUsuarioEmail').value,
        cpf: document.getElementById('editUsuarioCPF').value,
        telefone: document.getElementById('editUsuarioTelefone').value,
        curso: document.getElementById('editUsuarioCurso').value,
        situacao: document.getElementById('editUsuarioSituacao').value
    };
    
    const id = document.getElementById('editUsuarioId').value;
    
    try {
        const response = await fetch(`${API_URL}/admin/usuarios/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert(data.message);
            closeModal();
            carregarUsuarios();
        } else {
            alert('Erro: ' + data.erro);
        }
    } catch (error) {
        alert('Erro de conexão: ' + error.message);
    }
});

// DISCIPLINAS (ATUALIZADO - SEM CURSO)
async function carregarDisciplinas() {
    try {
        const response = await fetch(`${API_URL}/admin/disciplinas`);
        const disciplinas = await response.json();
        
        const tbody = document.getElementById('disciplinasBody');
        tbody.innerHTML = '';
        
        disciplinas.forEach(disciplina => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${disciplina.nome}</td>
                <td><strong>${disciplina.codigo}</strong></td>
                <td>${disciplina.professor_nome || 'Não atribuído'}</td>
                <td><span class="status ${disciplina.situacao}">${disciplina.situacao}</span></td>
                <td>
                    <button class="btn-sm" onclick="editarDisciplina(${disciplina.id})">Editar</button>
                    <button class="btn-sm btn-danger" onclick="excluirDisciplina(${disciplina.id})">Excluir</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('Erro ao carregar disciplinas:', error);
    }
}

// EDITAR DISCIPLINA (ATUALIZADO - SEM CURSO)
async function editarDisciplina(id) {
    try {
        const response = await fetch(`${API_URL}/admin/disciplinas`);
        const disciplinas = await response.json();
        const disciplina = disciplinas.find(d => d.id === id);
        
        if (disciplina) {
            document.getElementById('editDisciplinaId').value = disciplina.id;
            document.getElementById('editDisciplinaNome').value = disciplina.nome;
            document.getElementById('editDisciplinaCodigo').value = disciplina.codigo;
            document.getElementById('editDisciplinaSituacao').value = disciplina.situacao;
            
            await carregarProfessoresParaSelect();
            document.getElementById('editDisciplinaProfessor').value = disciplina.professor_id;
            
            showModal('editDisciplina');
        }
    } catch (error) {
        alert('Erro ao carregar dados da disciplina: ' + error.message);
    }
}

// EXCLUIR DISCIPLINA
async function excluirDisciplina(id) {
    if (confirm('Tem certeza que deseja excluir esta disciplina?')) {
        try {
            const response = await fetch(`${API_URL}/admin/disciplinas/${id}`, {
                method: 'DELETE'
            });
            
            const data = await response.json();
            
            if (data.success) {
                alert(data.message);
                carregarDisciplinas();
                carregarEstatisticasReais();
            } else {
                alert('Erro: ' + data.erro);
            }
        } catch (error) {
            alert('Erro de conexão: ' + error.message);
        }
    }
}

// FORMULÁRIO EDITAR DISCIPLINA (ATUALIZADO - SEM CURSO)
document.getElementById('formEditDisciplina').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const disciplinaData = {
        nome: document.getElementById('editDisciplinaNome').value,
        codigo: document.getElementById('editDisciplinaCodigo').value,
        professor_id: document.getElementById('editDisciplinaProfessor').value,
        situacao: document.getElementById('editDisciplinaSituacao').value
    };
    
    const id = document.getElementById('editDisciplinaId').value;
    
    try {
        const response = await fetch(`${API_URL}/admin/disciplinas/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(disciplinaData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert(data.message);
            closeModal();
            carregarDisciplinas();
        } else {
            alert('Erro: ' + data.erro);
        }
    } catch (error) {
        alert('Erro de conexão: ' + error.message);
    }
});

// FORMULÁRIO ADD DISCIPLINA (ATUALIZADO - SEM CURSO)
document.getElementById('formAddDisciplina').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const disciplinaData = {
        nome: document.getElementById('addDisciplinaNome').value,
        codigo: document.getElementById('addDisciplinaCodigo').value,
        professor_id: document.getElementById('addDisciplinaProfessor').value
    };
    
    try {
        const response = await fetch(`${API_URL}/admin/disciplinas`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(disciplinaData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('Disciplina criada com sucesso!');
            closeModal();
            carregarDisciplinas();
            carregarEstatisticasReais();
        } else {
            alert('Erro ao criar disciplina: ' + data.erro);
        }
    } catch (error) {
        alert('Erro de conexão: ' + error.message);
    }
});

// TURMAS - SISTEMA ATUALIZADO
let disciplinasSelecionadas = [];

async function carregarTurmas() {
    try {
        const response = await fetch(`${API_URL}/admin/turmas`);
        const turmas = await response.json();
        
        const tbody = document.getElementById('turmasBody');
        tbody.innerHTML = '';
        
        turmas.forEach(turma => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${turma.codigo}</strong></td>
                <td>${turma.curso_nome}</td>
                <td>${turma.periodo_letivo}</td>
                <td><span class="badge">${turma.total_disciplinas || 0} disciplinas</span></td>
                <td><span class="badge">${turma.total_alunos || 0} alunos</span></td>
                <td><span class="status ${turma.situacao}">${turma.situacao}</span></td>
                <td>
                    <button class="btn-sm" onclick="editarTurma(${turma.id})">Editar</button>
                    <button class="btn-sm" onclick="verDetalhesTurmaGrade(${turma.id})">Grade</button>
                    <button class="btn-sm" onclick="gerenciarMatriculas(${turma.id}, '${turma.codigo}')">Matrículas</button>
                    <button class="btn-sm btn-danger" onclick="excluirTurma(${turma.id})">Excluir</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('Erro ao carregar turmas:', error);
    }
}

// VER DETALHES DA TURMA - VISÃO GRADE CURRICULAR
async function verDetalhesTurmaGrade(id) {
    try {
        const response = await fetch(`${API_URL}/admin/turmas/${id}/detalhes-grade`);
        const detalhes = await response.json();
        
        if (detalhes.length === 0) {
            alert('Nenhum detalhe encontrado para esta turma');
            return;
        }
        
        const turma = detalhes[0];
        const container = document.getElementById('detalhesTurmaConteudo');
        
        let html = `
            <div class="grade-header">
                <h4>${turma.turma_codigo} - ${turma.curso_nome}</h4>
                <div class="grade-info">
                    <div class="grade-info-item">
                        <strong>Período Letivo:</strong><br>${turma.periodo_letivo}
                    </div>
                    <div class="grade-info-item">
                        <strong>Total de Disciplinas:</strong><br>${detalhes.length}
                    </div>
                </div>
            </div>
            <div class="disciplinas-grade">
        `;
        
        detalhes.forEach(disciplina => {
            if (!disciplina.disciplina_nome) return;
            
            const dias = disciplina.dias_semana ? JSON.parse(disciplina.dias_semana).join(', ') : 'Não definido';
            const dataInicio = disciplina.data_inicio ? new Date(disciplina.data_inicio).toLocaleDateString('pt-BR') : 'Não definida';
            const dataFim = disciplina.data_fim ? new Date(disciplina.data_fim).toLocaleDateString('pt-BR') : 'Não definida';
            
            html += `
                <div class="disciplina-grade-item">
                    <div class="disciplina-header">
                        <div class="disciplina-title">
                            <h5>${disciplina.disciplina_nome}</h5>
                            <span class="codigo">${disciplina.disciplina_codigo}</span>
                        </div>
                        <span class="disciplina-professor">${disciplina.professor_nome || 'Professor não atribuído'}</span>
                    </div>
                    <div class="disciplina-detalhes">
                        <div class="detalhe-item">
                            <span class="icon">📅</span>
                            <span class="label">Período:</span>
                            <span class="value">${dataInicio} a ${dataFim}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="icon">🕒</span>
                            <span class="label">Turno:</span>
                            <span class="value"><span class="turno-badge turno-${disciplina.turno}">${disciplina.turno}</span></span>
                        </div>
                        <div class="detalhe-item">
                            <span class="icon">⏰</span>
                            <span class="label">Horário:</span>
                            <span class="value">${disciplina.horario}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="icon">📆</span>
                            <span class="label">Dias:</span>
                            <span class="value">${dias}</span>
                        </div>
                    </div>
                </div>
            `;
        });
        
        html += `</div>`;
        container.innerHTML = html;
        showModal('detalhesTurmaGrade');
        
    } catch (error) {
        alert('Erro ao carregar detalhes da turma: ' + error.message);
    }
}

function imprimirGradeTurma() {
    const modal = document.getElementById('detalhesTurmaGrade');
    const conteudo = modal.querySelector('.grade-curricular-container').innerHTML;
    
    const janelaImpressao = window.open('', '_blank');
    janelaImpressao.document.write(`
        <html>
            <head>
                <title>Grade Curricular</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.6; }
                    .grade-header { background: #667eea; color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
                    .disciplina-grade-item { border: 1px solid #ddd; padding: 15px; margin: 10px 0; border-radius: 8px; }
                    .disciplina-header { display: flex; justify-content: space-between; margin-bottom: 10px; }
                    .disciplina-detalhes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
                    .detalhe-item { display: flex; gap: 10px; }
                    .timestamp { color: #666; font-size: 12px; text-align: center; margin-bottom: 20px; }
                </style>
            </head>
            <body>
                <div class="timestamp">Gerado em: ${new Date().toLocaleString('pt-BR')}</div>
                ${conteudo}
            </body>
        </html>
    `);
    janelaImpressao.document.close();
    janelaImpressao.print();
}

// EXCLUIR TURMA
async function excluirTurma(id) {
    if (confirm('Tem certeza que deseja excluir esta turma? Todas as matrículas e disciplinas serão excluídas.')) {
        try {
            const response = await fetch(`${API_URL}/admin/turmas/${id}`, {
                method: 'DELETE'
            });
            
            const data = await response.json();
            
            if (data.success) {
                alert(data.message);
                carregarTurmas();
                carregarEstatisticasReais();
            } else {
                alert('Erro: ' + data.erro);
            }
        } catch (error) {
            alert('Erro de conexão: ' + error.message);
        }
    }
}

// SISTEMA SIMPLIFICADO - MODAL TURMA
async function inicializarModalTurma() {
    disciplinasSelecionadas = [];
    
    await carregarCursosParaSelect();
    await carregarDisciplinasDisponiveis();
    
    document.getElementById('previewGrade').innerHTML = '<div class="no-data">Selecione disciplinas para ver a grade</div>';
}

async function carregarDisciplinasDisponiveis() {
    try {
        const response = await fetch(`${API_URL}/disciplinas`);
        const disciplinas = await response.json();
        
        const container = document.getElementById('disciplinasContainer');
        container.innerHTML = '';
        
        if (disciplinas.length === 0) {
            container.innerHTML = '<div class="no-data">Nenhuma disciplina cadastrada no sistema</div>';
            return;
        }
        
        disciplinas.forEach(disciplina => {
            const div = document.createElement('div');
            div.className = 'disciplina-item';
            div.innerHTML = `
                <label class="disciplina-checkbox">
                    <input type="checkbox" value="${disciplina.id}" data-disciplina='${JSON.stringify(disciplina)}' onchange="selecionarDisciplina(this)">
                    <div class="disciplina-info">
                        <h5>${disciplina.nome}</h5>
                        <p><strong>Código:</strong> ${disciplina.codigo}</p>
                        <p><strong>Professor:</strong> ${disciplina.professor_nome || 'Não atribuído'}</p>
                    </div>
                </label>
            `;
            container.appendChild(div);
        });
        
    } catch (error) {
        console.error('Erro ao carregar disciplinas:', error);
        document.getElementById('disciplinasContainer').innerHTML = '<div class="no-data">Erro ao carregar disciplinas</div>';
    }
}

function selecionarDisciplina(checkbox) {
    const disciplina = JSON.parse(checkbox.dataset.disciplina);
    
    if (checkbox.checked) {
        // Configuração padrão para nova disciplina
        disciplina.config = {
            data_inicio: '',
            data_fim: '',
            turno: 'matutino',
            dias_semana: []
        };
        disciplinasSelecionadas.push(disciplina);
        
        // Adicionar configuração da disciplina
        adicionarConfiguracaoDisciplina(disciplina);
    } else {
        disciplinasSelecionadas = disciplinasSelecionadas.filter(d => d.id !== disciplina.id);
        removerConfiguracaoDisciplina(disciplina.id);
    }
    
    // Atualizar UI
    const disciplinaItem = checkbox.closest('.disciplina-item');
    if (checkbox.checked) {
        disciplinaItem.classList.add('selected');
    } else {
        disciplinaItem.classList.remove('selected');
    }
    
    atualizarPreview();
}

function adicionarConfiguracaoDisciplina(disciplina) {
    const previewContainer = document.getElementById('previewGrade');
    
    if (previewContainer.querySelector('.no-data')) {
        previewContainer.innerHTML = '';
    }
    
    const configDiv = document.createElement('div');
    configDiv.className = 'disciplina-config-item';
    configDiv.id = `config-disciplina-${disciplina.id}`;
    configDiv.innerHTML = `
        <div class="disciplina-config-header">
            <h5>${disciplina.nome}</h5>
        </div>
        <div class="config-datas">
            <label>
                <span class="label">Data Início:</span>
                <input type="date" class="config-data-inicio" onchange="atualizarConfigDisciplina(${disciplina.id}, 'data_inicio', this.value)">
            </label>
            <label>
                <span class="label">Data Fim:</span>
                <input type="date" class="config-data-fim" onchange="atualizarConfigDisciplina(${disciplina.id}, 'data_fim', this.value)">
            </label>
        </div>
        <div class="config-turno-dias">
            <label>
                <span class="label">Turno:</span>
                <select class="config-turno" onchange="atualizarConfigDisciplina(${disciplina.id}, 'turno', this.value)">
                    <option value="matutino">Matutino (07:00-11:00)</option>
                    <option value="vespertino">Vespertino (13:00-17:00)</option>
                    <option value="noturno">Noturno (19:00-22:00)</option>
                </select>
            </label>
            <div>
                <span class="label">Dias da Semana:</span>
                <div class="dias-semana-container" id="dias-${disciplina.id}">
                    <label class="dia-checkbox" onclick="toggleDiaSemana(${disciplina.id}, 'Segunda')">
                        <input type="checkbox"> Segunda
                    </label>
                    <label class="dia-checkbox" onclick="toggleDiaSemana(${disciplina.id}, 'Terça')">
                        <input type="checkbox"> Terça
                    </label>
                    <label class="dia-checkbox" onclick="toggleDiaSemana(${disciplina.id}, 'Quarta')">
                        <input type="checkbox"> Quarta
                    </label>
                    <label class="dia-checkbox" onclick="toggleDiaSemana(${disciplina.id}, 'Quinta')">
                        <input type="checkbox"> Quinta
                    </label>
                    <label class="dia-checkbox" onclick="toggleDiaSemana(${disciplina.id}, 'Sexta')">
                        <input type="checkbox"> Sexta
                    </label>
                    <label class="dia-checkbox" onclick="toggleDiaSemana(${disciplina.id}, 'Sábado')">
                        <input type="checkbox"> Sábado
                    </label>
                </div>
            </div>
        </div>
    `;
    
    previewContainer.appendChild(configDiv);
}

function removerConfiguracaoDisciplina(disciplinaId) {
    const configDiv = document.getElementById(`config-disciplina-${disciplinaId}`);
    if (configDiv) {
        configDiv.remove();
    }
}

function atualizarConfigDisciplina(disciplinaId, campo, valor) {
    const disciplina = disciplinasSelecionadas.find(d => d.id === disciplinaId);
    if (disciplina && disciplina.config) {
        disciplina.config[campo] = valor;
    }
    atualizarPreview();
}

function toggleDiaSemana(disciplinaId, dia) {
    const disciplina = disciplinasSelecionadas.find(d => d.id === disciplinaId);
    if (!disciplina || !disciplina.config) return;
    
    const index = disciplina.config.dias_semana.indexOf(dia);
    const checkbox = document.querySelector(`#dias-${disciplinaId} .dia-checkbox:contains('${dia}')`);
    
    if (index === -1) {
        disciplina.config.dias_semana.push(dia);
        if (checkbox) checkbox.classList.add('selected');
    } else {
        disciplina.config.dias_semana.splice(index, 1);
        if (checkbox) checkbox.classList.remove('selected');
    }
    
    atualizarPreview();
}

function atualizarPreview() {
    const preview = document.getElementById('previewGrade');
    
    if (disciplinasSelecionadas.length === 0) {
        preview.innerHTML = '<div class="no-data">Selecione disciplinas para ver a grade</div>';
        return;
    }
    
    let html = '<div class="preview-turma">';
    
    disciplinasSelecionadas.forEach(disciplina => {
        const config = disciplina.config || {};
        const dias = config.dias_semana && config.dias_semana.length > 0 ? config.dias_semana.join(', ') : 'Não definidos';
        const dataInicio = config.data_inicio ? new Date(config.data_inicio).toLocaleDateString('pt-BR') : 'Não definida';
        const dataFim = config.data_fim ? new Date(config.data_fim).toLocaleDateString('pt-BR') : 'Não definida';
        
        let horario = '';
        switch(config.turno) {
            case 'matutino': horario = '07:00-11:00'; break;
            case 'vespertino': horario = '13:00-17:00'; break;
            case 'noturno': horario = '19:00-22:00'; break;
            default: horario = 'Não definido';
        }
        
        html += `
            <div class="preview-disciplina">
                <h4>${disciplina.nome}</h4>
                <p><strong>Professor:</strong> ${disciplina.professor_nome || 'Não atribuído'}</p>
                <p><strong>Período:</strong> ${dataInicio} a ${dataFim}</p>
                <p><strong>Turno:</strong> ${config.turno || 'Não definido'} (${horario})</p>
                <p><strong>Dias:</strong> ${dias}</p>
            </div>
        `;
    });
    
    html += '</div>';
    preview.innerHTML = html;
}

// FORMULÁRIO ADD TURMA - SISTEMA SIMPLIFICADO
document.getElementById('formAddTurma').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const codigo = document.getElementById('addTurmaCodigo').value;
    const cursoId = document.getElementById('addTurmaCurso').value;
    const periodo = document.getElementById('addTurmaPeriodo').value;
    
    // Validar dados básicos
    if (!codigo || !cursoId || !periodo) {
        alert('Preencha todas as informações básicas da turma');
        return;
    }
    
    // Validar disciplinas selecionadas
    if (disciplinasSelecionadas.length === 0) {
        alert('Selecione pelo menos uma disciplina');
        return;
    }
    
    // Validar configurações das disciplinas
    let errosValidacao = [];
    disciplinasSelecionadas.forEach(disciplina => {
        const config = disciplina.config || {};
        
        if (!config.data_inicio || !config.data_fim) {
            errosValidacao.push(`Disciplina "${disciplina.nome}": Defina data início e fim`);
        }
        if (!config.turno) {
            errosValidacao.push(`Disciplina "${disciplina.nome}": Selecione um turno`);
        }
        if (!config.dias_semana || config.dias_semana.length === 0) {
            errosValidacao.push(`Disciplina "${disciplina.nome}": Selecione pelo menos um dia da semana`);
        }
    });
    
    if (errosValidacao.length > 0) {
        alert('Erros de validação:\n\n' + errosValidacao.join('\n'));
        return;
    }
    
    // Preparar dados para envio
    const turmaData = {
        codigo: codigo,
        curso_id: parseInt(cursoId),
        periodo_letivo: periodo,
        disciplinas: disciplinasSelecionadas.map(d => ({
            id: d.id,
            professor_id: d.professor_id,
            data_inicio: d.config.data_inicio,
            data_fim: d.config.data_fim,
            turno: d.config.turno,
            dias_semana: d.config.dias_semana
        }))
    };
    
    try {
        const response = await fetch(`${API_URL}/admin/turmas`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(turmaData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('Turma criada com sucesso!');
            closeModal();
            carregarTurmas();
            carregarEstatisticasReais();
        } else {
            alert('Erro ao criar turma: ' + (data.erro || 'Erro desconhecido'));
        }
    } catch (error) {
        alert('Erro de conexão: ' + error.message);
    }
});

// EDITAR TURMA
async function editarTurma(id) {
    try {
        const response = await fetch(`${API_URL}/admin/turmas`);
        const turmas = await response.json();
        const turma = turmas.find(t => t.id === id);
        
        if (turma) {
            document.getElementById('editTurmaId').value = turma.id;
            document.getElementById('editTurmaCodigo').value = turma.codigo;
            document.getElementById('editTurmaPeriodo').value = turma.periodo_letivo;
            document.getElementById('editTurmaSituacao').value = turma.situacao;
            
            await carregarCursosParaSelect();
            document.getElementById('editTurmaCurso').value = turma.curso_id;
            
            showModal('editTurma');
        }
    } catch (error) {
        alert('Erro ao carregar dados da turma: ' + error.message);
    }
}

// FORMULÁRIO EDITAR TURMA
document.getElementById('formEditTurma').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const turmaData = {
        codigo: document.getElementById('editTurmaCodigo').value,
        curso_id: document.getElementById('editTurmaCurso').value,
        periodo_letivo: document.getElementById('editTurmaPeriodo').value,
        situacao: document.getElementById('editTurmaSituacao').value
    };
    
    const id = document.getElementById('editTurmaId').value;
    
    try {
        const response = await fetch(`${API_URL}/admin/turmas/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(turmaData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('Turma atualizada com sucesso!');
            closeModal();
            carregarTurmas();
        } else {
            alert('Erro: ' + data.erro);
        }
    } catch (error) {
        alert('Erro de conexão: ' + error.message);
    }
});

// CARREGAR DADOS PARA SELECTS
async function carregarProfessoresParaSelect() {
    try {
        const response = await fetch(`${API_URL}/admin/usuarios?tipo=professor`);
        const professores = await response.json();
        
        const selects = document.querySelectorAll('#addDisciplinaProfessor, #editDisciplinaProfessor');
        
        selects.forEach(select => {
            const currentValue = select.value;
            select.innerHTML = '<option value="">Selecione o Professor</option>';
            professores.forEach(professor => {
                const option = document.createElement('option');
                option.value = professor.id;
                option.textContent = professor.nome;
                select.appendChild(option);
            });
            if (currentValue) select.value = currentValue;
        });
    } catch (error) {
        console.error('Erro ao carregar professores:', error);
    }
}

async function carregarCursosParaSelect() {
    try {
        const response = await fetch(`${API_URL}/cursos`);
        const cursos = await response.json();
        
        const selects = document.querySelectorAll('#addTurmaCurso, #editTurmaCurso');
        
        selects.forEach(select => {
            const currentValue = select.value;
            select.innerHTML = '<option value="">Selecione o Curso</option>';
            cursos.forEach(curso => {
                const option = document.createElement('option');
                option.value = curso.id;
                option.textContent = curso.nome;
                select.appendChild(option);
            });
            if (currentValue) select.value = currentValue;
        });

        // Carregar períodos
        const periodoSelect = document.getElementById('addTurmaPeriodo');
        if (periodoSelect) {
            periodoSelect.innerHTML = '<option value="">Selecione o Período</option>';
            const periodos = [
                '1º Período', '2º Período', '3º Período', '4º Período', 
                '5º Período', '6º Período', '7º Período', '8º Período',
                '9º Período', '10º Período', '11º Período', '12º Período'
            ];
            periodos.forEach(periodo => {
                const option = document.createElement('option');
                option.value = periodo;
                option.textContent = periodo;
                periodoSelect.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Erro ao carregar cursos:', error);
    }
}

async function carregarCursosParaFiltros() {
    try {
        const response = await fetch(`${API_URL}/cursos`);
        const cursos = await response.json();
        
        const select = document.getElementById('filterRelatorioCurso');
        if (select) {
            select.innerHTML = '<option value="">Todos os cursos</option>';
            cursos.forEach(curso => {
                const option = document.createElement('option');
                option.value = curso.id;
                option.textContent = curso.nome;
                select.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Erro ao carregar cursos para filtros:', error);
    }
}

// SISTEMA DE MATRÍCULAS
let turmaMatriculasAtual = null;

async function gerenciarMatriculas(turmaId, turmaNome) {
    turmaMatriculasAtual = turmaId;
    document.getElementById('matriculasTurmaNome').textContent = `Turma: ${turmaNome}`;
    showModal('gerenciarMatriculas');
}

async function carregarMatriculasTurma() {
    if (!turmaMatriculasAtual) return;
    
    try {
        const response = await fetch(`${API_URL}/admin/turmas/${turmaMatriculasAtual}/matriculas`);
        const matriculas = await response.json();
        
        const tbody = document.getElementById('listaMatriculas');
        tbody.innerHTML = '';
        
        matriculas.forEach(matricula => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${matricula.nome}</td>
                <td>${matricula.email}</td>
                <td>${matricula.cpf}</td>
                <td>${new Date(matricula.data_matricula).toLocaleDateString()}</td>
                <td>
                    <button class="btn-sm btn-danger" onclick="removerMatricula(${matricula.id})">Remover</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('Erro ao carregar matrículas:', error);
    }
}

async function adicionarMatricula() {
    document.getElementById('addMatriculaTurmaId').value = turmaMatriculasAtual;
    showModal('addMatricula');
}

async function carregarAlunosDisponiveis() {
    try {
        const response = await fetch(`${API_URL}/admin/alunos-disponiveis`);
        const alunos = await response.json();
        
        const select = document.getElementById('addMatriculaAluno');
        select.innerHTML = '<option value="">Selecione o Aluno</option>';
        
        alunos.forEach(aluno => {
            const option = document.createElement('option');
            option.value = aluno.id;
            option.textContent = `${aluno.nome} - ${aluno.curso}`;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Erro ao carregar alunos:', error);
    }
}

// FORMULÁRIO ADICIONAR MATRÍCULA
document.getElementById('formAddMatricula').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const matriculaData = {
        aluno_id: document.getElementById('addMatriculaAluno').value,
        turma_id: document.getElementById('addMatriculaTurmaId').value
    };
    
    try {
        const response = await fetch(`${API_URL}/admin/matriculas`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(matriculaData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert(data.message);
            closeModal();
            carregarMatriculasTurma();
            carregarTurmas();
        } else {
            alert('Erro: ' + data.erro);
        }
    } catch (error) {
        alert('Erro de conexão: ' + error.message);
    }
});

async function removerMatricula(matriculaId) {
    if (confirm('Tem certeza que deseja remover esta matrícula?')) {
        try {
            const response = await fetch(`${API_URL}/admin/matriculas/${matriculaId}`, {
                method: 'DELETE'
            });
            
            const data = await response.json();
            
            if (data.success) {
                alert(data.message);
                carregarMatriculasTurma();
                carregarTurmas();
            } else {
                alert('Erro: ' + data.erro);
            }
        } catch (error) {
            alert('Erro de conexão: ' + error.message);
        }
    }
}

// FORMULÁRIOS DE CRIAÇÃO
document.getElementById('formAddUsuario').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const userData = {
        email: document.getElementById('addUsuarioEmail').value,
        senha: document.getElementById('addUsuarioSenha').value,
        tipo: document.getElementById('addUsuarioTipo').value,
        nome: document.getElementById('addUsuarioNome').value,
        cpf: document.getElementById('addUsuarioCPF').value,
        telefone: document.getElementById('addUsuarioTelefone').value,
        curso: document.getElementById('addUsuarioCurso').value
    };
    
    try {
        const response = await fetch(`${API_URL}/admin/usuarios`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('Usuário criado com sucesso!');
            closeModal();
            carregarUsuarios();
            carregarEstatisticasReais();
        } else {
            alert('Erro ao criar usuário: ' + data.erro);
        }
    } catch (error) {
        alert('Erro de conexão: ' + error.message);
    }
});

// RELATÓRIOS DETALHADOS
function gerarRelatorioTurmasCompleto() {
    window.open(`${API_URL}/admin/relatorios/turmas-completo-pdf`, '_blank');
}

function gerarRelatorioDisciplinasCursos() {
    window.open(`${API_URL}/admin/relatorios/disciplinas-cursos-pdf`, '_blank');
}

function gerarRelatorioProfessoresAtividades() {
    alert('Relatório de Professores e Atividades em desenvolvimento...');
}

function gerarRelatorioMatriculas() {
    alert('Relatório de Matrículas em desenvolvimento...');
}

function gerarRelatorioFinanceiro() {
    alert('Relatório Financeiro em desenvolvimento...');
}

function gerarRelatorioFrequenciaGeral() {
    alert('Relatório de Frequência Geral em desenvolvimento...');
}

// DOCUMENTOS
function gerarModeloContrato() {
    alert('Modelo de Contrato em desenvolvimento...');
}

function gerarDeclaracaoMatricula() {
    alert('Declaração de Matrícula em desenvolvimento...');
}

function gerarHistoricoEscolar() {
    alert('Histórico Escolar em desenvolvimento...');
}

function gerarAtestadoFrequencia() {
    alert('Atestado de Frequência em desenvolvimento...');
}

// CARREGAR GRADE COM FILTROS
async function carregarGradeComFiltros() {
    try {
        const turma = document.getElementById('filterGradeTurma').value;
        const curso = document.getElementById('filterGradeCurso').value;
        const professor = document.getElementById('filterGradeProfessor').value;
        const periodo = document.getElementById('filterGradePeriodo').value;
        const dia = document.getElementById('filterGradeDia').value;
        
        let url = `${API_URL}/admin/grade-filtrada?`;
        const params = [];
        
        if (curso) params.push(`curso=${curso}`);
        if (periodo) params.push(`periodo=${encodeURIComponent(periodo)}`);
        if (professor) params.push(`professor=${encodeURIComponent(professor)}`);
        if (dia) params.push(`dia=${encodeURIComponent(dia)}`);
        
        url += params.join('&');
        
        const response = await fetch(url);
        const grade = await response.json();
        
        const tbody = document.getElementById('gradeBody');
        tbody.innerHTML = '';
        
        if (grade.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="no-data">
                        Nenhuma aula encontrada com os filtros selecionados.
                        <br><small>Tente ajustar os filtros ou verifique se há grades cadastradas.</small>
                    </td>
                </tr>
            `;
            return;
        }
        
        grade.forEach(aula => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${new Date(aula.data_aula).toLocaleDateString('pt-BR')}</td>
                <td>${aula.dia_semana}</td>
                <td>${aula.horario_inicio} - ${aula.horario_fim}</td>
                <td>${aula.disciplina_nome}</td>
                <td>${aula.turma_codigo}</td>
                <td>${aula.curso_nome}</td>
                <td>${aula.professor_nome || 'A definir'}</td>
                <td>${aula.sala || 'A definir'}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('Erro ao carregar grade:', error);
        const tbody = document.getElementById('gradeBody');
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="no-data">Erro ao carregar grade horária</td>
            </tr>
        `;
    }
}

// DASHBOARD PROFESSOR
async function carregarDashboardProfessor() {
    document.getElementById('professorNome').textContent = currentUser.nome;
    await carregarTurmasProfessor();
    await carregarTurmaComAlunos();
    await carregarGradeProfessor();
}

// CARREGAR GRADE PROFESSOR
async function carregarGradeProfessor() {
    try {
        const response = await fetch(`${API_URL}/professor/turmas/${currentUser.id}`);
        const turmas = await response.json();
        
        const container = document.getElementById('professorGrade');
        container.innerHTML = '';
        
        if (turmas.length === 0) {
            container.innerHTML = `
                <div class="card">
                    <h3>📅 Minha Grade Horária</h3>
                    <p>Sua grade está sendo gerada automaticamente.</p>
                    <p>Você verá suas aulas aqui em instantes.</p>
                </div>
            `;
            return;
        }
        
        // Buscar grade específica do professor
        const gradeResponse = await fetch(`${API_URL}/admin/grade-filtrada?professor=${encodeURIComponent(currentUser.nome)}`);
        const grade = await gradeResponse.json();
        
        if (grade.length === 0) {
            container.innerHTML = `
                <div class="card">
                    <h3>📅 Minha Grade Horária</h3>
                    <p>Grade em processo de configuração.</p>
                    <p>Disciplinas: ${turmas[0].curso_nome}</p>
                    <p>Turno: Matutino/Vespertino conforme disciplinas</p>
                </div>
            `;
            return;
        }
        
        // Ordenar por data e horário
        grade.sort((a, b) => {
            const dateA = new Date(a.data_aula + ' ' + a.horario_inicio);
            const dateB = new Date(b.data_aula + ' ' + b.horario_fim);
            return dateA - dateB;
        });
        
        grade.forEach(aula => {
            const card = document.createElement('div');
            card.className = 'card';
            card.innerHTML = `
                <h3>${aula.disciplina_nome}</h3>
                <p><strong>Turma:</strong> ${aula.turma_codigo}</p>
                <p><strong>Data:</strong> ${new Date(aula.data_aula).toLocaleDateString('pt-BR')}</p>
                <p><strong>Horário:</strong> ${aula.horario_inicio} - ${aula.horario_fim}</p>
                <p><strong>Dia:</strong> ${aula.dia_semana}</p>
                <p><strong>Sala:</strong> ${aula.sala || 'A definir'}</p>
            `;
            container.appendChild(card);
        });
        
    } catch (error) {
        console.error('Erro ao carregar grade do professor:', error);
    }
}

async function carregarTurmasProfessor() {
    try {
        const response = await fetch(`${API_URL}/professor/turmas/${currentUser.id}`);
        const turmas = await response.json();
        
        const container = document.getElementById('professorTurmas');
        container.innerHTML = '';
        
        turmas.forEach(turma => {
            const card = document.createElement('div');
            card.className = 'card';
            card.innerHTML = `
                <h3>${turma.codigo}</h3>
                <p><strong>Curso:</strong> ${turma.curso_nome}</p>
                <p><strong>Período:</strong> ${turma.periodo_letivo}</p>
                <p><strong>Situação:</strong> <span class="status ${turma.situacao}">${turma.situacao}</span></p>
                <div class="card-actions">
                    <button class="btn-sm" onclick="verDetalhesTurmaProfessor(${turma.id})">Ver Detalhes</button>
                </div>
            `;
            container.appendChild(card);
        });
    } catch (error) {
        console.error('Erro ao carregar turmas do professor:', error);
    }
}

// CARREGAR TURMA COM ALUNOS FICTÍCIOS PARA PROFESSOR
async function carregarTurmaComAlunos() {
    try {
        const response = await fetch(`${API_URL}/professor/turma-com-alunos/${currentUser.id}`);
        const turmas = await response.json();
        
        const container = document.getElementById('professorTurmas');
        
        if (turmas.length > 0) {
            const turma = turmas[0];
            
            // Adicionar card da turma com alunos fictícios
            const card = document.createElement('div');
            card.className = 'card';
            card.innerHTML = `
                <h3>${turma.codigo}</h3>
                <p><strong>Curso:</strong> ${turma.curso_nome}</p>
                <p><strong>Período:</strong> ${turma.periodo_letivo}</p>
                <p><strong>Total de Alunos:</strong> ${turma.total_alunos} (incluindo dados de demonstração)</p>
                <p><strong>Situação:</strong> <span class="status ${turma.situacao}">${turma.situacao}</span></p>
                <div class="card-actions">
                    <button class="btn-sm" onclick="verAlunosTurma(${turma.id})">Ver Alunos</button>
                </div>
            `;
            container.appendChild(card);
        }
    } catch (error) {
        console.error('Erro ao carregar turma com alunos:', error);
    }
}

// VER ALUNOS DA TURMA (PROFESSOR)
async function verAlunosTurma(turmaId) {
    try {
        const response = await fetch(`${API_URL}/professor/turma/${turmaId}/alunos`);
        const data = await response.json();
        
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px;">
                <h3>👥 Alunos da Turma</h3>
                <p><strong>Total:</strong> ${data.total} alunos (${data.reais} reais + ${data.ficticios} de demonstração)</p>
                
                <div class="table-container" style="max-height: 500px; overflow-y: auto;">
                    <table>
                        <thead>
                            <tr>
                                <th>Nome</th>
                                <th>E-mail</th>
                                <th>CPF</th>
                                <th>Telefone</th>
                                <th>Curso</th>
                                <th>Tipo</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${data.alunos.map(aluno => `
                                <tr>
                                    <td>${aluno.nome}</td>
                                    <td>${aluno.email}</td>
                                    <td>${aluno.cpf}</td>
                                    <td>${aluno.telefone}</td>
                                    <td>${aluno.curso}</td>
                                    <td><span class="badge">${aluno.ficticio ? 'Demonstração' : 'Real'}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div class="modal-actions">
                    <button type="button" onclick="this.closest('.modal').remove()">Fechar</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Fechar modal ao clicar fora
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
        
    } catch (error) {
        alert('Erro ao carregar alunos: ' + error.message);
    }
}

// DASHBOARD ALUNO - ATUALIZADO COM GRADE CURRICULAR
async function carregarDashboardAluno() {
    document.getElementById('alunoNome').textContent = currentUser.nome;
    await carregarTurmasAluno();
    await carregarGradeAluno();
    await carregarMensalidades();
    await carregarPagamentos();
}

// CARREGAR TURMAS DO ALUNO COM GRADE CURRICULAR
async function carregarTurmasAluno() {
    try {
        // Buscar turmas do aluno
        const response = await fetch(`${API_URL}/aluno/${currentUser.id}/turmas`);
        const turmas = await response.json();
        
        // Buscar grade curricular do aluno
        const gradeResponse = await fetch(`${API_URL}/aluno/${currentUser.id}/grade-curricular`);
        const gradeCurricular = await gradeResponse.json();
        
        const container = document.getElementById('alunoTurmas');
        container.innerHTML = '';
        
        if (turmas.length === 0 && gradeCurricular.curso) {
            // Se não tem turmas mas tem curso, mostrar grade curricular
            mostrarGradeCurricular(gradeCurricular, container);
            return;
        }
        
        turmas.forEach(turma => {
            const card = document.createElement('div');
            card.className = 'card';
            card.innerHTML = `
                <h3>${turma.codigo}</h3>
                <p><strong>Curso:</strong> ${turma.curso_nome}</p>
                <p><strong>Período:</strong> ${turma.periodo_letivo}</p>
                <p><strong>Situação:</strong> <span class="status ${turma.situacao}">${turma.situacao}</span></p>
                <div class="card-actions">
                    <button class="btn-sm" onclick="verGradeCurricularAluno()">Ver Grade Curricular</button>
                    <button class="btn-sm" onclick="verGradeAluno(${turma.id})">Ver Grade Horária</button>
                </div>
            `;
            container.appendChild(card);
        });
        
        // Adicionar também a visualização da grade curricular
        if (gradeCurricular.curso) {
            const gradeCard = document.createElement('div');
            gradeCard.className = 'card';
            gradeCard.style.background = '#f0f9ff';
            gradeCard.style.borderLeft = '4px solid #3b82f6';
            gradeCard.innerHTML = `
                <h3>📚 Grade Curricular - ${gradeCurricular.curso}</h3>
                <p><strong>Total de Disciplinas:</strong> ${gradeCurricular.total_disciplinas}</p>
                <p><strong>Período:</strong> ${gradeCurricular.turma?.periodo_letivo || '2024.1'}</p>
                <div class="card-actions">
                    <button class="btn-sm" onclick="verGradeCurricularAluno()">Ver Disciplinas</button>
                </div>
            `;
            container.appendChild(gradeCard);
        }
        
    } catch (error) {
        console.error('Erro ao carregar turmas do aluno:', error);
        
        // Em caso de erro, mostrar mensagem amigável
        const container = document.getElementById('alunoTurmas');
        container.innerHTML = `
            <div class="card">
                <h3>🎓 Bem-vindo ao Sistema!</h3>
                <p>Sua turma está sendo configurada automaticamente.</p>
                <p>Em instantes você terá acesso à grade curricular completa.</p>
                <p><strong>Curso selecionado:</strong> ${currentUser.curso}</p>
            </div>
        `;
    }
}

// MOSTRAR GRADE CURRICULAR DO ALUNO
function mostrarGradeCurricular(gradeCurricular, container) {
    container.innerHTML = `
        <div class="card" style="background: #f0f9ff; border-left: 4px solid #3b82f6;">
            <h3>🎓 ${gradeCurricular.curso} - Grade Curricular</h3>
            <p><strong>Turma:</strong> ${gradeCurricular.turma?.codigo || 'TURMA-' + gradeCurricular.curso.substring(0, 3).toUpperCase() + '-2024.1'}</p>
            <p><strong>Período:</strong> ${gradeCurricular.turma?.periodo_letivo || '2024.1'}</p>
            <p><strong>Total de Disciplinas:</strong> ${gradeCurricular.total_disciplinas}</p>
        </div>
        
        <div class="disciplinas-grade" style="margin-top: 20px;">
            <h4>📋 Disciplinas do Curso</h4>
            ${gradeCurricular.disciplinas.map(disciplina => `
                <div class="card" style="margin: 10px 0; padding: 15px; border-left: 4px solid #10b981;">
                    <h5>${disciplina.nome} <small>(${disciplina.codigo})</small></h5>
                    <p><strong>Turno:</strong> ${disciplina.turno} | <strong>Horário:</strong> ${disciplina.horario}</p>
                    <p><strong>Dias:</strong> ${disciplina.dias_semana.join(', ')}</p>
                    <p><strong>Professor:</strong> ${disciplina.professor_id === 2 ? 'Prof. Marcos Silva' : 
                                                   disciplina.professor_id === 3 ? 'Prof. Mateus Oliveira' : 
                                                   disciplina.professor_id === 4 ? 'Prof. Jonas Santos' : 'A definir'}</p>
                </div>
            `).join('')}
        </div>
    `;
}

// VER GRADE CURRICULAR DO ALUNO
async function verGradeCurricularAluno() {
    try {
        const response = await fetch(`${API_URL}/aluno/${currentUser.id}/grade-curricular`);
        const gradeCurricular = await response.json();
        
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 900px; max-height: 80vh; overflow-y: auto;">
                <h3>📚 Grade Curricular - ${gradeCurricular.curso}</h3>
                
                <div class="grade-info" style="background: #f8fafc; padding: 15px; border-radius: 8px; margin: 15px 0;">
                    <p><strong>Turma:</strong> ${gradeCurricular.turma?.codigo || 'TURMA-' + gradeCurricular.curso.substring(0, 3).toUpperCase() + '-2024.1'}</p>
                    <p><strong>Período Letivo:</strong> ${gradeCurricular.turma?.periodo_letivo || '2024.1'}</p>
                    <p><strong>Total de Disciplinas:</strong> ${gradeCurricular.total_disciplinas}</p>
                </div>
                
                <h4>📋 Disciplinas do Curso</h4>
                <div class="disciplinas-lista">
                    ${gradeCurricular.disciplinas.map(disciplina => `
                        <div class="disciplina-item" style="background: white; padding: 15px; margin: 10px 0; border-radius: 8px; border-left: 4px solid #667eea;">
                            <h5 style="margin: 0 0 10px 0;">${disciplina.nome} <small style="color: #666;">(${disciplina.codigo})</small></h5>
                            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 14px;">
                                <div><strong>Turno:</strong> ${disciplina.turno}</div>
                                <div><strong>Horário:</strong> ${disciplina.horario}</div>
                                <div><strong>Dias:</strong> ${disciplina.dias_semana.join(', ')}</div>
                                <div><strong>Professor:</strong> ${disciplina.professor_id === 2 ? 'Prof. Marcos Silva' : 
                                                                  disciplina.professor_id === 3 ? 'Prof. Mateus Oliveira' : 
                                                                  disciplina.professor_id === 4 ? 'Prof. Jonas Santos' : 'A definir'}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
                
                <div class="modal-actions" style="margin-top: 20px;">
                    <button type="button" onclick="this.closest('.modal').remove()">Fechar</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Fechar modal ao clicar fora
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
        
    } catch (error) {
        alert('Erro ao carregar grade curricular: ' + error.message);
    }
}

// CARREGAR GRADE DO ALUNO
async function carregarGradeAluno() {
    try {
        const response = await fetch(`${API_URL}/aluno/${currentUser.id}/grade`);
        const grade = await response.json();
        
        const tbody = document.getElementById('gradeAlunoBody');
        tbody.innerHTML = '';
        
        if (grade.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="no-data">
                        <p>Sua grade horária está sendo gerada automaticamente.</p>
                        <p>Em breve você verá suas disciplinas com os professores Marcos, Mateus e Jonas.</p>
                    </td>
                </tr>
            `;
            return;
        }
        
        // Ordenar por data e horário
        grade.sort((a, b) => {
            const dateA = new Date(a.data_aula + ' ' + a.horario_inicio);
            const dateB = new Date(b.data_aula + ' ' + b.horario_inicio);
            return dateA - dateB;
        });
        
        grade.forEach(aula => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${new Date(aula.data_aula).toLocaleDateString('pt-BR')}</td>
                <td>${aula.dia_semana}</td>
                <td>${aula.horario_inicio} - ${aula.horario_fim}</td>
                <td>${aula.disciplina_nome}</td>
                <td>${aula.professor_nome || 'A definir'}</td>
                <td>${aula.sala || 'A definir'}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('Erro ao carregar grade do aluno:', error);
    }
}

function verGradeAluno(turmaId) {
    showTab('aluno-grade');
    carregarGradeAluno();
}

// SISTEMA DE MENSALIDADES - ALUNO
async function carregarMensalidades() {
    try {
        const response = await fetch(`${API_URL}/aluno/${currentUser.id}/mensalidades`);
        const mensalidades = await response.json();
        
        const tbody = document.getElementById('mensalidadesBody');
        tbody.innerHTML = '';
        
        let totalParcelas = mensalidades.length;
        let parcelasPagas = 0;
        let parcelasPendentes = 0;
        
        mensalidades.forEach(mensalidade => {
            const tr = document.createElement('tr');
            
            let statusClass = '';
            let statusText = '';
            let acoes = '';
            
            if (mensalidade.status === 'paga') {
                statusClass = 'paga';
                statusText = 'Paga';
                parcelasPagas++;
                acoes = '<span class="badge">✅ Paga</span>';
            } else {
                statusClass = 'pendente';
                statusText = 'Pendente';
                parcelasPendentes++;
                acoes = `<button class="btn-sm btn-success" onclick="pagarMensalidade(${mensalidade.numero_parcela}, ${mensalidade.valor})">Pagar</button>`;
            }
            
            tr.innerHTML = `
                <td>${mensalidade.numero_parcela}ª Parcela</td>
                <td>R$ ${parseFloat(mensalidade.valor).toFixed(2)}</td>
                <td>${new Date(mensalidade.data_vencimento).toLocaleDateString('pt-BR')}</td>
                <td><span class="status ${statusClass}">${statusText}</span></td>
                <td>${acoes}</td>
            `;
            tbody.appendChild(tr);
        });
        
        // Atualizar resumo
        document.getElementById('totalParcelas').textContent = totalParcelas;
        document.getElementById('parcelasPagas').textContent = parcelasPagas;
        document.getElementById('parcelasPendentes').textContent = parcelasPendentes;
        
    } catch (error) {
        console.error('Erro ao carregar mensalidades:', error);
        document.getElementById('mensalidadesBody').innerHTML = `
            <tr>
                <td colspan="5" class="no-data">Erro ao carregar mensalidades</td>
            </tr>
        `;
    }
}

async function carregarPagamentos() {
    try {
        const response = await fetch(`${API_URL}/aluno/${currentUser.id}/pagamentos`);
        const pagamentos = await response.json();
        
        const tbody = document.getElementById('pagamentosBody');
        tbody.innerHTML = '';
        
        if (pagamentos.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="no-data">Nenhum pagamento encontrado</td>
                </tr>
            `;
            return;
        }
        
        pagamentos.forEach(pagamento => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${new Date(pagamento.created_at).toLocaleDateString('pt-BR')}</td>
                <td>R$ ${parseFloat(pagamento.valor).toFixed(2)}</td>
                <td>${formatarMetodoPagamento(pagamento.metodo)}</td>
                <td>${pagamento.tipo === 'matricula' ? 'Matrícula' : 'Mensalidade'}</td>
                <td><span class="status ${pagamento.status}">${pagamento.status}</span></td>
                <td><small>${pagamento.codigo_transacao}</small></td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('Erro ao carregar pagamentos:', error);
    }
}

function pagarMensalidade(numeroParcela, valor) {
    document.getElementById('pagamentoParcela').textContent = `${numeroParcela}ª Parcela`;
    document.getElementById('pagamentoValor').textContent = valor.toFixed(2);
    document.getElementById('pagamentoVencimento').textContent = new Date().toLocaleDateString('pt-BR');
    document.getElementById('pagamentoNumeroParcela').value = numeroParcela;
    
    showModal('modalPagamento');
}

// FORMULÁRIO PAGAMENTO MENSALIDADE
document.getElementById('formPagamento').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const metodoPagamento = document.querySelector('input[name="metodoPagamentoModal"]:checked');
    if (!metodoPagamento) {
        alert('Selecione um método de pagamento');
        return;
    }
    
    const numeroParcela = document.getElementById('pagamentoNumeroParcela').value;
    
    try {
        const response = await fetch(`${API_URL}/aluno/${currentUser.id}/pagar-mensalidade`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                numero_parcela: parseInt(numeroParcela),
                metodo_pagamento: metodoPagamento.value
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('✅ Pagamento realizado com sucesso!\n\n' +
                  `Valor: R$ ${data.pagamento.valor.toFixed(2)}\n` +
                  `Método: ${formatarMetodoPagamento(data.pagamento.metodo)}\n` +
                  `Código: ${data.pagamento.codigo}`);
            
            closeModal();
            carregarMensalidades();
            carregarPagamentos();
        } else {
            alert('Erro no pagamento: ' + data.erro);
        }
    } catch (error) {
        alert('Erro de conexão: ' + error.message);
    }
});

// DASHBOARD SECRETARIA
async function carregarDashboardSecretaria() {
    document.getElementById('secretariaNome').textContent = currentUser.nome;
    await carregarEstatisticasSecretaria();
}

async function carregarEstatisticasSecretaria() {
    try {
        const response = await fetch(`${API_URL}/secretaria/dashboard/estatisticas`);
        const estatisticas = await response.json();
        
        document.getElementById('secTotalAlunos').textContent = estatisticas.alunos_matriculados || 1600;
        document.getElementById('secMatriculasPendentes').textContent = estatisticas.matriculas_pendentes || 105;
        document.getElementById('secDocumentos').textContent = '39474';
        
    } catch (error) {
        console.error('Erro ao carregar estatísticas da secretaria:', error);
        // Em caso de erro, mostrar dados fictícios
        document.getElementById('secTotalAlunos').textContent = '1600';
        document.getElementById('secMatriculasPendentes').textContent = '105';
        document.getElementById('secDocumentos').textContent = '39474';
    }
}

// Verificar login ao carregar a página
window.addEventListener('load', () => {
    carregarCursosParaSelect();
    carregarCursosParaFiltros();
    
    const savedSession = localStorage.getItem('sessionId');
    const savedUser = localStorage.getItem('user');
    
    if (savedSession && savedUser) {
        sessionId = savedSession;
        currentUser = JSON.parse(savedUser);
        
        switch(currentUser.tipo) {
            case 'admin':
                showPage('adminPage');
                carregarDashboardAdmin();
                break;
            case 'professor':
                showPage('professorPage');
                carregarDashboardProfessor();
                break;
            case 'aluno':
                showPage('alunoPage');
                carregarDashboardAluno();
                break;
            case 'secretaria':
                showPage('secretariaPage');
                carregarDashboardSecretaria();
                break;
        }
    } else {
        showPage('loginPage');
    }
});

// Helper function para contains
document.addEventListener('DOMContentLoaded', function() {
    // Polyfill para contains
    if (!String.prototype.contains) {
        String.prototype.contains = function() {
            return String.prototype.indexOf.apply(this, arguments) !== -1;
        };
    }
});