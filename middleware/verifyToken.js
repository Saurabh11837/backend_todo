function verifyJWTToken(req, res, next) {
  const token = req.cookies?.token;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Login required"
    });
  }

  try {
    const decoded = jwt.verify(token, "Google");
    req.user = decoded;
    next(); // ⭐ MUST
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "Invalid token"
    });
  }
}
