#!/usr/bin/env python3
"""Prepare normalized TikTok search records and export a clickable XLSX workbook."""

import argparse
import json
import math
import re
import statistics
import zipfile
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PKG_REL = "http://schemas.openxmlformats.org/package/2006/relationships"
CT = "http://schemas.openxmlformats.org/package/2006/content-types"
ET.register_namespace("", MAIN)
ET.register_namespace("r", REL)

METRICS = ("views", "likes", "comments", "shares", "saves")
SORTS = (*METRICS, "published_at", "engagement_rate_pct")
VIDEO_COLUMNS = [
    ("rank", "序号", 8),
    ("description", "作品文案", 44),
    ("author_name", "作者", 22),
    ("published_at", "发布时间", 23),
    ("views", "播放量", 13),
    ("likes", "点赞数", 12),
    ("comments", "评论数", 12),
    ("shares", "分享数", 12),
    ("saves", "收藏数", 12),
    ("hashtags", "话题标签", 28),
    ("music_title", "音乐", 24),
    ("duration_seconds", "时长（秒）", 12),
    ("url", "作品链接", 14),
    ("profile_url", "作者主页", 14),
]
LINK_LABELS = {"url": "打开作品", "profile_url": "打开主页"}


def col_name(index):
    result = ""
    while index:
        index, rem = divmod(index - 1, 26)
        result = chr(65 + rem) + result
    return result


def safe_link(value):
    if not isinstance(value, str):
        return None
    value = value.strip()
    try:
        parsed = urlsplit(value)
        host = (parsed.hostname or "").lower()
        if parsed.username is None and parsed.password is None and parsed.scheme in ("http", "https") and (host == "tiktok.com" or host.endswith(".tiktok.com")):
            return value
    except ValueError:
        pass
    return None


def numeric(value):
    if isinstance(value, bool) or value is None:
        return None
    try:
        result = float(value)
        if not math.isfinite(result) or result < 0:
            return None
        return int(result) if result.is_integer() else result
    except (TypeError, ValueError, OverflowError):
        return None


def parse_time(value):
    if not isinstance(value, str):
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def normalize_source_data(data, sort_key, strict_tag=None):
    if not isinstance(data, dict) or not isinstance(data.get("sources"), list):
        raise ValueError("Input must contain a 'sources' array")
    rows_by_id, source_rows = {}, []
    for index, source in enumerate(data["sources"], 1):
        if not isinstance(source, dict) or not isinstance(source.get("records", []), list):
            raise ValueError(f"Source {index}: expected an object with a records array")
        keyword = str(source.get("keyword") or "")
        source_identities = set()
        for record in source.get("records", []):
            if not isinstance(record, dict):
                continue
            post_id = str(record.get("post_id") or "")
            url = safe_link(record.get("url"))
            if record.get("error") or record.get("error_code"):
                continue
            if not post_id and not url:
                continue
            key = post_id or url
            row = rows_by_id.get(key)
            if row is None:
                row = {
                    "post_id": post_id or None,
                    "description": record.get("description") if isinstance(record.get("description"), str) else "",
                    "author_name": record.get("author_name") if isinstance(record.get("author_name"), str) else "",
                    "published_at": record.get("published_at") if isinstance(record.get("published_at"), str) else "",
                    "url": url or "",
                    "profile_url": safe_link(record.get("profile_url")) or "",
                    "hashtags": record.get("hashtags") if isinstance(record.get("hashtags"), list) else [],
                    "music_title": record.get("music_title") if isinstance(record.get("music_title"), str) else "",
                    "duration_seconds": numeric(record.get("duration_seconds")),
                    "source_keywords": [],
                    "source_urls": [],
                    "collected_at": source.get("collected_at") if isinstance(source.get("collected_at"), str) else "",
                }
                for metric in METRICS:
                    row[metric] = numeric(record.get(metric))
                values = [row[k] for k in ("likes", "comments", "shares", "views")]
                row["engagement_rate_pct"] = (sum(values[:3]) / values[3] * 100
                                               if all(v is not None for v in values) and values[3] > 0 else None)
                rows_by_id[key] = row
            if keyword and keyword not in row["source_keywords"]:
                row["source_keywords"].append(keyword)
            if keyword:
                source_identities.add(key)
        source_rows.append({
            "keyword": keyword or "（未记录关键词）",
            "status": str(source.get("status") or "unknown"),
            "target_count": numeric(source.get("target_count")),
            "returned_count": len(source.get("records", [])),
            "unique_count": len(source_identities),
            "collected_at": str(source.get("collected_at") or ""),
        })

    rows = list(rows_by_id.values())
    if strict_tag:
        tag = strict_tag.lstrip("#").casefold()
        rows = [r for r in rows if any(isinstance(t, str) and t.lstrip("#").casefold() == tag for t in r["hashtags"])]

    def sort_value(row):
        if sort_key == "published_at":
            return parse_time(row.get("published_at"))
        return row.get(sort_key)

    rows.sort(key=lambda r: (sort_value(r) is None, -(sort_value(r) or 0), str(r.get("post_id") or r.get("url") or "")))
    for rank, row in enumerate(rows, 1):
        row["rank"] = rank
        row["hashtags"] = [x for x in row["hashtags"] if isinstance(x, str)]
    return rows, source_rows


