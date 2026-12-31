export const checks = [
  ['Oferta e página dizem a mesma coisa?', 'Compare a promessa do anúncio com o título e a primeira tela da página.'],
  ['Página explica região e condições relevantes?', 'Confira onde você atende, disponibilidade e condições reais.'],
  ['CTA principal aparece e é legível no celular?', 'Teste a primeira tela e o tamanho do botão em um telefone.'],
  ['Link de contato chega ao destino esperado?', 'Abra o destino e confirme o canal comercial. Não envie a mensagem.'],
  ['Formulário próprio passou por teste autorizado com confirmação?', 'Teste seu próprio formulário com dados de teste e confirmação aceita.'],
  ['Meta de conversão está definida e validada?', 'Confira o evento correto e como distinguir contato de venda.']
];

const answerTypes = new Set(['yes', 'no', 'unknown', 'na']);

export function checklist(answers) {
  // Array.from includes holes so a sparse array cannot pass validation.
  if (!Array.isArray(answers) || answers.length !== checks.length ||
      Array.from(answers).some(answer => !answerTypes.has(answer))) {
    throw new Error('Respostas inválidas.');
  }
  return {
    confirmed: answers.filter(answer => answer === 'yes').length,
    applicable: answers.filter(answer => answer !== 'na').length,
    failed: answers.flatMap((answer, index) => answer === 'no' ? [index] : []),
    unknown: answers.flatMap((answer, index) => answer === 'unknown' ? [index] : [])
  };
}

function validationError(message, fields) {
  return Object.assign(new Error(message), { fields });
}

function numeric(raw, name, field, integer = false) {
  if (raw === '' || raw === null || raw === undefined) return null;
  if (typeof raw !== 'number' && (typeof raw !== 'string' || !/^\d+(?:\.\d+)?$/.test(raw))) {
    throw validationError(name + ': informe um número não negativo, sem notação científica.', [field]);
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || (integer && !Number.isSafeInteger(n))) {
    throw validationError(name + ': informe ' + (integer ? 'um número inteiro' : 'um número válido') + ' não negativo.', [field]);
  }
  return n;
}

const ratio = (n, d, why) =>
  n === null || d === null ? { value: null, reason: 'dado não preenchido' } :
  d === 0 ? { value: null, reason: why } :
  !Number.isFinite(n / d) ? { value: null, reason: 'valor fora do intervalo de cálculo' } :
  { value: n / d, reason: null };

export function calculate(raw) {
  const spend = numeric(raw.spend, 'Gasto', 'spend');
  const contacts = numeric(raw.contacts, 'Contatos', 'contacts', true);
  const qualified = numeric(raw.qualified, 'Oportunidades', 'qualified', true);
  const customers = numeric(raw.customers, 'Clientes', 'customers', true);
  const revenue = numeric(raw.revenue, 'Receita', 'revenue');

  const inconsistent = [];
  if (contacts !== null && qualified !== null && qualified > contacts) inconsistent.push('contacts', 'qualified');
  if (qualified !== null && customers !== null && customers > qualified) inconsistent.push('qualified', 'customers');
  if (contacts !== null && customers !== null && customers > contacts) inconsistent.push('contacts', 'customers');
  if (inconsistent.length) {
    throw validationError('Em uma mesma coorte, clientes ≤ oportunidades qualificadas ≤ contatos. Confira os períodos e dados.', [...new Set(inconsistent)]);
  }

  return {
    cpl: ratio(spend, contacts, 'sem contatos'),
    cpql: ratio(spend, qualified, 'sem oportunidades'),
    customerCost: ratio(spend, customers, 'sem clientes'),
    qualification: ratio(qualified, contacts, 'sem contatos'),
    conversion: ratio(customers, qualified, 'sem oportunidades'),
    roas: ratio(revenue, spend, 'gasto zero')
  };
}

const money = n => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
const percent = n => new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 }).format(n);
const multiple = n => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(n) + '×';
const resultLabels = [
  ['cpl', 'Custo por contato', money],
  ['cpql', 'Custo por oportunidade', money],
  ['customerCost', 'Custo de mídia por cliente', money],
  ['qualification', 'Qualificação', percent],
  ['conversion', 'Conversão oportunidade → cliente', percent],
  ['roas', 'ROAS atribuído', multiple]
];

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

