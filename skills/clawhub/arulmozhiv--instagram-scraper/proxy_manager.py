#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Bright Data residential proxy manager for the Instagram scraper.

Usage:
    from proxy_manager import ProxyManager

    proxy_manager = ProxyManager.from_config()
    proxy = proxy_manager.get_playwright_proxy()
    proxies = proxy_manager.get_requests_proxy()
"""

import json
import logging
import os
import uuid
from pathlib import Path
from typing import Dict, Optional

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).parent
CONFIG_PATH = BASE_DIR / "config" / "scraper_config.json"

BRIGHT_DATA_DEFAULTS = {
    "host": "brd.superproxy.io",
    "port": 22225,
}


class ProxyManager:
    """Manage Bright Data proxy credentials and sticky sessions."""

    def __init__(
        self,
        provider: str = "brightdata",
        host: str = "",
        port: int = 0,
        username: str = "",
        password: str = "",
        country: str = "",
        sticky: bool = True,
        sticky_ttl_minutes: int = 10,
        enabled: bool = True,
    ):
        normalized_provider = provider.lower().strip()
        if normalized_provider != "brightdata":
            raise ValueError(
                "Only Bright Data is supported. Set provider to 'brightdata'."
            )

        self.provider = "brightdata"
        self.username = username
        self.password = password
        self.country = country.lower().strip()
        self.sticky = sticky
        self.sticky_ttl_minutes = sticky_ttl_minutes
        self.enabled = enabled
        self.host = host or BRIGHT_DATA_DEFAULTS["host"]
        self.port = port or BRIGHT_DATA_DEFAULTS["port"]
        self._session_id = self._generate_session_id()

    @classmethod
    def from_config(cls, config_path: Path = None) -> "ProxyManager":
        """Build a manager from scraper_config.json, falling back to env vars."""
        path = config_path or CONFIG_PATH
        try:
            with open(path, "r", encoding="utf-8") as fh:
                cfg = json.load(fh)
        except Exception as exc:
            logger.warning("Could not load config (%s): %s; falling back to env", path, exc)
            return cls.from_env()

        proxy_cfg = cfg.get("proxy", {})
        if not proxy_cfg.get("enabled", False):
            return cls(enabled=False)

        return cls(
            provider=proxy_cfg.get("provider", "brightdata"),
            host=proxy_cfg.get("host", ""),
            port=proxy_cfg.get("port", 0),
            username=proxy_cfg.get("username", "") or os.getenv("PROXY_USERNAME", ""),
            password=proxy_cfg.get("password", "") or os.getenv("PROXY_PASSWORD", ""),
            country=proxy_cfg.get("country", "") or os.getenv("PROXY_COUNTRY", ""),
            sticky=proxy_cfg.get("sticky", True),
            sticky_ttl_minutes=proxy_cfg.get("sticky_ttl_minutes", 10),
            enabled=True,
        )

    @classmethod
    def from_env(cls) -> "ProxyManager":
        """Build a Bright Data manager from environment variables."""
        enabled = os.getenv("PROXY_ENABLED", "false").lower() in ("true", "1", "yes")
        if not enabled:
            return cls(enabled=False)

        return cls(
            provider="brightdata",
            host=os.getenv("PROXY_HOST", ""),
            port=int(os.getenv("PROXY_PORT", "0")),
            username=os.getenv("PROXY_USERNAME", ""),
            password=os.getenv("PROXY_PASSWORD", ""),
            country=os.getenv("PROXY_COUNTRY", ""),
            sticky=os.getenv("PROXY_STICKY", "true").lower() in ("true", "1", "yes"),
            sticky_ttl_minutes=int(os.getenv("PROXY_STICKY_TTL", "10")),
            enabled=True,
        )

    @staticmethod
    def _generate_session_id() -> str:
        return uuid.uuid4().hex[:12]

    def rotate_session(self) -> str:
        """Generate a new Bright Data sticky-session identifier."""
        self._session_id = self._generate_session_id()
        logger.info("Proxy session rotated -> %s", self._session_id)
        return self._session_id

    @property
    def session_id(self) -> str:
        return self._session_id

    def _build_proxy_username(self) -> str:
        """Build Bright Data's country and sticky-session username suffix."""
        parts = [self.username]
        if self.country:
            parts.append(f"country-{self.country}")
        if self.sticky:
            parts.append(f"session-{self._session_id}")
        return "-".join(parts)

    def get_playwright_proxy(self) -> Optional[Dict[str, str]]:
        """Return a dict suitable for Playwright's browser context."""
        if not self.enabled or not self.host:
            return None

        return {
            "server": f"http://{self.host}:{self.port}",
            "username": self._build_proxy_username(),
            "password": self.password,
        }

    def get_requests_proxy(self) -> Optional[Dict[str, str]]:
        """Return proxy URLs suitable for requests or aiohttp."""
        if not self.enabled or not self.host:
            return None

        user = self._build_proxy_username()
        url = f"http://{user}:{self.password}@{self.host}:{self.port}"
        return {"http": url, "https": url}

    def info(self) -> str:
        """Return a human-readable proxy summary without exposing credentials."""
        if not self.enabled:
            return "<ProxyManager disabled>"
        return (
            f"<ProxyManager provider=brightdata enabled "
            f"host={self.host}:{self.port} country={self.country or 'any'} "
            f"sticky={self.sticky} session={self._session_id}>"
        )

    def __repr__(self) -> str:
        return self.info()
