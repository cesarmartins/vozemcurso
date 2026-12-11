// Tela do administrador: números da plataforma, professores, alunos independentes e
// mensalidades pagas ao Voz em Curso (marcadas à mão, por enquanto).

import {
  cadastrosPorMes,
  engajamento,
  haQuanto,
  montarPainel,
  reais,
  receitaPorMes,
  variacao,
  type Cobranca,
  type ContaAdmin,
  type DiaDeUso,
  type LinhaConta,
  type SituacaoConta,
} from '../admin/metricas';
import { carregarPainel, desmarcarCobranca, marcarCobranca } from '../admin/servidor';
import { mesDe, nomeMes, somarMeses } from '../pagamentos/mensalidade';

const TEXTO: Record<SituacaoConta, string> = { pago: 'Pago', 'em-teste': 'Em teste', pendente: 'Pendente', 'sem-alunos': 'Sem alunos' };
const COR: Record<SituacaoConta, string> = { pago: 'ok', 'em-teste': '', pendente: 'warn', 'sem-alunos': '' };

function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Elemento #${id} não encontrado`);
  return e as T;
}
function criar<T extends keyof HTMLElementTagNameMap>(tag: T, classe?: string, texto?: string): HTMLElementTagNameMap[T] {
  const no = document.createElement(tag);
  if (classe) no.className = classe;
  if (texto !== undefined) no.textContent = texto;
  return no;
}
const dataCurta = (t: number) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
const maiuscula = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export function iniciarAdmin() {
  let mes = mesDe(new Date());
  let dados: { contas: ContaAdmin[]; convites: Map<string, number>; cobrancas: Cobranca[]; atividade: DiaDeUso[] } | null = null;
  const abertos = new Set<string>();
  const aviso = el('adminAviso');
  const busca = el<HTMLInputElement>('adminBusca');

  function avisar(texto: string, erro = false) {
    aviso.textContent = texto;
    aviso.classList.toggle('is-error', erro);
    aviso.classList.toggle('is-ok', !erro && !!texto);
  }

  /** Recarrega do banco. limparAviso = false mantém a mensagem da última ação na tela. */
  async function atualizar(limparAviso = true) {
    try {
      dados = await carregarPainel();
      if (limparAviso) avisar('');
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Não consegui carregar o painel.', true);
    }
    desenhar();
  }

  function desenhar() {
    el('adminMes').textContent = maiuscula(nomeMes(mes));
    el<HTMLButtonElement>('adminMesProx').disabled = mes >= mesDe(new Date());
    if (!dados) return;
    const agora = Date.now();
    const { professores, independentes, resumo } = montarPainel(dados.contas, dados.convites, dados.cobrancas, mes, agora);

    const kpi = (rotulo: string, valor: string, detalhe: string) => {
      const a = criar('article', 'kpi');
      a.append(criar('span', 'kpi-label', rotulo), criar('b', undefined, valor), criar('small', undefined, detalhe));
      return a;
    };
    const anterior = montarPainel(dados.contas, dados.convites, dados.cobrancas, somarMeses(mes, -1), agora).resumo;
    const mudanca = variacao(resumo.previsto, anterior.previsto);
    el('adminKpis').replaceChildren(
      kpi(
        'Receita do mês',
        reais(resumo.previsto),
        mudanca === null ? 'previsto (pago + pendente)' : `${mudanca >= 0 ? '▲' : '▼'} ${Math.abs(mudanca)}% vs ${nomeMes(somarMeses(mes, -1)).split(' ')[0]}`,
      ),
      kpi('Recebido', reais(resumo.recebido), `de ${reais(resumo.previsto)} previstos`),
      kpi('A receber', reais(resumo.pendente), 'mensalidades pendentes'),
      kpi('Professores', String(resumo.professores), resumo.alunosEmTurmas === 1 ? '1 aluno nas turmas' : `${resumo.alunosEmTurmas} alunos nas turmas`),
      kpi('Alunos independentes', String(resumo.independentes), 'estudam sem professor'),
      kpi('Em teste', String(resumo.emTeste), '7 dias grátis'),
      kpi('Novos', String(resumo.novos30d), resumo.novos30d === 1 ? 'cadastro nos últimos 30 dias' : 'cadastros nos últimos 30 dias'),
      kpi('Ativos', String(resumo.ativos7d), 'praticaram nos últimos 7 dias'),
    );

    desenharEngajamento([...professores, ...independentes], agora, kpi);

    const filtro = busca.value.trim().toLowerCase();
    const passa = (l: LinhaConta) =>
      !filtro || [l.conta, ...l.alunos].some((c) => c.nome.toLowerCase().includes(filtro) || c.email.toLowerCase().includes(filtro));

    desenharTabela(el('adminProfessores'), professores.filter(passa), true, agora);
    desenharTabela(el('adminIndependentes'), independentes.filter(passa), false, agora);
  }

  function desenharEngajamento(linhas: LinhaConta[], agora: number, kpi: (rotulo: string, valor: string, detalhe: string) => HTMLElement) {
    if (!dados) return;
    const e = engajamento(dados.contas, linhas, agora);
    const total = dados.contas.length;
    const pct = (n: number) => (total ? `${Math.round((n / total) * 100)}% das contas` : '');
    const ultimos7 = dados.atividade.slice(-7);
    const treinos7 = ultimos7.reduce((s, d) => s + d.treinos, 0);
    const alunos = dados.contas.filter((c) => c.tipo === 'aluno').length;
    el('adminUso').replaceChildren(
      kpi('Acessaram hoje', String(e.acessaramHoje), `${e.acessaram7d} em 7 dias · ${e.acessaram30d} em 30`),
      kpi('Treinaram em 30 dias', String(e.treinaram30d), alunos ? `de ${alunos} ${alunos === 1 ? 'aluno' : 'alunos'}` : 'nenhum aluno ainda'),
      kpi('Treinos concluídos', String(treinos7), 'rotinas completas nos últimos 7 dias'),
      kpi('Com o app', String(e.comApp), `${pct(e.comApp)} · ${e.comNotificacao} com notificação`),
    );

    // Gráficos: receita e cadastros (6 meses até o mês escolhido) e uso diário (30 dias).
    const receita = receitaPorMes(dados.cobrancas, mes, 6);
    const cadastros = cadastrosPorMes(dados.contas, mes, 6);
    const mesCurto = (m: string) => nomeMes(m).slice(0, 3);
    const diaCurto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
    const usoHoje = dados.atividade[dados.atividade.length - 1];
    const receitaMes = receita[receita.length - 1];
    const cadastrosMes = cadastros[cadastros.length - 1];
    el('adminGraficos').replaceChildren(
      grafico(
        'Receita recebida',
        reais(receitaMes?.valor ?? 0),
        `em ${nomeMes(mes)}`,
        receita.map((r) => ({ rotulo: mesCurto(r.mes), valor: r.valor, dica: `${maiuscula(nomeMes(r.mes))}: ${reais(r.valor)}` })),
      ),
      grafico(
        'Cadastros',
        String((cadastrosMes?.professores ?? 0) + (cadastrosMes?.alunos ?? 0)),
        `em ${nomeMes(mes)}`,
        cadastros.map((c) => ({
          rotulo: mesCurto(c.mes),
          valor: c.professores + c.alunos,
          dica: `${maiuscula(nomeMes(c.mes))}: ${c.professores} ${c.professores === 1 ? 'professor' : 'professores'}, ${c.alunos} ${c.alunos === 1 ? 'aluno' : 'alunos'}`,
        })),
      ),
      grafico(
        'Contas ativas por dia',
        String(usoHoje?.ativos ?? 0),
        'hoje (praticaram ou treinaram)',
        dados.atividade.map((d) => ({
          rotulo: diaCurto(d.dia),
          valor: d.ativos,
          dica: `${diaCurto(d.dia)}: ${d.ativos} ${d.ativos === 1 ? 'conta ativa' : 'contas ativas'}, ${d.treinos} ${d.treinos === 1 ? 'treino' : 'treinos'}, ${d.praticas} ${d.praticas === 1 ? 'prática' : 'práticas'}`,
        })),
        true,
      ),
    );

    // Precisa de atenção.
    const atencao = el('adminAtencao');
    atencao.replaceChildren();
    const item = (l: LinhaConta, detalhe: string, tag: string, cor: string) => {
      const row = criar('div', 'admin-lista-item');
      const quem = criar('div', 'admin-who');
      quem.append(criar('b', undefined, l.conta.nome), criar('small', undefined, `${l.conta.email} · ${detalhe}`));
      row.append(quem, criar('span', `status-tag ${cor}`, tag));
      return row;
    };
    const visto = (l: LinhaConta) => Math.max(0, ...[l.conta, ...l.alunos].map((c) => c.ultimaAtividade ?? c.ultimoAcesso ?? 0));
    for (const l of e.emRisco) atencao.append(item(l, `${reais(l.valor)}/mês · uso ${haQuanto(visto(l) || null, agora)}`, 'Sumido', 'warn'));
    for (const l of e.testesAcabando) {
      const dias = Math.max(0, Math.ceil((l.fimDoTeste - agora) / 86_400_000));
      atencao.append(item(l, `teste acaba ${dias <= 1 ? 'amanhã' : `em ${dias} dias`}`, 'Fim do teste', ''));
    }
    if (!atencao.childElementCount) atencao.append(criar('p', 'muted small admin-vazio', 'Tudo certo: ninguém sumido e nenhum teste acabando.'));

    // Mais dedicados.
    const dedicados = el('adminDedicados');
    dedicados.replaceChildren();
    const nomes = new Map(dados.contas.map((c) => [c.id, c.nome]));
    e.maisDedicados.forEach((c, i) => {
      const row = criar('div', 'admin-lista-item');
      const quem = criar('div', 'admin-who');
      quem.append(criar('b', undefined, `${i + 1}. ${c.nome}`), criar('small', undefined, c.professorId ? `turma de ${nomes.get(c.professorId) ?? '—'}` : 'estuda sozinho'));
      row.append(quem, criar('span', 'streak-tag', `🔥 ${c.sequencia} ${c.sequencia === 1 ? 'dia' : 'dias'}`));
      dedicados.append(row);
    });
    if (!e.maisDedicados.length) dedicados.append(criar('p', 'muted small admin-vazio', 'Ninguém com sequência de treino agora.'));
  }

  /** Gráfico de barras simples (uma série), com o número de destaque e dica no toque/foco. */
  function grafico(titulo: string, destaque: string, detalhe: string, barras: { rotulo: string; valor: number; dica: string }[], diario = false): HTMLElement {
    const cartao = criar('article', 'panel admin-grafico');
    const cab = criar('div', 'admin-grafico-cab');
    cab.append(criar('span', 'kpi-label', titulo), criar('b', undefined, destaque), criar('small', undefined, detalhe));
    const maximo = Math.max(...barras.map((b) => b.valor), 0);
    const area = criar('div', `admin-barras${diario ? ' diario' : ''}`);
    area.setAttribute('role', 'list');
    area.setAttribute('aria-label', titulo);
    barras.forEach((b, i) => {
      const coluna = criar('div', 'admin-barra');
      coluna.setAttribute('role', 'listitem');
      coluna.tabIndex = 0;
      coluna.dataset.dica = b.dica;
      coluna.setAttribute('aria-label', b.dica);
      const barra = criar('i');
      barra.style.height = maximo ? `${Math.max(b.valor ? 3 : 0, (b.valor / maximo) * 100)}%` : '0%';
      // No diário, só alguns rótulos (início, meio e hoje) para não embolar.
      const mostra = !diario || i === 0 || i === barras.length - 1 || i === Math.floor(barras.length / 2);
      coluna.append(barra, criar('small', undefined, mostra ? b.rotulo : ''));
      area.append(coluna);
    });
    cartao.append(cab, area);
    if (!maximo) cartao.append(criar('p', 'muted small', 'Sem dados no período.'));
    return cartao;
  }

  function desenharTabela(alvo: HTMLElement, linhas: LinhaConta[], professor: boolean, agora: number) {
    alvo.replaceChildren();
    if (!linhas.length) {
      alvo.append(criar('p', 'muted small admin-vazio', busca.value ? 'Ninguém encontrado nessa busca.' : 'Ninguém por aqui ainda.'));
      return;
    }
    const cab = criar('div', 'admin-row head');
    cab.append(
      criar('span', undefined, professor ? 'Professor' : 'Aluno'),
      criar('span', undefined, 'Cadastro'),
      criar('span', undefined, 'Último acesso'),
      criar('span', undefined, professor ? 'Alunos' : 'Práticas 7d'),
      criar('span', undefined, 'Mensalidade'),
      criar('span'),
    );
    alvo.append(cab);

    for (const l of linhas) {
      const c = l.conta;
      const row = criar('div', 'admin-row');
      const quem = criar(professor ? 'button' : 'div', 'admin-who');
      if (quem instanceof HTMLButtonElement) {
        quem.type = 'button';
        quem.setAttribute('aria-expanded', String(abertos.has(c.id)));
        quem.title = 'Ver alunos da turma';
        quem.addEventListener('click', () => {
          if (abertos.has(c.id)) abertos.delete(c.id);
          else abertos.add(c.id);
          desenhar();
        });
      }
      quem.append(criar('b', undefined, c.nome), criar('small', undefined, c.email));

      const cadastro = criar('span', 'admin-cell', dataCurta(c.criadoEm));
      cadastro.dataset.rotulo = 'Cadastro';
      const acesso = criar('span', 'admin-cell', haQuanto(c.ultimaAtividade ?? c.ultimoAcesso, agora));
      acesso.dataset.rotulo = 'Último acesso';
      const uso = criar(
        'span',
        'admin-cell',
        professor
          ? `${l.alunos.length}${l.convites ? ` (+${l.convites} conv.)` : ''} · ${l.ativos7d} ${l.ativos7d === 1 ? 'ativo' : 'ativos'}`
          : String(l.praticas7d),
      );
      uso.dataset.rotulo = professor ? 'Alunos' : 'Práticas 7d';

      const mensal = criar('span', 'admin-cell admin-pay');
      mensal.dataset.rotulo = 'Mensalidade';
      let texto = TEXTO[l.situacao];
      if (l.situacao === 'em-teste') texto = `Teste até ${new Date(l.fimDoTeste).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
      if (l.cobranca) texto = `Pago em ${new Date(l.cobranca.pagoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
      mensal.append(criar('b', undefined, reais(l.valor)), criar('span', `status-tag ${COR[l.situacao]}`, texto));

      const acao = criar('span', 'admin-action');
      if (l.cobranca || l.valor > 0) {
        const pago = l.cobranca;
        const botao = criar('button', pago ? 'btn ghost sm' : 'btn secondary sm', pago ? 'Desfazer' : 'Marcar pago');
        botao.type = 'button';
        botao.setAttribute('aria-label', `${pago ? 'Desfazer pagamento de' : 'Marcar como pago:'} ${c.nome}, ${nomeMes(mes)}`);
        botao.addEventListener('click', async () => {
          botao.disabled = true;
          try {
            if (pago) await desmarcarCobranca(pago.id);
            else await marcarCobranca(c.id, mes, l.valor);
            avisar(pago ? `Pagamento de ${c.nome} desfeito.` : `${c.nome}: ${reais(l.valor)} marcado como pago em ${nomeMes(mes)}.`);
            await atualizar(false);
          } catch (erro) {
            botao.disabled = false;
            avisar(erro instanceof Error ? erro.message : 'Algo deu errado.', true);
          }
        });
        acao.append(botao);
      }

      row.append(quem, cadastro, acesso, uso, mensal, acao);
      alvo.append(row);

      if (professor && abertos.has(c.id)) {
        const sub = criar('div', 'admin-sub');
        if (!l.alunos.length) sub.append(criar('p', 'muted small', 'Nenhum aluno na turma ainda.'));
        for (const a of l.alunos) {
          const item = criar('div', 'admin-sub-row');
          item.append(
            criar('span', undefined, a.nome),
            criar('small', 'muted', a.email),
            criar('small', undefined, `${a.praticas7d} ${a.praticas7d === 1 ? 'prática' : 'práticas'} · ${a.diasTreino7d} ${a.diasTreino7d === 1 ? 'dia' : 'dias'} de treino (7d)`),
            criar('small', 'muted', `último acesso ${haQuanto(a.ultimaAtividade ?? a.ultimoAcesso, agora)}`),
          );
          sub.append(item);
        }
        alvo.append(sub);
      }
    }
  }

  el('adminMesAnt').addEventListener('click', () => {
    mes = somarMeses(mes, -1);
    desenhar();
  });
  el('adminMesProx').addEventListener('click', () => {
    mes = somarMeses(mes, 1);
    desenhar();
  });
  el('adminAtualizar').addEventListener('click', () => void atualizar());
  busca.addEventListener('input', desenhar);

  return { atualizar };
}
