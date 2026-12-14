"""Rebuild or verify the tooltip icon sheets from a local WoW Forever client.

Requires Python 3, Pillow with WebP support and a trusted ANSI x64 CascLib DLL.
Input is a JSON array of the icon FileDataIDs selected by the guide compiler.
Verify without --input to use the submitted index as the inventory.

  python tools/guide-icons366.py --game "<WoW root>" --dll "<CascLib.dll>" --input "<ids.json>" --write
  python tools/guide-icons366.py --game "<WoW root>" --dll "<CascLib.dll>"

No network requests or user account files. Verify the active game build,
the client quest marker by path and ID, and the decoded pixels of every sheet.
"""
import argparse
import ctypes as c
import hashlib
import io
import json
import os
import struct
from contextlib import contextmanager
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "worker/public/static/wow/guide-icons366"
SIDE, TILE = 16, 64
QUEST, QUEST_PATH = 132049, br"Interface\GossipFrame\AvailableQuestIcon.blp"
STRICT, BY_ID, EN_US = 0x10, 3, 2


def active_build(game):
    first, *rows = (game / ".build.info").read_text(encoding="utf-8-sig").splitlines()
    columns = [name.split("!")[0] for name in first.split("|")]
    entries = [dict(zip(columns, row.split("|"))) for row in rows]
    versions = {r["Version"] for r in entries if r.get("Product") == "wowf" and r.get("Active") == "1"}
    if len(versions) != 1:
        raise ValueError("Expected one active WoW Forever build")
    return versions.pop()


@contextmanager
def open_client(game, dll, version):
    """Open local storage only. Refuse a different game or build."""
    lib = c.WinDLL(str(dll.resolve(strict=True)), use_last_error=True)
    ptr, uint = c.c_void_p, c.c_uint32
    for name, args in {
        "CascOpenStorage": [c.c_char_p, uint, c.POINTER(ptr)],
        "CascGetStorageInfo": [ptr, uint, ptr, c.c_size_t, ptr],
        "CascOpenFile": [ptr, ptr, uint, uint, c.POINTER(ptr)],
        "CascGetFileInfo": [ptr, uint, ptr, c.c_size_t, ptr],
        "CascGetFileSize64": [ptr, c.POINTER(c.c_uint64)],
        "CascReadFile": [ptr, ptr, uint, c.POINTER(uint)],
        "CascCloseFile": [ptr],
        "CascCloseStorage": [ptr],
    }.items():
        fn = getattr(lib, name)
        fn.argtypes, fn.restype = args, c.c_bool

    storage = ptr()
    if not lib.CascOpenStorage((str(game.resolve()) + "*wowf").encode("mbcs"), EN_US, c.byref(storage)):
        raise c.WinError(c.get_last_error())

    def blob(icon_id, path=None, *, allow_alias=True):
        handle = ptr()
        key = c.create_string_buffer(path) if path else icon_id
        flags = STRICT if path else STRICT | BY_ID
        if not lib.CascOpenFile(storage, key, EN_US, flags, c.byref(handle)):
            raise c.WinError(c.get_last_error())
        try:
            # CascFileFullInfo contains the content key at offset 0 and FileDataId at 104.
            info = c.create_string_buffer(128)
            length = c.c_uint64()
            if not (lib.CascGetFileInfo(handle, 2, info, len(info), None)
                    and lib.CascGetFileSize64(handle, c.byref(length))):
                raise c.WinError(c.get_last_error())
            canonical = struct.unpack_from("<I", info.raw, 104)[0]
            if not 1172 < length.value <= 1048576:
                raise ValueError("Unexpected icon size")
            buf, done = c.create_string_buffer(length.value), uint()
            if not lib.CascReadFile(handle, buf, len(buf), c.byref(done)):
                raise c.WinError(c.get_last_error())
            # MD5 is CASC's native content key, not an authentication mechanism.
            if done.value != len(buf) or hashlib.md5(buf.raw, usedforsecurity=False).digest() != info.raw[:16]:
                raise ValueError("Incomplete or mismatched client file")
            # Several distinct IDs address exactly the same BLP. CascLib
            # reports the first FileDataID of a shared content entry. Only
            # accept the alias when a second, independent read is identical.
            if canonical != icon_id:
                if not allow_alias or not 0 < canonical < 0xFFFFFFFF or blob(canonical, allow_alias=False) != buf.raw:
                    raise ValueError("Unverified FileDataID alias")
            return buf.raw
        finally:
            lib.CascCloseFile(handle)

    try:
        product = c.create_string_buffer(32)
        if not lib.CascGetStorageInfo(storage, 4, product, len(product), None):
            raise c.WinError(c.get_last_error())
        if product.value != b"wowf" or struct.unpack_from("<I", product.raw, 28)[0] != int(version.split(".")[-1]):
            raise ValueError("CascLib opened the wrong client")
        if blob(QUEST, QUEST_PATH) != blob(QUEST):
            raise ValueError("The client quest marker no longer matches its ID")
        yield blob
    finally:
        lib.CascCloseStorage(storage)


