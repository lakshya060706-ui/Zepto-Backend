const cors = require("cors");
const express = require("express");
require('dotenv').config();

const port = Number(process.env.PORT || 8000);

// Import db.js file
const sequelize = require("./Config/db");
const userRoutes = require('./Routes/UserRoutes');

// app variable ko assign kiya hai express ko
const app = express();

// express ko cors k liy enable kiya hai
// taki request kisi v url se aa skta hai abhi
app.use(cors());
app.use(express.json());

// JSON syntax error middleware
app.use((err, _req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'Invalid JSON format in request body' });
  }
  return next(err);
});

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Support both /api/users and /api/user routes
app.use('/api/users', userRoutes);
app.use('/api/user', userRoutes);

// 404 Handler for undefined routes
app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Global error handling middleware
app.use((err, _req, res, _next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ message: 'Internal server error', error: err.message });
});

// database sync
const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connected');
    await sequelize.sync();
    console.log('Database synced');
    app.listen(port, () => console.log(`Server running on port ${port}`));
  } catch (error) {
    console.error('Unable to start server:', error.message);
    process.exitCode = 1;
  }
};

startServer();
