const ROLE_POST_EMAILS = {
  President: 'president@jcisidimansour.cc',
  VPPRE: 'vppre@jcisidimansour.cc',
  VPFD: 'vpfd@jcisidimansour.cc',
  SecretaireGeneral: 'sg@jcisidimansour.cc',
  Tresorie: 'tresorier@jcisidimansour.cc'
};

const getRolePostEmail = (role) => ROLE_POST_EMAILS[role] || null;

module.exports = {
  ROLE_POST_EMAILS,
  getRolePostEmail
};
