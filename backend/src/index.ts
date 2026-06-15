import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRouter from './routes/authRoutes.js';
import groupRouter from './routes/groupRoutes.js';
import expenseRouter from './routes/expenseRoutes.js';
import settlementRouter from './routes/settlementRoutes.js';
import importRouter from './routes/importRoutes.js';
import currencyRouter from './routes/currencyRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/groups', groupRouter);
app.use('/api', expenseRouter);
app.use('/api', settlementRouter);
app.use('/api', importRouter);
app.use('/api/currencies', currencyRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Shared Expenses API is running' });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
