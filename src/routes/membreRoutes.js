const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const role = require('../middleware/role');
const { validateMembreUpdate, validateObjectId, sanitizeInput } = require('../middleware/validation');
const {
  getMembres,
  getMembreById,
  updateMembre,
  createMembre,
  validateMembre,
  suspendreMembre,
  reactiverMembre,
  bannirMembre,
  deleteMembre,
  hardDeleteMembre,
  getStatsMembres,
  getPublicStats,
  getAllRoles,
  renameRole,
  deleteRole,
  getBureauMembers,
  acceptMember,
  rejectMember,
  getParrainList,
  createRole
} = require('../controllers/membreController');

// ============================================================
// ROUTES (ordre important: spécifiques avant /:id)
// ============================================================

// GET - Liste des membres
router.get('/', auth, getMembres);

// POST - Créer un membre (Admin seulement)
router.post('/', auth, role.isUserManager, createMembre);

// GET - Statistiques publiques (Home page)
router.get('/stats/public', getPublicStats);

// GET - Statistiques
router.get('/stats', auth, role.hasRole(['Admin', 'President', 'SecretaireGeneral', 'VPFD']), getStatsMembres);

// GET - Tous les rôles distincts
router.get('/roles-list', auth, getAllRoles);

// PUT - Renommer un rôle
router.put('/roles/rename', auth, role.isPresident, renameRole);

// POST - Créer un rôle (sans créer de membre)
router.post('/roles', auth, role.isPresident, createRole);

// DELETE - Supprimer un rôle
router.delete('/roles/:role', auth, role.isPresident, deleteRole);

// GET - Liste des parrains (public - pour formulaire d'inscription)
router.get('/parrain-list', getParrainList);

// GET - Bureau (public, pas de auth)
router.get('/bureau', getBureauMembers);

// GET - Membres par rôle
router.get('/roles/:role', auth, (req, res, next) => { req.query.role = req.params.role; next(); }, getMembres);

// GET - Membres par statut
router.get('/statuts/:status', auth, (req, res, next) => { req.query.status = req.params.status; next(); }, getMembres);

// GET - Membre par ID
router.get('/:id', auth, validateObjectId, getMembreById);

// PUT - MODIFIER LE PROFIL (updateMembre)
router.put('/:id', auth, validateObjectId, sanitizeInput, validateMembreUpdate, updateMembre);

// PUT - Valider un membre (Admin / Président)
router.put('/:id/validate', auth, role.hasRole(['Admin', 'President', 'VPFD']), validateObjectId, validateMembre);

// PUT - Accepter un membre (Président) avec date d'entretien
router.put('/:id/accept', auth, role.isVPFDOrPresident, validateObjectId, acceptMember);

// PUT - Rejeter un membre (Président)
router.put('/:id/reject', auth, role.isVPFDOrPresident, validateObjectId, rejectMember);

// PUT - Suspendre un membre
router.put('/:id/suspendre', auth, role.isUserManager, validateObjectId, suspendreMembre);

// PUT - Réactiver un membre
router.put('/:id/reactiver', auth, role.isUserManager, validateObjectId, reactiverMembre);

// PUT - Bannir un membre (Président seulement)
router.put('/:id/bannir', auth, role.isVPFDOrPresident, validateObjectId, bannirMembre);

// DELETE - Supprimer un membre
router.delete('/:id', auth, role.isUserManager, validateObjectId, deleteMembre);

// DELETE - Suppression définitive du membre et de ses entretiens (Président seulement)
router.delete('/:id/permanent', auth, role.isPresident, validateObjectId, hardDeleteMembre);

module.exports = router;
