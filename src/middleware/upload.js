const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('../config/cloudinary');

const resourceTypeFor = (req, file) => {
  const mime = (file && file.mimetype) || '';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  return 'raw';
};

const getDocumentPublicId = (file) => {
  const originalName = String(file?.originalname || 'document');
  const dotIndex = originalName.lastIndexOf('.');
  const baseName = (dotIndex > 0 ? originalName.slice(0, dotIndex) : originalName)
    .replace(/[^\w.-]/g, '_')
    .replace(/^[.]+|[.]+$/g, '');
  let extension = dotIndex > 0
    ? originalName.slice(dotIndex + 1).toLowerCase()
    : '';

  if (!/^[a-z0-9]+$/.test(extension)) extension = '';
  if (!extension) {
    extension = file?.mimetype === 'application/pdf'
      ? 'pdf'
      : 'docx';
  }

  return `jci-${baseName || 'document'}-${Date.now()}-${Math.round(Math.random() * 1E9)}.${extension}`;
};

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'jci-uploads',
    resource_type: (req, file) => resourceTypeFor(req, file),
    public_id: (req, file) => getDocumentPublicId(file),
    type: 'upload',
    access_mode: 'public',
  },
});

const limits = { fileSize: 10 * 1024 * 1024 };

const MIMES_DOCUMENT = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const filtreDocument = (req, file, cb) => {
  if (MIMES_DOCUMENT.includes(file.mimetype)) return cb(null, true);
  cb(new Error('Type de fichier non supporté. Utilisez PDF ou DOCX uniquement.'), false);
};

const filtreMedia = (req, file, cb) => {
  const mime = file.mimetype || '';
  if (mime.startsWith('image/') || mime.startsWith('video/')) return cb(null, true);
  cb(new Error('Type de fichier non supporté. Utilisez une image ou une vidéo.'), false);
};

const filtreImage = (req, file, cb) => {
  if ((file.mimetype || '').startsWith('image/')) return cb(null, true);
  cb(new Error('Type de fichier non supporté. Utilisez une image.'), false);
};

const uploadDocument = multer({ storage, limits, fileFilter: filtreDocument });
const uploadMedia = multer({ storage, limits, fileFilter: filtreMedia });
const uploadImage = multer({ storage, limits, fileFilter: filtreImage });

const partnerLogoStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'jci-uploads/partners',
    resource_type: 'image',
    public_id: () => 'partner-' + Date.now() + '-' + Math.round(Math.random() * 1E9),
  },
});

const uploadPartnerLogo = multer({ storage: partnerLogoStorage, limits, fileFilter: filtreImage });

module.exports = { uploadDocument, uploadMedia, uploadImage, uploadPartnerLogo, getDocumentPublicId };