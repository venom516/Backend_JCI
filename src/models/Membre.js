// backend/src/models/Membre.js

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { getRolePostEmail } = require('../utils/roleEmails');

const membreSchema = new mongoose.Schema({
  nom: { type: String, required: true, trim: true },
  prenom: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  emailPoste: {
    type: String,
    lowercase: true,
    trim: true,
    default: null
  },
  password: { type: String, required: true },
  role: { 
    type: String, 
    default: 'Membre' 
  },
  status: { 
    type: String, 
    enum: ['non-inscrit', 'en-attente', 'actif', 'suspendu', 'banni', 'refusé', 'inactif', 'non-validé'], 
    default: 'non-inscrit' 
  },
  isEmailVerified: { type: Boolean, default: false },
  codeValidation: { type: String },
  codeValidationExpire: { type: Date },
  telephone: { type: String, trim: true },
  adresse: { type: String, trim: true },
  sexe: { type: String, trim: true },
  situationProfessionnelle: { type: String, trim: true },
  // Ancien champ de saisie de la profession, toujours peuplé en base.
  // Déclaré pour qu'il soit préservé lors des mises à jour ; les statistiques
  // le privilégient à situationProfessionnelle.
  travailOuEtude: { type: String, trim: true },
  dateNaissance: { type: Date },
  urlFacebook: { type: String },
  urlLinkedIn: { type: String },
  photo: { type: String },
  langues: { type: String, trim: true },
  competences: { type: String, trim: true },
  pointsForts: { type: String, trim: true },
  societe: { type: String, trim: true },
  hobbies: { type: String, trim: true },
  association: { type: String, trim: true },
  connaissanceZone: { type: String, trim: true },
  connaissanceJCI: { type: String, trim: true },
  pointsDeveloppement: { type: String, trim: true },
  parrainId: { type: mongoose.Schema.Types.ObjectId, ref: 'Membre' },
  parrain: { type: String, trim: true },
  datePriseFonction: { type: Date },
  mandatFin: { type: Date },
  mandatAnnee: { type: Number },
  // Second rôle : réservé au seul rôle "PP" (ancien président), qui peut
  // retrouver une fonction active. Vide pour tous les autres rôles.
  roleSecondaire: { type: String, trim: true },
  resetPasswordToken: { type: String },
  resetPasswordExpires: { type: Date },
  lastLogin: { type: Date },
  archiver: { type: Boolean, default: false },
}, { timestamps: true });

// Chaque poste possède une adresse de notification fixe. L'adresse de
// connexion reste le champ `email`; `emailPoste` reçoit automatiquement
// l'adresse du poste lorsque le rôle est attribué.
membreSchema.pre('validate', function(next) {
  if (this.isModified('role')) {
    this.emailPoste = getRolePostEmail(this.role);
  }
  next();
});

membreSchema.post('init', function() {
  if (!this.emailPoste) {
    this.emailPoste = getRolePostEmail(this.role) || undefined;
  }
});

// findByIdAndUpdate ne passe pas par pre('save').
membreSchema.pre('findOneAndUpdate', function(next) {
  const update = this.getUpdate() || {};
  const role = update.role || update.$set?.role;
  if (role) {
    const emailPoste = getRolePostEmail(role);
    if (update.$set) update.$set.emailPoste = emailPoste;
    else update.emailPoste = emailPoste;
  }
  next();
});

// Hash password avant sauvegarde
membreSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Comparer password
membreSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('Membre', membreSchema);