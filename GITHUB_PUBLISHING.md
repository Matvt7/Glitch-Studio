# Publier Glitch Studio sur GitHub

Guide pour Mat. Rien n'est poussé ni déployé automatiquement. Ce fichier contient les textes à copier-coller (en anglais, prêts pour GitHub) et les étapes en français.

## 1. Textes à copier-coller sur GitHub

### Description du dépôt

À coller dans **About → Description** sur la page du dépôt (moins de 350 caractères) :

```text
Local-first glitch image editor for the browser. Stack 82 effects on layers, apply 41 presets or a seeded randomizer, and export PNG or JPEG up to 3200 px. No upload, no account, no server.
```

### Topics GitHub

À coller un par un dans **About → Topics** (12 à 15 tags) :

```text
glitch-art
glitch
image-editor
web-worker
canvas-2d
react
typescript
vite
creative-coding
image-processing
datamosh
pixel-sorting
generative-art
local-first
browser-app
```

### Première release (v1.0.0)

- **Tag :** `v1.0.0`
- **Titre de la release :** `v1.0.0 — First public release`
- **Notes de release :**

```text
First public release of Glitch Studio.

- 82 effects in 5 families, each with editable parameters
- Layers with opacity, blend modes, transforms and per-channel RGB shift
- 41 presets in 7 families, plus custom presets saved in the browser
- Seeded randomizer with three modes, pinned effects and undo
- Undo/redo, per-effect shuffle, effect search, compare view and bypass
- PNG or JPEG export up to 3200 px on the long side
- Runs entirely in the browser: no upload, no account, no server, no analytics

Known limits: no project save or share link, no masks, static images only, CPU rendering. See the README for details.

License: MIT. Demo photo: NASA Apollo 11 (public domain).
```

### Présentation courte (post ou commentaire)

```text
Glitch Studio is a free, local-first glitch image editor that runs entirely in the browser. It has 82 effects across 5 families, stacked on layers, and 41 presets you can apply or add on top. A seeded randomizer builds new stacks that you can reproduce or undo. Export goes to PNG or JPEG at up to 3200 px. Nothing is uploaded: no account, no server, no analytics.
```

## 2. Étapes de publication, pas à pas

### Avant de commencer

- Avoir Git installé et un compte GitHub.
- Avoir le dossier du projet sous la main (celui qui contient `package.json`, `src/`, `README.md`, `LICENSE`).
- Vérifier l'identité Git si ce n'est pas déjà fait :

  ```bash
  git config user.name "Mat"
  git config user.email "ton-email@exemple.com"
  ```

### Étape 1 : créer le dépôt public

1. Ouvrir <https://github.com/new>.
2. **Repository name :** `glitch-studio`.
3. Choisir **Public**.
4. Ne rien ajouter : ni README, ni `.gitignore`, ni licence (ils sont déjà dans le projet).
5. Cliquer sur **Create repository**.

### Étape 2 : envoyer le code

Dans un terminal, se placer dans le dossier du projet, puis :

```bash
git init
git add .
git commit -m "Initial public release"
git branch -M main
git remote add origin https://github.com/<ton-pseudo>/glitch-studio.git
git push -u origin main
```

Remplacer `<ton-pseudo>` par ton nom d'utilisateur GitHub.

Remarques :

- Si le dossier est déjà un dépôt Git avec un commit, `git init` ne casse rien : il réaffiche seulement « Reinitialized existing Git repository ». Fais quand même `git add .` et `git commit` pour inclure les fichiers actuels.
- Si `git remote add origin` répond « remote origin already exists », utilise à la place :
  `git remote set-url origin https://github.com/<ton-pseudo>/glitch-studio.git`
- Si GitHub demande d'ouvrir une page pour s'authentifier, suis la page (Git Credential Manager ou token). Un token personnel avec le droit `repo` suffit.
- Le workflow GitHub Actions a besoin de `package-lock.json` : il est déjà inclus.
- Ne pas ajouter `node_modules/` ni `dist/` : ils sont dans `.gitignore`.

### Étape 3 : activer GitHub Pages

1. Sur la page du dépôt : **Settings → Pages**.
2. Dans **Build and deployment → Source**, choisir **GitHub Actions**.
3. Ouvrir l'onglet **Actions**. Le workflow **Deploy to GitHub Pages** démarre au push sur `main`. S'il ne démarre pas, l'ouvrir et cliquer sur **Run workflow**.
4. Attendre que les deux jobs (build et deploy) soient verts.
5. Le site est en ligne à l'adresse :
   `https://<ton-pseudo>.github.io/glitch-studio/`

Aucun domaine payant n'est nécessaire : l'adresse `github.io` est gratuite. Un domaine personnalisé reste possible plus tard dans **Settings → Pages → Custom domain**.

### Étape 4 : compléter la page du dépôt

1. **About** (roue dentée à droite) : coller la description et les topics du point 1.
2. **Releases → Draft a new release** :
   - **Choose a tag :** `v1.0.0` puis **Create new tag** ;
   - **Release title :** `v1.0.0 — First public release` ;
   - coller les notes de release ci-dessus ;
   - **Publish release**.

### Étape 5 : mettre à jour le lien de démo dans le README

Le README pointe encore vers la démo Freebuff (`https://glitch-studio-snmf2o.freebuff.site`, à deux endroits). Une fois GitHub Pages en ligne :

1. Dans `README.md`, remplacer les deux adresses par `https://<ton-pseudo>.github.io/glitch-studio/`.
2. Committer et pousser :

   ```bash
   git add README.md
   git commit -m "Update live demo link"
   git push
   ```

GitHub Actions reconstruit et republie le site automatiquement.

## 3. Licence : nom et année

Le fichier `LICENSE` contient déjà :

```text
MIT License

Copyright (c) 2026 Mat
```

- Si le nom ou l'année doivent changer, modifier cette ligne dans `LICENSE`.
- Modifier aussi la ligne équivalente dans `README.md`, section **Credits and licenses** : « Copyright (c) 2026 Mat ».
- `package.json` contient déjà `"license": "MIT"`.
- Les dépendances sont toutes sous licences permissives (MIT, ISC, BSD-3-Clause, Apache-2.0, CC-BY-4.0 pour `caniuse-lite`). Aucune licence GPL ou AGPL.

## 4. Où est le logo

Le nouveau logo est en place à trois endroits :

1. **Barre du haut** : `src/components/TopBar.tsx`, balise `<img className="brand-mark" src={`${import.meta.env.BASE_URL}logo.svg`} alt="" aria-hidden="true" />`. Le dessin est dans `public/logo.svg`, le style dans `.brand-mark` (`src/styles.css`). Le nom affiché à côté (« Glitch Studio ») est dans les deux `<span>` qui suivent.
2. **Favicon de l'onglet** : `index.html`, balise `<link rel="icon" type="image/svg+xml" href="./favicon.svg" />`. Le dessin est dans `public/favicon.svg` (même logo sur fond noir).
3. **Captures du README** : `docs/screenshots/editor.png`, `docs/screenshots/presets.png` et `docs/screenshots/mobile.png` montrent le logo. Il faut les refaire s'il change encore.

## 5. Vérifications après publication

- Le workflow **Deploy to GitHub Pages** est vert et l'adresse `https://<ton-pseudo>.github.io/glitch-studio/` charge l'éditeur avec l'image de démo.
- Le README s'affiche correctement sur GitHub : images, tableau des licences, lien de démo.
- La description et les topics apparaissent dans **About**.
- La release `v1.0.0` est publiée.
- Un essai dans une fenêtre de navigation privée : image de démo chargée, bouton Randomize, Ctrl+Z, export PNG.
