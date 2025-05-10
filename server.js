const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { exec } = require('child_process');

const app = express();
app.use(cors());
app.use(express.json());

// Middleware de log
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

app.post('/search', (req, res) => {
    const { pays, domaine, poste } = req.body;
    
    // Validation des paramètres
    if (!pays || !domaine || !poste) {
        return res.status(400).json({ 
            success: false,
            error: "Tous les paramètres (pays, domaine, poste) sont requis" 
        });
    }

    // Créer un fichier temporaire en mémoire
    const filename = `leads_${pays}_${domaine}_${poste}.xlsx`.replace(/\s+/g, '_');
    const tempFilePath = path.join(__dirname, filename);

    exec(`python leads.py "${pays}" "${domaine}" "${poste}" "${tempFilePath}"`, (error, stdout, stderr) => {
        if (error) {
            console.error("Erreur d'exécution:", error);
            console.error("Stderr:", stderr);
            return res.status(500).json({ 
                success: false,
                error: "Erreur lors de l'exécution du script Python" 
            });
        }
        
        if (!fs.existsSync(tempFilePath)) {
            console.error("Fichier non généré:", stdout);
            return res.status(500).json({ 
                success: false,
                error: "Le fichier résultat n'a pas été généré" 
            });
        }
        
        // Envoyer le fichier directement en réponse
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
        
        const fileStream = fs.createReadStream(tempFilePath);
        fileStream.pipe(res);
        
        // Supprimer le fichier temporaire après envoi
        fileStream.on('end', () => {
            fs.unlink(tempFilePath, (err) => {
                if (err) console.error("Erreur suppression fichier temporaire:", err);
            });
        });
    });
});

app.listen(3000, () => console.log('Server ready on port 3000'));