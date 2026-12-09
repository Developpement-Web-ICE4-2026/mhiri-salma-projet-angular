const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const { pool } = require('../config/db');
const { HttpError, handle, requireText, optionalText } = require('../utils/http');

// Les photos envoyées sont stockées hors de src/ et servies sous /uploads.
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'avatars');
const PUBLIC_PREFIX = '/uploads/avatars/';
const MAX_BYTES = 2 * 1024 * 1024;

// Signatures binaires : on vérifie le contenu réel, pas seulement le type annoncé.
const FORMATS = {
    jpeg: { ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
    png: { ext: 'png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
    webp: { ext: 'webp', test: (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' }
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Supprime l'ancien fichier envoyé (jamais les photos de démonstration).
const removeUploaded = async (avatarUrl) => {
    if (!avatarUrl || !avatarUrl.startsWith(PUBLIC_PREFIX)) return;

    const file = path.join(UPLOAD_DIR, path.basename(avatarUrl));
    await fs.unlink(file).catch(() => {});
};

const statsFor = async (userId) => {
    const [[row]] = await pool.execute(
        `SELECT
            (SELECT COUNT(*) FROM project_members WHERE user_id = ?) AS projects,
            (SELECT COUNT(*) FROM tasks WHERE assignee_id = ?) AS assigned,
            (SELECT COUNT(*) FROM tasks WHERE assignee_id = ? AND status = 'Completed') AS completed,
            (SELECT COUNT(*) FROM tasks
              WHERE assignee_id = ? AND status <> 'Completed'
                AND due_date IS NOT NULL AND due_date < CURDATE()) AS overdue`,
        [userId, userId, userId, userId]
    );

    return {
        projects: Number(row.projects),
        assigned: Number(row.assigned),
        completed: Number(row.completed),
        overdue: Number(row.overdue)
    };
};

const ProfileController = {
    getProfile: handle(async (req, res) => {
        const user = await User.findById(req.user.id);

        if (!user) {
            throw new HttpError(404, 'Utilisateur introuvable');
        }

        res.json({ success: true, data: { user, stats: await statsFor(user.id) } });
    }, 'Impossible de récupérer le profil'),

    updateProfile: handle(async (req, res) => {
        const body = req.body || {};
        const changes = {};

        if (body.name !== undefined) {
            changes.name = requireText(body.name, 'Nom', 100);
        }

        if (body.job_title !== undefined) {
            changes.job_title = optionalText(body.job_title, 100);
        }

        if (body.email !== undefined) {
            const email = String(body.email).trim().toLowerCase();

            if (!EMAIL_RE.test(email) || email.length > 150) {
                throw new HttpError(400, 'Veuillez saisir une adresse e-mail valide');
            }

            const existing = await User.findByEmail(email);
            if (existing && existing.id !== req.user.id) {
                throw new HttpError(409, 'Cette adresse e-mail est déjà utilisée');
            }

            changes.email = email;
        }

        if (!Object.keys(changes).length) {
            throw new HttpError(400, 'Aucune modification fournie');
        }

        const user = await User.update(req.user.id, changes);
        res.json({ success: true, message: 'Profil mis à jour', data: user });
    }, 'Impossible de mettre à jour le profil'),

    updateAvatar: handle(async (req, res) => {
        const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.image || ''));

        if (!match) {
            throw new HttpError(400, 'Image invalide : formats acceptés JPEG, PNG ou WebP');
        }

        const buffer = Buffer.from(match[2], 'base64');
        const format = FORMATS[match[1]];

        if (buffer.length > MAX_BYTES) {
            throw new HttpError(413, 'Image trop lourde (2 Mo maximum)');
        }

        if (buffer.length < 12 || !format.test(buffer)) {
            throw new HttpError(400, 'Le contenu du fichier ne correspond pas à une image');
        }

        const current = await User.findById(req.user.id);
        if (!current) {
            throw new HttpError(404, 'Utilisateur introuvable');
        }

        await fs.mkdir(UPLOAD_DIR, { recursive: true });
        const filename = `${current.id}-${crypto.randomBytes(6).toString('hex')}.${format.ext}`;
        await fs.writeFile(path.join(UPLOAD_DIR, filename), buffer);

        const user = await User.update(current.id, { avatar_url: PUBLIC_PREFIX + filename });
        await removeUploaded(current.avatar_url);

        res.json({ success: true, message: 'Photo de profil mise à jour', data: user });
    }, 'Impossible d’enregistrer la photo'),

    removeAvatar: handle(async (req, res) => {
        const current = await User.findById(req.user.id);
        if (!current) {
            throw new HttpError(404, 'Utilisateur introuvable');
        }

        const user = await User.update(current.id, { avatar_url: null });
        await removeUploaded(current.avatar_url);

        res.json({ success: true, message: 'Photo de profil retirée', data: user });
    }, 'Impossible de retirer la photo'),

    changePassword: handle(async (req, res) => {
        const currentPassword = String(req.body?.current_password || '');
        const newPassword = String(req.body?.new_password || '');

        if (newPassword.length < 8) {
            throw new HttpError(400, 'Le nouveau mot de passe doit contenir au moins 8 caractères');
        }

        const [[row]] = await pool.execute('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);

        if (!row || !(await bcrypt.compare(currentPassword, row.password_hash))) {
            throw new HttpError(400, 'Le mot de passe actuel est incorrect');
        }

        const hash = await bcrypt.hash(newPassword, 10);
        await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.user.id]);

        res.json({ success: true, message: 'Mot de passe modifié' });
    }, 'Impossible de modifier le mot de passe')
};

module.exports = ProfileController;
