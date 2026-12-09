import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';

/**
 * Importe les données d'un fichier backup-mongodb.json dans la base MongoDB connectée.
 * @param {string} inputFilePath - Chemin du fichier JSON de sauvegarde
 * @param {object} options
 * @param {boolean} options.clearExisting - Si true, vide la collection avant l'insertion
 * @param {boolean} options.convertObjectId - Si true, convertit les chaînes _id à 24 hex en ObjectId
 */
export async function importBackupToMongo(
  inputFilePath = './backup-mongodb.json',
  { clearExisting = false, convertObjectId = true } = {}
) {
  if (mongoose.connection.readyState !== 1) {
    throw new Error('Mongoose n’est pas connecté à la base de données.');
  }

  const rawContent = await fs.readFile(path.resolve(inputFilePath), 'utf-8');
  const parsed = JSON.parse(rawContent);

  // Supporte soit { collections: { colName: [...] } } soit { colName: [...] }
  const collectionsMap = parsed.collections && typeof parsed.collections === 'object'
    ? parsed.collections
    : parsed;

  const db = mongoose.connection.db;

  for (const [colName, docs] of Object.entries(collectionsMap)) {
    if (colName === 'exportedAt' || colName === 'databaseName') continue;
    if (!Array.isArray(docs)) continue;

    const collection = db.collection(colName);

    if (clearExisting) {
      await collection.deleteMany({});
      console.log(`🧹 Collection "${colName}" vidée avant import.`);
    }

    if (docs.length === 0) {
      console.log(`⏭️ Collection "${colName}" vide, rien à insérer.`);
      continue;
    }

    const preparedDocs = docs.map((doc) => {
      const copy = { ...doc };
      if (
        convertObjectId &&
        typeof copy._id === 'string' &&
        /^[0-9a-fA-F]{24}$/.test(copy._id)
      ) {
        copy._id = new mongoose.Types.ObjectId(copy._id);
      }
      return copy;
    });

    // ordered: false permet de continuer même si un document existe déjà (doublon _id)
    const result = await collection.insertMany(preparedDocs, { ordered: false });
    console.log(`✅ "${colName}" : ${result.insertedCount} document(s) inséré(s)`);
  }

  console.log('📥 Importation terminée.');
}