def add_text(row, ref, value, style=None):
    attrs = {"r": ref, "t": "inlineStr"}
    if style is not None:
        attrs["s"] = str(style)
    cell = ET.SubElement(row, f"{{{MAIN}}}c", attrs)
    inline = ET.SubElement(cell, f"{{{MAIN}}}is")
    text = ET.SubElement(inline, f"{{{MAIN}}}t")
    text.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    text.text = "" if value is None else str(value)


def add_number(row, ref, value):
    if value is None:
        add_text(row, ref, "")
        return
    cell = ET.SubElement(row, f"{{{MAIN}}}c", {"r": ref})
    ET.SubElement(cell, f"{{{MAIN}}}v").text = str(value)


def make_sheet(headers, columns, rows, hyperlink_columns=()):
    root = ET.Element(f"{{{MAIN}}}worksheet")
    views = ET.SubElement(root, f"{{{MAIN}}}sheetViews")
    view = ET.SubElement(views, f"{{{MAIN}}}sheetView", {"workbookViewId": "0"})
    ET.SubElement(view, f"{{{MAIN}}}pane", {"ySplit": "1", "topLeftCell": "A2", "activePane": "bottomLeft", "state": "frozen"})
    cols = ET.SubElement(root, f"{{{MAIN}}}cols")
    for i, (_, _, width) in enumerate(columns, 1):
        ET.SubElement(cols, f"{{{MAIN}}}col", {"min": str(i), "max": str(i), "width": str(width), "customWidth": "1"})
    sheet_data = ET.SubElement(root, f"{{{MAIN}}}sheetData")
    head = ET.SubElement(sheet_data, f"{{{MAIN}}}row", {"r": "1"})
    for i, label in enumerate(headers, 1):
        add_text(head, f"{col_name(i)}1", label, 1)
    links = []
    for r_index, item in enumerate(rows, 2):
        row = ET.SubElement(sheet_data, f"{{{MAIN}}}row", {"r": str(r_index)})
        for c_index, (key, _, _) in enumerate(columns, 1):
            ref = f"{col_name(c_index)}{r_index}"
            val = item.get(key)
            if key in hyperlink_columns:
                target = safe_link(val)
                if target:
                    add_text(row, ref, LINK_LABELS.get(key, "打开链接"), 2)
                    links.append((ref, target))
                else:
                    add_text(row, ref, "链接缺失" if key == "url" else "")
            elif key in METRICS or key in ("rank", "duration_seconds", "target_count", "returned_count", "unique_count"):
                add_number(row, ref, numeric(val))
            elif isinstance(val, list):
                add_text(row, ref, "、".join(str(x) for x in val))
            else:
                add_text(row, ref, val)
    if rows:
        ET.SubElement(root, f"{{{MAIN}}}autoFilter", {"ref": f"A1:{col_name(len(headers))}{len(rows)+1}"})
    if links:
        hyperlink_nodes = ET.SubElement(root, f"{{{MAIN}}}hyperlinks")
        for i, (ref, _) in enumerate(links, 1):
            ET.SubElement(hyperlink_nodes, f"{{{MAIN}}}hyperlink", {"ref": ref, f"{{{REL}}}id": f"rId{i}"})
    rels = ET.Element(f"{{{PKG_REL}}}Relationships")
    for i, (_, target) in enumerate(links, 1):
        ET.SubElement(rels, f"{{{PKG_REL}}}Relationship", {
            "Id": f"rId{i}",
            "Type": "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
            "Target": target,
            "TargetMode": "External",
        })
    return ET.tostring(root, encoding="utf-8", xml_declaration=True), links, ET.tostring(rels, encoding="utf-8", xml_declaration=True)


