# ✈️ JetTrace — Observatoire animé des jets privés & bilan carbone (2022–2026)

Application web 100 % statique (sans serveur ni clé API payante) permettant de :

- **Visualiser sur une carte interactive animée** les trajets en jet privé de 13 grandes personnalités mondiales (Taylor Swift, Elon Musk, Drake, Kim Kardashian, Kylie Jenner, Jeff Bezos, Lionel Messi, Cristiano Ronaldo, Bernard Arnault, Beyoncé & Jay-Z, Travis Scott, Bill Gates, Floyd Mayweather).
- **Filtrer par année (2022 à 2026 ou vue cumulée 2022–2026)** : l'animation géodésique (grand cercle) se lance automatiquement à chaque sélection, avec contrôles Lecture/Pause, Rejouer, Vitesse (`1×` à `8×`), barre de chronologie et suivi caméra.
- **Comparer le bilan carbone avec un Français moyen** (8,3 t CO₂eq/an — SDES 2025), l'objectif Accord de Paris (2,0 t/an), ainsi que des équivalences parlantes (kilomètres en voiture, vols Paris–New York A/R, arbres nécessaires, TGV).
- **Explorer et exporter un tableau complet** triable, filtrable (notamment les vols ultra-courts `< 500 km`) et exportable en CSV.

## Lancer en local

```bash
npm install
npm run dev
```

## Hébergement 100 % gratuit

Le projet génère un site entièrement statique dans `dist/` (`npm run build`) avec une carte vectorielle mondiale embarquée (Natural Earth) sans aucune clé API ni dépendance externe.

### Option 1 : GitHub Pages (déjà préconfiguré !)
1. Créez un dépôt public sur GitHub et poussez ce projet sur la branche `main`.
2. Dans **Settings → Pages → Build and deployment**, choisissez **Source: GitHub Actions**.
3. Le workflow `.github/workflows/deploy.yml` déploiera automatiquement votre site gratuitement à chaque push.

### Option 2 : Vercel ou Netlify (déploiement en 1 minute)
- Connectez votre dépôt GitHub sur [vercel.com](https://vercel.com) ou [netlify.com](https://www.netlify.com) (ou glissez-déposez le dossier `dist/` sur [app.netlify.com/drop](https://app.netlify.com/drop)).
- Build command : `npm run build`
- Output directory : `dist`
