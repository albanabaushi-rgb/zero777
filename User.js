const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  emri: { type: String, required: true },
  mbiemri: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  datalindja: { type: Date, required: true },
  telefoni: { type: String, required: true }
});

module.exports = mongoose.model('User', userSchema);