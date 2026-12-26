// backend/src/controllers/taskController.js

const Task = require('../models/Task');
const Membre = require('../models/Membre');
const { sendTaskAssignmentEmail, sendTaskCompletionEmailToPresident } = require('../config/email');
const { isValidTransition } = require('../services/stateMachine');
const { getRolePostEmail } = require('../utils/roleEmails');

const STATUTS_TACHE = ['créée', 'assignée', 'en-cours', 'en-révision', 'terminée', 'annulée'];
// États finaux : une tâche « terminée » (acceptée) ou « annulée » est clôturée.
const ETATS_FINAUX = ['terminée', 'annulée'];

// « Accepter » / « Rejeter » : décision explicite de l'utilisateur. Ces deux
// statuts sont atteignables depuis n'importe quel statut non final, ce qui ne
// suit pas la machine à états (créée -> terminée serait refusé sinon).
const estStatutDecision = (statut) => statut === 'terminée' || statut === 'annulée';

// Statut demandé à la création (bouton Accepter / Rejeter de la fenêtre d'ajout).
const statutDemande = (statut) => (STATUTS_TACHE.includes(statut) ? statut : null);

// ============================================================
// 1. CRÉER UNE TÂCHE (Tâche Normale)
// ============================================================
exports.createTask = async (req, res) => {
  try {
    const { titre, description, deadline, membre, taskType, priority, statut } = req.body;

    if (!titre || !deadline) {
      return res.status(400).json({
        success: false,
        message: 'Titre et deadline sont obligatoires'
      });
    }

    let membreAssigne = null;
    if (membre) {
      membreAssigne = await Membre.findById(membre);
      if (!membreAssigne) {
        return res.status(404).json({
          success: false,
          message: 'Membre assigné non trouvé'
        });
      }
    }

    const taskTypeValue = taskType === 'media' ? 'media' : 'normal';

    const task = await Task.create({
      titre,
      description: description || '',
      deadline,
      membre: membre || null,
      taskType: taskTypeValue,
      type: taskTypeValue === 'media' ? 'Task Media' : 'Task Normale',
      priority: priority || 'moyenne',
      createdBy: req.userId,
      statut: statutDemande(statut) || (membre ? 'assignée' : 'créée')
    });

    if (membreAssigne && membreAssigne.email) {
      try {
        await sendTaskAssignmentEmail(membreAssigne.email, membreAssigne, task);
        console.log(`📧 Email d'assignation envoyé à ${membreAssigne.email}`);
      } catch (emailErr) {
        console.error(`❌ Erreur envoi email à ${membreAssigne.email}:`, emailErr.message);
      }
    }

    res.status(201).json({
      success: true,
      message: '✅ Tâche créée avec succès',
      data: task
    });
  } catch (error) {
    console.error('❌ Erreur createTask:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur',
      error: error.message
    });
  }
};

