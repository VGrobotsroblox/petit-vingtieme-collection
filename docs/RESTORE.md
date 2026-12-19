# Restauration d'une sauvegarde Petit Vingtième

Cette procédure est volontairement limitée à une base de test isolée. Elle ne restaure jamais directement la base de production.

## Préparer une base de test
1. Créer une base PostgreSQL séparée dont le nom se termine par `_restore` ou `_staging`.
2. Ne pas réutiliser l'URL de la base de production.
3. Télécharger depuis Dropbox un export `database-*.json`.
4. Installer Python et le pilote : `python -m pip install "psycopg[binary]"`.

## Restaurer
Définir `PV_RESTORE_DATABASE_URL` dans le terminal avec l'URL de la base de test, puis exécuter :

```bash
python scripts/restore_database.py database-YYYY-MM-DD_HH-MM-SS.json
```

Le script vérifie le format et refuse toute base dont le nom ne finit pas par `_restore` ou `_staging`. Il refuse aussi une base contenant déjà des lignes. Il ne supprime ni ne remplace aucune table existante.

## Vérifier
Après restauration, vérifier les nombres de comptes, sessions, collections, annonces, demandes, messages et suggestions, puis tester une connexion et l'affichage d'une collection dans une copie de l'application configurée sur cette base de test.

Ne jamais copier l'URL de la base, son mot de passe ou les secrets Dropbox dans une conversation ou dans GitHub.

Les exports récents incluent les trois tables du marché et les suggestions. Une ancienne sauvegarde qui ne contient pas ces tables ne peut pas écraser des annonces ou échanges présents en production.
