const Reward = require('../models/Reward');
const Partner = require('../models/Partner');

const currentYear = () => new Date().getFullYear();

const validateReward = (nom, action, annee) => {
  const parsedYear = Number(annee);
  if (!nom || !String(nom).trim()) return 'Le nom de la récompense est obligatoire.';
  if (String(nom).trim().length > 160) return 'Le nom de la récompense ne peut pas dépasser 160 caractères.';
  if (action != null && String(action).trim().length > 1000) return 'L’action ne peut pas dépasser 1000 caractères.';
  if (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > currentYear()) {
    return `L’année doit être comprise entre 1900 et ${currentYear()}.`;
  }
  return null;
};

exports.getRewards = async (req, res) => {
  try {
    const rewards = await Reward.find().sort({ annee: -1, createdAt: -1 });
    res.json({ success: true, data: rewards });
  } catch (error) {
    console.error('Erreur getRewards:', error);
    res.status(500).json({ success: false, message: 'Erreur lors du chargement des récompenses.' });
  }
};

exports.createReward = async (req, res) => {
  try {
    const { nom, action, annee } = req.body;
    const validationError = validateReward(nom, action, annee);
    if (validationError) return res.status(400).json({ success: false, message: validationError });

    const reward = await Reward.create({
      nom: String(nom).trim(),
      action: action == null ? '' : String(action).trim(),
      annee: Number(annee),
      createdBy: req.userId,
    });
    res.status(201).json({ success: true, data: reward });
  } catch (error) {
    console.error('Erreur createReward:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de l’ajout de la récompense.' });
  }
};

exports.updateReward = async (req, res) => {
  try {
    const { nom, action, annee } = req.body;
    const validationError = validateReward(nom, action, annee);
    if (validationError) return res.status(400).json({ success: false, message: validationError });

    const reward = await Reward.findByIdAndUpdate(
      req.params.id,
      { $set: { nom: String(nom).trim(), action: action == null ? '' : String(action).trim(), annee: Number(annee) } },
      { new: true, runValidators: true }
    );
    if (!reward) return res.status(404).json({ success: false, message: 'Récompense introuvable.' });
    res.json({ success: true, data: reward });
  } catch (error) {
    console.error('Erreur updateReward:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la modification de la récompense.' });
  }
};

exports.deleteReward = async (req, res) => {
  try {
    const reward = await Reward.findByIdAndDelete(req.params.id);
    if (!reward) return res.status(404).json({ success: false, message: 'Récompense introuvable.' });
    res.json({ success: true, data: reward });
  } catch (error) {
    console.error('Erreur deleteReward:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la suppression de la récompense.' });
  }
};

exports.getPartners = async (req, res) => {
  try {
    const partners = await Partner.find().sort({ createdAt: -1 });
    res.json({ success: true, data: partners });
  } catch (error) {
    console.error('Erreur getPartners:', error);
    res.status(500).json({ success: false, message: 'Erreur lors du chargement des partenaires.' });
  }
};

exports.createPartner = async (req, res) => {
  try {
    const nom = String(req.body.nom || '').trim();
    if (!nom) return res.status(400).json({ success: false, message: 'Le nom du partenaire est obligatoire.' });
    if (nom.length > 160) return res.status(400).json({ success: false, message: 'Le nom ne peut pas dépasser 160 caractères.' });
    if (!req.file) return res.status(400).json({ success: false, message: 'Le logo du partenaire est obligatoire.' });

    const partner = await Partner.create({ nom, logo: req.file.path, createdBy: req.userId });
    res.status(201).json({ success: true, data: partner });
  } catch (error) {
    console.error('Erreur createPartner:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de l’ajout du partenaire.' });
  }
};

exports.updatePartner = async (req, res) => {
  try {
    const nom = String(req.body.nom || '').trim();
    if (!nom) return res.status(400).json({ success: false, message: 'Le nom du partenaire est obligatoire.' });
    if (nom.length > 160) return res.status(400).json({ success: false, message: 'Le nom ne peut pas dépasser 160 caractères.' });

    const update = { nom };
    if (req.file) update.logo = req.file.path;
    const partner = await Partner.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!partner) return res.status(404).json({ success: false, message: 'Partenaire introuvable.' });
    res.json({ success: true, data: partner });
  } catch (error) {
    console.error('Erreur updatePartner:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la modification du partenaire.' });
  }
};

exports.deletePartner = async (req, res) => {
  try {
    const partner = await Partner.findByIdAndDelete(req.params.id);
    if (!partner) return res.status(404).json({ success: false, message: 'Partenaire introuvable.' });
    res.json({ success: true, data: partner });
  } catch (error) {
    console.error('Erreur deletePartner:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la suppression du partenaire.' });
  }
};
