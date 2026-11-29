import { OPERATOR, TERMS_VERSION } from "@/lib/legal";

export const metadata = { title: "Termos de Uso — FisioRepasse" };

export default function Terms() {
  return (
    <>
      <h1>Termos de Uso</h1>
      <p className="muted">Versão {TERMS_VERSION}. Documento em rascunho, sujeito a revisão jurídica.</p>

      <h2>1. O serviço</h2>
      <p>
        O FisioRepasse, mantido por {OPERATOR.name}, calcula o repasse das fisioterapeutas a partir da agenda que a clínica
        importa, usando a cobertura e os valores dos planos e os percentuais que a própria clínica cadastra. Os resultados
        dependem dos dados informados: a conferência final dos valores pagos é responsabilidade da clínica.
      </p>

      <h2>2. Conta e acesso</h2>
      <ul>
        <li>Quem cria a conta declara ter poderes para representar a clínica.</li>
        <li>A senha é pessoal. Não compartilhe o acesso; avise-nos se suspeitar de uso indevido.</li>
        <li>Use computadores e redes de confiança e saia do sistema ao terminar.</li>
      </ul>

      <h2>3. Proteção de dados (acordo de tratamento)</h2>
      <p>Para os dados de pacientes e profissionais, a clínica é controladora e nós somos operadores. Por isso:</p>
      <ul>
        <li>A clínica garante que tem base legal para tratar esses dados e para inseri-los no sistema, e que informa os
          titulares sobre o tratamento.</li>
        <li>Nós tratamos os dados só para prestar o serviço e segundo as instruções da clínica, sem uso para outra finalidade.</li>
        <li>Mantemos as medidas de segurança descritas na Política de Privacidade e exigimos o mesmo do provedor de hospedagem.</li>
        <li>Pessoas da nossa equipe com acesso técnico ao sistema assumem dever de confidencialidade.</li>
        <li>Apoiamos a clínica no atendimento aos titulares e à ANPD, e avisamos sem demora sobre incidentes de segurança.</li>
        <li>No fim do contrato, os dados são apagados (ou devolvidos, se a clínica pedir antes), salvo guarda exigida por lei.</li>
        <li>A clínica deve cadastrar só os dados necessários: o sistema não precisa de CPF, diagnóstico ou prontuário.</li>
      </ul>

      <h2>4. Uso proibido</h2>
      <p>
        Não é permitido tentar acessar dados de outra clínica, testar a segurança sem autorização, sobrecarregar o serviço
        ou inserir dados obtidos de forma ilícita.
      </p>

      <h2>5. Disponibilidade e limitação</h2>
      <p>
        Fazemos o possível para manter o serviço disponível e com cópias de segurança, mas podem ocorrer interrupções para
        manutenção. {"[DEFINIR NÍVEL DE SERVIÇO, PREÇO, REAJUSTE E LIMITAÇÃO DE RESPONSABILIDADE]"}.
      </p>

      <h2>6. Encerramento</h2>
      <p>
        A clínica pode excluir a conta a qualquer momento em &quot;Privacidade e segurança&quot;. A exclusão apaga todos os
        dados da clínica de forma definitiva.
      </p>

      <h2>7. Foro</h2>
      <p>
        Lei brasileira. Foro de {"[CIDADE/UF]"}.
      </p>
    </>
  );
}
