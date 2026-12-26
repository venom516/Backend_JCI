const News = require('../models/News');
const Membre = require('../models/Membre');
const { sendNewNewsEmail } = require('../config/email');
const { isValidTransition } = require('../services/stateMachine');
const { normalizeImageUrl } = require('../services/imageStore');

// ============================================================
// 1. CRÉER UNE ACTUALITÉ
// ============================================================
exports.createNews = async (req, res) => {
  try {
    const { titre, contenu, image, tags } = req.body;

    if (!titre || !contenu) {
      return res.status(400).json({
        success: false,
        message: 'Titre et contenu sont obligatoires'
      });
    }

    const news = await News.create({
      titre,
      contenu,
      image: req.file ? req.file.path : await normalizeImageUrl(image),
      tags: tags || [],
      createdBy: req.userId,
      status: 'brouillon'
    });

    res.status(201).json({
      success: true,
      message: '✅ Actualité créée avec succès',
      data: news
    });
  } catch (error) {
    console.error('❌ Erreur createNews:', error);
    if (error.code === 'INVALID_IMAGE_URL' || error.code === 'IMAGE_UPLOAD_FAILED') {
      return res.status(422).json({ success: false, message: error.message });
    }
    res.status(500).json({
      success: false,
      message: 'Erreur serveur',
      error: error.message
    });
  }
};

