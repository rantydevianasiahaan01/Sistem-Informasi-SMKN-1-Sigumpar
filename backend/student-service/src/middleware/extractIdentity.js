const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Belum login: token tidak ditemukan' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.decode(token);
    if (!decoded) {
      return res.status(401).json({ success: false, message: 'Token tidak valid' });
    }
    req.user = decoded;
    next();
  } catch (err) {
    console.error('Extract Identity Error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan saat membaca identitas pengguna' });
  }
};
