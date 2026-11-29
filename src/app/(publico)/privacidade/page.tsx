import { OPERATOR, TERMS_VERSION } from "@/lib/legal";

export const metadata = { title: "Política de Privacidade — FisioRepasse" };

export default function PrivacyPolicy() {
  return (
    <>
      <h1>Política de Privacidade</h1>
      <p className="muted">Versão {TERMS_VERSION}. Documento em rascunho, sujeito a revisão jurídica.</p>

      <h2>1. Quem somos e qual o nosso papel</h2>
      <p>
        O FisioRepasse é um sistema usado por clínicas de fisioterapia para calcular o repasse das profissionais a partir
        da agenda de atendimentos. É mantido por {OPERATOR.name} (&quot;nós&quot;).
      </p>
      <ul>
        <li>
          <strong>Dados dos pacientes e das profissionais</strong> que a clínica cadastra ou importa: a <strong>clínica é a
          controladora</strong> (decide por que e como os dados são tratados) e nós somos <strong>operadores</strong>
          (tratamos os dados só para prestar o serviço, conforme as instruções da clínica — LGPD, art. 39).
        </li>
        <li>
          <strong>Dados de quem usa o sistema</strong> (nome, e-mail, registros de acesso): nós somos controladores.
        </li>
      </ul>

      <h2>2. Quais dados tratamos</h2>
      <ul>
        <li><strong>Pacientes:</strong> nome, data e hora do atendimento, especialidade realizada e convênio. A especialidade
          ligada a uma pessoa é <strong>dado pessoal sensível referente à saúde</strong> (art. 5º, II, e art. 11).</li>
        <li><strong>Profissionais:</strong> nome, especialidades, convênios atendidos, horários, percentual de repasse e observações.</li>
        <li><strong>Usuários do sistema:</strong> nome, e-mail, senha (guardada só como hash bcrypt), endereço IP e
          registro das ações feitas no sistema.</li>
      </ul>
      <p>Não pedimos nem guardamos CPF, diagnóstico, prontuário, endereço ou contato dos pacientes.</p>

      <h2>3. Para que e com qual base legal</h2>
      <ul>
        <li>Calcular e documentar o repasse das profissionais — execução do contrato entre a clínica e as profissionais e
          exercício regular de direitos (art. 7º, V e VI; art. 11, II, d).</li>
        <li>Dados de saúde dos pacientes — tratados pela clínica para a tutela da saúde e para o cumprimento de obrigações
          legais e regulatórias (art. 11, II, a e f). A definição final da base legal é da clínica, como controladora.</li>
        <li>Conta, segurança e prevenção a fraudes (registros de acesso) — legítimo interesse e cumprimento de obrigação
          legal (art. 7º, II e IX; Marco Civil da Internet, art. 15).</li>
      </ul>
      <p>Os dados não são usados para publicidade, não são vendidos e não são usados para treinar sistemas de terceiros.</p>

      <h2>4. Como protegemos</h2>
      <ul>
        <li>Conexão sempre criptografada (HTTPS com HSTS).</li>
        <li>Nomes de pacientes criptografados no banco de dados (AES-256-GCM), com chave guardada fora do banco.</li>
        <li>Separação entre clínicas: cada clínica só acessa os próprios dados.</li>
        <li>Senhas com hash bcrypt, bloqueio após tentativas erradas, sessão que expira em 8 horas.</li>
        <li>Registro de atividades (quem acessou, importou, exportou ou apagou dados).</li>
        <li>Cabeçalhos de segurança e política de conteúdo (CSP) contra ataques ao navegador.</li>
      </ul>

      <h2>5. Com quem compartilhamos</h2>
      <p>
        Apenas com o provedor de hospedagem que roda o sistema e guarda o banco de dados ({"[NOME DO PROVEDOR E REGIÃO DOS SERVIDORES]"}).
        Se os servidores ficarem fora do Brasil, a transferência internacional segue o art. 33 da LGPD
        ({"[INDICAR O MECANISMO: cláusulas-padrão contratuais da ANPD ou outro]"}). Não compartilhamos com mais ninguém,
        salvo ordem judicial ou obrigação legal.
      </p>

      <h2>6. Por quanto tempo guardamos</h2>
      <ul>
        <li>Atendimentos: pelo prazo que a clínica definir. O sistema tem uma ferramenta de anonimização por data.</li>
        <li>Registros de acesso: no mínimo 6 meses (Marco Civil da Internet, art. 15).</li>
        <li>Ao encerrar a conta, todos os dados da clínica são apagados. As cópias de segurança são eliminadas no ciclo
          de rotação delas ({"[PRAZO, ex.: 30 dias]"}).</li>
      </ul>

      <h2>7. Direitos dos titulares</h2>
      <p>
        Pacientes e profissionais podem pedir confirmação, acesso, correção, anonimização, portabilidade, eliminação e
        informações sobre compartilhamento (art. 18). Como a clínica é a controladora, <strong>o pedido deve ser feito à
        clínica</strong>, pelo encarregado (DPO) que ela indicar. O sistema tem ferramentas para a clínica atender esses
        pedidos. Se o pedido chegar a nós, encaminhamos à clínica.
      </p>

      <h2>8. Incidentes de segurança</h2>
      <p>
        Se houver um incidente que possa causar risco ou dano relevante, avisamos a clínica sem demora, com as
        informações necessárias para que ela comunique a ANPD e os titulares no prazo da regulamentação
        (Resolução CD/ANPD nº 15/2024).
      </p>
    </>
  );
}