// ============================================================
// 2. GET ALL NEWS
// ============================================================
exports.getNews = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { titre: { $regex: search, $options: 'i' } },
        { contenu: { $regex: search, $options: 'i' } }
      ];
    }

    if (req.userRole === 'Membre') {
      filter.status = 'publiée';
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [news, total] = await Promise.all([
      News.find(filter)
        .populate('createdBy', 'nom prenom email')
        .populate('likes', 'nom prenom')
        .populate('comments.author', 'nom prenom')
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      News.countDocuments(filter)
    ]);

    res.json({
      success: true,
      count: total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit)),
      data: news
    });
  } catch (error) {
    console.error('❌ Erreur getNews:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 3. GET PUBLIC NEWS
// ============================================================
exports.getPublicNews = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [news, total] = await Promise.all([
      News.find({ status: 'publiée' })
        .populate('createdBy', 'nom prenom')
        .sort({ date: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      News.countDocuments({ status: 'publiée' })
    ]);

    res.json({
      success: true,
      count: total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit)),
      data: news
    });
  } catch (error) {
    console.error('❌ Erreur getPublicNews:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 4. GET NEWS BY ID
// ============================================================
exports.getNewsById = async (req, res) => {
  try {
    const news = await News.findById(req.params.id)
      .populate('createdBy', 'nom prenom email')
      .populate('likes', 'nom prenom')
      .populate('comments.author', 'nom prenom');

    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'Actualité non trouvée'
      });
    }

    news.views += 1;
    await news.save();

    res.json({
      success: true,
      data: news
    });
  } catch (error) {
    console.error('❌ Erreur getNewsById:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 5. UPDATE NEWS
// ============================================================
exports.updateNews = async (req, res) => {
  try {
    const news = await News.findById(req.params.id);
    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'Actualité non trouvée'
      });
    }

    if (news.createdBy.toString() !== String(req.userId) && !['President', 'VPFD'].includes(req.userRole)) {
      return res.status(403).json({
        success: false,
        message: 'Accès non autorisé'
      });
    }

    if (news.status === 'publiée' && req.body.status && req.body.status !== 'publiée') {
      return res.status(400).json({
        success: false,
        message: 'Une actualité publiée ne peut pas être modifiée'
      });
    }

    const updateData = { ...req.body };
    if (req.file) {
      updateData.image = req.file.path;
    } else if (
      req.body.image &&
      !/^default-(news|event)\.jpg$/i.test(String(req.body.image).trim())
    ) {
      updateData.image = await normalizeImageUrl(req.body.image);
    } else {
      delete updateData.image;
    }

    const updated = await News.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Actualité mise à jour',
      data: updated
    });
  } catch (error) {
    console.error('❌ Erreur updateNews:', error);
    if (error.code === 'INVALID_IMAGE_URL' || error.code === 'IMAGE_UPLOAD_FAILED') {
      return res.status(422).json({ success: false, message: error.message });
    }
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 6. DELETE NEWS
// ============================================================
exports.deleteNews = async (req, res) => {
  try {
    const news = await News.findById(req.params.id);
    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'Actualité non trouvée'
      });
    }

    if (news.createdBy.toString() !== String(req.userId) && !['President', 'VPFD'].includes(req.userRole)) {
      return res.status(403).json({
        success: false,
        message: 'Accès non autorisé'
      });
    }

    await news.deleteOne();

    res.json({
      success: true,
      message: 'Actualité supprimée'
    });
  } catch (error) {
    console.error('❌ Erreur deleteNews:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 7. PUBLISH NEWS
// ============================================================
exports.publishNews = async (req, res) => {
  try {
    const news = await News.findById(req.params.id);
    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'Actualité non trouvée'
      });
    }

    // Acceptation : le President ou un Conseiller Media ( meme si l'actualite
    // n'a pas ete creee par lui ).
    const peutAccepter = ['President', 'ConseillerMedia', 'VPFD'].includes(req.userRole);
    if (!peutAccepter && news.createdBy.toString() !== String(req.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Accès non autorisé'
      });
    }

    // Idempotence : si déjà publiée, on ne relance pas une transition invalide
    if (news.status === 'publiée') {
      return res.json({
        success: true,
        message: 'Actualité déjà publiée',
        data: news
      });
    }

    const validation = isValidTransition('news', news.status, 'publiée');
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.message });
    }

    news.status = 'publiée';
    news.date = new Date();
    await news.save();

    setImmediate(() => {
      void (async () => {
        try {
          const membres = await Membre.find({
            status: 'actif',
            archiver: { $ne: true }
          }).select('email');
          const emails = membres.map((membre) => membre.email).filter(Boolean);
          if (emails.length === 0) return;

          const result = await sendNewNewsEmail(emails, news, req.user);
          if (result.failed > 0) {
            console.error(`⚠️ ${result.failed}/${emails.length} notifications d'actualité ont échoué`);
          } else {
            console.log(`📧 Notification nouvelle actualité envoyée à ${result.sent} membres`);
          }
        } catch (emailError) {
          console.error('⚠️ Erreur envoi notification actualité:', emailError.message);
        }
      })();
    });

    res.json({
      success: true,
      message: 'Actualité publiée',
      data: news
    });
  } catch (error) {
    console.error('❌ Erreur publishNews:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 8. ARCHIVE NEWS
// ============================================================
exports.archiveNews = async (req, res) => {
  try {
    const news = await News.findById(req.params.id);
    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'Actualité non trouvée'
      });
    }

    if (news.createdBy.toString() !== String(req.userId) && !['President', 'VPFD'].includes(req.userRole)) {
      return res.status(403).json({
        success: false,
        message: 'Accès non autorisé'
      });
    }

    const validation = isValidTransition('news', news.status, 'archivée');
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.message });
    }

    news.status = 'archivée';
    await news.save();

    res.json({
      success: true,
      message: 'Actualité archivée',
      data: news
    });
  } catch (error) {
    console.error('❌ Erreur archiveNews:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 11. LIKE NEWS
// ============================================================
exports.likeNews = async (req, res) => {
  try {
    const news = await News.findById(req.params.id);
    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'Actualité non trouvée'
      });
    }

    const index = news.likes.indexOf(req.userId);
    if (index === -1) {
      news.likes.push(req.userId);
    } else {
      news.likes.splice(index, 1);
    }

    await news.save();

    res.json({
      success: true,
      message: index === -1 ? 'Like ajouté' : 'Like retiré',
      likes: news.likes.length
    });
  } catch (error) {
    console.error('❌ Erreur likeNews:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 10. ADD COMMENT
// ============================================================
exports.addComment = async (req, res) => {
  try {
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({
        success: false,
        message: 'Le contenu du commentaire est obligatoire'
      });
    }

    const news = await News.findById(req.params.id);
    if (!news) {
      return res.status(404).json({
        success: false,
        message: 'Actualité non trouvée'
      });
    }

    news.comments.push({
      author: req.userId,
      content
    });

    await news.save();

    const updated = await News.findById(req.params.id)
      .populate('createdBy', 'nom prenom')
      .populate('comments.author', 'nom prenom');

    res.json({
      success: true,
      message: 'Commentaire ajouté',
      data: updated
    });
  } catch (error) {
    console.error('❌ Erreur addComment:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};
