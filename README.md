# Le Petit Vingtième — Collection

Site de collection des couvertures du *Petit Vingtième*.

## Organisation

- `index.html` : site web et association entre chaque numéro et son image.
- `server.js` : API des comptes et des collections.
- `package.json` : dépendances et commande de démarrage de l'API.
- `PVYYYY_files/` : images d'archives classées par année, de 1928 à 1940.

Les noms de dossiers utilisent désormais tous la même convention : `PVYYYY_files`.
Les fichiers d'illustration historiques présents dans les dossiers sont conservés.

## Déploiement

- Site statique : Render, service `petit-vingtieme-collection`.
- API : Render, service `petit-vingtieme-comptes-api`.
- Données des comptes et collections : PostgreSQL sur Render.

Ne jamais ajouter de mots de passe, jetons ou chaînes de connexion dans ce dépôt.
