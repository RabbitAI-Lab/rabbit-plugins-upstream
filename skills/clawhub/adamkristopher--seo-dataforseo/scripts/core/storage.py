"""Result storage utilities for persisting API responses."""
import json
import os
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

# Add parent directory to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))

from config.settings import settings

# The only folders results go in, under settings.RESULTS_DIR
CATEGORIES = ("keywords_data", "labs", "serp", "trends", "summary")


def saving_enabled() -> bool:
    """Whether results are saved by default: only if SAVE_RESULTS=true in the environment or .env."""
    return settings.SAVE_RESULTS


def should_save(save: Optional[bool]) -> bool:
    """Saving happens only when SAVE_RESULTS=true; a call's save=False can skip it, nothing can force it."""
    return saving_enabled() and save is not False


def _results_root() -> Path:
    return settings.RESULTS_DIR.resolve()


def _category_dir(category: str) -> Path:
    """The folder for a category, which must be one of CATEGORIES; never outside the results folder."""
    if category not in CATEGORIES:
        raise ValueError(f"Unknown results category {category!r}; use one of {', '.join(CATEGORIES)}")
    return _results_root() / category


def _inside_results(path: Path) -> Optional[Path]:
    """The resolved path if it's a file inside the results folder, else None."""
    try:
        resolved = Path(path).resolve()
    except (OSError, RuntimeError):
        return None
    root = _results_root()
    if resolved != root and root in resolved.parents and resolved.suffix == ".json":
        return resolved
    return None


def get_timestamp() -> str:
    """Generate timestamp for filenames."""
    return datetime.now().strftime("%Y%m%d_%H%M%S")


def sanitize_filename(name: str) -> str:
    """Sanitize string for use as filename."""
    import re
    return re.sub(r"[^A-Za-z0-9_-]", "_", str(name))[:100]


def save_result(
    data: Any,
    category: str,
    operation: str,
    keyword: Optional[str] = None,
    extra_info: Optional[str] = None
) -> Optional[Path]:
    """
    Save API result to JSON file, only when SAVE_RESULTS=true (otherwise writes nothing, returns None).

    Args:
        data: The API response data to save
        category: Result category (keywords_data, labs, serp, trends)
        operation: Specific operation name (e.g., search_volume, keyword_suggestions)
        keyword: Primary keyword(s) used in the request
        extra_info: Additional info for filename

    Returns:
        Path to the saved file
    """
    # The only switch: without SAVE_RESULTS=true nothing is written, whatever the caller asked
    if not saving_enabled():
        return None

    # Ensure results directory exists (private to this user)
    category_dir = _category_dir(category)
    category_dir.mkdir(parents=True, exist_ok=True, mode=0o700)

    # Build filename
    timestamp = get_timestamp()
    parts = [timestamp, sanitize_filename(operation)]

    if keyword:
        parts.append(sanitize_filename(keyword))
    if extra_info:
        parts.append(sanitize_filename(extra_info))

    filename = "__".join(parts) + ".json"
    filepath = category_dir / filename

    # Prepare data for JSON serialization
    if hasattr(data, 'to_dict'):
        data = data.to_dict()

    # Save with metadata wrapper
    result_wrapper = {
        "metadata": {
            "saved_at": datetime.now().isoformat(),
            "category": category,
            "operation": operation,
            "keyword": keyword,
            "extra_info": extra_info
        },
        "data": data
    }

    fd = os.open(filepath, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        json.dump(result_wrapper, f, indent=2, ensure_ascii=False, default=str)

    print(f"Results saved to: {filepath}")
    return filepath


def load_result(filepath: Path) -> Optional[Dict[str, Any]]:
    """Load a previously saved result. Only files inside the results folder; anything else returns None."""
    path = _inside_results(filepath)
    if path is None or not path.is_file():
        return None
    with open(path, 'r', encoding='utf-8') as f:
        return json.load(f)


def list_results(
    category: Optional[str] = None,
    operation: Optional[str] = None,
    limit: int = 50
) -> List[Path]:
    """
    List saved result files, optionally filtered by category/operation.

    Args:
        category: Filter by category (keywords_data, labs, serp, trends)
        operation: Filter by operation name
        limit: Maximum files to return

    Returns:
        List of file paths, sorted by most recent first
    """
    base_dir = _category_dir(category) if category else _results_root()

    if not base_dir.exists():
        return []

    pattern = f"*{sanitize_filename(operation)}*" if operation else "*"
    files = sorted(
        (f for f in base_dir.glob(f"**/{pattern}.json") if _inside_results(f)),
        key=lambda f: f.name,
        reverse=True,
    )
    return files[:limit]


def get_latest_result(category: str, operation: Optional[str] = None) -> Optional[Dict]:
    """
    Get the most recent result for a category/operation.

    Args:
        category: Result category
        operation: Specific operation (optional)

    Returns:
        The loaded result data or None
    """
    files = list_results(category=category, operation=operation, limit=1)
    if files:
        return load_result(files[0])
    return None
