# Plus ou Moins

Jeu de devinette de prix, à jouer sur téléphone.

- **Solo** : 5 produits, 1 minute chacun. Le jeu répond « plus » ou « moins ». Plus tu trouves vite, plus tu marques de points.
- **Face à face** : un seul téléphone posé entre deux joueurs, avec l'écran coupé en deux. Le premier qui trouve le prix gagne la manche. Si le temps est écoulé, c'est le plus proche qui gagne. Il faut 3 manches pour gagner.
- **Produits** : une liste de départ, plus tes propres produits (photo, nom, prix). Ils sont enregistrés dans le navigateur.

Un prix est « trouvé » à 1 % près. Les prix de départ sont indicatifs, modifie-les dans `products.js`.

## Mise en ligne depuis Termux

```bash
pkg install git gh unzip
termux-setup-storage
cd ~ && unzip ~/storage/downloads/plus-ou-moins.zip && cd plus-ou-moins
git config --global user.name "TonPseudo"
git config --global user.email "ton@email.com"
git init -b main && git add . && git commit -m "Premier commit"
gh auth login
gh repo create plus-ou-moins --public --source=. --push
gh api -X POST "repos/{owner}/plus-ou-moins/pages" -f "source[branch]=main" -f "source[path]=/"
```

Le jeu sera en ligne sur `https://TonPseudo.github.io/plus-ou-moins/` (compte 1 à 2 minutes).
