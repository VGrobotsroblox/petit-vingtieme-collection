#!/usr/bin/env python3
"""Sauvegarde PostgreSQL et fichiers du site vers le dossier Dropbox de l'application."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import dropbox
from dropbox.exceptions import ApiError
from dropbox.files import CommitInfo, FileMetadata, UploadSessionCursor, WriteMode

CHUNK_SIZE = 8 * 1024 * 1024  # multiple de 4 MiB, compatible avec les sessions Dropbox
ROOT = "/PetitVingtiemeBackups"
RETENTION = {"database": 144, "site": 2}


def required_env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"Le secret GitHub {name} est manquant.")
    return value


def make_client() -> dropbox.Dropbox:
    # Le jeton a été obtenu avec PKCE : la clé App Secret n'est pas nécessaire.
    return dropbox.Dropbox(
        oauth2_refresh_token=required_env("DROPBOX_REFRESH_TOKEN"),
        app_key=required_env("DROPBOX_APP_KEY"),
        timeout=120,
    )


def ensure_folder(dbx: dropbox.Dropbox, path: str) -> None:
    try:
        dbx.files_get_metadata(path)
    except ApiError:
        dbx.files_create_folder_v2(path)


def upload_large_file(dbx: dropbox.Dropbox, local_path: Path, remote_path: str) -> None:
    size = local_path.stat().st_size
    with local_path.open("rb") as source:
        first = source.read(CHUNK_SIZE)
        if size <= CHUNK_SIZE:
            dbx.files_upload(first, remote_path, mode=WriteMode.overwrite)
        else:
            started = dbx.files_upload_session_start(first)
            cursor = UploadSessionCursor(started.session_id, len(first))
            while True:
                chunk = source.read(CHUNK_SIZE)
                if len(chunk) == CHUNK_SIZE:
                    dbx.files_upload_session_append_v2(chunk, cursor)
                    cursor.offset += len(chunk)
                else:
                    dbx.files_upload_session_finish(
                        chunk,
                        cursor,
                        CommitInfo(path=remote_path, mode=WriteMode.overwrite),
                    )
                    break

    metadata = dbx.files_get_metadata(remote_path)
    if not isinstance(metadata, FileMetadata) or metadata.size != size:
        raise RuntimeError(f"Vérification de taille échouée pour {remote_path}.")
    print(f"Fichier envoyé et vérifié : {remote_path} ({size} octets)")


def prune_old_backups(dbx: dropbox.Dropbox, folder: str, keep: int) -> None:
    result = dbx.files_list_folder(folder)
    entries = list(result.entries)
    while result.has_more:
        result = dbx.files_list_folder_continue(result.cursor)
        entries.extend(result.entries)

    files = [entry for entry in entries if isinstance(entry, FileMetadata)]
    files.sort(key=lambda entry: entry.server_modified, reverse=True)
    for old in files[keep:]:
        dbx.files_delete_v2(old.path_lower)
        print(f"Ancienne sauvegarde supprimée : {old.name}")


def main() -> int:
    if len(sys.argv) != 3 or sys.argv[1] not in RETENTION:
        print("Utilisation : backup_dropbox.py database|site fichier-local")
        return 2

    category = sys.argv[1]
    local_path = Path(sys.argv[2])
    if not local_path.is_file():
        raise FileNotFoundError(f"Fichier de sauvegarde introuvable : {local_path}")

    dbx = make_client()
    folder = f"{ROOT}/{category}"
    ensure_folder(dbx, ROOT)
    ensure_folder(dbx, folder)

    remote_path = f"{folder}/{local_path.name}"
    upload_large_file(dbx, local_path, remote_path)
    prune_old_backups(dbx, folder, RETENTION[category])
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"ÉCHEC DE LA SAUVEGARDE : {exc}", file=sys.stderr)
        raise
