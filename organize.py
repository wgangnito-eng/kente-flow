#!/usr/bin/env python3
"""Range les fichiers envoyés « à plat » dans les dossiers attendus par la compilation."""
import glob, os, shutil

def put(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.move(src, dst)

for f in ['index.html', 'styles.css', 'game.js', 'levels.js', 'kf-gen.js', 'sw.js', 'manifest.webmanifest', 'ads-config.js']:
    put(f, 'www/' + f)
put('ads-source.js', 'src/ads.js')
for f in glob.glob('*.woff2'):
    put(f, 'www/fonts/' + f)
for f in ['pwa-192.png', 'pwa-512.png', 'apple-touch-icon.png', 'icon.svg']:
    put(f, 'www/icons/' + f.replace('pwa-', 'icon-'))
for f in glob.glob('icon-*.png') + glob.glob('splash*.png'):
    put(f, 'assets/' + f)
need = ['www/index.html', 'www/styles.css', 'www/game.js', 'www/levels.js', 'www/kf-gen.js', 'www/ads-config.js',
        'src/ads.js', 'assets/icon-only.png', 'assets/splash.png', 'www/icons/icon-512.png']
missing = [n for n in need if not os.path.exists(n)]
nf = len(glob.glob('www/fonts/*.woff2'))
if missing or nf != 5:
    raise SystemExit('ERREUR : fichiers manquants dans le dépôt : %s (polices : %d/5)' % (missing, nf))
print('Fichiers rangés.')
