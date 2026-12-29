const {
  createRequest,
  claimRequest,
  changeRequestStatus,
  changePriority,
  listRequests,
  getRequestById,
  addComment,
  listComments,
  updateComment,
  deleteComment,
  listHistory,
} = require('../services/requests.service');
const { suggestClassification } = require('../services/aiClassification.service');
const { sendError } = require('../middleware/errorHandler');

async function postCreateRequest(req, res) {
  try {
    const { title, description, request_type_id, priority } = req.body;
    const result = await createRequest({ title, description, request_type_id, priority }, req.user);
    res.status(201).json(result);
  } catch (err) {
    sendError(res, err, 'Talep oluşturulamadı, lütfen tekrar deneyin');
  }
}

async function postClaimRequest(req, res) {
  try {
    const result = await claimRequest(req.params.id, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Talep üstlenilemedi, lütfen tekrar deneyin');
  }
}

async function patchRequestStatus(req, res) {
  try {
    const { status, note } = req.body;
    const result = await changeRequestStatus(req.params.id, { status, note }, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Durum güncellenemedi, lütfen tekrar deneyin');
  }
}

async function patchRequestPriority(req, res) {
  try {
    const { priority } = req.body;
    const result = await changePriority(req.params.id, { priority }, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Öncelik güncellenemedi, lütfen tekrar deneyin');
  }
}

async function getRequests(req, res) {
  try {
    const result = await listRequests(
      {
        status: req.query.status,
        q: req.query.q,
        request_type_id: req.query.request_type_id,
        priority: req.query.priority,
        assigned_to_me: req.query.assigned_to_me,
        date_from: req.query.date_from,
        date_to: req.query.date_to,
      },
      req.user
    );
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Talepler getirilemedi, lütfen tekrar deneyin');
  }
}

async function getRequestByIdHandler(req, res) {
  try {
    const result = await getRequestById(req.params.id, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Talep getirilemedi, lütfen tekrar deneyin');
  }
}

async function postAddComment(req, res) {
  try {
    const result = await addComment(req.params.id, req.body.content, req.user);
    res.status(201).json(result);
  } catch (err) {
    sendError(res, err, 'Yorum eklenemedi, lütfen tekrar deneyin');
  }
}

async function getComments(req, res) {
  try {
    const result = await listComments(req.params.id, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Yorumlar getirilemedi, lütfen tekrar deneyin');
  }
}

async function patchComment(req, res) {
  try {
    const result = await updateComment(req.params.id, req.params.commentId, req.body.content, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Yorum güncellenemedi, lütfen tekrar deneyin');
  }
}

async function deleteCommentHandler(req, res) {
  try {
    const result = await deleteComment(req.params.id, req.params.commentId, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Yorum silinemedi, lütfen tekrar deneyin');
  }
}

async function getHistory(req, res) {
  try {
    const result = await listHistory(req.params.id, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Geçmiş getirilemedi, lütfen tekrar deneyin');
  }
}

async function postSuggestClassification(req, res) {
  try {
    const { title, description } = req.body;
    const suggestion = await suggestClassification({ title, description }, req.user);
    res.status(200).json({ suggestion });
  } catch (err) {
    sendError(res, err, 'Öneri alınamadı, lütfen tekrar deneyin');
  }
}

module.exports = {
  postCreateRequest,
  postClaimRequest,
  patchRequestStatus,
  patchRequestPriority,
  getRequests,
  getRequestByIdHandler,
  postAddComment,
  getComments,
  patchComment,
  deleteCommentHandler,
  getHistory,
  postSuggestClassification,
};
