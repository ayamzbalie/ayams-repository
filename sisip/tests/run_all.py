"""Jalankan semua uji inti tanpa pytest: python3 sisip/tests/run_all.py"""
import importlib
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
MODULES = ["test_parser", "test_engine", "test_generator", "test_property"]


def main():
    total = 0
    for name in MODULES:
        module = importlib.import_module(name)
        for attr in sorted(dir(module)):
            if attr.startswith("test_"):
                getattr(module, attr)()
                total += 1
                print(f"ok {name}.{attr}")
    print(f"{total} uji lulus")


if __name__ == "__main__":
    main()
