#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import sys
import re
import csv
from pathlib import Path

PHONE_RE = re.compile(r'\b(1[3-9]\d{9})\b')
PREFIX_RE = re.compile(r'^\s*(?:\d+[\.、．]|\d+\s*[-–—]\s*)\s*')

def parse_line(line):
    line = line.strip()
    if not line:
        return None
    
    match_phone = PHONE_RE.search(line)
    phone = match_phone.group(1) if match_phone else None
    
    cleaned = PREFIX_RE.sub('', line)
    
    if phone:
        parts = PHONE_RE.split(cleaned)
        pre_text = parts[0].strip()
        post_text = parts[2].strip() if len(parts) > 2 else ''
        
        name_candidate = re.split(r'[\s,\，\t]+', pre_text)
        name = name_candidate[-1] if name_candidate and name_candidate[-1] else ''
        if not name:
            name_candidate2 = re.split(r'[\s,\，\t]+', post_text)
            name = name_candidate2[0] if name_candidate2 else ''
            post_text = ' '.join(name_candidate2[1:]) if len(name_candidate2) > 1 else ''
        
        note_parts = []
        if len(name_candidate) > 1:
            note_parts.append(' '.join(name_candidate[:-1]))
        if pre_text and name and pre_text.endswith(name) and len(pre_text) > len(name):
            rem = pre_text[:-len(name)].strip()
            if rem:
                note_parts.append(rem)
        if post_text:
            note_parts.append(post_text)
        
        note = ' '.join([p for p in note_parts if p]).strip()
        if not name:
            name = pre_text or '未知姓名'
        return name, phone, note
    else:
        # Check if it looks like a person entry anyway (has name/notes without phone)
        # If it has no phone and no numbers, or looks like a heading/empty instruction, filter if needed.
        # Requirement: "Ignore empty lines and heading lines that contain no phone number and do not match a numbered or clearly separated person entry."
        if not PREFIX_RE.match(line) and not re.search(r'[\s,\，\t]+', cleaned):
            # Likely a heading or note line without user entry
            return None
        
        tokens = re.split(r'[\s,\，\t]+', cleaned)
        if not tokens or not tokens[0]:
            return None
        name = tokens[0]
        note = ' '.join(tokens[1:]) if len(tokens) > 1 else ''
        return name, '', note

def process_file(input_path, output_path=None):
    path = Path(input_path)
    if not path.is_file():
        print(f"错误: 找不到输入文件 {input_path}", file=sys.stderr)
        sys.exit(2)
        
    try:
        content = path.read_text(encoding='utf-8-sig')
    except Exception as e:
        print(f"错误: 读取文件失败: {e}", file=sys.stderr)
        sys.exit(2)
        
    lines = content.splitlines()
    
    valid_entries = []
    duplicates = []
    missing_phone = []
    
    seen_phones = set()
    seen_names = set()
    
    for line in lines:
        res = parse_line(line)
        if not res:
            continue
        name, phone, note = res
        
        if phone:
            if phone in seen_phones:
                duplicates.append((name, phone, note, "手机号重复"))
                continue
            seen_phones.add(phone)
            seen_names.add(name)
            valid_entries.append((name, phone, note))
        else:
            if name in seen_names:
                duplicates.append((name, phone, note, "姓名重复"))
                continue
            seen_names.add(name)
            missing_phone.append((name, phone, note))
            
    print(f"有效报名 ({len(valid_entries)}):")
    for name, phone, note in valid_entries:
        note_str = f" 备注: {note}" if note else ""
        print(f"- {name} ({phone}){note_str}")
        
    if missing_phone:
        print(f"\n缺少手机号 ({len(missing_phone)}):")
        for name, phone, note in missing_phone:
            note_str = f" 备注: {note}" if note else ""
            print(f"- {name}{note_str}")
            
    if duplicates:
        print(f"\n重复报名 ({len(duplicates)}):")
        for name, phone, note, reason in duplicates:
            phone_str = f" ({phone})" if phone else ""
            print(f"- {name}{phone_str} [{reason}]")
            
    if output_path:
        out_p = Path(output_path)
        try:
            with out_p.open('w', encoding='utf-8-sig', newline='') as f:
                writer = csv.writer(f)
                writer.writerow(['姓名', '手机号', '备注'])
                for name, phone, note in valid_entries:
                    writer.writerow([name, phone, note])
                for name, phone, note in missing_phone:
                    writer.writerow([name, phone, note])
            print(f"\n结果已成功导出至: {output_path}")
        except Exception as e:
            print(f"错误: 写入输出文件失败: {e}", file=sys.stderr)
            sys.exit(2)

def main():
    args = sys.argv[1:]
    if not args:
        print("用法: python3 scripts/group_signup_organizer.py <input.txt> [-o output.csv]", file=sys.stderr)
        sys.exit(2)
        
    input_file = args[0]
    output_file = None
    
    if '-o' in args:
        try:
            idx = args.index('-o')
            output_file = args[idx + 1]
        except (IndexError, ValueError):
            print("错误: -o 参数缺少输出路径", file=sys.stderr)
            sys.exit(2)
            
    process_file(input_file, output_file)
    sys.exit(0)

if __name__ == '__main__':
    main()