// ============================================================
// 2. GET ALL TASKS
// ============================================================
exports.getTasks = async (req, res) => {
  try {
    const { statut, type, membre, search, taskType, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (req.userRole === 'Membre') {
      filter.$or = [
        { membre: req.userId },
        { createdBy: req.userId }
      ];
    }

    if (statut) filter.statut = statut;
    if (type) filter.type = type;
    if (taskType) filter.taskType = taskType;
    if (membre) filter.membre = membre;
    if (search) {
      filter.titre = { $regex: search, $options: 'i' };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .populate('membre', 'nom prenom email')
        .populate('createdBy', 'nom prenom email')
        .populate('comments.author', 'nom prenom')
        .sort({ createdAt: -1, deadline: 1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Task.countDocuments(filter)
    ]);

    res.json({
      success: true,
      count: total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit)),
      data: tasks
    });
  } catch (error) {
    console.error('❌ Erreur getTasks:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 3. GET TASK BY ID
// ============================================================
exports.getTaskById = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('membre', 'nom prenom email')
      .populate('createdBy', 'nom prenom email')
      .populate('comments.author', 'nom prenom');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Tâche non trouvée'
      });
    }

    res.json({
      success: true,
      data: task
    });
  } catch (error) {
    console.error('❌ Erreur getTaskById:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 4. UPDATE TASK
// ============================================================
exports.updateTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Tâche non trouvée'
      });
    }

    if (task.createdBy.toString() !== req.userId && req.userRole !== 'President') {
      return res.status(403).json({
        success: false,
        message: 'Vous n\'êtes pas autorisé à modifier cette tâche'
      });
    }

    if (req.body.statut && req.body.statut !== task.statut) {
      const validation = isValidTransition('task', task.statut, req.body.statut);
      if (!validation.valid) {
        return res.status(400).json({ success: false, message: validation.message });
      }
    }

    if (req.body.statut === 'assignée' && req.body.membre) {
      const membreExists = await Membre.findById(req.body.membre);
      if (!membreExists) {
        return res.status(404).json({
          success: false,
          message: 'Membre assigné non trouvé'
        });
      }
    }

    const updateData = { ...req.body };
    delete updateData.taskType;
    delete updateData.type;

    const updatedTask = await Task.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate('membre', 'nom prenom email')
     .populate('createdBy', 'nom prenom email');

    if (req.body.membre && req.body.membre.toString() !== (task.membre ? task.membre.toString() : '')) {
      const membreAssigne = await Membre.findById(req.body.membre);
      if (membreAssigne?.email) {
        try {
          await sendTaskAssignmentEmail(membreAssigne.email, membreAssigne, updatedTask);
        } catch (emailErr) {
          console.error(`❌ Erreur envoi email d'assignation à ${membreAssigne.email}:`, emailErr.message);
        }
      }
    }

    res.json({
      success: true,
      message: 'Tâche mise à jour avec succès',
      data: updatedTask
    });
  } catch (error) {
    console.error('❌ Erreur updateTask:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 5. UPDATE TASK STATUS (avec machine à états)
// ============================================================
exports.updateTaskStatus = async (req, res) => {
  try {
    const { statut } = req.body;

    const task = await Task.findById(req.params.id).populate('membre', 'nom prenom email');
    if (!task) {
      return res.status(404).json({ success: false, message: 'Tâche non trouvée' });
    }

    const membreAssigneId = task.membre?._id || task.membre;
    const estMembreAssigne = membreAssigneId != null &&
      membreAssigneId.toString() === req.userId.toString();
    const peutModifierMembre = estMembreAssigne &&
      ['en-cours', 'terminée'].includes(statut);

    if (
      task.createdBy.toString() !== req.userId.toString() &&
      req.userRole !== 'President' &&
      !peutModifierMembre
    ) {
      return res.status(403).json({ success: false, message: 'Accès non autorisé' });
    }

    if (estStatutDecision(statut)) {
      if (task.statut !== statut && (task.statut === 'terminée' || task.statut === 'annulée')) {
        return res.status(400).json({
          success: false,
          message: `Transition impossible: ${task.statut} → ${statut}`
        });
      }
    } else {
      const validation = isValidTransition('task', task.statut, statut);
      if (!validation.valid) {
        return res.status(400).json({ success: false, message: validation.message });
      }
    }

    task.statut = statut;
    await task.save();

    const updated = await Task.findById(req.params.id)
      .populate('membre', 'nom prenom email')
      .populate('createdBy', 'nom prenom email');

    if (statut === 'terminée' && task.membre?.email) {
      try {
        const president = await Membre.findOne({ role: 'President' }).select('email emailPoste');
        const recipientEmail = president?.emailPoste || getRolePostEmail('President') || president?.email;
        if (recipientEmail) {
          await sendTaskCompletionEmailToPresident(recipientEmail, task.membre, updated);
          console.log(`📧 Notification de tâche terminée envoyée à ${recipientEmail}`);
        }
      } catch (emailErr) {
        console.error(`❌ Erreur notification tâche terminée au président:`, emailErr.message);
      }
    }

    res.json({ success: true, message: 'Statut mis à jour', data: updated });
  } catch (error) {
    console.error('❌ Erreur updateTaskStatus:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

// ============================================================
// 6. DELETE TASK
// ============================================================
exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Tâche non trouvée'
      });
    }

    if (task.createdBy.toString() !== req.userId && req.userRole !== 'President') {
      return res.status(403).json({
        success: false,
        message: 'Vous n\'êtes pas autorisé à supprimer cette tâche'
      });
    }

    await task.deleteOne();

    res.json({
      success: true,
      message: 'Tâche supprimée avec succès'
    });
  } catch (error) {
    console.error('❌ Erreur deleteTask:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 6. ADD COMMENT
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

    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Tâche non trouvée'
      });
    }

    task.comments.push({
      author: req.userId,
      content
    });

    await task.save();

    const updatedTask = await Task.findById(req.params.id)
      .populate('membre', 'nom prenom email')
      .populate('createdBy', 'nom prenom email')
      .populate('comments.author', 'nom prenom');

    res.json({
      success: true,
      message: 'Commentaire ajouté avec succès',
      data: updatedTask
    });
  } catch (error) {
    console.error('❌ Erreur addComment:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur'
    });
  }
};

