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

    market_names = ("market_listings", "market_requests", "market_messages")
    marketplace = [tables.get(name, []) for name in market_names]
    suggestions = tables.get("site_suggestions", [])
    if not all(isinstance(value, list) for value in (*marketplace, suggestions)):
        raise SystemExit("Une table de la sauvegarde est invalide.")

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
            cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(16) NOT NULL DEFAULT 'user'")
            cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'active'")
            cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS collection_frozen BOOLEAN NOT NULL DEFAULT FALSE")
            cur.execute("""CREATE TABLE IF NOT EXISTS market_listings (
                id UUID PRIMARY KEY, seller_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                issue_key VARCHAR(7) NOT NULL, price_cents INTEGER NOT NULL CHECK(price_cents BETWEEN 1 AND 100000000),
                condition INTEGER NOT NULL CHECK(condition BETWEEN 1 AND 10),
                status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','reserved','withdrawn','sold')),
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )""")
            cur.execute("ALTER TABLE market_listings ADD COLUMN IF NOT EXISTS declared_ownership BOOLEAN NOT NULL DEFAULT FALSE")
            cur.execute("CREATE UNIQUE INDEX IF NOT EXISTS market_active_issue ON market_listings(seller_id,issue_key) WHERE status IN ('available','reserved')")
            cur.execute("""CREATE TABLE IF NOT EXISTS market_requests (
                id UUID PRIMARY KEY, listing_id UUID NOT NULL REFERENCES market_listings(id) ON DELETE CASCADE,
                buyer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined','cancelled','completed')),
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )""")
            cur.execute("CREATE UNIQUE INDEX IF NOT EXISTS market_active_request ON market_requests(listing_id,buyer_id) WHERE status IN ('pending','accepted')")
            cur.execute("CREATE UNIQUE INDEX IF NOT EXISTS market_accepted_request ON market_requests(listing_id) WHERE status='accepted'")
            cur.execute("""CREATE TABLE IF NOT EXISTS market_messages(
                id UUID PRIMARY KEY, request_id UUID NOT NULL REFERENCES market_requests(id) ON DELETE CASCADE,
                sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                phrase TEXT NOT NULL CHECK(phrase IN ('available','condition','original','complete','yes','no','good','checking','thanks','interested','not_interested')),
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )""")
            cur.execute("""CREATE TABLE IF NOT EXISTS site_suggestions(
                id BIGSERIAL PRIMARY KEY, message TEXT NOT NULL,
                user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
                author_name VARCHAR(80),status VARCHAR(16) NOT NULL DEFAULT 'pending',
                admin_comment TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )""")
            cur.execute("SELECT (SELECT count(*) FROM users), (SELECT count(*) FROM sessions), (SELECT count(*) FROM collections), (SELECT count(*) FROM market_listings), (SELECT count(*) FROM market_requests), (SELECT count(*) FROM market_messages), (SELECT count(*) FROM site_suggestions)")
            if any(cur.fetchone()):
                raise SystemExit("Restauration refusée : la base cible n'est pas vide. Rien n'a été remplacé.")

            for row in users:
                cur.execute(
                    "INSERT INTO users(id,username,password_hash,role,status,collection_frozen,created_at) VALUES(%s,%s,%s,%s,%s,%s,%s)",
                    (row["id"], row["username"], row["password_hash"], row.get("role","user"), row.get("status","active"), row.get("collection_frozen",False), row["created_at"]),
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
            for row in marketplace[0]:
                cur.execute("INSERT INTO market_listings(id,seller_id,issue_key,price_cents,condition,status,created_at,declared_ownership) VALUES(%s,%s,%s,%s,%s,%s,%s,%s)", tuple(row[k] for k in ("id","seller_id","issue_key","price_cents","condition","status","created_at")) + (row.get("declared_ownership",False),))
            for row in marketplace[1]:
                cur.execute("INSERT INTO market_requests(id,listing_id,buyer_id,status,created_at) VALUES(%s,%s,%s,%s,%s)", tuple(row[k] for k in ("id","listing_id","buyer_id","status","created_at")))
            for row in marketplace[2]:
                cur.execute("INSERT INTO market_messages(id,request_id,sender_id,phrase,created_at) VALUES(%s,%s,%s,%s,%s)", tuple(row[k] for k in ("id","request_id","sender_id","phrase","created_at")))
            for row in suggestions:
                cur.execute("INSERT INTO site_suggestions(id,message,user_id,author_name,status,admin_comment,created_at,updated_at) VALUES(%s,%s,%s,%s,%s,%s,%s,%s)", tuple(row[k] for k in ("id","message","user_id","author_name","status","admin_comment","created_at","updated_at")))
            if suggestions:
                cur.execute("SELECT setval(pg_get_serial_sequence('site_suggestions','id'), (SELECT max(id) FROM site_suggestions))")
            if users:
                cur.execute("SELECT setval(pg_get_serial_sequence('users','id'), (SELECT max(id) FROM users))")
        conn.commit()
    print(f"Restauration de test terminée : {len(users)} comptes, {len(sessions)} sessions, {len(collections)} collections, {len(marketplace[0])} annonces, {len(marketplace[1])} demandes, {len(marketplace[2])} messages et {len(suggestions)} suggestions.")


if __name__ == "__main__":
    main()