def styles_xml():
    style = ET.Element(f"{{{MAIN}}}styleSheet")
    fonts = ET.SubElement(style, f"{{{MAIN}}}fonts", {"count": "3"})
    ET.SubElement(fonts, f"{{{MAIN}}}font")
    f = ET.SubElement(fonts, f"{{{MAIN}}}font")
    ET.SubElement(f, f"{{{MAIN}}}b")
    ET.SubElement(f, f"{{{MAIN}}}sz", {"val": "11"})
    f = ET.SubElement(fonts, f"{{{MAIN}}}font")
    ET.SubElement(f, f"{{{MAIN}}}color", {"rgb": "FF0563C1"})
    ET.SubElement(f, f"{{{MAIN}}}u")
    fills = ET.SubElement(style, f"{{{MAIN}}}fills", {"count": "2"})
    ET.SubElement(ET.SubElement(fills, f"{{{MAIN}}}fill"), f"{{{MAIN}}}patternFill", {"patternType": "none"})
    fill = ET.SubElement(ET.SubElement(fills, f"{{{MAIN}}}fill"), f"{{{MAIN}}}patternFill", {"patternType": "solid"})
    ET.SubElement(fill, f"{{{MAIN}}}fgColor", {"rgb": "FFDDEBF7"})
    ET.SubElement(fill, f"{{{MAIN}}}bgColor", {"indexed": "64"})
    borders = ET.SubElement(style, f"{{{MAIN}}}borders", {"count": "1"})
    border = ET.SubElement(borders, f"{{{MAIN}}}border")
    for edge in ("left", "right", "top", "bottom", "diagonal"):
        ET.SubElement(border, f"{{{MAIN}}}{edge}")
    cell_style_xfs = ET.SubElement(style, f"{{{MAIN}}}cellStyleXfs", {"count": "1"})
    ET.SubElement(cell_style_xfs, f"{{{MAIN}}}xf", {"numFmtId": "0", "fontId": "0", "fillId": "0", "borderId": "0"})
    xfs = ET.SubElement(style, f"{{{MAIN}}}cellXfs", {"count": "3"})
    ET.SubElement(xfs, f"{{{MAIN}}}xf", {"numFmtId": "0", "fontId": "0", "fillId": "0", "borderId": "0", "xfId": "0"})
    xf = ET.SubElement(xfs, f"{{{MAIN}}}xf", {"numFmtId": "0", "fontId": "1", "fillId": "1", "borderId": "0", "xfId": "0", "applyFont": "1", "applyFill": "1", "applyAlignment": "1"})
    ET.SubElement(xf, f"{{{MAIN}}}alignment", {"vertical": "center", "wrapText": "1"})
    ET.SubElement(xfs, f"{{{MAIN}}}xf", {"numFmtId": "0", "fontId": "2", "fillId": "0", "borderId": "0", "xfId": "0", "applyFont": "1"})
    cell_styles = ET.SubElement(style, f"{{{MAIN}}}cellStyles", {"count": "1"})
    ET.SubElement(cell_styles, f"{{{MAIN}}}cellStyle", {"name": "Normal", "xfId": "0", "builtinId": "0"})
    return ET.tostring(style, encoding="utf-8", xml_declaration=True)


