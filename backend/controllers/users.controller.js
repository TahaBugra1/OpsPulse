const {
  getMyProfile,
  updateMyProfile,
  completeDepartment,
  changeMyPassword,
  listUsers,
  listMyTeam,
  createUser,
  resetUserPassword,
  deactivateUser,
} = require('../services/users.service');
const { sendError } = require('../middleware/errorHandler');

async function getMe(req, res) {
  try {
    const result = await getMyProfile(req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Profil getirilemedi, lütfen tekrar deneyin');
  }
}

async function patchMe(req, res) {
  try {
    const result = await updateMyProfile(req.body, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Profil güncellenemedi, lütfen tekrar deneyin');
  }
}

async function patchDepartment(req, res) {
  try {
    const result = await completeDepartment(req.body, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Departman kaydedilemedi, lütfen tekrar deneyin');
  }
}

async function patchMyPassword(req, res) {
  try {
    const result = await changeMyPassword(req.body, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Şifre değiştirilemedi, lütfen tekrar deneyin');
  }
}

async function getUsers(req, res) {
  try {
    const result = await listUsers(req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Kullanıcılar getirilemedi, lütfen tekrar deneyin');
  }
}

async function getMyTeam(req, res) {
  try {
    const result = await listMyTeam(req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Ekip listesi getirilemedi, lütfen tekrar deneyin');
  }
}

async function postUser(req, res) {
  try {
    const result = await createUser(req.body, req.user);
    res.status(201).json(result);
  } catch (err) {
    sendError(res, err, 'Kullanıcı oluşturulamadı, lütfen tekrar deneyin');
  }
}

async function postResetPassword(req, res) {
  try {
    const result = await resetUserPassword(req.params.id, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Şifre sıfırlanamadı, lütfen tekrar deneyin');
  }
}

async function patchDeactivate(req, res) {
  try {
    const result = await deactivateUser(req.params.id, req.user);
    res.status(200).json(result);
  } catch (err) {
    sendError(res, err, 'Kullanıcı pasife alınamadı, lütfen tekrar deneyin');
  }
}

module.exports = {
  getMe,
  patchMe,
  patchDepartment,
  patchMyPassword,
  getUsers,
  getMyTeam,
  postUser,
  postResetPassword,
  patchDeactivate,
};
