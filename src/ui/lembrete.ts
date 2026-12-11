// Painel "Lembrete de treino" na tela Treino: horário, dias, ativar/desativar e teste.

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

function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Elemento #${id} não encontrado`);
  return e as T;
}

export function iniciarLembrete() {
  const form = el<HTMLFormElement>('lembreteForm');
  const hora = el<HTMLInputElement>('lembreteHora');
  const aviso = el('lembreteStatus');
  const salvar = el<HTMLButtonElement>('lembreteSalvar');
  const testar = el<HTMLButtonElement>('lembreteTeste');
  const desligar = el<HTMLButtonElement>('lembreteDesligar');
  const instalar = el<HTMLButtonElement>('lembreteInstalar');
  const resumo = el('lembreteResumo');
  const caixasDias = () => Array.from(form.querySelectorAll<HTMLInputElement>('input[name="dia"]'));

  let atual: Lembrete = { ...LEMBRETE_PADRAO };
  let carregado = '';

  function avisar(texto: string, tipo: 'ok' | 'erro' | '' = '') {
    aviso.textContent = texto;
    aviso.classList.toggle('is-ok', tipo === 'ok');
    aviso.classList.toggle('is-error', tipo === 'erro');
  }

  function desenhar() {
    hora.value = atual.hora;
    for (const c of caixasDias()) c.checked = atual.dias.includes(Number(c.value));
    salvar.textContent = atual.ativo ? 'Salvar alterações' : 'Ativar lembrete';
    desligar.hidden = !atual.ativo;
    testar.hidden = !atual.ativo;
    resumo.textContent = atual.ativo
      ? `Ligado: ${atual.hora}, ${descreverDias(atual.dias)}. Só avisamos se você ainda não tiver treinado no dia.`
      : 'Receba um aviso no celular no horário em que você quer treinar.';
  }

  /** Mostra, sem pedir nada, se este aparelho vai conseguir receber o lembrete. */
  async function conferirAparelho() {
    const s = await suporteNotificacao();
    instalar.hidden = s.ok || s.motivo !== 'instalar-ios';
    if (!s.ok) avisar(s.texto);
  }

  function lerFormulario(): Lembrete | null {
    const dias = caixasDias()
      .filter((c) => c.checked)
      .map((c) => Number(c.value));
    if (!/^\d{2}:\d{2}$/.test(hora.value)) {
      avisar('Escolha o horário do lembrete.', 'erro');
      return null;
    }
    if (!dias.length) {
      avisar('Escolha pelo menos um dia.', 'erro');
      return null;
    }
    return { ativo: true, hora: hora.value, dias };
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

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const novo = lerFormulario();
    if (!novo) return;
    void ocupado(salvar, async () => {
      const s = await suporteNotificacao();
      // No desenvolvimento dá para salvar e conferir a tela; a notificação só existe no site publicado.
      if (s.ok) await ativarNotificacoes();
      else if (s.motivo !== 'desenvolvimento') throw new Error(s.texto);
      await salvarLembrete(novo);
      atual = novo;
      desenhar();
      avisar(
        s.ok
          ? `Pronto! Vamos lembrar você às ${novo.hora}, ${descreverDias(novo.dias)}.`
          : `Lembrete salvo (${novo.hora}, ${descreverDias(novo.dias)}). ${s.texto}`,
        'ok',
      );
    });
  });

  desligar.addEventListener('click', () => {
    void ocupado(desligar, async () => {
      await salvarLembrete({ ...atual, ativo: false });
      atual = { ...atual, ativo: false };
      desenhar();
      avisar('Lembrete desativado.', 'ok');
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

  return {
    /** Carrega o lembrete da conta (uma vez por login). */
    async carregar(contaId: string) {
      if (carregado === contaId) return;
      carregado = contaId;
      avisar('');
      atual = { ...LEMBRETE_PADRAO };
      desenhar();
      try {
        atual = await lerLembrete(contaId);
      } catch {
        /* sem lembrete salvo ou sem internet: fica o padrão */
      }
      if (carregado !== contaId) return;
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
