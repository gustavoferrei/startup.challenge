# FisioRepasse

Sistema web para clínicas de fisioterapia calcularem o **repasse das fisioterapeutas**, que recebem por atendimento.

A clínica envia a agenda em CSV, o sistema confere cada linha (fisioterapeuta, especialidade e convênio) e calcula
quanto pagar a cada profissional:

**Repasse = valor que o plano (ou o particular) paga pelo atendimento × percentual da fisioterapeuta**

Nada é presumido: o que não está cadastrado fica **pendente** e aparece no painel até alguém preencher.

## Funcionalidades

- **Importar agenda**: lê planilhas CSV ou o relatório da agenda da clínica, aponta erros linha a linha e evita
  pagar o mesmo atendimento duas vezes. Importações podem ser desfeitas.
- **Repasses**: quanto pagar a cada fisioterapeuta, separando particular e convênios, com filtros e exportação em CSV.
- **Painel**: gráficos por especialidade, fisioterapeuta e convênio, e a lista de pendências de cadastro.
- **Cadastros**: fisioterapeutas (especialidades, convênios, horários), especialidades e convênios, com o valor
  pago por atendimento.
- **Privacidade (LGPD)**: nomes de pacientes criptografados, registro de atividades e ferramentas para os direitos
  do titular.

## Tecnologias

Next.js, TypeScript, Tailwind CSS, Prisma (SQLite ou MySQL).

## Estrutura

```
prisma/          modelo do banco de dados e migrações
scripts/         preparação do banco (SQLite ou MySQL)
src/app/         telas e ações do servidor
src/components/  componentes da interface
src/lib/         regras de negócio, validação do CSV, segurança
```
