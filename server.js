const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const PDFDocument = require('pdfkit');

const app = express();
const PORT = 3000;

// Configurações
app.use(express.json({ limit: '50mb' }));
app.use(express.static('.'));
app.use('/uploads', express.static('uploads'));

// Banco de Dados
const db = new sqlite3.Database('database.db');

// Criar tabelas e admin inicial
db.serialize(() => {
    // Tabela de usuários
    db.run(`CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        senha TEXT,
        tipo TEXT CHECK(tipo IN ('admin', 'professor', 'aluno', 'secretaria')),
        nome TEXT,
        cpf TEXT,
        telefone TEXT,
        curso TEXT,
        turno TEXT,
        situacao TEXT DEFAULT 'ativo',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Tabela de cursos disponíveis
    db.run(`CREATE TABLE IF NOT EXISTS cursos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT,
        duracao TEXT,
        turno TEXT,
        mensalidade DECIMAL(10,2)
    )`);

    // Tabela de disciplinas - AGORA SEM VINCULO COM CURSO
    db.run(`CREATE TABLE IF NOT EXISTS disciplinas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT,
        codigo TEXT UNIQUE,
        professor_id INTEGER,
        situacao TEXT DEFAULT 'ativa',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (professor_id) REFERENCES usuarios (id)
    )`);

    // Tabela de turmas
    db.run(`CREATE TABLE IF NOT EXISTS turmas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo TEXT,
        curso_id INTEGER,
        periodo_letivo TEXT,
        situacao TEXT DEFAULT 'ativa',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(codigo, curso_id)
    )`);

    // Tabela Turma Disciplinas - COM DATAS INDIVIDUAIS
    db.run(`CREATE TABLE IF NOT EXISTS turma_disciplinas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        turma_id INTEGER,
        disciplina_id INTEGER,
        professor_id INTEGER,
        data_inicio DATE,
        data_fim DATE,
        turno TEXT CHECK(turno IN ('matutino', 'vespertino', 'noturno')),
        dias_semana TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (turma_id) REFERENCES turmas (id),
        FOREIGN KEY (disciplina_id) REFERENCES disciplinas (id),
        FOREIGN KEY (professor_id) REFERENCES usuarios (id),
        UNIQUE(turma_id, disciplina_id)
    )`);

    // Tabela de grade horária
    db.run(`CREATE TABLE IF NOT EXISTS grade_horaria (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        turma_id INTEGER,
        disciplina_id INTEGER,
        curso_id INTEGER,
        periodo_letivo TEXT,
        dia_semana TEXT,
        data_aula DATE,
        horario_inicio TIME,
        horario_fim TIME,
        sala TEXT,
        professor_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (turma_id) REFERENCES turmas (id),
        FOREIGN KEY (disciplina_id) REFERENCES disciplinas (id),
        FOREIGN KEY (curso_id) REFERENCES cursos (id),
        FOREIGN KEY (professor_id) REFERENCES usuarios (id)
    )`);

    // Tabela de matrículas
    db.run(`CREATE TABLE IF NOT EXISTS matriculas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        aluno_id INTEGER,
        turma_id INTEGER,
        data_matricula DATETIME DEFAULT CURRENT_TIMESTAMP,
        situacao TEXT DEFAULT 'ativo',
        FOREIGN KEY (aluno_id) REFERENCES usuarios (id),
        FOREIGN KEY (turma_id) REFERENCES turmas (id)
    )`);

    // Tabela de aulas
    db.run(`CREATE TABLE IF NOT EXISTS aulas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        turma_id INTEGER,
        disciplina_id INTEGER,
        data_aula DATE,
        conteudo TEXT,
        observacoes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (turma_id) REFERENCES turmas (id),
        FOREIGN KEY (disciplina_id) REFERENCES disciplinas (id)
    )`);

    // Tabela de presenças
    db.run(`CREATE TABLE IF NOT EXISTS presencas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        aula_id INTEGER,
        aluno_id INTEGER,
        presente BOOLEAN DEFAULT 0,
        FOREIGN KEY (aula_id) REFERENCES aulas (id),
        FOREIGN KEY (aluno_id) REFERENCES usuarios (id)
    )`);

    // Tabela de atividades
    db.run(`CREATE TABLE IF NOT EXISTS atividades (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo TEXT,
        descricao TEXT,
        turma_id INTEGER,
        disciplina_id INTEGER,
        professor_id INTEGER,
        data_entrega DATE,
        arquivo TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (turma_id) REFERENCES turmas (id),
        FOREIGN KEY (disciplina_id) REFERENCES disciplinas (id),
        FOREIGN KEY (professor_id) REFERENCES usuarios (id)
    )`);

    // Tabela de entregas
    db.run(`CREATE TABLE IF NOT EXISTS entregas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        atividade_id INTEGER,
        aluno_id INTEGER,
        arquivo TEXT,
        nota DECIMAL(4,2),
        feedback TEXT,
        data_entrega DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (atividade_id) REFERENCES atividades (id),
        FOREIGN KEY (aluno_id) REFERENCES usuarios (id)
    )`);

    // Tabela de mensagens
    db.run(`CREATE TABLE IF NOT EXISTS mensagens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        remetente_id INTEGER,
        destinatario_id INTEGER,
        assunto TEXT,
        mensagem TEXT,
        lida BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (remetente_id) REFERENCES usuarios (id),
        FOREIGN KEY (destinatario_id) REFERENCES usuarios (id)
    )`);

    // TABELAS NOVAS PARA PAGAMENTOS
    db.run(`CREATE TABLE IF NOT EXISTS pagamentos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        aluno_id INTEGER,
        valor DECIMAL(10,2),
        tipo TEXT CHECK(tipo IN ('matricula', 'mensalidade')),
        metodo TEXT CHECK(metodo IN ('pix', 'cartao', 'boleto')),
        status TEXT DEFAULT 'pendente' CHECK(status IN ('pendente', 'pago', 'cancelado')),
        data_vencimento DATE,
        data_pagamento DATE,
        codigo_transacao TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (aluno_id) REFERENCES usuarios (id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS mensalidades (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        aluno_id INTEGER,
        numero_parcela INTEGER,
        valor DECIMAL(10,2),
        data_vencimento DATE,
        status TEXT DEFAULT 'pendente' CHECK(status IN ('pendente', 'paga', 'atrasada')),
        pagamento_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (aluno_id) REFERENCES usuarios (id),
        FOREIGN KEY (pagamento_id) REFERENCES pagamentos (id)
    )`);

    // Inserir admin padrão
    const adminSenha = bcrypt.hashSync('123456', 10);
    db.run(`INSERT OR IGNORE INTO usuarios (email, senha, tipo, nome) 
            VALUES (?, ?, ?, ?)`, 
            ['admin@ies.edu', adminSenha, 'admin', 'Administrador']);

    // Inserir professores fictícios COM CURSOS
    const professores = [
        ['prof.marcos@ies.edu', bcrypt.hashSync('123456', 10), 'professor', 'Prof. Marcos Silva', 'Ciência da Computação'],
        ['prof.mateus@ies.edu', bcrypt.hashSync('123456', 10), 'professor', 'Prof. Mateus Oliveira', 'Administração'],
        ['prof.jonas@ies.edu', bcrypt.hashSync('123456', 10), 'professor', 'Prof. Jonas Santos', 'Engenharia Civil']
    ];

    professores.forEach(professor => {
        db.run(`INSERT OR IGNORE INTO usuarios (email, senha, tipo, nome, curso) 
                VALUES (?, ?, ?, ?, ?)`, professor);
    });

    // Inserir cursos pré-definidos
    const cursos = [
        ['Administração', '8 períodos', 'Matutino', 450.00],
        ['Ciência da Computação', '8 períodos', 'Noturno', 550.00],
        ['Direito', '10 períodos', 'Matutino', 600.00],
        ['Enfermagem', '8 períodos', 'Vespertino', 500.00],
        ['Engenharia Civil', '10 períodos', 'Matutino', 650.00],
        ['Pedagogia', '8 períodos', 'Vespertino', 400.00],
        ['Psicologia', '10 períodos', 'Noturno', 580.00],
        ['Sistemas de Informação', '8 períodos', 'Noturno', 520.00],
        ['Medicina', '12 períodos', 'Integral', 2500.00]
    ];

    cursos.forEach(curso => {
        db.run(`INSERT OR IGNORE INTO cursos (nome, duracao, turno, mensalidade) 
                VALUES (?, ?, ?, ?)`, curso);
    });

    // Inserir disciplinas padrão por curso - ATUALIZADO
    const disciplinasPorCurso = {
        'Administração': [
            ['Gestão Empresarial', 'ADM001', 2],
            ['Contabilidade Geral', 'ADM002', 2],
            ['Marketing Digital', 'ADM003', 3],
            ['Economia Aplicada', 'ADM004', 2]
        ],
        'Ciência da Computação': [
            ['Algoritmos e Programação', 'CC001', 2],
            ['Banco de Dados', 'CC002', 2],
            ['Estrutura de Dados', 'CC003', 3],
            ['Redes de Computadores', 'CC004', 2]
        ],
        'Direito': [
            ['Direito Civil I', 'DIR001', 2],
            ['Direito Constitucional', 'DIR002', 3],
            ['Direito Penal', 'DIR003', 3],
            ['Direito Trabalhista', 'DIR004', 2]
        ],
        'Enfermagem': [
            ['Anatomia Humana', 'ENF001', 3],
            ['Farmacologia', 'ENF002', 2],
            ['Enfermagem Clínica', 'ENF003', 3],
            ['Saúde Coletiva', 'ENF004', 2]
        ],
        'Engenharia Civil': [
            ['Cálculo I', 'ENG001', 2],
            ['Mecânica dos Solos', 'ENG002', 2],
            ['Resistência dos Materiais', 'ENG003', 3],
            ['Topografia', 'ENG004', 2]
        ],
        'Pedagogia': [
            ['Didática Geral', 'PED001', 3],
            ['Psicologia da Educação', 'PED002', 2],
            ['Filosofia da Educação', 'PED003', 2],
            ['Educação Inclusiva', 'PED004', 3]
        ],
        'Psicologia': [
            ['Psicologia Geral', 'PSI001', 2],
            ['Psicologia do Desenvolvimento', 'PSI002', 2],
            ['Psicopatologia', 'PSI003', 3],
            ['Teorias da Personalidade', 'PSI004', 2]
        ],
        'Sistemas de Informação': [
            ['Programação Web', 'SI001', 2],
            ['Engenharia de Software', 'SI002', 3],
            ['Sistemas Operacionais', 'SI003', 3],
            ['Gestão de TI', 'SI004', 2]
        ],
        'Medicina': [
            ['Anatomia Humana', 'MED001', 3],
            ['Bioquímica Médica', 'MED002', 2],
            ['Fisiologia Humana', 'MED003', 3],
            ['Histologia', 'MED004', 2]
        ]
    };

    Object.keys(disciplinasPorCurso).forEach(curso => {
        disciplinasPorCurso[curso].forEach(disciplina => {
            db.run(`INSERT OR IGNORE INTO disciplinas (nome, codigo, professor_id) 
                    VALUES (?, ?, ?)`, disciplina);
        });
    });

    // Criar 15 turmas fictícias
    console.log('🎯 Criando 15 turmas fictícias...');
    const turmasFicticias = [
        { codigo: 'TURMA-ADM-2024.1', curso_id: 1, periodo: '2024.1', curso_nome: 'Administração' },
        { codigo: 'TURMA-CC-2024.1', curso_id: 2, periodo: '2024.1', curso_nome: 'Ciência da Computação' },
        { codigo: 'TURMA-DIR-2024.1', curso_id: 3, periodo: '2024.1', curso_nome: 'Direito' },
        { codigo: 'TURMA-ENF-2024.1', curso_id: 4, periodo: '2024.1', curso_nome: 'Enfermagem' },
        { codigo: 'TURMA-ENG-2024.1', curso_id: 5, periodo: '2024.1', curso_nome: 'Engenharia Civil' },
        { codigo: 'TURMA-PED-2024.1', curso_id: 6, periodo: '2024.1', curso_nome: 'Pedagogia' },
        { codigo: 'TURMA-PSI-2024.1', curso_id: 7, periodo: '2024.1', curso_nome: 'Psicologia' },
        { codigo: 'TURMA-SI-2024.1', curso_id: 8, periodo: '2024.1', curso_nome: 'Sistemas de Informação' },
        { codigo: 'TURMA-MED-2024.1', curso_id: 9, periodo: '2024.1', curso_nome: 'Medicina' },
        { codigo: 'TURMA-ADM-2024.2', curso_id: 1, periodo: '2024.2', curso_nome: 'Administração' },
        { codigo: 'TURMA-CC-2024.2', curso_id: 2, periodo: '2024.2', curso_nome: 'Ciência da Computação' },
        { codigo: 'TURMA-DIR-2024.2', curso_id: 3, periodo: '2024.2', curso_nome: 'Direito' },
        { codigo: 'TURMA-ENF-2024.2', curso_id: 4, periodo: '2024.2', curso_nome: 'Enfermagem' },
        { codigo: 'TURMA-ENG-2024.2', curso_id: 5, periodo: '2024.2', curso_nome: 'Engenharia Civil' },
        { codigo: 'TURMA-PED-2024.2', curso_id: 6, periodo: '2024.2', curso_nome: 'Pedagogia' }
    ];

    turmasFicticias.forEach(turma => {
        db.run(`INSERT OR IGNORE INTO turmas (codigo, curso_id, periodo_letivo) VALUES (?, ?, ?)`,
            [turma.codigo, turma.curso_id, turma.periodo]);
        
        // Adicionar disciplinas para cada turma
        const disciplinasTurma = getDisciplinasPorCurso(turma.curso_nome);
        // FUNÇÃO PARA GERAR GRADE FICTÍCIA PERSONALIZADA POR CURSO
        function gerarGradeFicticiaPorCurso(cursoNome) {
            const disciplinas = getDisciplinasPorCurso(cursoNome);
            const grade = [];
    
        // Horários base por turno
            const horarios = {
                'matutino': ['07:00', '11:00'],
                'vespertino': ['13:00', '17:00'], 
                'noturno': ['19:00', '22:00'],
                'integral': ['07:00', '17:00'],
        };
    
        disciplinas.forEach((disciplina, index) => {
                const dias = disciplina.dias_semana;
                const horario = horarios[disciplina.turno] || horarios.matutino;
        
        // Criar 4 aulas por disciplina (exemplo)
        for(let i = 1; i <= 4; i++) {
            dias.forEach(dia => {
                grade.push({
                    disciplina: disciplina.nome,
                    codigo: disciplina.codigo,
                    professor: disciplina.professor_id === 2 ? 'Prof. Marcos Silva' : 
                               disciplina.professor_id === 3 ? 'Prof. Mateus Oliveira' : 'Prof. Jonas Santos',
                    dia_semana: dia,
                    horario_inicio: horario[0],
                    horario_fim: horario[1],
                    sala: `Sala ${Math.floor(Math.random() * 30) + 1}`,
                    turno: disciplina.turno
                });
            });
        }
    });
    
    return grade;
}

// NOVA ROTA: GRADE FICTÍCIA POR CURSO
app.get('/api/aluno/:id/grade-ficticia', (req, res) => {
    const { id } = req.params;
    
    // Buscar curso do aluno
    db.get('SELECT curso FROM usuarios WHERE id = ?', [id], (err, aluno) => {
        if (err || !aluno) {
            return res.status(404).json({ erro: 'Aluno não encontrado' });
        }
        
        const gradeFicticia = gerarGradeFicticiaPorCurso(aluno.curso);
        res.json({
            curso: aluno.curso,
            grade: gradeFicticia,
            total_aulas: gradeFicticia.length
        });
    });
}); 
        disciplinasTurma.forEach(disciplina => {
            db.get('SELECT id FROM disciplinas WHERE nome = ?', [disciplina.nome], (err, discRow) => {
                if (!err && discRow) {
                    const dataInicio = new Date('2024-02-01');
                    const dataFim = new Date('2024-06-30');
                    
                    db.run(`INSERT OR IGNORE INTO turma_disciplinas 
                           (turma_id, disciplina_id, professor_id, data_inicio, data_fim, turno, dias_semana) 
                           SELECT t.id, ?, ?, ?, ?, ?, ?
                           FROM turmas t WHERE t.codigo = ?`,
                        [discRow.id, disciplina.professor_id, 
                         dataInicio.toISOString().split('T')[0],
                         dataFim.toISOString().split('T')[0],
                         disciplina.turno, JSON.stringify(disciplina.dias_semana),
                         turma.codigo]);
                }
            });
        });
    });
});

// FUNÇÃO PARA CRIAR GRADE FICTÍCIA
function gerarGradeFicticia(turmaId, disciplinaId, cursoId, periodoLetivo, disciplina) {
    const diasSemana = disciplina.dias_semana;
    const dataInicio = new Date('2024-02-01');
    
    diasSemana.forEach(dia => {
        const dataAula = new Date(dataInicio);
        
        // Ajustar para o dia da semana correto
        const dias = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
        const diaIndex = dias.indexOf(dia);
        if (diaIndex > -1) {
            const diff = diaIndex - dataAula.getDay();
            dataAula.setDate(dataAula.getDate() + diff);
            
            // Criar 20 aulas para esta disciplina (um semestre)
            for (let i = 0; i < 20; i++) {
                const aulaDate = new Date(dataAula);
                aulaDate.setDate(aulaDate.getDate() + (i * 7));
                
                let horarioInicio, horarioFim;
                switch(disciplina.turno) {
                    case 'matutino':
                        horarioInicio = '07:00';
                        horarioFim = '11:00';
                        break;
                    case 'vespertino':
                        horarioInicio = '13:00';
                        horarioFim = '17:00';
                        break;
                    case 'noturno':
                        horarioInicio = '19:00';
                        horarioFim = '22:00';
                        break;
                    default:
                        horarioInicio = '07:00';
                        horarioFim = '11:00';
                }
                
                db.run(`INSERT INTO grade_horaria (turma_id, disciplina_id, curso_id, periodo_letivo, dia_semana, data_aula, horario_inicio, horario_fim, sala, professor_id) 
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [turmaId, disciplinaId, cursoId, periodoLetivo, dia, 
                         aulaDate.toISOString().split('T')[0], horarioInicio, horarioFim, 
                         'Sala ' + (Math.floor(Math.random() * 30) + 1), disciplina.professor_id]);
            }
        }
    });
}

