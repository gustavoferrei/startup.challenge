import Link from "next/link";
import {
  changePassword, deleteClinicAccount, endAllSessions, retentionAnonymize, saveDpo,
} from "@/app/actions/privacidade";
import { ActionButton } from "@/components/ActionButton";
import { ActionForm } from "@/components/ActionForm";
import { Pending } from "@/components/Badges";
import { PageTitle } from "@/components/PageTitle";
import { TitularTool } from "@/components/TitularTool";
import { AUDIT_LABELS, type AuditAction } from "@/lib/audit";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" });

export default async function SecurityPage() {
  const user = await requireUser();
  const [clinic, me, logs, stats] = await Promise.all([
    db.clinic.findUniqueOrThrow({ where: { id: user.clinicId } }),
    db.user.findUniqueOrThrow({ where: { id: user.id }, select: { termsVersion: true, termsAcceptedAt: true } }),
    db.auditLog.findMany({ where: { clinicId: user.clinicId }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.appointment.aggregate({ where: { clinicId: user.clinicId }, _min: { date: true }, _count: true }),
  ]);
  const anonymized = await db.appointment.count({ where: { clinicId: user.clinicId, patientKey: "anon" } });

  return (
    <>
      <PageTitle title="Privacidade e segurança">
        Ferramentas da LGPD (Lei 13.709/2018) para a clínica, que é a controladora dos dados dos pacientes e das
        profissionais: encarregado, direitos do titular, prazo de guarda, registro de atividades e conta.
      </PageTitle>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Info title="Como os dados são protegidos">
          Nomes de pacientes criptografados no banco (AES-256-GCM) · conexão só por HTTPS · sessão de 8 horas · bloqueio
          após 5 senhas erradas · registro de atividades.
        </Info>
        <Info title="Dados guardados">
          {stats._count} atendimento(s){stats._min.date ? ` desde ${stats._min.date.toISOString().slice(0, 10).split("-").reverse().join("/")}` : ""},{" "}
          {anonymized} já anonimizado(s). Dado de saúde é dado sensível (art. 11).
        </Info>
        <Info title="Seu aceite">
          Termos e Política versão {me.termsVersion ?? <Pending>não registrado</Pending>}
          {me.termsAcceptedAt && ` em ${dateTime.format(me.termsAcceptedAt)}`}.{" "}
          <Link className="btn-link" href="/privacidade">Política</Link> · <Link className="btn-link" href="/termos">Termos</Link>
        </Info>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Encarregado pelo tratamento de dados (DPO)" hint="Art. 41: a clínica deve indicar e divulgar quem atende os titulares e a ANPD.">
          <ActionForm action={saveDpo} submitLabel="Salvar encarregado" className="space-y-3">
            <div>
              <label className="label" htmlFor="dpoName">Nome</label>
              <input className="input" id="dpoName" name="dpoName" defaultValue={clinic.dpoName} placeholder="Pendente" maxLength={120} />
            </div>
            <div>
              <label className="label" htmlFor="dpoEmail">E-mail de contato</label>
              <input className="input" id="dpoEmail" name="dpoEmail" type="email" defaultValue={clinic.dpoEmail} placeholder="Pendente" maxLength={200} />
            </div>
          </ActionForm>
        </Section>

        <Section title="Prazo de guarda (retenção)" hint="Atendimentos antes da data escolhida perdem o nome do paciente; os valores ficam para a contabilidade.">
          <ActionForm action={retentionAnonymize} submitLabel="Anonimizar atendimentos antigos" className="space-y-3">
            <div>
              <label className="label" htmlFor="before">Anonimizar atendimentos anteriores a</label>
              <input className="input w-auto" id="before" name="before" type="date" required />
            </div>
            <label className="flex items-start gap-2 text-sm text-slate-700">
              <input type="checkbox" name="confirm" required className="mt-0.5 h-4 w-4 accent-rose-600" />
              Entendo que os nomes desses atendimentos serão apagados de forma definitiva.
            </label>
          </ActionForm>
          <p className="mt-3 text-xs text-slate-500">
            O prazo de guarda deve ser definido pela clínica com o contador ou advogado (registros financeiros e de saúde
            têm prazos legais próprios). Defina o prazo e faça essa limpeza periodicamente.
          </p>
        </Section>

        <Section title="Direitos do titular (paciente)" hint="Art. 18: confirmação, acesso, portabilidade e eliminação ou anonimização." className="lg:col-span-2">
          <TitularTool />
          <p className="mt-3 text-xs text-slate-500">
            A procura é pelo nome completo exato (maiúsculas e acentos não importam). Confirme a identidade de quem pede
            antes de entregar os dados. Pedidos devem ser respondidos de forma clara e sem demora; registre a data do pedido.
          </p>
        </Section>

        <Section title="Sua conta" hint="Trocar a senha encerra as sessões abertas em outros dispositivos.">
          <ActionForm action={changePassword} submitLabel="Trocar senha" className="space-y-3">
            <div>
              <label className="label" htmlFor="current">Senha atual</label>
              <input className="input" id="current" name="current" type="password" required autoComplete="current-password" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="next">Nova senha</label>
                <input className="input" id="next" name="next" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
              </div>
              <div>
                <label className="label" htmlFor="confirm">Repita a nova senha</label>
                <input className="input" id="confirm" name="confirm" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
              </div>
            </div>
          </ActionForm>
          <div className="mt-4 border-t border-slate-100 pt-4">
            <ActionButton action={endAllSessions} className="btn-secondary" hint="Use se perdeu um computador ou celular com o sistema aberto.">
              Sair de todos os dispositivos
            </ActionButton>
          </div>
        </Section>

        <Section title="Excluir a conta da clínica" hint="Apaga a clínica e todos os dados dela de forma definitiva: atendimentos, profissionais, convênios e usuários." danger>
          <ActionForm action={deleteClinicAccount} submitLabel="Excluir tudo definitivamente" className="space-y-3">
            <div>
              <label className="label" htmlFor="clinicName">Digite o nome da clínica: <strong>{clinic.name}</strong></label>
              <input className="input" id="clinicName" name="clinicName" required autoComplete="off" />
            </div>
            <div>
              <label className="label" htmlFor="delPassword">Sua senha</label>
              <input className="input" id="delPassword" name="password" type="password" required autoComplete="current-password" />
            </div>
          </ActionForm>
          <p className="mt-3 text-xs text-slate-500">
            Antes, exporte os relatórios que a clínica precisa guardar. Cópias de segurança (backup) são apagadas no ciclo
            normal de rotação delas.
          </p>
        </Section>

        <Section title="Registro de atividades" hint="Quem fez o quê e quando (últimos 100 registros). Nomes de pacientes nunca entram aqui." className="lg:col-span-2">
          <div className="max-h-96 overflow-auto">
            <table className="table">
              <thead><tr><th>Quando</th><th>O quê</th><th>Detalhe</th><th>IP</th></tr></thead>
              <tbody>
                {logs.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-500">Nenhuma atividade registrada.</td></tr>}
                {logs.map((l) => (
                  <tr key={l.id} className={l.action.includes("falha") || l.action.includes("bloqueado") ? "bg-rose-50/50" : ""}>
                    <td className="whitespace-nowrap tabular-nums">{dateTime.format(l.createdAt)}</td>
                    <td>{AUDIT_LABELS[l.action as AuditAction] ?? l.action}</td>
                    <td className="text-slate-600">{l.detail || "—"}</td>
                    <td className="font-mono text-xs text-slate-500">{l.ip || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </div>
    </>
  );
}

function Section({ title, hint, children, className = "", danger = false }: {
  title: string; hint: string; children: React.ReactNode; className?: string; danger?: boolean;
}) {
  return (
    <section className={`card p-5 ${danger ? "border-rose-200" : ""} ${className}`}>
      <h2 className={`text-base font-semibold ${danger ? "text-rose-700" : ""}`}>{title}</h2>
      <p className="mb-4 mt-1 text-sm text-slate-500">{hint}</p>
      {children}
    </section>
  );
}

function Info({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-4 text-sm text-slate-600">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</div>
      {children}
    </div>
  );
}