def build_workbook(rows, sources, output_path, overwrite=False):
    video_rows = []
    for row in rows:
        item = dict(row)
        item["hashtags"] = [x for x in item.get("hashtags", []) if isinstance(x, str)]
        video_rows.append(item)
    source_rows = sources or [{"keyword": "（无记录）", "status": "unknown", "target_count": None,
                               "returned_count": 0, "unique_count": 0, "collected_at": ""}]
    video_headers = [c[1] for c in VIDEO_COLUMNS]
    source_columns = [("keyword", "关键词", 28), ("status", "状态", 14), ("target_count", "目标数量", 14),
                      ("returned_count", "返回数量", 14), ("unique_count", "去重数量", 14), ("collected_at", "采集时间", 24)]
    source_headers = [c[1] for c in source_columns]
    sheet1, links1, rels1 = make_sheet(video_headers, VIDEO_COLUMNS, video_rows, hyperlink_columns=("url", "profile_url"))
    sheet2, links2, rels2 = make_sheet(source_headers, source_columns, source_rows)

    content_types = ET.Element(f"{{{CT}}}Types")
    ET.SubElement(content_types, f"{{{CT}}}Default", {"Extension": "rels", "ContentType": "application/vnd.openxmlformats-package.relationships+xml"})
    ET.SubElement(content_types, f"{{{CT}}}Default", {"Extension": "xml", "ContentType": "application/xml"})
    for part, content in [
        ("/xl/workbook.xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"),
        ("/xl/worksheets/sheet1.xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"),
        ("/xl/worksheets/sheet2.xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"),
        ("/xl/styles.xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"),
    ]:
        ET.SubElement(content_types, f"{{{CT}}}Override", {"PartName": part, "ContentType": content})

    workbook = ET.Element(f"{{{MAIN}}}workbook")
    sheets = ET.SubElement(workbook, f"{{{MAIN}}}sheets")
    ET.SubElement(sheets, f"{{{MAIN}}}sheet", {"name": "作品清单", "sheetId": "1", f"{{{REL}}}id": "rId1"})
    ET.SubElement(sheets, f"{{{MAIN}}}sheet", {"name": "采集说明", "sheetId": "2", f"{{{REL}}}id": "rId2"})
    workbook_rels = ET.Element(f"{{{PKG_REL}}}Relationships")
    ET.SubElement(workbook_rels, f"{{{PKG_REL}}}Relationship", {"Id": "rId1", "Type": f"{REL}/worksheet", "Target": "worksheets/sheet1.xml"})
    ET.SubElement(workbook_rels, f"{{{PKG_REL}}}Relationship", {"Id": "rId2", "Type": f"{REL}/worksheet", "Target": "worksheets/sheet2.xml"})
    ET.SubElement(workbook_rels, f"{{{PKG_REL}}}Relationship", {"Id": "rId3", "Type": f"{REL}/styles", "Target": "styles.xml"})
    root_rels = ET.Element(f"{{{PKG_REL}}}Relationships")
    ET.SubElement(root_rels, f"{{{PKG_REL}}}Relationship", {"Id": "rId1", "Type": "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument", "Target": "xl/workbook.xml"})
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if output_path.suffix.lower() != ".xlsx" or output_path.is_symlink():
        raise ValueError("Expected a regular .xlsx output path")
    mode = "w" if overwrite else "x"
    with zipfile.ZipFile(output_path, mode=mode, compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", ET.tostring(content_types, encoding="utf-8", xml_declaration=True))
        archive.writestr("_rels/.rels", ET.tostring(root_rels, encoding="utf-8", xml_declaration=True))
        archive.writestr("xl/workbook.xml", ET.tostring(workbook, encoding="utf-8", xml_declaration=True))
        archive.writestr("xl/_rels/workbook.xml.rels", ET.tostring(workbook_rels, encoding="utf-8", xml_declaration=True))
        archive.writestr("xl/styles.xml", styles_xml())
        archive.writestr("xl/worksheets/sheet1.xml", sheet1)
        archive.writestr("xl/worksheets/sheet2.xml", sheet2)
        if links1:
            archive.writestr("xl/worksheets/_rels/sheet1.xml.rels", rels1)
        if links2:
            archive.writestr("xl/worksheets/_rels/sheet2.xml.rels", rels2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--sort", choices=SORTS, default="views")
    parser.add_argument("--strict-tag")
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()
    if args.input.resolve() == args.output.resolve():
        parser.error("Input and output paths must be different")
    data = json.loads(args.input.read_text(encoding="utf-8-sig"))
    rows, sources = normalize_source_data(data, args.sort, args.strict_tag)
    build_workbook(rows, sources, args.output, args.overwrite)
    print(json.dumps({"returned_rows": sum(s["returned_count"] for s in sources), "unique_rows": len(rows),
                      "sources": len(sources), "output": str(args.output)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
