import express from "express";
import path from "path";
import crypto from "crypto";

export default (UPLOAD_DIR) => {
  const router = express.Router();

  router.post("/upload", (req, res) => {
    console.log("Received upload request:", req.body);

    if (!req.files || !req.files.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const file = req.files.file;
    const ext = path.extname(file.name) || "";
    const uniqueName = `${crypto.randomUUID()}${ext}`;
    const filePath = path.join(UPLOAD_DIR, uniqueName);
    file.mv(filePath, (err) => {
      if (err) {
        console.error(err);
        return res
          .status(500)
          .json({ message: "Error uploading file", error: err });
      }
      const fileUrl = `${req.protocol}://${req.get("host")}/images/${uniqueName}`;
      res.json({
        message: "File uploaded successfully!",
        filename: uniqueName,
        url: fileUrl,
      });
    });
  });

  return router;
};
