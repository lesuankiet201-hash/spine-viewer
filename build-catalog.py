import json
import os
import re
from pathlib import Path


ROOT = Path(__file__).parent
ASSETS = ROOT / "assets"
GROUPS = ["Tam-Quoc-Chibi", "Anime-Chibi", "Spine Pro", "349-con-Pokemon-pass-thuong"]
VALID_IMAGES = {".png", ".webp", ".jpg", ".jpeg"}


def runtime_version(path):
    if path.suffix.lower() != ".json":
        return ""
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        value = str(data.get("skeleton", {}).get("spine", ""))
        match = re.match(r"^(\d+\.\d+)", value)
        return match.group(1) if match else ""
    except Exception:
        return ""


def atlas_pages(atlas_path):
    pages = []
    try:
        for line in atlas_path.read_text(encoding="utf-8-sig", errors="replace").splitlines():
            candidate = line.strip().replace("\\", "/")
            if Path(candidate).suffix.lower() in VALID_IMAGES:
                pages.append(candidate)
    except OSError:
        pass
    return list(dict.fromkeys(pages))


items = []
for group in GROUPS:
    group_root = ASSETS / group
    if not group_root.exists():
        continue
    all_files = [p for p in group_root.rglob("*") if p.is_file()]
    by_directory = {}
    image_by_relative = {}
    for path in all_files:
        by_directory.setdefault(path.parent, []).append(path)
        if path.suffix.lower() in VALID_IMAGES:
            rel = path.relative_to(group_root).as_posix()
            image_by_relative[rel.lower()] = path

    for directory, paths in by_directory.items():
        skeletons = sorted((p for p in paths if p.suffix.lower() in {".json", ".skel"}), key=lambda p: p.name.lower())
        atlases = sorted((p for p in paths if p.suffix.lower() == ".atlas"), key=lambda p: p.name.lower())
        for skeleton in skeletons:
            if not atlases:
                continue
            base = re.sub(r"-(pro|ess)$", "", skeleton.stem, flags=re.I).lower()
            atlas = next((p for p in atlases if p.stem.lower() == base), None)
            if atlas is None and skeleton.stem.lower().endswith("-ess"):
                atlas = next((p for p in atlases if p.stem.lower() == base + "-pma"), None)
            if atlas is None:
                atlas = atlases[0]

            texture_paths = []
            for page in atlas_pages(atlas):
                rel_dir = skeleton.parent.relative_to(group_root).as_posix()
                candidate = (skeleton.parent / page).resolve()
                if candidate.is_file() and candidate.suffix.lower() in VALID_IMAGES:
                    resolved = candidate.relative_to(ASSETS).as_posix()
                    texture_paths.append(resolved)
                    continue
                image = image_by_relative.get((rel_dir + "/" + page).lower())
                if image is None:
                    image = next((p for p in paths if p.name.lower() == Path(page).name.lower() and p.suffix.lower() in VALID_IMAGES), None)
                if image is not None:
                    texture_paths.append(image.relative_to(ASSETS).as_posix())

            if not texture_paths:
                texture_paths = [p.relative_to(ASSETS).as_posix() for p in paths if p.suffix.lower() in VALID_IMAGES]

            rel_skeleton = skeleton.relative_to(ASSETS).as_posix()
            rel_atlas = atlas.relative_to(ASSETS).as_posix()
            display_dir = skeleton.parent.relative_to(group_root).as_posix()
            title = f"{group} / {display_dir + '/' if display_dir != '.' else ''}{skeleton.name}"
            items.append({
                "title": title,
                "skeleton": rel_skeleton,
                "atlas": rel_atlas,
                "textures": list(dict.fromkeys(texture_paths)),
                "version": runtime_version(skeleton),
            })

items.sort(key=lambda item: item["title"].lower())
(ROOT / "asset-catalog.json").write_text(json.dumps({"items": items}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"Catalogued {len(items)} skeleton/atlas pairs")
