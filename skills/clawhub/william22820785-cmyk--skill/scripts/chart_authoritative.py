#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Compatibility CLI for chart_bazi_ziwei; a managed session is required.

Package-specific chart options come from the canonical engine parser. Session
validation, consent, expiry and output confinement belong to build_chart's
require-managed-session guard. No chart calculation is implemented here.
"""
import argparse
import sys

MIGRATION = """必须提供 --session；未提供会谈时不排盘、不保存。
A managed --session is required; no chart is calculated or saved without it.
请先阅读保存告知并取得明确同意 / Read the storage notice and obtain explicit consent:
  python scripts/session_store.py init --base <PRIVATE_BASE>
  python scripts/session_store.py prepare --base <PRIVATE_BASE>
  python scripts/session_store.py confirm --session <SESSION> --notice-sha256 <NOTICE_SHA256> --explicit-request
  python scripts/session_store.py run --session <SESSION> --kind birth -- <BIRTH_ARGUMENTS>
使用 prepare 返回的 SESSION 和 NOTICE_SHA256 / Use values returned by prepare.
若缺少 session_store.py，请升级完整包 / If session_store.py is missing, upgrade the complete package.
"""


def parse_args():
    # Extract only the compatibility option. Do not claim support for options
    # absent from this package's canonical parser (including flat packages).
    session_parser = argparse.ArgumentParser(add_help=False, allow_abbrev=False)
    session_parser.add_argument('--session')
    session_args, chart_arguments = session_parser.parse_known_args()
    if not session_args.session or not session_args.session.strip():
        session_parser.error(MIGRATION)

    from chart_bazi_ziwei import parse_args as parse_chart_args

    original_argv = sys.argv
    try:
        sys.argv = [original_argv[0], *chart_arguments]
        args = parse_chart_args()
    finally:
        sys.argv = original_argv
    args.session = session_args.session
    return args


def main():
    args = parse_args()
    from chart_bazi_ziwei import build_chart

    build_chart(args)
    return 0


if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    if hasattr(sys.stderr, 'reconfigure'):
        sys.stderr.reconfigure(encoding='utf-8')
    raise SystemExit(main())
