import { readPublic, prose } from "./project-context.mjs";
// Only prefill explicit alternatives, never infer slots from a time range.
function sessionOptions(text) {
  const clock = /(?:上午|下午|晚上)\s*(?:1[0-2]|[1-9])\s*点(?:半|[0-5]?\d分)?|(?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s*(?:am|pm)\b|(?:[01]?\d|2[0-3]):[0-5]\d/gi;
  const candidates = [];
  for (const line of text.split(/[。！？!?;；\n]/)) {
    if (!/(?:两场|场次|可选|choose|sessions?|slots?)/i.test(line)) continue;
    const times = [...line.matchAll(clock)];
    if (times.length !== 2) continue;
    const [a,b] = times;
    if (!/^\s*(?:或(?:者)?|or)\s*$/i.test(line.slice(a.index+a[0].length,b.index))) continue;
    if (/\d/.test(line[a.index-1] || "") || /\d/.test(line[b.index+b[0].length] || "")) continue;
    if (a[0].toLowerCase() !== b[0].toLowerCase()) candidates.push({times: [a[0], b[0]], beijing: line.includes("北京时间")});
  }
  return candidates.length === 1 ? candidates[0] : null;
}
export function propose({ file, language = "en", title }) {
  const raw = readPublic(file),
    text = /\.(txt|md)$/i.test(file) ? raw : prose(raw);
  const zh = language === "zh";
  const type = /waitlist|候补|内测/i.test(text)
    ? "waitlist"
    : /event|workshop|活动|报名|工作坊/i.test(text)
      ? "event-registration"
      : /feedback|survey|反馈|满意度/i.test(text)
        ? "product-feedback"
        : "contact-form";
  const names = {
    "contact-form": ["Contact us", "联系我们"],
    "event-registration": ["Event registration", "活动报名"],
    waitlist: ["Join the waitlist", "加入候补名单"],
    "product-feedback": ["Product feedback", "产品反馈"],
  };
  const fields =
    type === "product-feedback"
      ? [
          {
            type: "rating",
            label: zh ? "整体体验如何？" : "How was your experience?",
            required: true,
          },
        ]
      : [
          {
            type: "email",
            label: zh ? "联系邮箱" : "Contact email",
            required: true,
          },
        ];
  const session = type === "event-registration" && sessionOptions(text);
  if (session) fields.unshift({
    type: "single",
    label: zh ? (session.beijing ? "请选择场次（北京时间）" : "请选择场次")
      : (session.beijing ? "Choose a session (Beijing time)" : "Choose a session"),
    options: session.times,
    required: true,
  });
  if (type !== "waitlist")
    fields.push({
      type: "textarea",
      label: zh ? "补充说明" : "Additional details",
      required: false,
    });
  return {
    local: true,
    template: type,
    reviewRequired: true,
    draft: { language, title: title || names[type][+zh], embed: true, fields },
  };
}
export function diagnose({ views, starts, completed }) {
  if (
    ![views, starts, completed].every((n) => Number.isSafeInteger(n) && n >= 0)
  )
    throw Error("Supply aggregate view, start and completion counts");
  const coherent = views >= starts && starts >= completed;
  const recommendations = [];
  if (!coherent || views < 20)
    recommendations.push(
      "Check the reporting window and collect more visits before drawing conclusions.",
    );
  else {
    if (views - starts >= starts - completed)
      recommendations.push(
        "Check CTA visibility and the first question on mobile.",
      );
    if (starts > completed)
      recommendations.push(
        "Review required fields, error messages and form length. Test one change at a time.",
      );
  }
  return {
    local: true,
    viewToStart: coherent && views ? starts / views : null,
    startToCompletion: coherent && starts ? completed / starts : null,
    recommendations,
  };
}
