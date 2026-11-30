import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { Server } from 'socket.io';

const app = express();
const httpServer = createServer(app);
const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
app.use(cors({ origin: allowedOrigin }));
app.use(express.json());

const io = new Server(httpServer, { cors: { origin: allowedOrigin } });
app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'Wakanda Restaurant API' }));
io.on('connection', socket => console.log(`Socket connected: ${socket.id}`));

const port = Number(process.env.PORT || 5000);
httpServer.listen(port, '0.0.0.0', () => console.log(`API listening on ${port}`));