// FUNÇÃO GARANTIR GRADE PROFESSOR
function garantirGradeProfessor(professorId, cursoProfessor) {
    const cursoNome = cursoProfessor || 'Administração'; // fallback
    
    db.get('SELECT id FROM turmas WHERE codigo LIKE ?', [`%${cursoNome.substring(0,3)}%`], (err, turmaRow) => {
        if (!err && turmaRow) {
            const disciplinas = getDisciplinasPorCurso(cursoNome);
            
            disciplinas.forEach(disciplina => {
                if (disciplina.professor_id === professorId) {
                    db.get('SELECT id FROM disciplinas WHERE nome = ?', [disciplina.nome], (err, discRow) => {
                        if (!err && discRow) {
                            // Verificar se já existe na grade
                            db.get(`SELECT id FROM grade_horaria 
                                   WHERE professor_id = ? AND disciplina_id = ? AND turma_id = ?`,
                                [professorId, discRow.id, turmaRow.id], (err, gradeRow) => {
                                if (!err && !gradeRow) {
                                    // Criar grade se não existir
                                    gerarGradeFicticia(turmaRow.id, discRow.id, turmaRow.curso_id, 
                                                     '2024.1', disciplina);
                                }
                            });
                        }
                    });
                }
            });
        }
    });
}

