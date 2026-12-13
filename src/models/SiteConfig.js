const mongoose = require('mongoose');

const siteConfigSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: 'main' },
  slogan: { type: String, default: 'One Team, One Impact' },
  contactPhone: { type: String, default: '' },
  contactEmail: { type: String, default: 'contact@mail.jcisidimansour.cc' },
  adresse: { type: String, default: 'Sidi Mansour, Sfax' },
  siteWeb: { type: String, default: 'www.jcisidimansour.cc' },
  groupPhoto: { type: String, default: '' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Membre' },
}, { timestamps: true });

module.exports = mongoose.model('SiteConfig', siteConfigSchema);
