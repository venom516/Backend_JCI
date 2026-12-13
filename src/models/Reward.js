const mongoose = require('mongoose');

const rewardSchema = new mongoose.Schema({
  nom: { type: String, required: true, trim: true, maxlength: 160 },
  action: { type: String, default: '', trim: true, maxlength: 1000 },
  annee: { type: Number, required: true, min: 1900 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Membre' },
}, { timestamps: true });

module.exports = mongoose.model('Reward', rewardSchema);
