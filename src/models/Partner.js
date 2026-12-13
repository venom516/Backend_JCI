const mongoose = require('mongoose');

const partnerSchema = new mongoose.Schema({
  nom: { type: String, required: true, trim: true, maxlength: 160 },
  logo: { type: String, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Membre' },
}, { timestamps: true });

module.exports = mongoose.model('Partner', partnerSchema);
