const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const path = require('path');

const app = express();

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'website')));

// MongoDB connection
mongoose.connect('mongodb://127.0.0.1:27017/zero777')
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.log('Gabim lidhjeje me MongoDB:', err));

// Schema dhe Model
const userSchema = new mongoose.Schema({
  emri: String,
  mbiemri: String,
  idNumber: { type: String, unique: true },
  email: { type: String, unique: true },
  telefoni: String,
  kohezgjatja: String,
  password: String
});

const User = mongoose.model('User', userSchema);

// Route për regjistrim
app.post('/register', async (req, res) => {
  try {
    const { emri, mbiemri, idNumber, email, telefoni, kohezgjatja, password, passwordConfirm } = req.body;

    if (password !== passwordConfirm) return res.status(400).send("Fjalëkalimet nuk përputhen!");

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new User({
      emri, mbiemri, idNumber, email, telefoni, kohezgjatja, password: hashedPassword
    });

    await user.save();

    // Email konfirmimi (mund të përdorësh çdo SMTP)
    const transporter = nodemailer.createTransport({
      host: "smtp.yourdomain.com", // vendos SMTP tënd
      port: 587,
      secure: false,
      auth: { user: "your@email.com", pass: "password" }
    });

    await transporter.sendMail({
      from: '"ZERO777" <no-reply@zero777.com>',
      to: email,
      subject: "Konfirmimi i Regjistrimit",
      text: `Përshëndetje ${emri}, regjistrimi juaj u krye me sukses!`
    });

    res.send('Regjistrimi u krye me sukses! Kontrolloni email-in për konfirmim.');
  } catch (err) {
    console.log(err);
    if (err.code === 11000) return res.status(400).send('Ky përdorues ekziston tashmë!');
    res.status(500).send('Gabim gjatë regjistrimit');
  }
});

// Homepage
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'website', 'faqjakryesore.html'));
});

// Start server
const PORT = 3000;
app.listen(PORT, () => console.log(`Serveri funksionon në http://localhost:${PORT}`));