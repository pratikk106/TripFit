import express from 'express';
import { fileURLToPath } from 'node:url';
import app from './app.js';

app.use(express.static(fileURLToPath(new URL('./dist/', import.meta.url))));
const port = Number(process.env.PORT || 3000);
app.listen(port, '127.0.0.1', () => console.log(`TripFit is running at http://localhost:${port}`));
