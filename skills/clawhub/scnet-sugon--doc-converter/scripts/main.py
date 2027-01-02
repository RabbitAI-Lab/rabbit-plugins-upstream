#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""SCNet 文档格式转化技能。

命令行用法::

    python main.py <ocrType> <filePath>

脚本的标准输出始终是一个 JSON 对象。正常完成时返回转换后的本地文件，
发生参数、配置、网络、API、下载、解压或任务执行错误时也返回 JSON，避免
调用方需要解析 ``sys.exit`` 的文本或 Python traceback。
"""

from __future__ import annotations

import json
import mimetypes
import os
import re
import sys
import tempfile
import time
import zipfile
from pathlib import Path, PurePosixPath
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple
from urllib.parse import parse_qs, unquote, urlparse

try:  # 让缺少依赖时也能返回 JSON，而不是在 import 阶段直接 traceback。
    import requests
except ImportError:  # pragma: no cover - 依赖缺失时由 main 统一处理
    requests = None  # type: ignore[assignment]


# 获取技能根目录（脚本所在目录的上一级）
SKILL_ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = SKILL_ROOT / "config" / ".env"

# 重试配置
MAX_RETRIES = 3
RETRY_BACKOFF_FACTOR = 2
INITIAL_RETRY_DELAY = 1
REQUEST_TIMEOUT = 60

# 默认轮询配置
DEFAULT_POLL_INTERVAL = 5.0
DEFAULT_MAX_POLL_TIME = 600.0

# SKILL.md 中声明的全部转换类型。
# input/output 仅用于给用户提供清晰的错误信息和下载文件名兜底，不会替代 API 校验。
SUPPORTED_TYPES: Dict[str, Dict[str, Any]] = {
    "PDF_TO_WORD": {"input": "PDF", "output": ".docx", "archive": False},
    "PDF_TO_EXCEL": {"input": "PDF", "output": ".xlsx", "archive": False},
    "PDF_TO_IMAGE": {"input": "PDF", "output": ".zip", "archive": True},
    "IMAGE_TO_WORD": {"input": "图片", "output": ".docx", "archive": False},
    "IMAGE_TO_PPT": {"input": "图片", "output": ".pptx", "archive": False},
    "IMAGE_TO_EXCEL": {"input": "图片", "output": ".xlsx", "archive": False},
    "IMAGE_TO_PDF": {"input": "图片", "output": ".pdf", "archive": False},
    "WORD_TO_PDF": {"input": "Word", "output": ".pdf", "archive": False},
    "WORD_TO_IMAGE": {"input": "Word", "output": ".zip", "archive": True},
    "EXCEL_TO_PDF": {"input": "Excel", "output": ".pdf", "archive": False},
}

# 用户提供的 SCNet HTTP 错误码说明。reason/suggestion 会组合到最终 JSON 的 message 中。
HTTP_ERROR_DESCRIPTIONS: Dict[int, Dict[str, str]] = {
    400: {
        "reason": "请求格式错误，常见原因是 Authorization 请求头格式不正确。",
        "suggestion": "检查请求头是否为 Authorization: Bearer <API Key>；如果错误指向其他字段，请按接口要求修正后重试。",
    },
    401: {
        "reason": "API Key 无效，认证未通过。",
        "suggestion": "检查 API Key 是否完整、已启用，并确认使用的是当前接入方式所需的 Key。",
    },
    402: {
        "reason": "账户可用余额不足。",
        "suggestion": "检查账户余额，按需充值后再调用。",
    },
    403: {
        "reason": "服务器拒绝了当前请求。",
        "suggestion": "检查 API Key 的权限和请求地址；如果确认配置正确，请联系平台客服。",
    },
    422: {
        "reason": "请求参数的取值或格式不符合接口要求。",
        "suggestion": "根据服务端错误信息检查 ocrType、文件类型及请求体参数后重试。",
    },
    429: {
        "reason": "请求速率达到上限（RPM 或 TPM）。",
        "suggestion": "降低请求频率或 Token 用量，等待后再少量重试。",
    },
    430: {
        "reason": "当前账号或 API Key 没有目标模型的调用权限。",
        "suggestion": "确认模型名称和 Key 的访问范围；需要开通权限时联系平台客服。",
    },
    431: {
        "reason": "当前账号已停用。",
        "suggestion": "联系平台客服确认停用原因及恢复方式。",
    },
    432: {
        "reason": "账号名或密码错误。",
        "suggestion": "核对账号名和密码后重试。",
    },
    433: {
        "reason": "账号已达到团队设定的资金限额。",
        "suggestion": "联系团队管理员调整资金限额，或等待下一限额周期。",
    },
    434: {
        "reason": "本次调用适用的免费额度已用尽或过期。",
        "suggestion": "在控制台检查免费额度和现金余额；仍有问题时携带 Request ID 联系平台客服。",
    },
    435: {
        "reason": "OCR 服务处理请求时发生异常。",
        "suggestion": "记录完整报错并联系平台客服。",
    },
    436: {
        "reason": "OCR 服务无法下载指定图片。",
        "suggestion": "检查图片地址是否正确且可访问。",
    },
    437: {
        "reason": "输入图片格式不受支持。",
        "suggestion": "按照接口要求检查并转换图片格式后重试。",
    },
    438: {
        "reason": "输入图片大小超过 10 MB。",
        "suggestion": "压缩图片至 10 MB 以内后重新提交。",
    },
    439: {
        "reason": "指定地址上的图片未找到。",
        "suggestion": "确认图片存在，并更正请求中的图片地址。",
    },
    440: {
        "reason": "指定的票据类型不符合接口要求。",
        "suggestion": "对照接口支持的票据类型修正请求参数。",
    },
    441: {
        "reason": "待上传文件超过 10 MB。",
        "suggestion": "将文件缩小至 10 MB 以内后重新上传。",
    },
    442: {
        "reason": "输入 PDF 页数超过接口限制。",
        "suggestion": "按接口页数限制拆分 PDF 后重新提交。",
    },
    500: {
        "reason": "服务端发生内部故障。",
        "suggestion": "确认请求可以重试后稍候再次提交；持续失败时联系平台客服。",
    },
    503: {
        "reason": "服务器当前繁忙。",
        "suggestion": "降低请求频率，等待后重试。",
    },
    510: {
        "reason": "模型调用过程中发生错误。",
        "suggestion": "记录模型名称和完整报错并联系平台客服。",
    },
}


class ConversionError(Exception):
    """可安全展示给调用方的业务错误。"""


def emit_json(payload: Dict[str, Any]) -> None:
    """只向 stdout 输出 JSON；过程日志统一写 stderr。"""
    sys.stdout.write(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n")
    sys.stdout.flush()


def success_payload(ocr_type: str, files: Sequence[str]) -> Dict[str, Any]:
    return {
        "code": 0,
        "message": "success",
        "data": {
            "ocrType": ocr_type,
            "convertFiles": list(files),
        },
    }


def failure_payload(message: str) -> Dict[str, Any]:
    return {"code": 1, "message": str(message)}


def _response_text(response: Any, limit: int = 1000) -> str:
    """安全读取响应文本，避免错误处理再次抛异常。"""
    try:
        text = str(getattr(response, "text", "") or "").strip()
    except Exception:
        return ""
    return text if len(text) <= limit else text[:limit] + "..."


def _response_json(response: Any) -> Any:
    try:
        return response.json()
    except Exception as exc:
        body = _response_text(response)
        suffix = f" 响应内容：{body}" if body else ""
        raise ConversionError(f"服务端返回的不是有效 JSON：{exc}{suffix}") from exc


def _api_message(payload: Any) -> str:
    if not isinstance(payload, dict):
        return ""
    for key in ("msg", "message", "error_message", "detail"):
        value = payload.get(key)
        if value not in (None, ""):
            return str(value)
    return ""


def _is_success_code(value: Any) -> bool:
    return str(value).strip().lower() in {"0", "success", "ok"}


def _raise_http_error(response: Any, action: str) -> None:
    status = getattr(response, "status_code", None)
    try:
        status_int = int(status)
    except (TypeError, ValueError):
        status_int = 0

    info = HTTP_ERROR_DESCRIPTIONS.get(
        status_int,
        {
            "reason": "服务端返回了未预期的 HTTP 错误。",
            "suggestion": "稍后重试；如果问题持续，请联系平台客服并提供错误详情。",
        },
    )
    try:
        body = response.json()
        detail = _api_message(body)
    except Exception:
        detail = _response_text(response)

    message = f"{action}失败（HTTP {status_int or status}）：{info['reason']} 建议：{info['suggestion']}"
    if detail:
        message += f" 服务端信息：{detail}"
    raise ConversionError(message)


def handle_http_error(response: Any, action: str = "请求") -> None:
    """根据 HTTP 状态码抛出包含原因和解决建议的友好错误。"""
    _raise_http_error(response, action)


def _parse_env_file(path: Path) -> Dict[str, str]:
    values: Dict[str, str] = {}
    try:
        with path.open("r", encoding="utf-8") as stream:
            for raw_line in stream:
                line = raw_line.strip()
                if not line or line.startswith("#"):
                    continue
                if line.startswith("export "):
                    line = line[7:].lstrip()
                if "=" not in line:
                    continue
                key, value = line.split("=", 1)
                key = key.strip()
                value = value.strip()
                if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
                    value = value[1:-1]
                values[key] = value
    except OSError as exc:
        raise ConversionError(f"读取配置文件失败：{path}；原因：{exc}") from exc
    return values


def load_config() -> Dict[str, Any]:
    """读取环境变量和技能目录下的 config/.env，环境变量优先。"""
    keys = ("SCNET_API_KEY", "SCNET_API_BASE", "SCNET_POLL_INTERVAL", "SCNET_MAX_POLL_TIME")
    config: Dict[str, str] = {}
    if ENV_FILE.exists():
        config.update(_parse_env_file(ENV_FILE))
    for key in keys:
        value = os.environ.get(key)
        if value is not None and value != "":
            config[key] = value

    api_key = str(config.get("SCNET_API_KEY", "")).strip()
    if not api_key or api_key == "your_scnet_api_key_here":
        raise ConversionError(
            "未配置 SCNET_API_KEY。请在环境变量中设置 SCNET_API_KEY，或在 "
            f"{ENV_FILE} 中配置有效的 API Key；请勿把 API Key 直接粘贴到聊天中。"
        )

    api_base = str(config.get("SCNET_API_BASE", "https://api.scnet.cn/api/llm/v1")).strip().rstrip("/")
    if not api_base:
        raise ConversionError("SCNET_API_BASE 不能为空；请配置有效的 SCNet API 基础地址。")

    def parse_seconds(name: str, default: float, *, allow_zero: bool = True) -> float:
        raw = config.get(name, str(default))
        try:
            value = float(raw)
        except (TypeError, ValueError) as exc:
            raise ConversionError(f"{name} 必须是数字，当前值为：{raw!r}") from exc
        if value < 0 or (not allow_zero and value == 0):
            bound = "大于" if not allow_zero else "不小于"
            raise ConversionError(f"{name} 必须是{bound} 0 的数字，当前值为：{raw!r}")
        return value

    return {
        "SCNET_API_KEY": api_key,
        "SCNET_API_BASE": api_base,
        "SCNET_POLL_INTERVAL": parse_seconds("SCNET_POLL_INTERVAL", DEFAULT_POLL_INTERVAL),
        "SCNET_MAX_POLL_TIME": parse_seconds("SCNET_MAX_POLL_TIME", DEFAULT_MAX_POLL_TIME),
    }


def _retry_after(response: Any, retry_count: int) -> float:
    default = float(INITIAL_RETRY_DELAY * (RETRY_BACKOFF_FACTOR ** retry_count))
    try:
        header = getattr(response, "headers", {}).get("Retry-After")
        if header:
            return max(0.0, float(header))
    except (AttributeError, TypeError, ValueError):
        pass
    try:
        payload = response.json()
        if isinstance(payload, dict):
            value = payload.get("retry_after")
            if value is not None:
                return max(0.0, float(value))
    except Exception:
        pass
    return default


def _request_with_retry(method: str, url: str, *, action: str, retry_count: int = 0, **kwargs: Any) -> Any:
    if requests is None:
        raise ConversionError("缺少 requests 依赖，请先运行：pip install requests")
    try:
        request = getattr(requests, method)
        response = request(url, **kwargs)
    except Exception as exc:
        raise ConversionError(f"{action}失败：网络访问异常（{exc}）。请检查网络和 API 地址后重试。") from exc

    status = getattr(response, "status_code", None)
    try:
        status_int = int(status)
    except (TypeError, ValueError):
        raise ConversionError(f"{action}失败：服务端返回了无效的 HTTP 状态码：{status!r}。")
    if status_int == 429 and retry_count < MAX_RETRIES:
        delay = _retry_after(response, retry_count)
        sys.stderr.write(f"请求受到限流，等待 {delay:g} 秒后重试（第 {retry_count + 1}/{MAX_RETRIES} 次）\n")
        if delay:
            time.sleep(delay)
        return _request_with_retry(
            method,
            url,
            action=action,
            retry_count=retry_count + 1,
            **kwargs,
        )
    if status_int == 429 or not (200 <= status_int < 300):
        handle_http_error(response, action)
    return response


def _check_api_response(payload: Any, action: str) -> Dict[str, Any]:
    if not isinstance(payload, dict):
        raise ConversionError(f"{action}失败：API 返回的数据结构不是 JSON 对象。")
    if not _is_success_code(payload.get("code")):
        api_code = payload.get("code", "未知")
        api_msg = _api_message(payload) or "服务端未提供具体错误信息"
        try:
            mapped = HTTP_ERROR_DESCRIPTIONS.get(int(api_code))
        except (TypeError, ValueError):
            mapped = None
        if mapped:
            raise ConversionError(
                f"{action}失败（错误码 {api_code}）：{mapped['reason']} 建议：{mapped['suggestion']}"
                f" 服务端信息：{api_msg}"
            )
        raise ConversionError(f"{action}失败：SCNet API 业务错误 {api_code}：{api_msg}")
    return payload


def submit_task(ocr_type: str, file_path: str, config: Dict[str, Any], retry_count: int = 0) -> str:
    """提交文档转换任务并返回 task_id。"""
    url = f"{config['SCNET_API_BASE']}/doc/convert/task"
    headers = {"Authorization": f"Bearer {config['SCNET_API_KEY']}"}
    mime_type, _ = mimetypes.guess_type(file_path)
    mime_type = mime_type or "application/octet-stream"

    try:
        with open(file_path, "rb") as stream:
            files = {"file": (os.path.basename(file_path), stream, mime_type)}
            data = {"ocr_type": ocr_type}
            response = _request_with_retry(
                "post",
                url,
                action="提交转换任务",
                headers=headers,
                data=data,
                files=files,
                timeout=REQUEST_TIMEOUT,
            )
    except ConversionError:
        raise
    except OSError as exc:
        raise ConversionError(f"读取待转换文件失败：{file_path}；原因：{exc}") from exc

    payload = _check_api_response(_response_json(response), "提交转换任务")
    data = payload.get("data")
    output = data.get("output", data) if isinstance(data, dict) else {}
    task_id = output.get("task_id") if isinstance(output, dict) else None
    if not task_id:
        raise ConversionError("提交转换任务失败：API 响应中没有 task_id，无法继续查询任务状态。")
    return str(task_id)


def query_results(task_ids: Sequence[str], config: Dict[str, Any], retry_count: int = 0) -> List[Dict[str, Any]]:
    """查询任务状态，返回 API 的任务结果列表。"""
    url = f"{config['SCNET_API_BASE']}/ocrdoc/result"
    headers = {
        "Authorization": f"Bearer {config['SCNET_API_KEY']}",
        "Content-Type": "application/json",
    }
    response = _request_with_retry(
        "post",
        url,
        action="查询任务状态",
        headers=headers,
        json={"task_ids": list(task_ids)},
        timeout=REQUEST_TIMEOUT,
    )
    payload = _check_api_response(_response_json(response), "查询任务状态")
    data = payload.get("data", [])
    if isinstance(data, dict):
        # 兼容某些网关将单个任务结果包在 data.output 中的返回形式。
        nested = data.get("data")
        if isinstance(nested, list):
            data = nested
        elif isinstance(data.get("results"), list):
            data = data["results"]
        else:
            data = [data]
    if not isinstance(data, list):
        raise ConversionError("查询任务状态失败：API 返回的任务列表格式不正确。")
    return [item for item in data if isinstance(item, dict)]


def _find_task_output(results: Iterable[Dict[str, Any]], task_id: str) -> Optional[Dict[str, Any]]:
    candidates: List[Dict[str, Any]] = []
    for item in results:
        output = item.get("output", item)
        if not isinstance(output, dict):
            continue
        candidates.append(output)
        if str(output.get("task_id", "")) == str(task_id):
            return output
    # 查询单个 task_id 时，部分兼容网关可能省略 output.task_id，允许使用唯一结果。
    return candidates[0] if len(candidates) == 1 else None


def poll_task_until_done(task_id: str, config: Dict[str, Any]) -> dict[str, Any] | None:
    """轮询任务直到成功、失败或超时。"""
    interval = float(config["SCNET_POLL_INTERVAL"])
    max_poll_time = float(config["SCNET_MAX_POLL_TIME"])
    started = time.monotonic()

    while True:
        elapsed = time.monotonic() - started
        if elapsed > max_poll_time:
            raise ConversionError(
                f"等待任务 {task_id} 完成超时（{max_poll_time:g} 秒）。建议稍后重新提交或联系平台客服。"
            )

        task_output = _find_task_output(query_results([task_id], config), task_id)
        if task_output is None:
            raise ConversionError(f"查询任务状态失败：响应中没有任务 {task_id} 的状态信息。")

        status = str(task_output.get("task_status", "")).lower()
        if status == "succeeded":
            return task_output
        if status == "failed":
            error_code = task_output.get("error_code", "unknown")
            error_message = task_output.get("error_message", "服务端未提供具体错误信息")
            mapped = HTTP_ERROR_DESCRIPTIONS.get(int(error_code), None) if str(error_code).isdigit() else None
            if mapped:
                raise ConversionError(
                    f"转换任务失败（错误码 {error_code}）：{mapped['reason']} 建议：{mapped['suggestion']}"
                    f" 服务端信息：{error_message}"
                )
            raise ConversionError(f"转换任务失败（错误码 {error_code}）：{error_message}")
        if status in {"pending", "running"}:
            sys.stderr.write(f"任务 {task_id} 状态：{status}，已等待 {int(elapsed)} 秒\n")
            remaining = max_poll_time - (time.monotonic() - started)
            if interval > 0 and remaining > 0:
                time.sleep(min(interval, remaining))
            continue
        raise ConversionError(f"转换任务失败：任务 {task_id} 返回未知状态 {status or '空值'}。")


def _filename_from_url(url: str, index: int, suffix: str) -> str:
    """从下载 URL（含 response-content-disposition）中提取安全文件名。"""
    parsed = urlparse(url)
    query = parse_qs(parsed.query)
    disposition = query.get("response-content-disposition", [""])[0]
    filename = ""
    match = re.search(r"filename\*\s*=\s*UTF-8''([^;]+)", disposition, re.IGNORECASE)
    if match:
        filename = unquote(match.group(1).strip().strip('"'))
    if not filename:
        match = re.search(r"filename\s*=\s*['\"]?([^;\"']+)", disposition, re.IGNORECASE)
        if match:
            filename = unquote(match.group(1).strip())
    if not filename:
        filename = unquote(Path(parsed.path).name)
    filename = Path(filename.replace("\\", "/")).name
    if not filename or filename in {".", ".."}:
        filename = f"convert_{index}{suffix}"
    return filename


def _unique_path(path: Path, reserved: Optional[set] = None) -> Path:
    reserved = reserved or set()
    if str(path) not in reserved and not path.exists():
        return path
    stem, suffix = path.stem, path.suffix
    counter = 1
    while True:
        candidate = path.with_name(f"{stem}_{counter}{suffix}")
        if str(candidate) not in reserved and not candidate.exists():
            return candidate
        counter += 1


def _write_response_to_file(response: Any, target: Path) -> None:
    """将 requests 响应写入文件，兼容 stream 和简单 mock 响应。"""
    try:
        with target.open("wb") as stream:
            iterator = getattr(response, "iter_content", None)
            if callable(iterator):
                wrote = False
                for chunk in iterator(chunk_size=1024 * 1024):
                    if chunk:
                        stream.write(chunk)
                        wrote = True
                if not wrote and hasattr(response, "content"):
                    stream.write(response.content or b"")
            else:
                stream.write(getattr(response, "content", b"") or b"")
    except OSError as exc:
        raise ConversionError(f"保存转换结果失败：{target}；原因：{exc}") from exc


def _safe_zip_member(output_dir: Path, member_name: str) -> Path:
    normalized = member_name.replace("\\", "/")
    member = PurePosixPath(normalized)
    if member.is_absolute() or any(part in {"..", ""} for part in member.parts):
        raise ConversionError(f"转换结果 ZIP 包含不安全的文件路径：{member_name}")
    target = (output_dir / Path(*member.parts)).resolve()
    try:
        target.relative_to(output_dir.resolve())
    except ValueError as exc:
        raise ConversionError(f"转换结果 ZIP 包含越界文件路径：{member_name}") from exc
    return target


def _extract_zip(archive: Path, output_dir: Path, reserved: set) -> List[Path]:
    extracted: List[Path] = []
    try:
        with zipfile.ZipFile(archive, "r") as package:
            members = [info for info in package.infolist() if not info.is_dir() and info.filename]
            if not members:
                raise ConversionError("转换结果 ZIP 为空，没有可用的文件。")
            for info in members:
                target = _safe_zip_member(output_dir, info.filename)
                target = _unique_path(target, reserved)
                target.parent.mkdir(parents=True, exist_ok=True)
                try:
                    with package.open(info, "r") as source, target.open("wb") as destination:
                        while True:
                            chunk = source.read(1024 * 1024)
                            if not chunk:
                                break
                            destination.write(chunk)
                except (OSError, zipfile.BadZipFile) as exc:
                    raise ConversionError(f"解压转换结果失败：{info.filename}；原因：{exc}") from exc
                reserved.add(str(target))
                extracted.append(target)
    except zipfile.BadZipFile as exc:
        raise ConversionError(f"转换结果不是有效的 ZIP 压缩文件：{archive.name}") from exc
    return extracted


def download_results(task_output: Dict[str, Any], ocr_type: str, task_id: str) -> List[str]:
    """下载任务结果到 ~/.scnet-agent-files/<task_id>/，必要时解压 ZIP。"""
    raw_results = task_output.get("results")
    if not isinstance(raw_results, list) or not raw_results:
        raise ConversionError("转换任务已成功，但 API 没有返回结果文件地址。")

    output_dir = Path.home() / ".scnet-agent-files" / str(task_id)
    try:
        output_dir.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        raise ConversionError(f"创建转换结果目录失败：{output_dir}；原因：{exc}") from exc

    suffix = str(SUPPORTED_TYPES.get(ocr_type, {}).get("output", ""))
    should_extract = bool(SUPPORTED_TYPES.get(ocr_type, {}).get("archive"))
    files: List[str] = []
    reserved: set = set()

    if requests is None:
        raise ConversionError("缺少 requests 依赖，无法下载转换结果；请先运行：pip install requests")

    for index, item in enumerate(raw_results, start=1):
        if isinstance(item, str):
            result_url = item
        elif isinstance(item, dict):
            result_url = next(
                (item.get(key) for key in ("url", "file_url", "download_url", "result_url") if item.get(key)),
                None,
            )
        else:
            result_url = None
        if not result_url:
            raise ConversionError(f"第 {index} 个转换结果没有有效的下载地址。")
        result_url = str(result_url)

        try:
            try:
                response = requests.get(result_url, timeout=REQUEST_TIMEOUT, stream=True)
            except TypeError as exc:
                # 兼容精简的 requests mock；真实 requests 支持 stream 参数。
                if "stream" not in str(exc):
                    raise
                response = requests.get(result_url, timeout=REQUEST_TIMEOUT)
        except Exception as exc:
            raise ConversionError(f"下载第 {index} 个转换结果失败：网络访问异常（{exc}）。") from exc
        status = getattr(response, "status_code", None)
        try:
            status_int = int(status)
        except (TypeError, ValueError):
            raise ConversionError(f"下载第 {index} 个转换结果失败：服务端返回了无效的 HTTP 状态码：{status!r}。")
        if not (200 <= status_int < 300):
            handle_http_error(response, f"下载第 {index} 个转换结果")

        filename = _filename_from_url(result_url, index, suffix)
        is_zip = should_extract or filename.lower().endswith(".zip")
        if is_zip:
            temp_path: Optional[Path] = None
            try:
                with tempfile.NamedTemporaryFile(
                    prefix="scnet-convert-", suffix=".zip", dir=str(output_dir), delete=False
                ) as temp:
                    temp_path = Path(temp.name)
                _write_response_to_file(response, temp_path)
                files.extend(str(path) for path in _extract_zip(temp_path, output_dir, reserved))
            finally:
                if temp_path is not None:
                    try:
                        temp_path.unlink(missing_ok=True)
                    except OSError:
                        pass
        else:
            target = _unique_path(output_dir / filename, reserved)
            _write_response_to_file(response, target)
            reserved.add(str(target))
            files.append(str(target))

    if not files:
        raise ConversionError("转换结果 ZIP 中没有可用文件。")
    return files


def _validate_arguments(argv: Sequence[str]) -> Tuple[str, str]:
    if len(argv) != 3:
        supported = ", ".join(SUPPORTED_TYPES)
        raise ConversionError(f"参数错误：用法为 python main.py <ocrType> <filePath>；可选 ocrType：{supported}")

    raw_type, raw_path = argv[1], argv[2]
    ocr_type = raw_type.upper()
    if ocr_type not in SUPPORTED_TYPES:
        raise ConversionError(
            f"参数错误：不支持的 ocrType '{raw_type}'；可选值：{', '.join(SUPPORTED_TYPES)}"
        )
    if not raw_path.strip():
        raise ConversionError("参数错误：filePath 不能为空，请提供待转换文件的本地路径。")

    path = Path(raw_path).expanduser()
    if not path.is_file():
        raise ConversionError(f"参数错误：待转换文件不存在或不是普通文件：{raw_path}")
    return ocr_type, str(path)


def main(argv: Optional[Sequence[str]] = None) -> int:
    args = list(sys.argv if argv is None else argv)
    try:
        ocr_type, file_path = _validate_arguments(args)
        config = load_config()
        sys.stderr.write(f"正在提交 {ocr_type} 转换任务：{file_path}\n")
        task_id = submit_task(ocr_type, file_path, config)
        sys.stderr.write(f"任务已提交，task_id：{task_id}\n")
        task_output = poll_task_until_done(task_id, config)
        converted_files = download_results(task_output, ocr_type, task_id)
        emit_json(success_payload(ocr_type, converted_files))
        return 0
    except KeyboardInterrupt:
        emit_json(failure_payload("任务被用户中断。"))
        return 130
    except ConversionError as exc:
        emit_json(failure_payload(str(exc)))
        return 1
    except Exception as exc:  # 最后一道防线：任何未知失败也必须是 JSON。
        emit_json(failure_payload(f"程序执行失败：{type(exc).__name__}: {exc}"))
        return 1


if __name__ == "__main__":
    sys.exit(main())