def decode(data):
    """Only accept square BLP2 game icons, preserving the original alpha plane."""
    if len(data) < 1172 or data[:8] != b"BLP2\x01\x00\x00\x00":
        raise ValueError("Expected a BLP2 texture")
    encoding, alpha, compression, _, w, h = struct.unpack_from("<BBBBII", data, 8)
    pos = struct.unpack_from("<I", data, 20)[0]
    size = struct.unpack_from("<I", data, 84)[0]
    if w != h or w not in (16, 32, 64, 128, 256) or pos < 1172 or pos + size > len(data):
        raise ValueError("Invalid icon dimensions or mipmap")
    pixels = data[pos:pos + size]
    if encoding == 2 and compression in (0, 1, 7) and size == (w * h // 2 if compression == 0 else w * h):
        # BLP DXT1 / DXT3 / DXT5 map to Pillow's BC1 / BC2 / BC3 decoder.
        image = Image.frombytes("RGBA", (w, h), pixels, "bcn", ({0: 1, 1: 2, 7: 3}[compression],))
    elif encoding == 3 and size == w * h * 4:
        image = Image.frombytes("RGBA", (w, h), pixels, "raw", "BGRA")
    else:
        raise ValueError("Unsupported client texture format")
    if not alpha:
        image.putalpha(255)
    if not image.getbbox():
        raise ValueError("Fully transparent icon")
    if w != TILE:
        image = image.resize((TILE, TILE), Image.Resampling.LANCZOS if w > TILE else Image.Resampling.NEAREST)
    return image


def generate(ids, version, load, output, write, audit):
    if not isinstance(ids, list) or not ids or any(type(i) is not int or not 0 < i < 0xFFFFFFFF for i in ids):
        raise ValueError("Supply an array of positive integer icon FileDataIDs")
    order = sorted(set(ids) | {QUEST})
    lookup = {str(value): slot for slot, value in enumerate(order)}
    index = {"build": version, "side": SIDE, "tile": TILE, "quest": QUEST, "icons": lookup}
    index_file = output / "index.json"
    if not write and json.loads(index_file.read_text(encoding="utf-8")) != index:
        raise ValueError("Guide icon index does not match the requested IDs or active build")
    sheets, checksums, rendered, errors = {}, {}, {}, {}
    stride = SIDE * SIDE
    for number, start in enumerate(range(0, len(order), stride)):
        sheet = Image.new("RGBA", (SIDE * TILE, SIDE * TILE))
        for slot, icon in enumerate(order[start:start + stride]):
            try:
                # The archive cannot supply this texture. WoW 71346 rendered it
                # directly from the three agreeing item-icon API results.
                if icon == 7957679 and version == "1.60.1.71346":
                    data = Path(__file__).with_name("guide-client-7957679.png").read_bytes()
                    with Image.open(io.BytesIO(data), formats=["PNG"]) as tile:
                        if tile.size != (TILE, TILE):
                            raise ValueError("Unexpected rendered icon size")
                        image = tile.convert("RGBA")
                    rendered[icon] = hashlib.sha256(data).hexdigest()
                else:
                    data = load(icon)
                    image = decode(data)
                    checksums[icon] = hashlib.sha256(data).hexdigest()
            except (OSError, ValueError) as exc:
                errors[icon] = str(exc)
                continue
            sheet.paste(image, (slot % SIDE * TILE, slot // SIDE * TILE))
        sheet_path = output / f"{number}.webp"
        if write:
            buf = io.BytesIO()
            sheet.save(buf, "WEBP", lossless=True, exact=True, method=4)
            payload = buf.getvalue()
        else:
            payload = sheet_path.read_bytes()
        with Image.open(io.BytesIO(payload), formats=["WEBP"]) as unpacked:
            if unpacked.size != sheet.size or unpacked.convert("RGBA").tobytes() != sheet.tobytes():
                raise ValueError(f"Atlas image mismatch in {sheet_path.name}")
        sheets[sheet_path] = payload

    if audit:
        audit.write_text(json.dumps({"build": version, "blpSha256": checksums, "renderedSha256": rendered, "errors": errors},
                                    indent=2) + "\n", encoding="utf-8", newline="\n")
    if errors:
        raise ValueError(f"Unavailable or invalid client icons ({len(errors)}): {list(errors.items())[:8]}")
    if set(output.glob("*.webp")) - set(sheets):
        raise ValueError("Extra sheets in output. Regenerate in an empty directory and review the difference.")
    # Validate every source and round-trip every sheet before publishing the index.
    if write:
        output.mkdir(parents=True, exist_ok=True)
        for path, payload in sheets.items():
            path.write_bytes(payload)
        index_file.write_text(json.dumps(index, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    return {"build": version, "icons": len(order), "sheets": len(sheets), "bytes": sum(map(len, sheets.values()))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", required=True, type=Path)
    parser.add_argument("--dll", required=True, type=Path)
    parser.add_argument("--input", type=Path)
    parser.add_argument("--output", type=Path, default=OUT)
    parser.add_argument("--audit", type=Path, help="Optional private BLP checksum and error report")
    parser.add_argument("--write", action="store_true", help="Default: verify every stored pixel against local files")
    args = parser.parse_args()
    if os.name != "nt" or c.sizeof(c.c_void_p) != 8:
        parser.error("Use 64-bit Python on Windows")
    if args.input:
        ids = json.loads(args.input.read_text(encoding="utf-8-sig"))
    elif args.write:
        parser.error("--input is required to build new sheets")
    else:
        ids = list(map(int, json.loads((args.output / "index.json").read_text(encoding="utf-8"))["icons"]))
    version = active_build(args.game)
    with open_client(args.game, args.dll, version) as load:
        print(generate(ids, version, load, args.output, args.write, args.audit))


if __name__ == "__main__":
    main()
