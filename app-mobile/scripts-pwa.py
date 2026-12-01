# Après `expo export -p web` : transforme la page en appli installable (plein écran, icône) et cadre téléphone sur ordinateur.
import sys
p = sys.argv[1]; s = open(p).read()
s = s.replace('<html lang="en">', '<html lang="fr">')
s = s.replace('content="width=device-width, initial-scale=1, shrink-to-fit=no"', 'content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no"')
tete = '''
    <link rel="manifest" href="/maquette-v3/manifest.webmanifest" />
    <meta name="theme-color" content="#0B0716" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Banzic" />
    <link rel="apple-touch-icon" href="/maquette-v3/icon-180.png" />
    <style id="bz-app">
      html, body { background: #0B0716; overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }
      body { -webkit-user-select: none; user-select: none; }
      @media (min-width: 600px) {
        body { background: radial-gradient(circle at 50% 30%, #1d1338 0%, #06040d 70%); display: flex; align-items: center; justify-content: center; }
        #root { flex: 0 0 auto; width: 400px; height: min(860px, calc(100% - 48px)); border-radius: 44px; overflow: hidden; position: relative;
                box-shadow: 0 0 0 10px #17112A, 0 0 0 11px #2B2347, 0 40px 120px rgba(139,92,255,.25); }
      }
    </style>
  </head>'''
s = s.replace('</head>', tete, 1)
open(p, 'w').write(s)
