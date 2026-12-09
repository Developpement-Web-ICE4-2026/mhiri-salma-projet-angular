/*
 * Petits utilitaires partagés par les contrôleurs.
 */

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

// Enveloppe un handler async : les HttpError deviennent des réponses JSON
// propres, toute autre erreur est journalisée et renvoyée en 500 générique.
const handle = (fn, fallbackMessage) => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        if (error instanceof HttpError) {
            return res.status(error.status).json({
                success: false,
                message: error.message
            });
        }

        console.error(`${fallbackMessage}:`, error);
        return res.status(500).json({
            success: false,
            message: fallbackMessage
        });
    }
};

const parseId = (value, label = 'ID') => {
    const id = Number(value);

    if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, `Valeur invalide : ${label}`);
    }

    return id;
};

const optionalId = (value, label) =>
    value === undefined || value === null || value === '' ? null : parseId(value, label);

// Accepte YYYY-MM-DD (ou ISO) ; renvoie null pour une valeur vide.
const parseDate = (value, label = 'date') => {
    if (value === undefined || value === null || value === '') {
        return null;
    }

    const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value));

    if (!match || Number.isNaN(Date.parse(match[1]))) {
        throw new HttpError(400, `Valeur invalide : ${label}`);
    }

    return match[1];
};

const requireText = (value, label, max) => {
    if (typeof value !== 'string' || !value.trim()) {
        throw new HttpError(400, `${label} : champ obligatoire`);
    }

    const text = value.trim();

    if (max && text.length > max) {
        throw new HttpError(400, `${label} : ${max} caractères maximum`);
    }

    return text;
};

const optionalText = (value, max) => {
    if (value === undefined || value === null) {
        return null;
    }

    const text = String(value).trim();
    return text ? text.slice(0, max || text.length) : null;
};

const oneOf = (value, allowed, label) => {
    if (!allowed.includes(value)) {
        throw new HttpError(400, `${label} : valeur attendue parmi ${allowed.join(', ')}`);
    }

    return value;
};

module.exports = {
    HttpError,
    handle,
    parseId,
    optionalId,
    parseDate,
    requireText,
    optionalText,
    oneOf
};

// Libellés français des statuts (les valeurs ENUM restent en anglais en base)
module.exports.STATUS_FR = {
    'To Do': 'À faire',
    'In Progress': 'En cours',
    'In Review': 'En revue',
    'Completed': 'Terminé'
};
