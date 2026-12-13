const SiteConfig = require('../models/SiteConfig');
const Membre = require('../models/Membre');
const validator = require('validator');

const DEFAULT_CONTACT_EMAIL = 'contact@mail.jcisidimansour.cc';
const DEFAULT_ADDRESS = 'Sidi Mansour, Sfax';
const DEFAULT_WEBSITE = 'www.jcisidimansour.cc';

exports.getConfig = async (req, res) => {
  try {
    let config = await SiteConfig.findOne({ key: 'main' });
    if (!config) {
      config = await SiteConfig.create({ key: 'main' });
    }
    const president = await Membre.findOne({
      role: 'President',
      status: 'actif',
      archiver: { $ne: true },
    }).select('telephone');
    const data = config.toObject();
    data.contactPhoneConfigured = Boolean(data.contactPhone);
    data.contactPhone = data.contactPhone || president?.telephone || '';
    data.presidentTelephone = president?.telephone || '';
    data.contactEmail = data.contactEmail || DEFAULT_CONTACT_EMAIL;
    data.adresse = data.adresse || DEFAULT_ADDRESS;
    data.siteWeb = data.siteWeb || DEFAULT_WEBSITE;
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

exports.updateConfig = async (req, res) => {
  try {
    const { slogan, contactPhone, contactEmail, adresse, siteWeb } = req.body;
    const update = {};
    if (slogan !== undefined) update.slogan = slogan;
    if (contactPhone !== undefined) update.contactPhone = String(contactPhone).trim();
    if (contactEmail !== undefined) {
      const email = String(contactEmail).trim();
      if (!validator.isEmail(email)) {
        return res.status(400).json({ success: false, message: 'Adresse e-mail invalide' });
      }
      update.contactEmail = email;
    }
    if (adresse !== undefined) update.adresse = String(adresse).trim();
    if (siteWeb !== undefined) {
      const website = String(siteWeb).trim();
      if (!validator.isURL(website, { require_protocol: false, require_tld: true })) {
        return res.status(400).json({ success: false, message: 'Adresse du site web invalide' });
      }
      update.siteWeb = website;
    }
    if (req.file) update.groupPhoto = req.file.path;
    update.updatedBy = req.user._id;

    const config = await SiteConfig.findOneAndUpdate(
      { key: 'main' },
      { $set: update },
      { upsert: true, new: true }
    );

    res.json({ success: true, data: config });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

exports.removeGroupPhoto = async (req, res) => {
  try {
    const config = await SiteConfig.findOneAndUpdate(
      { key: 'main' },
      { $set: { groupPhoto: '' } },
      { new: true }
    );
    res.json({ success: true, data: config });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};
