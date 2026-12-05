#!/usr/bin/env python3
"""Restaure un export Petit Vingtième dans une base de test vide uniquement."""

import json
import os
import sys
from pathlib import Path
from urllib.parse import urlparse

import psycopg
from psycopg.types.json import Jsonb

FORMAT = "petit-vingtieme-postgres-json-v1"


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python scripts/restore_database.py chemin/backup.json")
    database_url = os.environ.get("PV_RESTORE_DATABASE_URL", "").strip()
    if not database_url:
        raise SystemExit("Définis PV_RESTORE_DATABASE_URL avec l'adresse d'une base de test dédiée.")
    database_name = urlparse(database_url).path.lstrip("/").split("?")[0].lower()
    if not (database_name.endswith("_restore") or database_name.endswith("_staging")):
        raise SystemExit("Sécurité : le nom de la base doit finir par _restore ou _staging. Production refusée.")

    backup_path = Path(sys.argv[1])
    with backup_path.open("r", encoding="utf-8") as source:
        snapshot = json.load(source)
    if snapshot.get("format") != FORMAT:
        raise SystemExit("Format de sauvegarde inconnu.")
    tables = snapshot.get("tables") or {}
    users = tables.get("users")
    sessions = tables.get("sessions")
    collections = tables.get("collections")
    if not all(isinstance(value, list) for value in (users, sessions, collections)):
        raise SystemExit("La sauvegarde ne contient pas les trois tables attendues.")
    if len(users) > 100000 or len(sessions) > 500000 or len(collections) > 100000:
        raise SystemExit("La sauvegarde dépasse les limites de sécurité.")

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                CREATE TABLE IF NOT EXISTS users(
                  id BIGSERIAL PRIMARY KEY,
                  username VARCHAR(24) UNIQUE NOT NULL,
                  password_hash TEXT NOT NULL,
                  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
            """)
            cur.execute("""
                CREATE TABLE IF NOT EXISTS sessions(
                  token_hash TEXT PRIMARY KEY,
                  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                  expires_at TIMESTAMPTZ NOT NULL
                )
            """)
            cur.execute("""
                CREATE TABLE IF NOT EXISTS collections(
                  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                  owned_issues JSONB NOT NULL DEFAULT '[]'::jsonb,
                  issue_details JSONB NOT NULL DEFAULT '{}'::jsonb,
                  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
            """)
            cur.execute("SELECT (SELECT count(*) FROM users), (SELECT count(*) FROM sessions), (SELECT count(*) FROM collections)")
            if any(cur.fetchone()):
                raise SystemExit("Restauration refusée : la base cible n'est pas vide. Rien n'a été remplacé.")

            for row in users:
                cur.execute(
                    "INSERT INTO users(id,username,password_hash,created_at) VALUES(%s,%s,%s,%s)",
                    (row["id"], row["username"], row["password_hash"], row["created_at"]),
                )
            for row in sessions:
                cur.execute(
                    "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(%s,%s,%s)",
                    (row["token_hash"], row["user_id"], row["expires_at"]),
                )
            for row in collections:
                cur.execute(
                    "INSERT INTO collections(user_id,owned_issues,issue_details,updated_at) VALUES(%s,%s,%s,%s)",
                    (row["user_id"], Jsonb(row["owned_issues"]), Jsonb(row["issue_details"]), row["updated_at"]),
                )
            if users:
                cur.execute("SELECT setval(pg_get_serial_sequence('users','id'), (SELECT max(id) FROM users))")
        conn.commit()
    print(f"Restauration de test terminée : {len(users)} comptes, {len(sessions)} sessions, {len(collections)} collections.")


if __name__ == "__main__":
    main()
