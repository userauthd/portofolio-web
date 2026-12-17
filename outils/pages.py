"""Assemble les pages du site.

Usage : python outils/pages.py

Chaque page (index.html, a-propos.html…) contient son propre contenu entre
    <!-- @contenu -->  et  <!-- /@contenu -->
Tout le reste (balises <head>, en-tête, menu, pied de page, visionneuse,
bouton WhatsApp) est régénéré à partir de ce fichier et du dossier partials/.

À lancer après avoir modifié :
  - le menu ou le pied de page (partials/entete.html, partials/pied.html) ;
  - le titre ou la description d'une page (liste PAGES ci-dessous) ;
  - les réalisations (realisations.html) : l'accueil reprend automatiquement
    les projets marqués  data-une  ;
  - la FAQ (faq.html) : le bloc lu par Google est recréé automatiquement.

Pour modifier un texte d'une page, il suffit d'éditer la page : inutile de
relancer l'outil.
"""
import html
import json
import os
import re

RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
PARTIELS = os.path.join(RACINE, "partials")

NOM = "Koukoudéyi SOLIZAMO"

# fichier : (titre, description, feuilles de style, scripts)
BASE_CSS = ["base", "sections"]
BASE_JS = ["config", "main"]
PAGES = {
    "index.html": (
        f"{NOM} — Graphiste designer & développeur web",
        f"Portfolio de {NOM}, GRH d'Authentic Design : identité visuelle, affiches, "
        "impression grand format, cadres photo personnalisés, développement web et mobile. Basé au Togo.",
        BASE_CSS + ["cadres"], BASE_JS + ["portfolio", "projets-en-ligne", "demande"]),
    "a-propos.html": (
        f"À propos — {NOM}",
        f"Parcours de {NOM} : graphiste designer, développeur web et mobile, GRH "
        "d'Authentic Design et de SOLIZ Group, à Lomé (Togo).",
        BASE_CSS, BASE_JS),
    "services.html": (
        f"Services et formules — {NOM}",
        "Design et infographie, développement web, applications mobiles, impression grand format "
        "et cadres photo. Formules identité visuelle, pack lancement et site vitrine.",
        BASE_CSS, BASE_JS + ["demande"]),
    "realisations.html": (
        f"Réalisations — {NOM}",
        "Logos, affiches, bâches, faire-part, visuels pour les réseaux sociaux et cadres photo "
        "réalisés pour des clients au Togo.",
        BASE_CSS, BASE_JS + ["portfolio", "projets-en-ligne"]),
    "cadres.html": (
        f"Cadres photo personnalisés à Lomé — {NOM}",
        "Créez votre cadre photo personnalisé en ligne : photo, finition, format et message. "
        "Prix sur devis, commande par WhatsApp.",
        BASE_CSS + ["cadres"], BASE_JS + ["portfolio", "cadre-rendu", "finitions-en-ligne", "configurateur"]),
    "entreprises.html": (
        f"Mes entreprises — Authentic Design et SOLIZ Group",
        f"Les entreprises dirigées par {NOM} : Authentic Design (design, impression, cadres photo) "
        "et SOLIZ Group (nettoyage et désinfection des réservoirs d'eau).",
        BASE_CSS, BASE_JS),
    "faq.html": (
        f"Questions fréquentes — {NOM}",
        "Délais, livraison à Lomé et au Togo, paiement T-Money, Flooz, Wave, acompte et retouches : "
        "les réponses aux questions fréquentes.",
        BASE_CSS, BASE_JS),
    "contact.html": (
        f"Contact — {NOM}",
        "Contactez Koukoudéyi SOLIZAMO par WhatsApp (+228 93 99 60 08), e-mail ou via le formulaire "
        "pour votre projet de design, d'impression ou de site web.",
        BASE_CSS, BASE_JS),
}

# Pages qui affichent la visionneuse d'images
AVEC_VISIONNEUSE = {"index.html", "realisations.html", "cadres.html"}
# Nombre de projets « à la une » sur l'accueil (projets marqués data-une)
A_LA_UNE_MAX = 6


def lire(chemin):
    with open(chemin, encoding="utf-8") as f:
        return f.read()


def ecrire(chemin, texte):
    with open(chemin, "w", encoding="utf-8", newline="\n") as f:
        f.write(texte)


def bloc(texte, nom):
    m = re.search(rf"<!-- @{nom} -->\n?(.*?)[ \t]*<!-- /@{nom} -->", texte, re.S)
    return m.group(1) if m else None


def remplacer_bloc(texte, nom, contenu, indent=""):
    motif = re.compile(rf"(<!-- @{nom} -->\n?)(.*?)([ \t]*<!-- /@{nom} -->)", re.S)
    return motif.sub(lambda m: m.group(1) + contenu.rstrip() + "\n" + indent + "<!-- /@" + nom + " -->", texte, count=1)


def menu(fichier):
    """En-tête avec le lien de la page courante mis en évidence."""
    entete = lire(os.path.join(PARTIELS, "entete.html"))
    return entete.replace(f'<a href="{fichier}">', f'<a href="{fichier}" class="is-active" aria-current="page">')