if (typeof document !== 'undefined') {
  const fields = document.querySelector('#check-fields');
  const checkForm = document.querySelector('#check-form');
  const checkResult = document.querySelector('#check-result');
  const values = [
    ['unknown', 'Ainda não testei'],
    ['yes', 'Sim, conferido'],
    ['no', 'Não funciona / não está adequado'],
    ['na', 'Não se aplica']
  ];
  let checkRendered = false;

  for (const [index, [question]] of checks.entries()) {
    const box = node('fieldset');
    const legend = node('legend', question);
    const label = node('label', 'Resultado');
    const select = node('select');
    select.id = 'answer-' + index;
    select.name = select.id;
    label.htmlFor = select.id;
    for (const [value, caption] of values) {
      const option = node('option', caption);
      option.value = value;
      select.append(option);
    }
    box.append(legend, label, select);
    fields.append(box);
  }

  checkForm.addEventListener('submit', event => {
    event.preventDefault();
    const answers = checks.map((_, index) => checkForm.elements['answer-' + index].value);
    const result = checklist(answers);
    checkResult.replaceChildren(node('strong', result.applicable === 0
      ? 'Nenhuma verificação aplicável'
      : result.confirmed + ' de ' + result.applicable + ' verificações confirmadas.'));
    for (const [group, label] of [[result.failed, 'Não está adequado'], [result.unknown, 'Falta verificar']]) {
      if (!group.length) continue;
      checkResult.append(node('h3', label));
      const list = node('ul');
      for (const index of group) list.append(node('li', checks[index][0] + ' ' + checks[index][1]));
      checkResult.append(list);
    }
    if (!result.failed.length && !result.unknown.length && result.applicable > 0) {
      checkResult.append(node('p', 'Etapas aplicáveis conferidas. Isso não comprova taxa de conversão ou venda.'));
    }
    checkRendered = true;
  });
  function invalidateChecklist() {
    if (!checkRendered) return;
    checkRendered = false;
    checkResult.textContent = 'Respostas alteradas. Veja os próximos passos novamente.';
  }
  checkForm.addEventListener('input', invalidateChecklist);
  checkForm.addEventListener('change', invalidateChecklist);
  checkForm.addEventListener('reset', () => {
    checkRendered = false;
    checkResult.textContent = 'Responda às perguntas. Ainda não testei é diferente de falha.';
  });

  const form = document.querySelector('#cost-form');
  const costResult = document.querySelector('#cost-result');
  const inputs = [...form.querySelectorAll('input')];
  let costRendered = false;

  // Place each error beside the input it describes.
  for (const input of inputs) {
    const error = node('p');
    error.id = input.id + '-error';
    error.className = 'field-error';
    error.hidden = true;
    input.setAttribute('aria-describedby', error.id);
    input.after(error);
  }
  function clearErrors() {
    for (const input of inputs) {
      input.removeAttribute('aria-invalid');
      const error = document.getElementById(input.id + '-error');
      error.hidden = true;
      error.textContent = '';
    }
    costResult.classList.remove('error');
  }
  function showError(error) {
    const invalid = inputs.filter(input => error.fields?.includes(input.name));
    for (const input of invalid) {
      input.setAttribute('aria-invalid', 'true');
      const message = document.getElementById(input.id + '-error');
      message.textContent = error.message;
      message.hidden = false;
    }
    costResult.textContent = error.message;
    costResult.classList.add('error');
    invalid[0]?.focus();
  }
  function renderCost() {
    clearErrors();
    costRendered = true;
    try {
      // The form uses novalidate so we can identify and describe each error.
      for (const input of inputs) {
        if (input.validity.badInput || input.validity.rangeUnderflow) {
          throw validationError('Informe um número não negativo válido.', [input.name]);
        }
        if (input.validity.stepMismatch) {
          const message = input.step === '1'
            ? 'Informe um número inteiro.'
            : 'Informe o valor em reais com até duas casas decimais.';
          throw validationError(message, [input.name]);
        }
      }
      const data = calculate(Object.fromEntries(new FormData(form)));
      const list = node('dl');
      for (const [key, label, format] of resultLabels) {
        const entry = data[key];
        list.append(node('dt', label), node('dd', entry.value === null
          ? 'Não calculável (' + entry.reason + ')' : format(entry.value)));
      }
      costResult.replaceChildren(list);
    } catch (error) {
      showError(error);
    }
  }
  function invalidateCost() {
    if (!costRendered) return;
    costRendered = false;
    clearErrors();
    costResult.textContent = 'Dados alterados. Calcule novamente para atualizar os resultados.';
  }
  form.addEventListener('input', invalidateCost);
  form.addEventListener('change', invalidateCost);
  form.addEventListener('submit', event => {
    event.preventDefault();
    renderCost();
  });
  form.addEventListener('reset', () => {
    costRendered = false;
    clearErrors();
    costResult.textContent = 'Preencha os dados para calcular.';
  });
  document.querySelector('#example').addEventListener('click', () => {
    for (const [name, value] of Object.entries({ spend: '300', contacts: '12', qualified: '6', customers: '2', revenue: '900' })) {
      form.elements[name].value = value;
    }
    renderCost();
  });

  // A failed or blocked module leaves forms disabled, preventing a GET submission.
  for (const control of document.querySelectorAll('#check-form button, #cost-form input, #cost-form button')) {
    control.disabled = false;
  }
}
