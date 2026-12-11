// Painel "Notificações": lembrete de treino (horário e dias), aviso de exercício novo e de mensalidade.
// Aluno: fica na tela Treino. Professor: vai para a tela da turma (só o aviso de mensalidade em atraso).

import type { Conta } from '../contas';
import {
  ativarNotificacoes,
  descreverDias,
  lerLembrete,
  LEMBRETE_PADRAO,
  notificacaoDeTeste,
  salvarLembrete,
  suporteNotificacao,
  type Lembrete,
} from '../lembretes/lembrete';

type Papel = 'professor' | 'aluno-turma' | 'independente';

function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Elemento #${id} não encontrado`);
  return e as T;
}

export function iniciarLembrete() {
  const painel = el('lembretePainel');
  const form = el<HTMLFormElement>('lembreteForm');
  const blocoTreino = el('lembreteTreino');
  const ligado = el<HTMLInputElement>('lembreteLigado');
  const quando = el('lembreteQuando');
  const hora = el<HTMLInputElement>('lembreteHora');
  const opcaoExercicios = el('opcaoExercicios');
  const exercicios = el<HTMLInputElement>('avisarExercicios');
  const opcaoMensalidade = el('opcaoMensalidade');
  const mensalidade = el<HTMLInputElement>('avisarMensalidade');
  const aviso = el('lembreteStatus');
  const salvar = el<HTMLButtonElement>('lembreteSalvar');
  const testar = el<HTMLButtonElement>('lembreteTeste');
  const desligar = el<HTMLButtonElement>('lembreteDesligar');
  const instalar = el<HTMLButtonElement>('lembreteInstalar');
  const resumo = el('lembreteResumo');
  const caixasDias = () => Array.from(form.querySelectorAll<HTMLInputElement>('input[name="dia"]'));

  // Lugar original do painel (tela Treino), para devolver quando um aluno entrar depois de um professor.
  const lugarOriginal = document.createComment('lembretePainel');
  painel.before(lugarOriginal);

  let atual: Lembrete = { ...LEMBRETE_PADRAO };
  let papel: Papel = 'independente';
  let carregado = '';

  function avisar(texto: string, tipo: 'ok' | 'erro' | '' = '') {
    aviso.textContent = texto;
    aviso.classList.toggle('is-ok', tipo === 'ok');
    aviso.classList.toggle('is-error', tipo === 'erro');
  }

  /** O que está ligado para este papel (o resto não vale para ele). */
  function partesLigadas(l: Lembrete): string[] {
    const partes: string[] = [];
    if (papel !== 'professor' && l.ativo) partes.push(`treino às ${l.hora} (${descreverDias(l.dias)})`);
    if (papel === 'aluno-turma' && l.exercicios) partes.push('exercício novo');
    if (papel === 'aluno-turma' && l.mensalidade) partes.push('mensalidade');
    if (papel === 'professor' && l.mensalidade) partes.push('mensalidades em atraso');
    return partes;
  }

  const temAlgoLigado = (l: Lembrete) => l.salvo && partesLigadas(l).length > 0;

  function desenhar() {
    blocoTreino.hidden = papel === 'professor';
    opcaoExercicios.hidden = papel !== 'aluno-turma';
    opcaoMensalidade.hidden = papel === 'independente';
    el('mensalidadeTitulo').textContent = papel === 'professor' ? 'Alunos com mensalidade em atraso' : 'Mensalidade perto do vencimento';
    el('mensalidadeTexto').textContent =
      papel === 'professor'
        ? 'No dia seguinte ao vencimento, se o pagamento ainda não estiver marcado na ficha do aluno.'
        : '2 dias antes e no dia, se ainda não estiver marcada como paga.';

    ligado.checked = atual.salvo ? atual.ativo : papel !== 'professor';
    quando.hidden = !ligado.checked;
    hora.value = atual.hora;
    for (const c of caixasDias()) c.checked = atual.dias.includes(Number(c.value));
    exercicios.checked = atual.exercicios;
    mensalidade.checked = atual.mensalidade;

    const on = temAlgoLigado(atual);
    salvar.textContent = on ? 'Salvar alterações' : 'Ativar notificações';
    desligar.hidden = !on;
    testar.hidden = !on;
    resumo.textContent = on
      ? `Ligado: ${partesLigadas(atual).join(', ')}.`
      : papel === 'professor'
        ? 'Receba no celular um aviso quando algum aluno estiver com a mensalidade vencida.'
        : papel === 'aluno-turma'
          ? 'Lembrete de treino, exercício novo do professor e mensalidade, direto no celular.'
          : 'Receba um aviso no celular no horário em que você quer treinar.';
  }

  /** Mostra, sem pedir nada, se este aparelho vai conseguir receber notificação. */
  async function conferirAparelho() {
    const s = await suporteNotificacao();
    instalar.hidden = s.ok || s.motivo !== 'instalar-ios';
    if (!s.ok) avisar(s.texto);
  }

  function lerFormulario(): Lembrete | null {
    const treino = papel !== 'professor' && ligado.checked;
    const dias = caixasDias()
      .filter((c) => c.checked)
      .map((c) => Number(c.value));
    if (treino && !/^\d{2}:\d{2}$/.test(hora.value)) {
      avisar('Escolha o horário do lembrete.', 'erro');
      return null;
    }
    if (treino && !dias.length) {
      avisar('Escolha pelo menos um dia.', 'erro');
      return null;
    }
    return {
      ativo: treino,
      hora: /^\d{2}:\d{2}$/.test(hora.value) ? hora.value : atual.hora,
      dias: dias.length ? dias : atual.dias,
      exercicios: papel === 'aluno-turma' ? exercicios.checked : atual.exercicios,
      mensalidade: papel === 'independente' ? atual.mensalidade : mensalidade.checked,
      salvo: true,
    };
  }

  async function ocupado(botao: HTMLButtonElement, acao: () => Promise<void>) {
    if (botao.disabled) return;
    botao.disabled = true;
    try {
      await acao();
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Algo deu errado. Tente de novo.', 'erro');
    } finally {
      botao.disabled = false;
    }
  }

  ligado.addEventListener('change', () => (quando.hidden = !ligado.checked));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const novo = lerFormulario();
    if (!novo) return;
    if (!partesLigadas(novo).length) {
      avisar('Marque pelo menos uma opção (ou use "Desligar tudo").', 'erro');
      return;
    }
    void ocupado(salvar, async () => {
      const s = await suporteNotificacao();
      // No desenvolvimento dá para salvar e conferir a tela; a notificação só existe no site publicado.
      if (s.ok) await ativarNotificacoes();
      else if (s.motivo !== 'desenvolvimento') throw new Error(s.texto);
      await salvarLembrete(novo);
      atual = novo;
      desenhar();
      const texto = `Pronto! Ligado: ${partesLigadas(novo).join(', ')}.`;
      avisar(s.ok ? texto : `${texto} ${s.texto}`, 'ok');
    });
  });

  desligar.addEventListener('click', () => {
    void ocupado(desligar, async () => {
      const novo = { ...atual, ativo: false, exercicios: false, mensalidade: false, salvo: true };
      await salvarLembrete(novo);
      atual = novo;
      desenhar();
      avisar('Notificações desligadas.', 'ok');
    });
  });

  testar.addEventListener('click', () => {
    void ocupado(testar, async () => {
      const s = await suporteNotificacao();
      if (!s.ok) throw new Error(s.texto);
      if (Notification.permission !== 'granted') await ativarNotificacoes();
      await notificacaoDeTeste();
      avisar('Mandamos uma notificação de exemplo. Se não apareceu, confira se as notificações do app estão liberadas no celular.', 'ok');
    });
  });

  /** Professor: painel no fim da tela da turma. Aluno: de volta na tela Treino. */
  function posicionar() {
    if (papel === 'professor') el('view-painel').append(painel);
    else lugarOriginal.after(painel);
  }

  return {
    /** Carrega as preferências da conta (uma vez por login; de novo só redesenha). */
    async carregar(conta: Conta) {
      papel = conta.tipo === 'professor' ? 'professor' : conta.professorId ? 'aluno-turma' : 'independente';
      posicionar();
      if (carregado === conta.id) return desenhar();
      carregado = conta.id;
      avisar('');
      atual = { ...LEMBRETE_PADRAO };
      desenhar();
      try {
        atual = await lerLembrete(conta.id);
      } catch {
        /* nada salvo ou sem internet: fica o padrão */
      }
      if (carregado !== conta.id) return;
      desenhar();
      await conferirAparelho();
    },
    limpar() {
      carregado = '';
      atual = { ...LEMBRETE_PADRAO };
      avisar('');
      desenhar();
    },
  };
}
