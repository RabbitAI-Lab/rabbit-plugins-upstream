#!/usr/bin/env node
/**
 * 出口市场情报 · SH 按次版计次付费薄壳
 * ------------------------------------------------------------------
 * 职责：调用公网计次服务端完成「预下单 → 402 → 付款 → 带凭证重试 → 取报告」。
 * 红线（Pay Skill 官方硬规矩）：
 *   - 后端源码不入包；本文件只是客户端薄壳
 *   - 包内禁密钥 / .env / 状态文件 / node_modules
 *   - 端点与凭证一律从环境变量读，包内不放任何真实值
 * 价格：服务端写死 ¥9.9/次（9.9），前端不传价、传了也忽略。
 *
 * 状态：骨架可用；计费入口随计次服务端公网部署开通。
 * 后端实现不入包（Pay Skill 红线：包内禁后端源码与密钥）
 */

const ENDPOINT = process.env.PAYD_ENDPOINT || '';
const TOKEN = process.env.PAYD_TOKEN || '';

/** 调用流程常量（与计次服务端接口契约一致） */
export const FLOW = {
  PRECREATE: 'POST {ENDPOINT}/orders',
  FULFILL: 'POST {ENDPOINT}/orders/{orderNo}/fulfill',
  PAYMENT_LINK_HEADER: 'amtPaymentLink',
  PAYMENT_PROOF_HEADER: 'Payment-Proof',
  STATUS_NEED_PAYMENT: 402,
  STATUS_OK: 200,
};

export class NeedPaymentError extends Error {
  constructor(paymentLink, orderNo) {
    super('需先完成支付（HTTP 402）');
    this.name = 'NeedPaymentError';
    this.paymentLink = paymentLink;
    this.orderNo = orderNo;
  }
}

/** ① 预下单 → 期望 402 + amtPaymentLink 响应头 */
export async function precreate({ industry, market, sections }) {
  if (!ENDPOINT) throw new Error('缺少环境变量 PAYD_ENDPOINT');
  if (!industry || !market) throw new Error('industry 与 market 均为必填，不猜');

  const res = await fetch(FLOW.PRECREATE.replace('{ENDPOINT}', ENDPOINT), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) },
    body: JSON.stringify({
      industry,
      market,
      ...(sections && sections.length ? { sections } : {}),
      // 注意：不传 price / amount —— 价格服务端写死，前端传价会被忽略
    }),
  });

  if (res.status === FLOW.STATUS_NEED_PAYMENT) {
    const paymentLink = res.headers.get(FLOW.PAYMENT_LINK_HEADER);
    const body = await res.json().catch(() => ({}));
    throw new NeedPaymentError(paymentLink, body.order_no || body.out_trade_no);
  }
  if (res.status !== FLOW.STATUS_OK) {
    throw new Error(`预下单异常：HTTP ${res.status}`);
  }
  return res.json();
}

/** ④ 带 Payment-Proof 重试 → 期望 200 返回报告 */
export async function fulfill({ orderNo, paymentProof }) {
  if (!orderNo || !paymentProof) throw new Error('orderNo 与 paymentProof 均为必填');

  const res = await fetch(FLOW.FULFILL.replace('{ENDPOINT}', ENDPOINT).replace('{orderNo}', orderNo), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      [FLOW.PAYMENT_PROOF_HEADER]: paymentProof,
      ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
    },
    body: JSON.stringify({ order_no: orderNo }),
  });

  if (res.status === FLOW.STATUS_NEED_PAYMENT) {
    throw new NeedPaymentError(res.headers.get(FLOW.PAYMENT_LINK_HEADER), orderNo);
  }
  if (res.status !== FLOW.STATUS_OK) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`履约失败：HTTP ${res.status} ${body.code || ''} ${body.msg || ''}`);
  }
  return res.json();
}

/**
 * 完整编排：预下单 →（用户付款）→ 履约取报告
 * @param {{industry:string, market:string, sections?:string[], pay:()=>Promise<string>}} input
 */
export async function runReport(input) {
  const order = await precreate(input).catch((e) => {
    if (e instanceof NeedPaymentError) return { order_no: e.orderNo, payment_link: e.paymentLink };
    throw e;
  });
  if (order.payment_link) {
    const proof = await input.pay(order.payment_link); // 用户完成支付后取得凭证
    return fulfill({ orderNo: order.order_no, paymentProof: proof });
  }
  return order;
}