def a_la_une(realisations):
    figures = re.findall(r'[ \t]*<figure class="project"[^>]*\bdata-une\b.*?</figure>\n', realisations, re.S)
    return "".join(figures[:A_LA_UNE_MAX])


def faq_google(faq):
    """Bloc FAQPage (données structurées) généré à partir des questions de faq.html."""
    def texte(h):
        t = html.unescape(re.sub(r"<[^>]+>", " ", h))
        return re.sub(r"\s+([,.;])", r"\1", re.sub(r"\s+", " ", t)).strip()
    questions = re.findall(r"<summary>(.*?)</summary>\s*<div class=\"faq-answer\">(.*?)</div>", faq, re.S)
    data = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": texte(q), "acceptedAnswer": {"@type": "Answer", "text": texte(r)}}
        for q, r in questions]}
    return ('  <!-- Données lues par Google : générées automatiquement à partir des questions ci-dessus -->\n'
            '  <script type="application/ld+json">\n' + json.dumps(data, ensure_ascii=False, indent=2) + "\n  </script>\n")


def assembler(fichier, contenu):
    titre, description, css, js = PAGES[fichier]
    t, d = html.escape(titre), html.escape(description)
    head = "\n".join([
        "<!DOCTYPE html>",
        '<html lang="fr">',
        "<head>",
        '  <meta charset="UTF-8">',
        '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
        f"  <title>{t}</title>",
        f'  <meta name="description" content="{d}">',
        '  <meta name="theme-color" content="#0b1a2e">',
        "",
        "  <!-- Partage réseaux sociaux -->",
        '  <meta property="og:type" content="website">',
        f'  <meta property="og:title" content="{t}">',
        f'  <meta property="og:description" content="{d}">',
        '  <meta property="og:image" content="images/partage.jpg">',
        "",
        '  <link rel="preconnect" href="https://fonts.googleapis.com">',
        '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    ] + ([
        '  <link rel="preconnect" href="https://yizvspzampporstsqkut.supabase.co" crossorigin>',
    ] if {"projets-en-ligne", "finitions-en-ligne"} & set(js) else []) + [
        '  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Sora:wght@600;700;800'
        + ("&family=Playfair+Display:wght@600&family=Great+Vibes" if "cadres" in css else "")
        # Polices du configurateur (POLICES dans cadre-rendu.js)
        + ("&family=Montserrat:wght@400;500;700&family=Barlow+Semi+Condensed:wght@400;600"
           "&family=Caladea:ital,wght@0,700;1,400&family=Cinzel:wght@600"
           "&family=Cormorant+Garamond:ital,wght@0,600;1,500&family=Bebas+Neue"
           "&family=Poppins:wght@400;600&family=Dancing+Script:wght@700&family=Pacifico"
           if "configurateur" in js else "")
        + '&display=swap" rel="stylesheet">',
        '  <link rel="icon" href="favicon.svg" type="image/svg+xml">',
        *[f'  <link rel="stylesheet" href="assets/css/{c}.css">' for c in css],
        "",
        "  <!-- Scripts : chargés en différé (n'empêchent pas l'affichage de la page) -->",
        *[f'  <script src="assets/js/{s}.js" defer></script>' for s in js],
        "</head>",
        "<body>",
        '  <a class="skip-link" href="#main">Aller au contenu</a>',
        "",
    ])
    corps = [
        "  <!-- Généré par outils/pages.py : modifier partials/entete.html -->",
        menu(fichier).rstrip(),
        "",
        '  <main id="main">',
        "  <!-- @contenu -->",
        contenu.rstrip(),
        "  <!-- /@contenu -->",
        "  </main>",
        "",
        "  <!-- Généré par outils/pages.py : modifier partials/pied.html -->",
        lire(os.path.join(PARTIELS, "pied.html")).rstrip(),
    ]
    if fichier in AVEC_VISIONNEUSE:
        corps += ["", lire(os.path.join(PARTIELS, "visionneuse.html")).rstrip()]
    fin = ""
    if fichier == "faq.html":
        fin = "\n" + faq_google(contenu)
    return head + "\n".join(corps) + "\n" + fin + "</body>\n</html>\n"


def main():
    contenus = {}
    for fichier in PAGES:
        chemin = os.path.join(RACINE, fichier)
        if not os.path.exists(chemin):
            raise SystemExit(f"Page manquante : {fichier}")
        c = bloc(lire(chemin), "contenu")
        if c is None:
            raise SystemExit(f"{fichier} : repères <!-- @contenu --> introuvables")
        contenus[fichier] = c

    une = a_la_une(contenus["realisations.html"])
    contenus["index.html"] = remplacer_bloc(contenus["index.html"], "a-la-une", une, " " * 8)

    for fichier, contenu in contenus.items():
        ecrire(os.path.join(RACINE, fichier), assembler(fichier, contenu))
        print("✓", fichier)


if __name__ == "__main__":
    main()
