require('dotenv').config();

const mongoose = require('mongoose');
const Membre = require('../src/models/Membre');

const email = 'admin@jcisidimansour.cc';

const createSuperAdmin = async () => {
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be configured');
  }
  if (!password || password.length < 12) {
    throw new Error('Set SUPER_ADMIN_PASSWORD to a password of at least 12 characters');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  try {
    let account = await Membre.findOne({ email });
    const created = !account;

    if (!account) {
      account = new Membre({ email, nom: 'Admin', prenom: 'Super' });
    }

    account.nom = 'Admin';
    account.prenom = 'Super';
    account.email = email;
    account.password = password;
    account.role = 'SuperAdmin';
    account.status = 'actif';
    account.isEmailVerified = true;
    account.archiver = false;
    account.codeValidation = undefined;
    account.codeValidationExpire = undefined;
    await account.save();

    console.log(`Super admin account ${created ? 'created' : 'updated'}.`);
  } finally {
    await mongoose.disconnect();
  }
};

createSuperAdmin().catch((error) => {
  console.error('Unable to create super admin:', error.message);
  process.exitCode = 1;
});
