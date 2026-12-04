// Tela do administrador: números da plataforma, professores, alunos independentes e
// mensalidades pagas ao Voz em Curso (marcadas à mão, por enquanto).

import { haQuanto, montarPainel, reais, type Cobranca, type ContaAdmin, type LinhaConta, type SituacaoConta } from '../admin/metricas';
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
  let dados: { contas: ContaAdmin[]; convites: Map<string, number>; cobrancas: Cobranca[] } | null = null;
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
    el('adminKpis').replaceChildren(
      kpi('Recebido', reais(resumo.recebido), `de ${reais(resumo.previsto)} previstos`),
      kpi('A receber', reais(resumo.pendente), 'mensalidades pendentes'),
      kpi('Professores', String(resumo.professores), resumo.alunosEmTurmas === 1 ? '1 aluno nas turmas' : `${resumo.alunosEmTurmas} alunos nas turmas`),
      kpi('Alunos independentes', String(resumo.independentes), 'estudam sem professor'),
      kpi('Em teste', String(resumo.emTeste), '7 dias grátis'),
      kpi('Novos', String(resumo.novos30d), resumo.novos30d === 1 ? 'cadastro nos últimos 30 dias' : 'cadastros nos últimos 30 dias'),
      kpi('Ativos', String(resumo.ativos7d), 'praticaram nos últimos 7 dias'),
    );

    const filtro = busca.value.trim().toLowerCase();
    const passa = (l: LinhaConta) =>
      !filtro || [l.conta, ...l.alunos].some((c) => c.nome.toLowerCase().includes(filtro) || c.email.toLowerCase().includes(filtro));

    desenharTabela(el('adminProfessores'), professores.filter(passa), true, agora);
    desenharTabela(el('adminIndependentes'), independentes.filter(passa), false, agora);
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