// FUNÇÃO AUXILIAR PARA OBTER DISCIPLINAS POR CURSO - ATUALIZADA
function getDisciplinasPorCurso(cursoNome) {
    const disciplinasBase = {
        'Administração': [
            { nome: 'Gestão Empresarial', codigo: 'ADM001', professor_id: 2, turno: 'matutino', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Contabilidade Geral', codigo: 'ADM002', professor_id: 2, turno: 'matutino', dias_semana: ['Terça', 'Quinta'] },
            { nome: 'Marketing Digital', codigo: 'ADM003', professor_id: 3, turno: 'vespertino', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Economia Aplicada', codigo: 'ADM004', professor_id: 2, turno: 'vespertino', dias_semana: ['Terça', 'Quinta'] }
        ],
        'Ciência da Computação': [
            { nome: 'Algoritmos e Programação', codigo: 'CC001', professor_id: 2, turno: 'noturno', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Banco de Dados', codigo: 'CC002', professor_id: 2, turno: 'noturno', dias_semana: ['Terça', 'Quinta'] },
            { nome: 'Estrutura de Dados', codigo: 'CC003', professor_id: 3, turno: 'noturno', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Redes de Computadores', codigo: 'CC004', professor_id: 2, turno: 'noturno', dias_semana: ['Terça', 'Quinta'] }
        ],
        'Direito': [
            { nome: 'Direito Civil I', codigo: 'DIR001', professor_id: 2, turno: 'matutino', dias_semana: ['Segunda', 'Quarta', 'Sexta'] },
            { nome: 'Direito Constitucional', codigo: 'DIR002', professor_id: 3, turno: 'matutino', dias_semana: ['Terça', 'Quinta'] },
            { nome: 'Direito Penal', codigo: 'DIR003', professor_id: 3, turno: 'vespertino', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Direito Trabalhista', codigo: 'DIR004', professor_id: 2, turno: 'vespertino', dias_semana: ['Terça', 'Quinta'] }
        ],
        'Enfermagem': [
            { nome: 'Anatomia Humana', codigo: 'ENF001', professor_id: 3, turno: 'matutino', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Farmacologia', codigo: 'ENF002', professor_id: 2, turno: 'matutino', dias_semana: ['Terça', 'Quinta'] },
            { nome: 'Enfermagem Clínica', codigo: 'ENF003', professor_id: 3, turno: 'vespertino', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Saúde Coletiva', codigo: 'ENF004', professor_id: 2, turno: 'vespertino', dias_semana: ['Terça', 'Quinta'] }
        ],
        'Engenharia Civil': [
            { nome: 'Cálculo I', codigo: 'ENG001', professor_id: 2, turno: 'matutino', dias_semana: ['Segunda', 'Quarta', 'Sexta'] },
            { nome: 'Mecânica dos Solos', codigo: 'ENG002', professor_id: 2, turno: 'matutino', dias_semana: ['Terça', 'Quinta'] },
            { nome: 'Resistência dos Materias', codigo: 'ENG003', professor_id: 3, turno: 'vespertino', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Topografia', codigo: 'ENG004', professor_id: 2, turno: 'vespertino', dias_semana: ['Terça', 'Quinta'] }
        ],
        'Pedagogia': [
            { nome: 'Didática Geral', codigo: 'PED001', professor_id: 3, turno: 'vespertino', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Psicologia da Educação', codigo: 'PED002', professor_id: 2, turno: 'vespertino', dias_semana: ['Terça', 'Quinta'] },
            { nome: 'Filosofia da Educação', codigo: 'PED003', professor_id: 2, turno: 'vespertino', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Educação Inclusiva', codigo: 'PED004', professor_id: 3, turno: 'vespertino', dias_semana: ['Terça', 'Quinta'] }
        ],
        'Psicologia': [
            { nome: 'Psicologia Geral', codigo: 'PSI001', professor_id: 2, turno: 'noturno', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Psicologia do Desenvolvimento', codigo: 'PSI002', professor_id: 2, turno: 'noturno', dias_semana: ['Terça', 'Quinta'] },
            { nome: 'Psicopatologia', codigo: 'PSI003', professor_id: 3, turno: 'noturno', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Teorias da Personalidade', codigo: 'PSI004', professor_id: 2, turno: 'noturno', dias_semana: ['Terça', 'Quinta'] }
        ],
        'Sistemas de Informação': [
            { nome: 'Programação Web', codigo: 'SI001', professor_id: 2, turno: 'noturno', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Engenharia de Software', codigo: 'SI002', professor_id: 3, turno: 'noturno', dias_semana: ['Terça', 'Quinta'] },
            { nome: 'Sistemas Operacionais', codigo: 'SI003', professor_id: 3, turno: 'noturno', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Gestão de TI', codigo: 'SI004', professor_id: 2, turno: 'noturno', dias_semana: ['Terça', 'Quinta'] }
        ],
        'Medicina': [
            { nome: 'Anatomia Humana', codigo: 'MED001', professor_id: 3, turno: 'integral', dias_semana: ['Segunda', 'Quarta', 'Sexta'] },
            { nome: 'Bioquímica Médica', codigo: 'MED002', professor_id: 2, turno: 'integral', dias_semana: ['Terça', 'Quinta'] },
            { nome: 'Fisiologia Humana', codigo: 'MED003', professor_id: 3, turno: 'integral', dias_semana: ['Segunda', 'Quarta'] },
            { nome: 'Histologia', codigo: 'MED004', professor_id: 2, turno: 'integral', dias_semana: ['Terça', 'Quinta'] }
        ]
    };
    
    return disciplinasBase[cursoNome] || disciplinasBase['Administração'];
}

// FUNÇÃO PARA CRIAR TURMA FICTÍCIA
function criarTurmaFicticia(alunoId, cursoNome, callback) {
    const periodoLetivo = '2024.1';
    const codigoTurma = `TURMA-${cursoNome.substring(0, 3).toUpperCase()}-${periodoLetivo}`;
    
    db.serialize(() => {
        // Buscar ID do curso
        db.get('SELECT id FROM cursos WHERE nome = ?', [cursoNome], (err, cursoRow) => {
            if (err || !cursoRow) {
                console.error('Erro ao buscar curso:', err);
                return callback(null);
            }
            
            const cursoId = cursoRow.id;
            
            // Criar turma
            db.run(`INSERT INTO turmas (codigo, curso_id, periodo_letivo) 
                    VALUES (?, ?, ?)`,
                    [codigoTurma, cursoId, periodoLetivo],
                    function(err) {
                        if (err) {
                            console.error('Erro ao criar turma:', err);
                            return callback(null);
                        }
                        
                        const turmaId = this.lastID;
                        
                        // Matricular aluno na turma
                        db.run(`INSERT INTO matriculas (aluno_id, turma_id) 
                                VALUES (?, ?)`, [alunoId, turmaId]);
                        
                        // Buscar disciplinas do curso
                        const disciplinas = getDisciplinasPorCurso(cursoNome);
                        
                        // DEBUG
                        console.log(`🎯 [ALUNO] Buscando disciplinas para: ${cursoNome}`);
                        console.log(`📚 [ALUNO] Disciplinas encontradas: ${disciplinas ? disciplinas.length : 0}`);
                        
                        // Adicionar disciplinas à turma
                        let disciplinasProcessadas = 0;
                        disciplinas.forEach(disciplina => {
                            db.get('SELECT id FROM disciplinas WHERE nome = ? AND codigo = ?', 
                                   [disciplina.nome, disciplina.codigo], (err, discRow) => {
                                if (!err && discRow) {
                                    const dataInicio = new Date('2024-02-01');
                                    const dataFim = new Date('2024-06-30');
                                    
                                    db.run(`INSERT INTO turma_disciplinas (turma_id, disciplina_id, professor_id, data_inicio, data_fim, turno, dias_semana) 
                                            VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                            [turmaId, discRow.id, disciplina.professor_id, 
                                             dataInicio.toISOString().split('T')[0],
                                             dataFim.toISOString().split('T')[0],
                                             disciplina.turno,
                                             JSON.stringify(disciplina.dias_semana)],
                                            function(err) {
                                                if (err) {
                                                    console.error('Erro ao adicionar disciplina:', err);
                                                }
                                                
                                                // Gerar grade horária
                                                gerarGradeFicticia(turmaId, discRow.id, cursoId, periodoLetivo, disciplina);
                                                
                                                disciplinasProcessadas++;
                                                if (disciplinasProcessadas === disciplinas.length) {
                                                    callback(turmaId);
                                                }
                                            });
                                } else {
                                    disciplinasProcessadas++;
                                    if (disciplinasProcessadas === disciplinas.length) {
                                        callback(turmaId);
                                    }
                                }
                            });
                        });
                    });
        });
    });
}

// Sistema de sessão simples
const sessions = {};

// Middleware de autenticação
function autenticar(req, res, next) {
    const { sessionid } = req.headers;
    if (sessionid && sessions[sessionid]) {
        req.usuario = sessions[sessionid];
        next();
    } else {
        res.status(401).json({ erro: 'Não autenticado' });
    }
}

// ROTAS DE AUTENTICAÇÃO
app.post('/api/login', (req, res) => {
    const { email, senha } = req.body;
    
    db.get('SELECT * FROM usuarios WHERE email = ?', [email], (err, usuario) => {
        if (err || !usuario) {
            return res.status(401).json({ erro: 'Credenciais inválidas' });
        }

        if (bcrypt.compareSync(senha, usuario.senha)) {
            const sessionId = Math.random().toString(36).substring(2);
            sessions[sessionId] = usuario;
            
            // Se for professor, garantir que tem grade
            if (usuario.tipo === 'professor') {
                garantirGradeProfessor(usuario.id, usuario.curso);
            }
            
            res.json({
                success: true,
                sessionId: sessionId,
                usuario: {
                    id: usuario.id,
                    email: usuario.email,
                    tipo: usuario.tipo,
                    nome: usuario.nome
                }
            });
        } else {
            res.status(401).json({ erro: 'Credenciais inválidas' });
        }
    });
});

app.post('/api/logout', (req, res) => {
    const { sessionId } = req.body;
    delete sessions[sessionId];
    res.json({ success: true });
});

// ROTA DE CADASTRO DE ALUNO COM PAGAMENTO E TURMA AUTOMÁTICA
app.post('/api/aluno/cadastro', (req, res) => {
    const { email, senha, nome, cpf, telefone, curso, turno, metodo_pagamento } = req.body;
    
    // Verificar se email já existe
    db.get('SELECT id FROM usuarios WHERE email = ?', [email], (err, row) => {
        if (err) {
            return res.status(500).json({ erro: 'Erro no servidor' });
        }
        
        if (row) {
            return res.status(400).json({ erro: 'E-mail já cadastrado' });
        }

        const senhaHash = bcrypt.hashSync(senha, 10);
        
        db.serialize(() => {
            // Inserir usuário
            db.run(`INSERT INTO usuarios (email, senha, tipo, nome, cpf, telefone, curso, turno) 
                    VALUES (?, ?, 'aluno', ?, ?, ?, ?, ?)`,
                    [email, senhaHash, nome, cpf, telefone, curso, turno],
                    function(err) {
                        if (err) {
                            return res.status(500).json({ erro: 'Erro ao cadastrar aluno' });
                        }
                        
                        const alunoId = this.lastID;
                        
                        // Buscar valor do curso
                        db.get('SELECT mensalidade FROM cursos WHERE nome = ?', [curso], (err, cursoRow) => {
                            if (err || !cursoRow) {
                                return res.status(500).json({ erro: 'Erro ao buscar valor do curso' });
                            }
                            
                            const valorMatricula = cursoRow.mensalidade;
                            const codigoTransacao = 'PAG' + Date.now() + Math.random().toString(36).substr(2, 5).toUpperCase();
                            
                            // Criar pagamento da matrícula
                            db.run(`INSERT INTO pagamentos (aluno_id, valor, tipo, metodo, status, codigo_transacao) 
                                    VALUES (?, ?, 'matricula', ?, 'pago', ?)`,
                                    [alunoId, valorMatricula, metodo_pagamento, codigoTransacao],
                                    function(err) {
                                        if (err) {
                                            console.error('Erro ao criar pagamento:', err);
                                        }
                                        
                                        // Criar mensalidades futuras (11 parcelas)
                                        for (let i = 1; i <= 11; i++) {
                                            const dataVencimento = new Date();
                                            dataVencimento.setMonth(dataVencimento.getMonth() + i);
                                            
                                            db.run(`INSERT INTO mensalidades (aluno_id, numero_parcela, valor, data_vencimento) 
                                                    VALUES (?, ?, ?, ?)`,
                                                    [alunoId, i, valorMatricula, dataVencimento.toISOString().split('T')[0]]);
                                        }
                                        
                                        // CRIAR TURMA FICTÍCIA PARA O ALUNO
                                        criarTurmaFicticia(alunoId, curso, (turmaId) => {
                                            res.json({ 
                                                success: true, 
                                                message: 'Aluno cadastrado com sucesso!',
                                                alunoId: alunoId,
                                                turmaId: turmaId,
                                                pagamento: {
                                                    valor: valorMatricula,
                                                    metodo: metodo_pagamento,
                                                    codigo: codigoTransacao,
                                                    status: 'pago'
                                                }
                                            });
                                        });
                                    });
                        });
                    });
        });
    });
});

// NOVA ROTA: GRADE CURRICULAR DO ALUNO
app.get('/api/aluno/:id/grade-curricular', (req, res) => {
    const { id } = req.params;
    
    // Buscar dados do aluno
    db.get('SELECT curso FROM usuarios WHERE id = ?', [id], (err, aluno) => {
        if (err || !aluno) {
            return res.status(404).json({ erro: 'Aluno não encontrado' });
        }
        
        const cursoAluno = aluno.curso;
        
        // Buscar disciplinas do curso do aluno
        const disciplinas = getDisciplinasPorCurso(cursoAluno);
        
        if (!disciplinas || disciplinas.length === 0) {
            return res.status(404).json({ erro: 'Nenhuma disciplina encontrada para este curso' });
        }
        
        // Buscar turma do aluno
        db.get(`SELECT t.*, c.nome as curso_nome 
                FROM matriculas m 
                JOIN turmas t ON m.turma_id = t.id 
                JOIN cursos c ON t.curso_id = c.id 
                WHERE m.aluno_id = ?`, [id], (err, turma) => {
            if (err) {
                console.error('Erro ao buscar turma:', err);
            }
            
            // Buscar professores para cada disciplina
            const disciplinasComProfessores = disciplinas.map(disciplina => {
                return {
                    nome: disciplina.nome,
                    codigo: disciplina.codigo,
                    turno: disciplina.turno,
                    dias_semana: disciplina.dias_semana,
                    professor_id: disciplina.professor_id,
                    horario: disciplina.turno === 'matutino' ? '07:00-11:00' : 
                             disciplina.turno === 'vespertino' ? '13:00-17:00' : 
                             disciplina.turno === 'noturno' ? '19:00-22:00' : 'A definir'
                };
            });
            
            res.json({
                curso: cursoAluno,
                turma: turma || { codigo: 'TURMA-' + cursoAluno.substring(0, 3).toUpperCase() + '-2024.1', periodo_letivo: '2024.1' },
                disciplinas: disciplinasComProfessores,
                total_disciplinas: disciplinas.length
            });
        });
    });
});

// ROTAS PARA PAGAMENTOS
app.get('/api/aluno/:id/pagamentos', (req, res) => {
    const { id } = req.params;
    
    const sql = `
        SELECT * FROM pagamentos 
        WHERE aluno_id = ? 
        ORDER BY created_at DESC
    `;
    
    db.all(sql, [id], (err, pagamentos) => {
        if (err) {
            return res.status(500).json({ erro: err.message });
        }
        res.json(pagamentos);
    });
});

app.get('/api/aluno/:id/mensalidades', (req, res) => {
    const { id } = req.params;
    
    const sql = `
        SELECT m.*, p.status as status_pagamento
        FROM mensalidades m
        LEFT JOIN pagamentos p ON m.pagamento_id = p.id
        WHERE m.aluno_id = ?
        ORDER BY m.numero_parcela
    `;
    
    db.all(sql, [id], (err, mensalidades) => {
        if (err) {
            return res.status(500).json({ erro: err.message });
        }
        res.json(mensalidades);
    });
});

app.post('/api/aluno/:id/pagar-mensalidade', (req, res) => {
    const { id } = req.params;
    const { numero_parcela, metodo_pagamento } = req.body;
    
    db.serialize(() => {
        // Buscar mensalidade
        db.get(`SELECT * FROM mensalidades WHERE aluno_id = ? AND numero_parcela = ?`, 
               [id, numero_parcela], (err, mensalidade) => {
            if (err || !mensalidade) {
                return res.status(400).json({ erro: 'Mensalidade não encontrada' });
            }
            
            if (mensalidade.status === 'paga') {
                return res.status(400).json({ erro: 'Mensalidade já está paga' });
            }
            
            const codigoTransacao = 'MENS' + Date.now() + Math.random().toString(36).substr(2, 5).toUpperCase();
            
            // Criar pagamento
            db.run(`INSERT INTO pagamentos (aluno_id, valor, tipo, metodo, status, codigo_transacao) 
                    VALUES (?, ?, 'mensalidade', ?, 'pago', ?)`,
                    [id, mensalidade.valor, metodo_pagamento, codigoTransacao],
                    function(err) {
                        if (err) {
                            return res.status(500).json({ erro: 'Erro ao processar pagamento' });
                        }
                        
                        const pagamentoId = this.lastID;
                        
                        // Atualizar mensalidade
                        db.run(`UPDATE mensalidades SET status = 'paga', pagamento_id = ? 
                                WHERE id = ?`, [pagamentoId, mensalidade.id],
                                function(err) {
                                    if (err) {
                                        return res.status(500).json({ erro: 'Erro ao atualizar mensalidade' });
                                    }
                                    
                                    res.json({
                                        success: true,
                                        message: 'Pagamento realizado com sucesso!',
                                        pagamento: {
                                            id: pagamentoId,
                                            valor: mensalidade.valor,
                                            metodo: metodo_pagamento,
                                            codigo: codigoTransacao,
                                            status: 'pago'
                                        }
                                    });
                                });
                    });
        });
    });
});

// ROTA PARA GRADE COM FILTROS AVANÇADOS
app.get('/api/admin/grade-filtrada', (req, res) => {
    const { curso, periodo, professor, dia } = req.query;
    
    let sql = `
        SELECT g.*, t.codigo as turma_codigo, d.nome as disciplina_nome, 
               c.nome as curso_nome, u.nome as professor_nome
        FROM grade_horaria g
        LEFT JOIN turmas t ON g.turma_id = t.id
        LEFT JOIN disciplinas d ON g.disciplina_id = d.id
        LEFT JOIN cursos c ON g.curso_id = c.id
        LEFT JOIN usuarios u ON g.professor_id = u.id
        WHERE 1=1
    `;
    
    let params = [];
    
    if (curso && curso !== '') {
        sql += ' AND c.id = ?';
        params.push(curso);
    }
    
    if (periodo && periodo !== '') {
        sql += ' AND g.periodo_letivo = ?';
        params.push(periodo);
    }
    
    if (professor && professor !== '') {
        sql += ' AND u.nome LIKE ?';
        params.push(`%${professor}%`);
    }
    
    if (dia && dia !== '') {
        sql += ' AND g.dia_semana = ?';
        params.push(dia);
    }
    
    sql += ' ORDER BY g.data_aula, g.horario_inicio';
    
    db.all(sql, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// ROTAS DO ADMIN - USUÁRIOS
app.get('/api/admin/usuarios', (req, res) => {
    const { tipo } = req.query;
    let sql = 'SELECT id, email, tipo, nome, cpf, telefone, curso, situacao FROM usuarios WHERE tipo != "aluno"';
    let params = [];

    if (tipo) {
        sql += ' AND tipo = ?';
        params.push(tipo);
    }

    db.all(sql, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

app.post('/api/admin/usuarios', (req, res) => {
    const { email, senha, tipo, nome, cpf, telefone, curso } = req.body;
    const senhaHash = bcrypt.hashSync(senha, 10);

    db.run(`INSERT INTO usuarios (email, senha, tipo, nome, cpf, telefone, curso) 
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [email, senhaHash, tipo, nome, cpf, telefone, curso],
            function(err) {
                if (err) {
                    res.status(500).json({ erro: err.message });
                    return;
                }
                res.json({ id: this.lastID, success: true });
            });
});

app.put('/api/admin/usuarios/:id', (req, res) => {
    const { id } = req.params;
    const { email, nome, cpf, telefone, curso, situacao } = req.body;
    
    db.run(`UPDATE usuarios SET email = ?, nome = ?, cpf = ?, telefone = ?, curso = ?, situacao = ? WHERE id = ?`,
            [email, nome, cpf, telefone, curso, situacao, id],
            function(err) {
                if (err) {
                    res.status(500).json({ erro: err.message });
                    return;
                }
                res.json({ success: true, message: 'Usuário atualizado com sucesso!' });
            });
});

app.delete('/api/admin/usuarios/:id', (req, res) => {
    const { id } = req.params;
    
    db.run('DELETE FROM usuarios WHERE id = ? AND tipo != "admin"', [id], function(err) {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (this.changes === 0) {
            res.status(400).json({ erro: 'Não é possível excluir administradores ou usuário não encontrado' });
            return;
        }
        res.json({ success: true, message: 'Usuário excluído com sucesso!' });
    });
});

// ROTAS DO ADMIN - DISCIPLINAS (ATUALIZADAS - SEM CURSO)
app.get('/api/admin/disciplinas', (req, res) => {
    const sql = `
        SELECT d.*, u.nome as professor_nome 
        FROM disciplinas d
        LEFT JOIN usuarios u ON d.professor_id = u.id
        ORDER BY d.nome
    `;
    
    db.all(sql, [], (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

app.post('/api/admin/disciplinas', (req, res) => {
    const { nome, codigo, professor_id } = req.body;

    db.run(`INSERT INTO disciplinas (nome, codigo, professor_id) 
            VALUES (?, ?, ?)`,
            [nome, codigo, professor_id],
            function(err) {
                if (err) {
                    res.status(500).json({ erro: err.message });
                    return;
                }
                res.json({ id: this.lastID, success: true });
            });
});

app.put('/api/admin/disciplinas/:id', (req, res) => {
    const { id } = req.params;
    const { nome, codigo, professor_id, situacao } = req.body;
    
    db.run(`UPDATE disciplinas SET nome = ?, codigo = ?, professor_id = ?, situacao = ? WHERE id = ?`,
            [nome, codigo, professor_id, situacao, id],
            function(err) {
                if (err) {
                    res.status(500).json({ erro: err.message });
                    return;
                }
                res.json({ success: true, message: 'Disciplina atualizada com sucesso!' });
            });
});

app.delete('/api/admin/disciplinas/:id', (req, res) => {
    const { id } = req.params;
    
    db.run('DELETE FROM disciplinas WHERE id = ?', [id], function(err) {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (this.changes === 0) {
            res.status(400).json({ erro: 'Disciplina não encontrada' });
            return;
        }
        res.json({ success: true, message: 'Disciplina excluída com sucesso!' });
    });
});

// ROTAS DO ADMIN - TURMAS (SISTEMA ATUALIZADO)
app.get('/api/admin/turmas', (req, res) => {
    const sql = `
        SELECT t.*, c.nome as curso_nome,
               (SELECT COUNT(*) FROM turma_disciplinas td WHERE td.turma_id = t.id) as total_disciplinas,
               (SELECT COUNT(*) FROM matriculas m WHERE m.turma_id = t.id) as total_alunos
        FROM turmas t
        LEFT JOIN cursos c ON t.curso_id = c.id
        ORDER BY t.codigo, t.curso_id
    `;
    
    db.all(sql, [], (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

app.get('/api/admin/turmas/:id/detalhes-grade', (req, res) => {
    const { id } = req.params;
    
    const sql = `
        SELECT 
            t.codigo as turma_codigo,
            c.nome as curso_nome,
            t.periodo_letivo,
            d.nome as disciplina_nome,
            d.codigo as disciplina_codigo,
            u.nome as professor_nome,
            td.data_inicio,
            td.data_fim,
            td.turno,
            td.dias_semana,
            CASE 
                WHEN td.turno = 'matutino' THEN '07:00-11:00'
                WHEN td.turno = 'vespertino' THEN '13:00-17:00'
                WHEN td.turno = 'noturno' THEN '19:00-22:00'
            END as horario
        FROM turmas t
        LEFT JOIN cursos c ON t.curso_id = c.id
        LEFT JOIN turma_disciplinas td ON t.id = td.turma_id
        LEFT JOIN disciplinas d ON td.disciplina_id = d.id
        LEFT JOIN usuarios u ON td.professor_id = u.id
        WHERE t.id = ?
        ORDER BY d.nome
    `;
    
    db.all(sql, [id], (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

app.post('/api/admin/turmas', (req, res) => {
    const { codigo, curso_id, periodo_letivo, disciplinas } = req.body;

    if (!codigo || !curso_id || !periodo_letivo || !disciplinas || disciplinas.length === 0) {
        return res.status(400).json({ erro: 'Todos os campos são obrigatórios' });
    }

    db.get('SELECT id FROM turmas WHERE codigo = ? AND curso_id = ?', [codigo, curso_id], (err, row) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        
        if (row) {
            res.status(400).json({ erro: 'Já existe uma turma com este código no mesmo curso' });
            return;
        }

        db.serialize(() => {
            db.run(`INSERT INTO turmas (codigo, curso_id, periodo_letivo) 
                    VALUES (?, ?, ?)`,
                    [codigo, curso_id, periodo_letivo],
                    function(err) {
                        if (err) {
                            res.status(500).json({ erro: err.message });
                            return;
                        }
                        
                        const turmaId = this.lastID;
                        let disciplinasProcessadas = 0;
                        let erros = [];

                        disciplinas.forEach(disciplina => {
                            db.run(`INSERT INTO turma_disciplinas (turma_id, disciplina_id, professor_id, data_inicio, data_fim, turno, dias_semana) 
                                    VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                    [turmaId, disciplina.id, disciplina.professor_id, disciplina.data_inicio, disciplina.data_fim, disciplina.turno, JSON.stringify(disciplina.dias_semana)],
                                    function(err) {
                                        if (err) {
                                            erros.push(`Erro na disciplina ${disciplina.id}: ${err.message}`);
                                        }
                                        disciplinasProcessadas++;
                                        finalizarSeCompleto();
                                    });
                        });

                        function finalizarSeCompleto() {
                            if (disciplinasProcessadas === disciplinas.length) {
                                if (erros.length > 0) {
                                    res.status(500).json({ 
                                        erro: 'Algumas disciplinas não puderam ser processadas', 
                                        detalhes: erros 
                                    });
                                } else {
                                    gerarGradeAutomatica(turmaId);
                                    res.json({ 
                                        id: turmaId, 
                                        success: true, 
                                        message: 'Turma criada com sucesso!' 
                                    });
                                }
                            }
                        }
                    });
        });
    });
});

function gerarGradeAutomatica(turmaId) {
    const sql = `
        INSERT INTO grade_horaria (turma_id, disciplina_id, curso_id, periodo_letivo, dia_semana, data_aula, horario_inicio, horario_fim, sala, professor_id)
        SELECT 
            td.turma_id,
            td.disciplina_id,
            t.curso_id,
            t.periodo_letivo,
            json_each.value as dia_semana,
            date(td.data_inicio, '+' || (CASE json_each.value 
                WHEN 'Segunda' THEN 0
                WHEN 'Terça' THEN 1
                WHEN 'Quarta' THEN 2
                WHEN 'Quinta' THEN 3
                WHEN 'Sexta' THEN 4
                WHEN 'Sábado' THEN 5
                ELSE 0 END) || ' days') as data_aula,
            CASE td.turno 
                WHEN 'matutino' THEN '07:00'
                WHEN 'vespertino' THEN '13:00'
                WHEN 'noturno' THEN '19:00'
            END as horario_inicio,
            CASE td.turno 
                WHEN 'matutino' THEN '11:00'
                WHEN 'vespertino' THEN '17:00'
                WHEN 'noturno' THEN '22:00'
            END as horario_fim,
            'A definir' as sala,
            td.professor_id
        FROM turma_disciplinas td
        JOIN turmas t ON td.turma_id = t.id
        JOIN json_each(td.dias_semana)
        WHERE td.turma_id = ?
    `;
    
    db.run(sql, [turmaId], (err) => {
        if (err) {
            console.error('Erro ao gerar grade automática:', err);
        }
    });
}

app.put('/api/admin/turmas/:id', (req, res) => {
    const { id } = req.params;
    const { codigo, curso_id, periodo_letivo, situacao } = req.body;
    
    db.get('SELECT id FROM turmas WHERE codigo = ? AND curso_id = ? AND id != ?', [codigo, curso_id, id], (err, row) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        
        if (row) {
            res.status(400).json({ erro: 'Já existe uma turma com este código no mesmo curso' });
            return;
        }

        db.run(`UPDATE turmas SET codigo = ?, curso_id = ?, periodo_letivo = ?, situacao = ? WHERE id = ?`,
                [codigo, curso_id, periodo_letivo, situacao, id],
                function(err) {
                    if (err) {
                        res.status(500).json({ erro: err.message });
                        return;
                    }
                    
                    res.json({ success: true, message: 'Turma atualizada com sucesso!' });
                });
    });
});

app.delete('/api/admin/turmas/:id', (req, res) => {
    const { id } = req.params;
    
    db.serialize(() => {
        db.run('DELETE FROM grade_horaria WHERE turma_id = ?', [id]);
        db.run('DELETE FROM turma_disciplinas WHERE turma_id = ?', [id]);
        db.run('DELETE FROM turmas WHERE id = ?', [id], function(err) {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }
            if (this.changes === 0) {
                res.status(400).json({ erro: 'Turma não encontrada' });
                return;
            }
            res.json({ success: true, message: 'Turma excluída com sucesso!' });
        });
    });
});

// NOVA ROTA: Obter todas as disciplinas disponíveis (SEM FILTRO POR CURSO)
app.get('/api/disciplinas', (req, res) => {
    const sql = `
        SELECT d.*, u.nome as professor_nome
        FROM disciplinas d
        LEFT JOIN usuarios u ON d.professor_id = u.id
        WHERE d.situacao = 'ativa'
        ORDER BY d.nome
    `;
    
    db.all(sql, [], (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// ROTAS DO ADMIN - GRADE HORÁRIA
app.get('/api/admin/grade', (req, res) => {
    const { turma, curso, professor, periodo, dia } = req.query;
    
    let sql = `
        SELECT g.*, t.codigo as turma_codigo, d.nome as disciplina_nome, 
               c.nome as curso_nome, u.nome as professor_nome
        FROM grade_horaria g
        LEFT JOIN turmas t ON g.turma_id = t.id
        LEFT JOIN disciplinas d ON g.disciplina_id = d.id
        LEFT JOIN cursos c ON g.curso_id = c.id
        LEFT JOIN usuarios u ON g.professor_id = u.id
        WHERE 1=1
    `;
    
    let params = [];
    
    if (turma) {
        sql += ' AND t.codigo LIKE ?';
        params.push(`%${turma}%`);
    }
    
    if (curso) {
        sql += ' AND c.id = ?';
        params.push(curso);
    }
    
    if (professor) {
        sql += ' AND u.nome LIKE ?';
        params.push(`%${professor}%`);
    }
    
    if (periodo) {
        sql += ' AND g.periodo_letivo = ?';
        params.push(periodo);
    }
    
    if (dia) {
        sql += ' AND g.dia_semana = ?';
        params.push(dia);
    }
    
    sql += ' ORDER BY g.data_aula, g.horario_inicio';
    
    db.all(sql, params, (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// RELATÓRIOS DETALHADOS E ORGANIZADOS
app.get('/api/admin/relatorios/turmas-completo-pdf', (req, res) => {
    const doc = new PDFDocument();
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=relatorio-turmas-completo.pdf');
    
    doc.pipe(res);
    
    doc.fontSize(20).text('RELATÓRIO COMPLETO DE TURMAS - IES ACADEMY', 50, 50);
    doc.fontSize(12).text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, 50, 80);
    
    const sql = `
        SELECT t.*, c.nome as curso_nome,
               (SELECT COUNT(*) FROM turma_disciplinas td WHERE td.turma_id = t.id) as total_disciplinas,
               (SELECT COUNT(*) FROM matriculas m WHERE m.turma_id = t.id) as total_alunos
        FROM turmas t
        LEFT JOIN cursos c ON t.curso_id = c.id
        ORDER BY c.nome, t.codigo
    `;
    
    db.all(sql, [], (err, turmas) => {
        if (err) {
            doc.text('Erro ao gerar relatório: ' + err.message, 50, 120);
            doc.end();
            return;
        }
        
        let yPosition = 120;
        
        turmas.forEach((turma, index) => {
            if (yPosition > 700) {
                doc.addPage();
                yPosition = 50;
            }
            
            doc.fontSize(16).text(`${turma.codigo} - ${turma.curso_nome}`, 50, yPosition);
            doc.fontSize(12).text(`Período Letivo: ${turma.periodo_letivo} | Disciplinas: ${turma.total_disciplinas} | Alunos: ${turma.total_alunos}`, 50, yPosition + 20);
            doc.text(`Situação: ${turma.situacao} | Criada em: ${new Date(turma.created_at).toLocaleDateString('pt-BR')}`, 50, yPosition + 35);
            
            yPosition += 60;
            
            const sqlDisciplinas = `
                SELECT d.nome, d.codigo, u.nome as professor, td.data_inicio, td.data_fim, td.turno, td.dias_semana
                FROM turma_disciplinas td
                JOIN disciplinas d ON td.disciplina_id = d.id
                LEFT JOIN usuarios u ON td.professor_id = u.id
                WHERE td.turma_id = ?
            `;
            
            db.all(sqlDisciplinas, [turma.id], (err, disciplinas) => {
                if (!err && disciplinas.length > 0) {
                    disciplinas.forEach((disciplina, discIndex) => {
                        if (yPosition > 650) {
                            doc.addPage();
                            yPosition = 50;
                        }
                        
                        doc.fontSize(12).text(`📚 ${disciplina.nome} (${disciplina.codigo})`, 70, yPosition);
                        doc.fontSize(10).text(`   Professor: ${disciplina.professor || 'Não atribuído'}`, 70, yPosition + 15);
                        doc.text(`   Período: ${new Date(disciplina.data_inicio).toLocaleDateString('pt-BR')} a ${new Date(disciplina.data_fim).toLocaleDateString('pt-BR')}`, 70, yPosition + 30);
                        doc.text(`   Turno: ${disciplina.turno} | Dias: ${JSON.parse(disciplina.dias_semana).join(', ')}`, 70, yPosition + 45);
                        
                        yPosition += 70;
                    });
                }
                
                yPosition += 20;
            });
        });
        
        doc.end();
    });
});

app.get('/api/admin/relatorios/disciplinas-cursos-pdf', (req, res) => {
    const doc = new PDFDocument();
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=relatorio-disciplinas-cursos.pdf');
    
    doc.pipe(res);
    
    doc.fontSize(20).text('RELATÓRIO DE DISCIPLINAS POR CURSO - IES ACADEMY', 50, 50);
    doc.fontSize(12).text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`, 50, 80);
    
    const sql = `
        SELECT 
            c.nome as curso_nome,
            d.nome as disciplina_nome,
            d.codigo as disciplina_codigo,
            u.nome as professor_nome,
            COUNT(DISTINCT td.turma_id) as total_turmas
        FROM cursos c
        CROSS JOIN disciplinas d
        LEFT JOIN turma_disciplinas td ON d.id = td.disciplina_id 
            AND td.turma_id IN (SELECT id FROM turmas WHERE curso_id = c.id)
        LEFT JOIN usuarios u ON d.professor_id = u.id
        GROUP BY c.id, d.id
        ORDER BY c.nome, d.nome
    `;
    
    db.all(sql, [], (err, dados) => {
        if (err) {
            doc.text('Erro ao gerar relatório: ' + err.message, 50, 120);
            doc.end();
            return;
        }
        
        let yPosition = 120;
        let cursoAtual = '';
        
        dados.forEach((item, index) => {
            if (yPosition > 700) {
                doc.addPage();
                yPosition = 50;
            }
            
            if (item.curso_nome !== cursoAtual) {
                cursoAtual = item.curso_nome;
                doc.fontSize(16).text(`🎓 ${cursoAtual}`, 50, yPosition);
                yPosition += 25;
            }
            
            doc.fontSize(12).text(`   📖 ${item.disciplina_nome} (${item.disciplina_codigo})`, 70, yPosition);
            doc.fontSize(10).text(`      Professor: ${item.professor_nome || 'Não atribuído'} | Turmas: ${item.total_turmas}`, 70, yPosition + 15);
            
            yPosition += 40;
        });
        
        doc.end();
    });
});

// DASHBOARD COM DADOS REAIS E FICTÍCIOS
app.get('/api/admin/dashboard/estatisticas', (req, res) => {
    const sql = `
        SELECT 
            (SELECT COUNT(*) FROM usuarios WHERE tipo = 'aluno' AND situacao = 'ativo') as alunos_ativos,
            (SELECT COUNT(*) FROM usuarios WHERE tipo = 'professor' AND situacao = 'ativo') as professores_ativos,
            (SELECT COUNT(*) FROM turmas WHERE situacao = 'ativa') as turmas_ativas,
            (SELECT COUNT(*) FROM disciplinas WHERE situacao = 'ativa') as disciplinas_ativas,
            (SELECT COUNT(*) FROM usuarios WHERE tipo = 'secretaria') as secretaria_count,
            (SELECT COUNT(*) FROM cursos) as total_cursos,
            (SELECT COUNT(*) FROM matriculas) as total_matriculas
    `;
    
    db.get(sql, [], (err, row) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        
        // Adicionar dados fictícios
        const estatisticasComFicticias = {
            ...row,
            alunos_ativos: (row.alunos_ativos || 0) + 1600, // Adiciona 1600 alunos fictícios
            alunos_ficticios: 1600,
            alunos_reais: row.alunos_ativos || 0
        };
        
        res.json(estatisticasComFicticias);
    });
});

// ROTA PARA DASHBOARD SECRETARIA
app.get('/api/secretaria/dashboard/estatisticas', (req, res) => {
    const sql = `
        SELECT 
            (SELECT COUNT(*) FROM usuarios WHERE tipo = 'aluno' AND situacao = 'ativo') as alunos_ativos,
            (SELECT COUNT(*) FROM matriculas) as total_matriculas
    `;
    
    db.get(sql, [], (err, row) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        
        // Dados fictícios para secretaria
        const estatisticasSecretaria = {
            alunos_matriculados: (row.alunos_ativos || 0) + 1600,
            matriculas_pendentes: 105,
            alunos_reais: row.alunos_ativos || 0
        };
        
        res.json(estatisticasSecretaria);
    });
});

// ROTA PARA PROFESSOR - TURMA COM ALUNOS FICTÍCIOS
app.get('/api/professor/turma-com-alunos/:professorId', (req, res) => {
    const { professorId } = req.params;
    
    const sql = `
        SELECT DISTINCT t.*, c.nome as curso_nome,
               (SELECT COUNT(*) FROM matriculas m WHERE m.turma_id = t.id) as total_alunos_reais
        FROM turmas t
        JOIN turma_disciplinas td ON t.id = td.turma_id
        JOIN cursos c ON t.curso_id = c.id
        WHERE td.professor_id = ?
        ORDER BY t.codigo
        LIMIT 1
    `;
    
    db.all(sql, [professorId], (err, turmas) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        
        if (turmas.length === 0) {
            // Se não tem turma real, criar uma fictícia
            const turmaFicticia = {
                id: 9999,
                codigo: 'TURMA-FICTICIA-2024.1',
                curso_id: 1,
                periodo_letivo: '2024.1',
                situacao: 'ativa',
                curso_nome: 'Sistema Acadêmico',
                total_alunos_reais: 0,
                total_alunos: 38
            };
            res.json([turmaFicticia]);
        } else {
            // Adicionar alunos fictícios à turma real
            const turmaComAlunosFicticios = turmas.map(turma => ({
                ...turma,
                total_alunos: (turma.total_alunos_reais || 0) + 38,
                alunos_ficticios: 38,
                alunos_reais: turma.total_alunos_reais || 0
            }));
            res.json(turmaComAlunosFicticios);
        }
    });
});

// ROTA PARA OBTER ALUNOS DA TURMA (REAIS + FICTÍCIOS)
app.get('/api/professor/turma/:turmaId/alunos', (req, res) => {
    const { turmaId } = req.params;
    
    // Buscar alunos reais
    const sqlReais = `
        SELECT u.id, u.nome, u.email, u.cpf, u.telefone, u.curso, m.data_matricula
        FROM matriculas m
        JOIN usuarios u ON m.aluno_id = u.id
        WHERE m.turma_id = ?
        ORDER BY u.nome
    `;
    
    db.all(sqlReais, [turmaId], (err, alunosReais) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        
        // Gerar alunos fictícios se necessário
        let alunosFicticios = [];
        if (alunosReais.length < 38) {
            alunosFicticios = gerarAlunosFicticios(38 - alunosReais.length);
        }
        
        const todosAlunos = [...alunosReais, ...alunosFicticios];
        
        res.json({
            alunos: todosAlunos,
            total: todosAlunos.length,
            reais: alunosReais.length,
            ficticios: alunosFicticios.length
        });
    });
});

// FUNÇÃO PARA GERAR ALUNOS FICTÍCIOS
function gerarAlunosFicticios(quantidade) {
    const nomes = [
        'Ana Silva', 'Carlos Oliveira', 'Mariana Santos', 'João Pereira', 'Juliana Costa',
        'Pedro Almeida', 'Camila Rodrigues', 'Lucas Fernandes', 'Amanda Souza', 'Rafael Lima',
        'Fernanda Barbosa', 'Diego Martins', 'Patrícia Rocha', 'Bruno Cardoso', 'Letícia Moreira',
        'Gabriel Dias', 'Isabela Castro', 'Marcos Ribeiro', 'Laura Carvalho', 'Thiago Nascimento',
        'Vanessa Lopes', 'Eduardo Correia', 'Tatiane Araújo', 'Felipe Teixeira', 'Simone Monteiro',
        'André Gomes', 'Cristina Duarte', 'Ricardo Moura', 'Daniela Freitas', 'Alexandre Brito',
        'Elaine Pinheiro', 'Roberto Machado', 'Mônica Neves', 'Sérgio Guimarães', 'Priscila Abreu',
        'Leandro Tavares', 'Renata Fonseca', 'Vinícius Peixoto'
    ];
    
    const alunos = [];
    
    for (let i = 0; i < quantidade && i < nomes.length; i++) {
        alunos.push({
            id: 10000 + i, // IDs fictícios
            nome: nomes[i],
            email: `aluno.ficticio${i + 1}@ies.edu`,
            cpf: `999.888.777-${i.toString().padStart(2, '0')}`,
            telefone: `(11) 9${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`,
            curso: 'Sistema Acadêmico',
            data_matricula: '2024-01-15',
            ficticio: true
        });
    }
    
    return alunos;
}

// ROTA PARA OBTER CURSOS
app.get('/api/cursos', (req, res) => {
    db.all('SELECT * FROM cursos ORDER BY nome', [], (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// SISTEMA DE MATRÍCULAS
app.get('/api/admin/alunos-disponiveis', (req, res) => {
    const sql = `
        SELECT id, nome, email, curso, situacao 
        FROM usuarios 
        WHERE tipo = 'aluno' AND situacao = 'ativo'
        ORDER BY nome
    `;
    
    db.all(sql, [], (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

app.post('/api/admin/matriculas', (req, res) => {
    const { aluno_id, turma_id } = req.body;
    
    db.get('SELECT id FROM matriculas WHERE aluno_id = ? AND turma_id = ?', [aluno_id, turma_id], (err, row) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        
        if (row) {
            res.status(400).json({ erro: 'Aluno já está matriculado nesta turma' });
            return;
        }
        
        db.run('INSERT INTO matriculas (aluno_id, turma_id) VALUES (?, ?)', [aluno_id, turma_id], function(err) {
            if (err) {
                res.status(500).json({ erro: err.message });
                return;
            }
            res.json({ success: true, message: 'Aluno matriculado com sucesso!' });
        });
    });
});

app.get('/api/admin/turmas/:id/matriculas', (req, res) => {
    const { id } = req.params;
    
    const sql = `
        SELECT m.id, u.nome, u.email, u.cpf, u.telefone, m.data_matricula
        FROM matriculas m
        JOIN usuarios u ON m.aluno_id = u.id
        WHERE m.turma_id = ?
        ORDER BY u.nome
    `;
    
    db.all(sql, [id], (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

app.delete('/api/admin/matriculas/:id', (req, res) => {
    const { id } = req.params;
    
    db.run('DELETE FROM matriculas WHERE id = ?', [id], function(err) {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        if (this.changes === 0) {
            res.status(400).json({ erro: 'Matrícula não encontrada' });
            return;
        }
        res.json({ success: true, message: 'Matrícula removida com sucesso!' });
    });
});

// ROTAS PARA PROFESSOR
app.get('/api/professor/turmas/:professorId', (req, res) => {
    const { professorId } = req.params;
    
    const sql = `
        SELECT DISTINCT t.*, c.nome as curso_nome
        FROM turmas t
        JOIN turma_disciplinas td ON t.id = td.turma_id
        JOIN cursos c ON t.curso_id = c.id
        WHERE td.professor_id = ?
        ORDER BY t.codigo
    `;
    
    db.all(sql, [professorId], (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// ROTAS PARA ALUNO
app.get('/api/aluno/:alunoId/turmas', (req, res) => {
    const { alunoId } = req.params;
    
    const sql = `
        SELECT t.*, c.nome as curso_nome
        FROM matriculas m
        JOIN turmas t ON m.turma_id = t.id
        JOIN cursos c ON t.curso_id = c.id
        WHERE m.aluno_id = ?
        ORDER BY t.codigo
    `;
    
    db.all(sql, [alunoId], (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// ROTA PARA GRADE DO ALUNO
app.get('/api/aluno/:alunoId/grade', (req, res) => {
    const { alunoId } = req.params;
    
    const sql = `
        SELECT g.*, d.nome as disciplina_nome, u.nome as professor_nome, t.codigo as turma_codigo
        FROM grade_horaria g
        JOIN matriculas m ON g.turma_id = m.turma_id
        JOIN disciplinas d ON g.disciplina_id = d.id
        LEFT JOIN usuarios u ON g.professor_id = u.id
        JOIN turmas t ON g.turma_id = t.id
        WHERE m.aluno_id = ?
        ORDER BY g.data_aula, g.horario_inicio
    `;
    
    db.all(sql, [alunoId], (err, rows) => {
        if (err) {
            res.status(500).json({ erro: err.message });
            return;
        }
        res.json(rows);
    });
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
    console.log(`📧 Admin: admin@ies.edu | Senha: 123456`);
    console.log(`👨‍🏫 Professores: prof.marcos@ies.edu, prof.mateus@ies.edu, prof.jonas@ies.edu | Senha: 123456`);
    console.log(`💳 Sistema de pagamentos integrado!`);
    console.log(`🎓 Login de alunos funcionando!`);
    console.log(`🏫 Sistema de turmas fictícias ativo!`);
});