// ============================================================
// 7. CRÉER UNE TÂCHE MÉDIA
// ============================================================
exports.createTaskMedia = async (req, res) => {
  try {
    const { titre, description, deadline, membre, priority, statut } = req.body;

    if (!titre || !deadline) {
      return res.status(400).json({
        success: false,
        message: 'Titre et deadline sont obligatoires'
      });
    }

    let membreAssigne = null;
    if (membre) {
      membreAssigne = await Membre.findById(membre);
      if (!membreAssigne) {
        return res.status(404).json({
          success: false,
          message: 'Membre assigné non trouvé'
        });
      }
    }

    const task = await Task.create({
      titre,
      description: description || '',
      deadline,
      membre: membre || null,
      taskType: 'media',
      type: 'Task Media',
      priority: priority || 'moyenne',
      createdBy: req.userId,
      statut: statutDemande(statut) || (membre ? 'assignée' : 'créée')
    });

    if (membreAssigne && membreAssigne.email) {
      try {
        await sendTaskAssignmentEmail(membreAssigne.email, membreAssigne, task);
        console.log(`📧 Email d'assignation envoyé à ${membreAssigne.email}`);
      } catch (emailErr) {
        console.error(`❌ Erreur envoi email à ${membreAssigne.email}:`, emailErr.message);
      }
    }

    res.status(201).json({
      success: true,
      message: '✅ Tâche média créée avec succès',
      data: task
    });
  } catch (error) {
    console.error('❌ Erreur createTaskMedia:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur',
      error: error.message
    });
  }
};

// ============================================================
// 8. GET CALENDAR TASKS - CORRIGÉ
// ============================================================
exports.getCalendarTasks = async (req, res) => {
  try {
    console.log('📅 getCalendarTasks appelé');
    
    const { start, end, type, taskType, membre } = req.query;
    const filter = {};

    if (type) filter.type = type;
    if (taskType) filter.taskType = taskType;
    if (membre) filter.membre = membre;

    if (start && end) {
      try {
        const startDate = new Date(start);
        const endDate = new Date(end);
        if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
          filter.deadline = { $gte: startDate, $lte: endDate };
        }
      } catch (err) {
        console.warn('⚠️ Format de date invalide:', err.message);
      }
    }

    if (req.userRole === 'Membre') {
      filter.$or = [
        { membre: req.userId },
        { createdBy: req.userId }
      ];
    }

    const tasks = await Task.find(filter)
      .populate('membre', 'nom prenom email')
      .populate('createdBy', 'nom prenom email')
      .sort({ deadline: 1 });

    // ✅ TOUJOURS renvoyer un tableau, même vide
    const events = tasks.map(task => ({
      id: task._id,
      title: task.titre || 'Sans titre',
      start: task.deadline || new Date(),
      end: task.deadline || new Date(),
      allDay: false,
      color: task.type === 'Task Media' ? '#8B5CF6' : '#4F46E5',
      extendedProps: {
        type: task.type || 'Task Normale',
        statut: task.statut || 'créée',
        priority: task.priority || 'moyenne',
        description: task.description || '',
        membre: task.membre ? `${task.membre.prenom} ${task.membre.nom}` : 'Non assigné'
      }
    }));

    res.status(200).json({
      success: true,
      count: tasks.length,
      data: events
    });

  } catch (error) {
    console.error('❌ Erreur getCalendarTasks:', error);
    // ✅ TOUJOURS renvoyer une réponse même en cas d'erreur
    res.status(200).json({
      success: true,
      count: 0,
      data: [],
      message: 'Erreur lors du chargement, mais données vides retournées'
    });
  }
};

