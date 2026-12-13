#!/usr/bin/env node
/**
 * 出口市场情报 · 四段报告生成
 * ------------------------------------------------------------------
 * 职责：把取数结果编排成四段结构化报告，并给每个数字挂证据等级。
 * 铁律：无来源的数字不许进报告 —— 取不到就写 status: "待查"，不猜、不用"约"字蒙混。
 * 状态：骨架可用，功能终稿后增量升级。
 */

import { readFileSync } from 'node:fs';

/** 证据等级 */
export const EVIDENCE = { PRIMARY: 1, SECONDARY: 2, INTERNAL: 3 };

/** 四段字段数下限（与 PRD §七 A2 一致） */
export const SECTION_MIN_FIELDS = {
  buyer_map: 6,
  competition: 7,
  entry_barriers: 7,
  price_entry: 7,
};

/** 区间样本量阈值（低于此值不给区间） */
export const MIN_SAMPLE_SIZE = 5;

/** 禁词表（硬边界③④，机器可判） */
export const BANNED_WORDS = {
  no_result_promise: ['必然', '保证', '稳赚', '一定能', '包赚', '必过'],
  no_forecast: ['预计明年', '未来将', '将会达到', '预测'],
};

export function loadSchema(schemaPath) {
  return JSON.parse(readFileSync(schemaPath, 'utf8'));
}

/**
 * 组装带证据等级的数字条目。
 * @param {number|string} value
 * @param {number} level 1|2|3
 * @param {string} source 来源说明（必填）
 * @param {string} [unit]
 */
export function gradedNumber(value, level, source, unit) {
  if (!source) {
    // 铁律：无来源不进报告 → 退回待查
    return { status: '待查', note: '缺来源，按证据分级铁律不写入报告', missing: '来源', how_to_check: '需补来源或标注为待查' };
  }
  if (![1, 2, 3].includes(level)) throw new Error(`证据等级非法：${level}`);
  return { value, ...(unit ? { unit } : {}), evidence_level: level, source };
}

/** 判断类条目必须显式标注 */
export function judgement(text, basis) {
  return { judgement: text, is_judgment: true, basis: basis || '' };
}

/** 区间类条目：样本量不足则退回「暂不可给」 */
export function band({ low, mid, high, currency, trade_term, sample_size, source, level }) {
  if (!source) return { status: '待查', note: '区间缺来源，按铁律不写入报告' };
  if (!sample_size || sample_size < MIN_SAMPLE_SIZE) {
    return {
      status: '暂不可给',
      note: `有效样本 ${sample_size || 0} 条，低于阈值 ${MIN_SAMPLE_SIZE} 条`,
      missing: '样本量', how_to_check: `需补足至 ≥${MIN_SAMPLE_SIZE} 条一手样本`,
      source, evidence_level: level,
    };
  }
  return { low, mid, high, currency, trade_term, sample_size, source, evidence_level: level };
}

/** 全文禁词扫描（机器可判） */
export function scanBanned(text) {
  const hits = [];
  for (const [rule, words] of Object.entries(BANNED_WORDS)) {
    for (const w of words) if (text.includes(w)) hits.push({ rule, word: w });
  }
  return hits;
}

/** 组装报告头 + 四段 + 待查清单 + 边界声明 */
export function assemble({ meta, buyer_map, competition, entry_barriers, price_entry }) {
  const sections = { buyer_map, competition, entry_barriers, price_entry };
  const todo = [];
  let n = 0;
  for (const [sec, body] of Object.entries(sections)) {
    JSON.stringify(body).replace(/"待查"/g, (m) => {
      n += 1;
      todo.push({ id: `todo-${n}`, section: sec, missing: '字段值待查', how_to_check: '见对应字段 note' });
      return m;
    });
  }
  return {
    meta,
    buyer_map, competition, entry_barriers, price_entry,
    todo_list: todo,
    boundary_statement: {
      deliverable_is_report: true,
      evidence_graded: true,
      no_result_promise: true,
      no_forecast: true,
      confidential_desensitized: true,
    },
  };
}

// 主流程（骨架实现，功能终稿后增量升级）
if (process.argv[1] && process.argv[1].endsWith('build_report.mjs')) {
  console.log('[出口市场情报] build_report 骨架已就位，功能终稿后增量升级。');
}
