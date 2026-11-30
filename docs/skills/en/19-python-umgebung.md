---
name: python-environment
description: Install and run Python: venv, pip, scripts, errors. Load for any task with Python, pip, venv or .py files.
---

Goal: Set up and start Python so that it runs the same way next time.

1. Check. check_tool for python, py (Windows), pip, uv. On Windows "python" may be just a Microsoft Store placeholder. So test for real: run_command "py --version" or "python --version". If "Python was not found; run without arguments to install from the Microsoft Store" appears, Python is NOT installed.

2. Install (only if missing, via install_tool with approval). Windows: winget, package Python.Python.3.12. Linux/WSL: apt packages python3, python3-venv, python3-pip. Choose the version according to the libraries: for AI packages (torch, transformers etc.) 3.11 or 3.12 is often safer than the newest. "No matching distribution found" usually means: version or platform does not fit. Then look in the package documentation.

3. One virtual environment per project (isolated, nothing on the system breaks).
   Windows: py -3.12 -m venv .venv
   Linux/WSL: python3 -m venv .venv
   NO "activate": every run_command is a new shell, the activation would be lost. Call the programs of the environment directly instead:
   Windows: .venv\Scripts\python.exe    Linux/WSL: .venv/bin/python

4. Install packages. Always via "python -m pip", never a loose "pip" (it might belong to another Python):
   .venv\Scripts\python.exe -m pip install -r requirements.txt
   or individually: ... -m pip install packagename
   Then check: ... -c "import packagename; print(packagename.__version__)"
   Record dependencies: ... -m pip freeze > requirements.txt (or list only the directly used packages by hand: shorter and more readable).
   If uv is available it is much faster: uv venv, uv pip install -r requirements.txt, uv run script.py.

5. Run: .venv\Scripts\python.exe -u script.py
   - -u switches off buffering so the live output shows text immediately.
   - Windows: put set PYTHONUTF8=1&& (cmd) in front, otherwise UnicodeEncodeError with umlauts or emoji.
   - There is no keyboard input: input() hangs. Pass values via argument (argparse), environment variable or file.
   - Skills with their own scripts (file-reader, office-*, pdf-tools, strata-*): install the packages into the same .venv and call the scripts with its Python (`.venv\Scripts\python.exe scripts/NAME.py`).
   - Set a time limit (timeout). For long runs (training, large downloads) do a mini run first (1 epoch, 10 examples). Redirect the output to a file (> log.txt 2>&1) and look there.

6. GPU and PyTorch. First nvidia-smi: does the system see the GPU? Fetch the matching install command for torch from pytorch.org (Get Started) via web_search/fetch_url, not from memory: the CUDA variants change. Check: ... -c "import torch; print(torch.__version__, torch.cuda.is_available())". False despite a GPU means: CPU build installed or driver too old. Announce downloads of several GB beforehand.

7. Typical errors
   - ModuleNotFoundError: wrong Python (not that of the .venv) or package missing. Check the path in the call and: ... -c "import sys; print(sys.executable)".
   - "externally-managed-environment" (Linux/WSL): neither --break-system-packages nor sudo pip. Use the venv.
   - "Microsoft Visual C++ 14.0 or greater is required": the package builds from source. First try another version with a ready-made wheel (pip install --only-binary :all: packagename). Build Tools only after asking.
   - SSL or connection errors: network, proxy or VPN. Inform the user, do not switch off certificate checking.
   - PermissionError or WinError 5: file is locked by another program. Do not force it as administrator.

8. Tests. Install pytest into the environment, files tests/test_*.py, run: ... -m pytest -q. Always fix the first error message first, then run again. Every new function gets at least one test for the normal case and one for an edge case (empty input, limit value).

9. Project structure: package folder or src/, tests/, requirements.txt (or pyproject.toml), .gitignore with .venv/, __pycache__/ and .env, plus a README with the lines "Setup" and "Start".

Wrap-up: Give the Python version, the path of the interpreter, the installed main packages and the exact start command.
