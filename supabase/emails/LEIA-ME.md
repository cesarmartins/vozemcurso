# E-mails automáticos do Voz em Curso

Remetente: **Voz em Curso <nao-responda@vozemcurso.com.br>**, enviado pelo Resend (grátis até 3.000/mês, 100/dia).

| Modelo no Supabase (Authentication → Emails → Templates) | Arquivo | Assunto |
|---|---|---|
| Confirm signup | confirmar-cadastro.html | Boas-vindas ao Voz em Curso! Confirme seu e-mail |
| Reset password | trocar-senha.html | Crie uma senha nova no Voz em Curso |
| Change email address | trocar-email.html | Confirme seu novo e-mail no Voz em Curso |

O e-mail de confirmação de cadastro é também o de **boas-vindas**: o texto muda sozinho para professor ou
aluno (`{{ if eq .Data.tipo "professor" }}`), usando os dados que o app manda no cadastro.

## Configuração (uma vez)

1. **Resend** (resend.com): criar conta → Domains → Add domain → `vozemcurso.com.br` (região São Paulo, se houver)
   → "Auto configure" com Cloudflare, ou copiar os registros DNS para o Cloudflare (DNS → Records).
   Esperar ficar **Verified**. Depois: API Keys → Create (permissão "Sending access").
   A chave começa com `re_`: ela vai só no Supabase, não mande para ninguém.
2. **Supabase → Authentication → Emails → SMTP Settings** → Enable custom SMTP:
   - Sender email: `nao-responda@vozemcurso.com.br` · Sender name: `Voz em Curso`
   - Host: `smtp.resend.com` · Port: `465` · Username: `resend` · Password: a chave `re_...`
3. **Supabase → Authentication → Emails → Templates**: colar cada arquivo HTML no modelo e o assunto da tabela.
4. **Supabase → Authentication → URL Configuration**: Site URL `https://vozemcurso.com.br`;
   Redirect URLs: `https://vozemcurso.com.br/app/` e `http://localhost:5174/app/`.
5. **Supabase → Authentication → Sign In / Providers → Email**: ligar **Confirm email** de novo.
6. **Supabase → Authentication → Rate Limits**: "emails sent per hour" pode subir para 100.

**Importante:** o Site URL precisa ser exatamente `https://vozemcurso.com.br` (sem barra no fim): os botões dos
e-mails levam para `{{ .SiteURL }}/app/?token_hash=...&type=...`, e o app confirma o código ao abrir.

## Para não cair no spam

Já feito:
- **SPF e DKIM** do Resend no Cloudflare (o e-mail sai assinado em nome de vozemcurso.com.br).
- **DMARC** `p=reject`: ninguém consegue mandar e-mail falso em nome do domínio.
- **Links no nosso domínio** (vozemcurso.com.br/app/...), e não no endereço técnico do Supabase.
  O código só é usado quando o app abre, então antivírus de empresas que "visitam" os links não gastam o link.
- E-mails curtos, com texto de verdade, sem encurtador de link e sem anexo.

Fazer uma vez:
1. **Teste de nota:** em https://www.mail-tester.com pegue o endereço de teste, peça "Esqueci minha senha"
   ou crie uma conta com ele, e veja a nota (o ideal é 9/10 ou mais).
2. **Google Postmaster Tools** (https://postmaster.google.com): adicionar vozemcurso.com.br para ver
   a reputação do domínio no Gmail (aparece depois de algumas centenas de e-mails por dia).
3. **Relatórios DMARC** (opcional): trocar o TXT `_dmarc` por
   `v=DMARC1; p=reject; rua=mailto:contato@vozemcurso.com.br` para receber um resumo diário de quem
   manda e-mail em nome do domínio.

No dia a dia:
- Domínio novo começa com pouca reputação: os primeiros envios podem cair em Promoções ou Spam e
  melhoram sozinhos com o tempo, conforme as pessoas abrem e clicam.
- No e-mail de boas-vindas e no site, peça para a pessoa procurar no spam e marcar "Não é spam".
- Nunca use este remetente para e-mail de propaganda em massa: marketing vai por outro endereço
  (ex.: novidades@) e outra ferramenta, para não estragar a reputação dos e-mails de senha.
