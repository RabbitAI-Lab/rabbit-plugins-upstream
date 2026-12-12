#!/usr/bin/env python3
# 出口市场情报 · 证据分级校验器
# ------------------------------------------------------------------
# 职责：对已生成报告做「每个数字必须带证据等级 + 来源」的机器校验。
# 退出码：0 = 全过；1 = 有违规（供 CI/回归调用）。
# 判据：每个数字必须有 level + source，缺一即判不通过。

import json
import sys

VALID_LEVELS = {1, 2, 3}
MIN_SAMPLE_SIZE = 5
NUMBER_KEYS = {
    'value', 'low', 'mid', 'high', 'share', 'sample_size', 'range_low', 'range_high',
    'amount', 'count', 'percent', 'duration_days', 'weeks', 'months',
}


def walk(node, path, out):
    """遍历报告，收集所有数值型字段及其所在对象。"""
    if isinstance(node, list):
        for i, v in enumerate(node):
            walk(v, '%s[%d]' % (path, i), out)
        return
    if isinstance(node, dict):
        for k, v in node.items():
            p = '%s.%s' % (path, k) if path else k
            if k in NUMBER_KEYS and isinstance(v, (int, float)) and not isinstance(v, bool):
                out.append({'path': p, 'key': k, 'value': v, 'node': node})
            else:
                walk(v, p, out)


def collect_pending(node, out):
    """收集所有 status == '待查' 的对象。"""
    if isinstance(node, list):
        for v in node:
            collect_pending(v, out)
        return
    if isinstance(node, dict):
        if node.get('status') == '待查':
            out.append(node)
        for v in node.values():
            collect_pending(v, out)


def collect_data_points(node, out, path=''):
    """收集全部数据点对象（含纯文本条目），记录其路径。"""
    if isinstance(node, list):
        for i, v in enumerate(node):
            collect_data_points(v, out, '%s[%d]' % (path, i))
        return
    if isinstance(node, dict):
        if is_data_point(node):
            summary = ''
            for k in ('value', 'country', 'name', 'type', 'requirement', 'item', 'risk', 'action', 'driver'):
                if k in node:
                    summary = '%s=%s' % (k, node[k])
                    break
            out.append({'path': path or '(root)', 'node': node, 'summary': summary})
        for k, v in node.items():
            collect_data_points(v, out, '%s.%s' % (path, k) if path else k)


def collect_unmarked_judgement(node, out):
    """收集有 judgement 但没标 is_judgment 的对象。"""
    if isinstance(node, list):
        for v in node:
            collect_unmarked_judgement(v, out)
        return
    if isinstance(node, dict):
        if 'judgement' in node and node.get('is_judgment') is not True:
            out.append(str(node.get('judgement'))[:30])
        for v in node.values():
            collect_unmarked_judgement(v, out)


def is_data_point(node):
    """判定一个对象是否算「数据点」——带数值、或自带 source / evidence_level 声明的条目。

    A3/A4 的口径是「每个数字必须带等级和来源」；但纯文本数据点（如国别条目
    {"country":"越南","source":...,"evidence_level":1}）同样要可追溯，否则
    文本字段就能绕过证据分级。因此数据点口径放宽到：含数值键，或自带
    source / evidence_level 声明。
    """
    if not isinstance(node, dict):
        return False
    if any(k in node for k in NUMBER_KEYS):
        return True
    return ('source' in node) or ('evidence_level' in node)


def check_evidence(report):
    """对报告跑证据分级校验。返回 {'pass': bool, 'issues': [...]}"""
    issues = []
    nums = []
    walk(report, '', nums)

    # 收集全部数据点（含纯文本条目），逐个校验等级与来源
    points = []
    collect_data_points(report, points)
    for p in points:
        node = p['node']
        if node.get('status') in ('待查', '暂不可给'):
            continue  # 待查条目不算无源数字
        if node.get('evidence_level') not in VALID_LEVELS:
            issues.append({'type': 'A3', 'path': p['path'],
                           'msg': '缺证据等级或等级非法（%s）' % p.get('summary', '')})
        if not node.get('source'):
            issues.append({'type': 'A4', 'path': p['path'],
                           'msg': '无来源的数据点（%s）' % p.get('summary', '')})

    for item in nums:
        node = item['node']
        path = item['path']
        key = item['key']
        if node.get('status') in ('待查', '暂不可给'):
            continue
        if node.get('evidence_level') not in VALID_LEVELS:
            issues.append({'type': 'A3', 'path': path,
                           'msg': '缺证据等级（值 %s）' % item['value']})
        if not node.get('source'):
            issues.append({'type': 'A4', 'path': path,
                           'msg': '无来源的数字（值 %s）' % item['value']})

    # A6：区间必须带样本量且达标
    for item in nums:
        node = item['node']
        if item['key'] not in ('low', 'high'):
            continue
        if node.get('status') == '暂不可给':
            continue
        ss = node.get('sample_size')
        if not isinstance(ss, (int, float)) or ss < MIN_SAMPLE_SIZE:
            issues.append({'type': 'A6', 'path': item['path'],
                           'msg': '区间缺样本量或低于阈值 %d' % MIN_SAMPLE_SIZE})

    # A5：正文待查处数不得超过待查清单条目数
    todo_count = len(report.get('todo_list') or [])
    pending = []
    collect_pending(report, pending)
    if len(pending) > todo_count:
        issues.append({'type': 'A5', 'path': 'todo_list',
                       'msg': '正文待查 %d 处 > 待查清单 %d 条' % (len(pending), todo_count)})

    # A11：判断类必须显式标注
    unmarked = []
    collect_unmarked_judgement(report, unmarked)
    for j in unmarked:
        issues.append({'type': 'A11', 'path': 'judgement', 'msg': '判断未标 is_judgment：%s' % j})

    return {'pass': len(issues) == 0, 'issues': issues}


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print('用法：python3 evidence.py <report.json>', file=sys.stderr)
        sys.exit(2)
    with open(sys.argv[1], 'r', encoding='utf-8') as f:
        report = json.load(f)
    result = check_evidence(report)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    sys.exit(0 if result['pass'] else 1)
