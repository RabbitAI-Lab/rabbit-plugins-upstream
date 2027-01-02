import { createHash } from 'node:crypto'
import { build, check, html, json, parse, publicText, record } from './local.mjs'

function copy(value, max, label) {
  const text = publicText(value, max, label)
  check(!/[<>\r\n]|javascript:/i.test(text), 'Use one line of plain text for ' + label + '.')
  return text
}
function prompt(value, label) {
  const question = copy(value, 80, label)
  check(
    !/password|credit.card|card.number|\bcvv\b|social security|passport|government id|bank account|medical history|密码|身份证/i.test(
      question,
    ),
    'Remove sensitive questions. Collect only the information needed for this waitlist.',
  )
  return question
}
function schemaOf(spec, labels) {
  check(
    record(spec) && Object.keys(spec).every((k) => ['title', 'intro', 'consent', 'fields'].includes(k)),
    'Use title, intro, consent and fields only. Start with an example.',
  )
  const title = copy(spec.title, 80, 'title')
  const consent = prompt(spec.consent, 'notification permission')
  const fields = spec.fields === undefined ? [] : spec.fields
  check(Array.isArray(fields) && fields.length <= 18, 'Include at most 18 extra fields.')
  const properties = Object.create(null)
  properties.email = { type: 'string', format: 'email', title: labels.email }
  const required = ['email']
  const seenLabels = new Set(['email address', labels.email.toLowerCase(), consent.toLowerCase()])
  for (const [i, field] of fields.entries()) {
    const place = 'field ' + (i + 1)
    check(
      record(field) &&
        Object.keys(field).every((k) => ['key', 'label', 'type', 'options', 'required'].includes(k)),
      'Check the keys for ' + place + '.',
    )
    const key = field.key
    check(
      typeof key === 'string' &&
        /^[a-z][a-z0-9_]{0,39}$/.test(key) &&
        !['consent', 'constructor', 'prototype'].includes(key) &&
        !Object.hasOwn(properties, key),
      'Choose a unique lowercase key for ' + place + '.',
    )
    check(['text', 'date', 'choice'].includes(field.type), 'Choose text, date or choice for ' + place + '.')
    check(
      field.required === undefined || typeof field.required === 'boolean',
      'Use a boolean required flag for ' + place + '.',
    )
    const label = prompt(field.label, place)
    check(!seenLabels.has(label.toLowerCase()), 'Repeated label in ' + place + '.')
    seenLabels.add(label.toLowerCase())
    const p = { type: 'string', title: label }
    if (field.type === 'choice') {
      check(
        Array.isArray(field.options) && field.options.length >= 2 && field.options.length <= 20,
        'Provide 2–20 options in ' + place + '.',
      )
      p.enum = field.options.map((o) => copy(o, 60, 'option'))
      check(
        new Set(p.enum.map((o) => o.toLowerCase())).size === p.enum.length,
        'Remove repeated choices in ' + place + '.',
      )
    } else {
      check(!Object.hasOwn(field, 'options'), 'Only choice fields can have options.')
      if (field.type === 'date') p.format = 'date'
    }
    if (field.required) required.push(key)
    properties[key] = p
  }
  properties.consent = { type: 'boolean', const: true, title: consent }
  required.push('consent')
  const schema = { title, type: 'object', properties, required }
  check(Buffer.byteLength(json(schema)) <= 52000, 'Shorten the form to fit the 52 KB importer limit.')
  return schema
}
function control(p, required, labels) {
  const label = html(p.title) + (required ? '&nbsp;<span aria-hidden="true">*</span>' : '')
  if (p.type === 'boolean')
    return '<label class="consent"><input type="checkbox" required> <b>' + label + '</b></label>'
  const must = required ? ' required' : ''
  const input = p.enum
    ? '<select' +
      must +
      '><option value="">' + labels.select + '</option>' +
      p.enum.map((option) => '<option>' + html(option) + '</option>').join('') +
      '</select>'
    : '<input autocomplete="off" type="' + (p.format || 'text') + '"' + must + '>'
  return '<label>' + label + input + '</label>'
}
// The form never submits. No named controls, persistence, cookies or requests.
const messages = {
  "en": {
    "email": "Email address",
    "select": "Choose one",
    "preview": "Preview",
    "local": "Local preview · Use sample data only",
    "required": "* Required. This preview sends and saves nothing.",
    "check": "Check my answers",
    "clear": "Clear",
    "enable": "Enable JavaScript for local validation.",
    "ok": "Looks good. Nothing was sent or saved.",
    "invalid": "Check the highlighted fields."
  },
  "zh": {
    "email": "邮箱地址",
    "select": "请选择",
    "preview": "预览",
    "local": "本地预览 · 请用示例数据填写",
    "required": "* 为必填项。预览不会发送或保存你的信息。",
    "check": "检查填写内容",
    "clear": "清空",
    "enable": "请启用 JavaScript 来检查填写内容。",
    "ok": "检查通过。未发送或保存任何内容。",
    "invalid": "请检查标出的字段。"
  },
  "ja": {
    "email": "メールアドレス",
    "select": "選択してください",
    "preview": "プレビュー",
    "local": "ローカルプレビュー · テスト用の情報を入力してください",
    "required": "* は必須項目です。入力内容は送信も保存もされません。",
    "check": "入力内容を確認",
    "clear": "入力をクリア",
    "enable": "入力内容を確認するには JavaScript を有効にしてください。",
    "ok": "入力内容に問題はありません。送信も保存もされていません。",
    "invalid": "強調表示された項目を確認してください。"
  },
  "fr": {
    "email": "Adresse e-mail",
    "select": "Choisissez une option",
    "preview": "Aperçu",
    "local": "Aperçu local · Utilisez des données fictives",
    "required": "* Champ obligatoire. Aucune donnée ne sera envoyée ni enregistrée.",
    "check": "Vérifier mes réponses",
    "clear": "Effacer",
    "enable": "Activez JavaScript pour vérifier les réponses.",
    "ok": "Tout est en ordre. Rien n’a été envoyé ni enregistré.",
    "invalid": "Vérifiez les champs en surbrillance."
  },
  "de": {
    "email": "E-Mail-Adresse",
    "select": "Bitte auswählen",
    "preview": "Vorschau",
    "local": "Lokale Vorschau · Bitte nur Testdaten eingeben",
    "required": "* Pflichtfeld. Eingaben werden weder gesendet noch gespeichert.",
    "check": "Eingaben prüfen",
    "clear": "Zurücksetzen",
    "enable": "Aktivieren Sie JavaScript, um die Eingaben zu prüfen.",
    "ok": "Alles in Ordnung. Es wurde nichts gesendet oder gespeichert.",
    "invalid": "Bitte prüfen Sie die markierten Felder."
  },
  "es": {
    "email": "Correo electrónico",
    "select": "Elige una opción",
    "preview": "Vista previa",
    "local": "Vista previa local · Usa solo datos ficticios",
    "required": "* Campo obligatorio. No se enviará ni guardará ningún dato.",
    "check": "Revisar respuestas",
    "clear": "Borrar",
    "enable": "Activa JavaScript para revisar las respuestas.",
    "ok": "Todo en orden. No se ha enviado ni guardado nada.",
    "invalid": "Revisa los campos resaltados."
  },
  "pt-BR": {
    "email": "E-mail",
    "select": "Escolha uma opção",
    "preview": "Prévia",
    "local": "Prévia local · Use apenas dados fictícios",
    "required": "* Campo obrigatório. Nenhum dado será enviado ou salvo.",
    "check": "Conferir respostas",
    "clear": "Limpar",
    "enable": "Ative o JavaScript para conferir as respostas.",
    "ok": "Tudo certo. Nada foi enviado ou salvo.",
    "invalid": "Confira os campos destacados."
  }
}
build((text, name, lang) => {
  const labels = messages[lang]
  const script = `const form=document.querySelector('form')
const status=document.getElementById('result')
form.addEventListener('submit',e=>e.preventDefault())
form.addEventListener('input',()=>{status.textContent=''})
form.addEventListener('reset',()=>{status.textContent=''})
document.getElementById('check').addEventListener('click',()=>{
  status.textContent=form.reportValidity()?${JSON.stringify(labels.ok)}:${JSON.stringify(labels.invalid)}
})`
const hash = createHash('sha256').update(script).digest('base64')

  const spec = parse(text)
  const schema = schemaOf(spec, labels)
  const title = html(schema.title)
  const intro = spec.intro === undefined ? '' : '<p>' + html(copy(spec.intro, 240, 'intro')) + '</p>'
  const list = Object.entries(schema.properties)
    .map(([key, p]) => control(p, schema.required.includes(key), labels))
    .join('\n')
  const page = `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8">
<meta name="robots" content="noindex,nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${hash}'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · ${labels.preview}</title>
<style>
*{box-sizing:border-box}body{background:#f3f6f4;color:#142c24;font:16px/1.5 system-ui;padding:5vh 4vw;margin:0}
main{max-width:35rem;margin:auto;border:1px solid #dae4dd;background:#fff;border-radius:1.25rem;padding:clamp(1.2rem,5vw,2.5rem);overflow-wrap:anywhere}
h1{font-size:clamp(1.8rem,5vw,2.7rem);line-height:1.12;letter-spacing:-.045em;margin:.8rem 0}
p,small{color:#53675c}small{font-size:.87rem}label{display:block;margin:1.2rem 0;font-weight:600}span{color:#9f392d}
input,select,button{font:inherit;border-radius:.65rem}input,select{color:inherit;background:white;border:1px solid #acbdb3;width:100%;padding:.75rem;margin-top:.35rem;font-weight:400}
.consent{display:flex;gap:.6rem;align-items:flex-start}.consent b{font-weight:450}.consent input{width:1.2rem;height:1.2rem;flex:none;accent-color:#006a4b;margin:.15rem 0 0}
button{cursor:pointer;background:#006a4b;color:white;padding:.75rem 1rem;border:none;font-weight:600}button[type=reset]{color:#275144;background:transparent}
:focus-visible{outline:3px solid #008861;outline-offset:3px}#result{color:#006a4b;margin:1rem 0 0}
</style></head><body><main><small>${labels.local}</small>
<h1>${title}</h1>${intro}
<small>${labels.required}</small>
<form autocomplete="off" method="dialog">
${list}
<button type="button" id="check">${labels.check}</button>
<button type="reset">${labels.clear}</button>
<p id="result" role="status"></p>
<noscript>${labels.enable}</noscript>
</form></main><script>${script}</script></body></html>
`
  return { 'waitlist.html': page, 'waitlist.schema.json': json(schema) }
})
