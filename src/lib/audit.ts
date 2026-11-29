import "server-only";
import { headers } from "next/headers";
import { db } from "./db";

export type AuditAction =
  | "login" | "login_falha" | "login_bloqueado" | "logout" | "conta_criada"
  | "senha_alterada" | "sessoes_encerradas"
  | "importacao" | "importacao_desfeita" | "cadastro_automatico" | "exportacao_repasses"
  | "titular_consulta" | "titular_exportacao" | "titular_anonimizacao"
  | "retencao_anonimizacao" | "dpo_atualizado" | "fisioterapeuta_removida" | "conta_excluida";

export const AUDIT_LABELS: Record<AuditAction, string> = {
  login: "Entrou no sistema",
  login_falha: "Tentativa de login com senha errada",
  login_bloqueado: "Login bloqueado por excesso de tentativas",
  logout: "Saiu do sistema",
  conta_criada: "Conta da clínica criada",
  senha_alterada: "Senha alterada",
  sessoes_encerradas: "Encerrou as sessões em todos os dispositivos",
  importacao: "Importou agenda",
  importacao_desfeita: "Desfez importação",
  cadastro_automatico: "Cadastrou automaticamente a partir da agenda",
  exportacao_repasses: "Exportou relatório de repasses (CSV)",
  titular_consulta: "Consultou dados de um paciente (direitos do titular)",
  titular_exportacao: "Exportou dados de um paciente (direitos do titular)",
  titular_anonimizacao: "Anonimizou dados de um paciente",
  retencao_anonimizacao: "Anonimizou atendimentos antigos (retenção)",
  dpo_atualizado: "Atualizou dados do encarregado (DPO)",
  fisioterapeuta_removida: "Removeu fisioterapeuta",
  conta_excluida: "Excluiu a conta da clínica",
};

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim().slice(0, 64);
}

export async function audit(
  action: AuditAction,
  who: { clinicId?: string | null; userId?: string | null },
  detail = "",
) {
  try {
    await db.auditLog.create({
      data: { action, clinicId: who.clinicId ?? null, userId: who.userId ?? null, detail: detail.slice(0, 500), ip: await clientIp() },
    });
  } catch (e) {
    console.error("Falha ao gravar auditoria", action, e instanceof Error ? e.message : e);
  }
}
