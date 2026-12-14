from serpapi import GoogleSearch
import pandas as pd
import sys
import os

SERPAPI_KEY = os.environ.get("SERPAPI_KEY")
MAX_RESULTS = 10

def rechercher_profils(plateforme, query, pays):
    site = "linkedin.com/in/" if plateforme == "LinkedIn" else "facebook.com/"
    
    params = {
        "engine": "google",
        "q": f"site:{site} {query} {pays}",
        "api_key": SERPAPI_KEY,
        "num": MAX_RESULTS,
        "hl": "fr"
    }

    try:
        client = GoogleSearch(params)
        results = client.get_dict()
        return results.get("organic_results", [])
    except Exception as e:
        print(f"Erreur {plateforme}: {str(e)}", file=sys.stderr)
        return []

def main():
    if not SERPAPI_KEY:
        print("Variable d'environnement SERPAPI_KEY manquante", file=sys.stderr)
        sys.exit(1)

    if len(sys.argv) < 5:
        print("Usage: python leads.py <pays> <domaine> <poste> <chemin_complet_fichier>", file=sys.stderr)
        sys.exit(1)

    pays, domaine, poste, output_path = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
    query = f"{poste} {domaine}"

    # Recherche LinkedIn
    results_linkedin = rechercher_profils("LinkedIn", query, pays)
    profils_linkedin = [{
        "Nom": res.get("title", "").split("|")[0].strip(),
        "Titre": res.get("snippet", "").split("-")[0].strip(),
        "Lien": res.get("link", ""),
        "Source": "LinkedIn"
    } for res in results_linkedin]

    # Recherche Facebook
    results_facebook = rechercher_profils("Facebook", query, pays)
    profils_facebook = [{
        "Nom": res.get("title", "").split("|")[0].strip(),
        "Titre": "Profil Facebook",
        "Lien": res.get("link", ""),
        "Source": "Facebook"
    } for res in results_facebook]

    # Sauvegarde
    df = pd.DataFrame(profils_linkedin + profils_facebook)
    
    # Utiliser openpyxl comme moteur et spécifier l'encodage des données
    with pd.ExcelWriter(output_path, engine='openpyxl') as writer:
        df.to_excel(writer, index=False)
        
    
    print(f"Fichier {output_path} généré avec succès", file=sys.stdout)

if __name__ == "__main__":
    main()
