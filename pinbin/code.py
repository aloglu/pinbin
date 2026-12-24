"""Gives a code for a new passkey. Run it on the computer that runs Pinbin: docker compose exec pinbin python -m pinbin.code"""

import os
from pathlib import Path

from .keys import CODE, MINUTE, Keys

if __name__ == "__main__":
    code = Keys(Path(os.environ.get("PINBIN_DATA", "/data")) / "access.db").new_code()
    print(f"Your code: {code[:4]} {code[4:]}\nIt works once, for {CODE // MINUTE} minutes. Open Pinbin and enter it there.")