// ============================================================
// 9. GET MEDIA CALENDAR - CORRIGÉ
// ============================================================
exports.getMediaCalendar = async (req, res) => {
  try {
    console.log('📅 getMediaCalendar appelé');

    const { start, end } = req.query;
    const filter = { type: 'Task Media', taskType: 'media' };

    if (req.userRole === 'Membre') {
      filter.$or = [
        { membre: req.userId },
        { createdBy: req.userId }
      ];
    }

    if (start && end) {
      try {
        const startDate = new Date(start);
        const endDate = new Date(end);
        if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
          filter.deadline = { $gte: startDate, $lte: endDate };
        }
      } catch (err) {
        console.warn('⚠️ Format de date invalide:', err.message);
      }
    }

    const tasks = await Task.find(filter)
      .populate('membre', 'nom prenom email')
      .populate('createdBy', 'nom prenom email')
      .sort({ deadline: 1 });

    // ✅ TOUJOURS renvoyer un tableau, même vide
    const events = tasks.map(task => ({
      id: task._id,
      title: task.titre || 'Sans titre',
      start: task.deadline || new Date(),
      end: task.deadline || new Date(),
      allDay: false,
      color: '#8B5CF6',
      extendedProps: {
        type: task.type || 'Task Media',
        statut: task.statut || 'créée',
        priority: task.priority || 'moyenne',
        description: task.description || '',
        membre: task.membre ? `${task.membre.prenom} ${task.membre.nom}` : 'Non assigné'
      }
    }));

    res.status(200).json({
      success: true,
      count: tasks.length,
      data: events
    });

  } catch (error) {
    console.error('❌ Erreur getMediaCalendar:', error);
    // ✅ TOUJOURS renvoyer une réponse même en cas d'erreur
    res.status(200).json({
      success: true,
      count: 0,
      data: [],
      message: 'Erreur lors du chargement, mais données vides retournées'
    });
  }
};

// ============================================================
// 10. NOTIFIER UNE TÂCHE MÉDIA
// ============================================================
exports.getTaskStats = async (req, res) => {
  try {
    const [total, enCours, terminees] = await Promise.all([
      Task.countDocuments(),
      Task.countDocuments({ status: { $in: ['créée', 'assignée', 'en-cours', 'en-révision'] } }),
      Task.countDocuments({ status: 'terminée' })
    ]);
    res.json({ success: true, data: { total, enCours, terminees } });
  } catch (error) {
    console.error('❌ Erreur getTaskStats:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

exports.getTaskCount = async (req, res) => {
  try {
    const count = await Task.countDocuments();
    res.json({ success: true, data: { count } });
  } catch (error) {
    console.error('❌ Erreur getTaskCount:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

exports.notifyMediaTasks = async (req, res) => {
  try {
    const { id } = req.params;
    
    const task = await Task.findById(id).populate('membre', 'nom prenom email archiver');
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Tâche non trouvée'
      });
    }

    if (task.type !== 'Task Media') {
      return res.status(400).json({
        success: false,
        message: 'Cette tâche n\'est pas une tâche média'
      });
    }

    if (!task.membre) {
      return res.status(400).json({
        success: false,
        message: 'Aucun membre assigné à cette tâche'
      });
    }

    if (task.membre.archiver) {
      return res.status(403).json({
        success: false,
        message: 'Impossible de notifier ce membre : compte archivé'
      });
    }

    const { sendTaskReminderEmail } = require('../config/email');
    const emailSent = await sendTaskReminderEmail(task.membre.email, task.membre, task);
    if (emailSent !== true) {
      return res.status(502).json({
        success: false,
        message: 'Échec de l’envoi du rappel par e-mail'
      });
    }
    
    task.notificationSent = true;
    task.notificationDate = new Date();
    await task.save();

    res.json({
      success: true,
      message: `✅ Notification envoyée avec succès à ${task.membre.email}`
    });
  } catch (error) {
    console.error('❌ Erreur notifyMediaTasks:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur serveur',
      error: error.message
    });
  }
};