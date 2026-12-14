const express = require('express');
const path = require('path');
const fs = require('fs');
const os = require('os');
const cors = require('cors');
const { execFile } = require('child_process');

const app = express();
app.use(cors());
app.use(express.json());

// Middleware de log
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

const MAX_PARAM_LENGTH = 100;
const safeFilePart = (value) => value.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 40);

app.post('/search', (req, res) => {
    const { pays, domaine, poste } = req.body;

    // Validation des paramètres
    const params = [pays, domaine, poste];
    if (params.some((p) => typeof p !== 'string' || !p.trim() || p.length > MAX_PARAM_LENGTH)) {
        return res.status(400).json({
            success: false,
            error: `Tous les paramètres (pays, domaine, poste) sont requis (${MAX_PARAM_LENGTH} caractères max)`
        });
    }

    const filename = `leads_${safeFilePart(pays)}_${safeFilePart(domaine)}_${safeFilePart(poste)}.xlsx`;
    const tempFilePath = path.join(os.tmpdir(), `${Date.now()}_${filename}`);

    // execFile ne passe pas par un shell : les paramètres ne peuvent pas injecter de commande
    execFile('python', ['leads.py', pays, domaine, poste, tempFilePath], { cwd: __dirname }, (error, stdout, stderr) => {
        if (error) {
            console.error("Erreur d'exécution:", error);
            console.error('Stderr:', stderr);
            return res.status(500).json({
                success: false,
                error: "Erreur lors de l'exécution du script Python"
            });
        }

        if (!fs.existsSync(tempFilePath)) {
            console.error('Fichier non généré:', stdout);
            return res.status(500).json({
                success: false,
                error: "Le fichier résultat n'a pas été généré"
            });
        }

        // Envoyer le fichier directement en réponse
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

        const fileStream = fs.createReadStream(tempFilePath);
        fileStream.pipe(res);

        // Supprimer le fichier temporaire après envoi
        fileStream.on('close', () => {
            fs.unlink(tempFilePath, (err) => {
                if (err) console.error('Erreur suppression fichier temporaire:', err);
            });
        });
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server ready on port ${PORT}`));
